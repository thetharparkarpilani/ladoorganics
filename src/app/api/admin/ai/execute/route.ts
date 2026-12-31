import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getGeminiProviderStatus, isGeminiConfigured } from "@/lib/gemini";
import { stripExternalUrls } from "@/lib/community-sanitize";
import { sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import {
  checkBrandSafety,
  classifyExecutorIntent,
  estimatedCeilingForIntent,
  generateBlogDraft,
  generateCommunityPostDraft,
  generateSocialPack,
  getDailyTokenUsage,
  humanizeDraftText,
  runGroundedWebResearch,
  slugifyTitle,
  type ExecutorIntent,
} from "@/lib/central-ai-tools";
import {
  checkLocalWorkerHealth,
  normalizeRouterMode,
  recordProviderFailure,
  recordProviderSuccess,
  selectSmartProvider,
} from "@/lib/ai-router";
import {
  extractOwnerEditLessons,
  recordAiQualityTelemetry,
  saveMemoryInstinct,
} from "@/lib/ai-learning-loop";
import {
  buildPersonalIntelligenceBlogDraft,
  buildPersonalIntelligenceCommunityDraft,
  buildPersonalIntelligenceSocialPack,
  pickDailyContentTopic,
} from "@/lib/autonomous-daily-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const VALID_MODES = new Set<ExecutorIntent>(["web_research", "blog_post", "social_pack", "community_post", "mixed_campaign"]);

function isMissingSchema(error: unknown): boolean {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "42P01" || code === "42703";
}

function hasPendingArtifacts(outputJson: Record<string, unknown>, blogPublished: boolean, communityPublished: boolean): boolean {
  const hasBlog = Boolean(outputJson?.blogDraft);
  const hasCommunity = Boolean(outputJson?.communityDraft);
  return (hasBlog && !blogPublished) || (hasCommunity && !communityPublished);
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_execute_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  try {
    const [usage, runs, blogs, social] = await Promise.all([
      getDailyTokenUsage(),
      db.query(
        `SELECT id::text, tool_name, provider, tier, status, prompt, output_json, citations_json, warnings_json, tokens_used, error_message, created_at, executed_at
           FROM public.ai_tool_runs
          ORDER BY created_at DESC
          LIMIT 25`
      ),
      db.query(
        `SELECT id::text, slug, title, excerpt, seo_title, seo_description, status, published_at, created_at
           FROM public.blog_posts
          ORDER BY created_at DESC
          LIMIT 20`
      ),
      db.query(
        `SELECT id::text, platform, format, title, caption, hashtags, media_brief, status, created_at
           FROM public.social_drafts
          ORDER BY created_at DESC
          LIMIT 24`
      ),
    ]);
    return NextResponse.json(
      {
        geminiConfigured: isGeminiConfigured(),
        isOwner: actor.role === "owner",
        usage,
        runs: runs.rows,
        blogs: blogs.rows,
        social: social.rows,
      },
      { headers }
    );
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json(
        {
          geminiConfigured: isGeminiConfigured(),
          isOwner: actor.role === "owner",
          usage: { used: 0, cap: Number(process.env.CENTRAL_AI_DAILY_TOKEN_CAP || 100_000), remaining: 0 },
          migrationPending: true,
          runs: [],
          blogs: [],
          social: [],
        },
        { headers }
      );
    }
    console.error("Central AI executor load failed:", error);
    return NextResponse.json({ error: "Unable to load executor workspace." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_execute_write", 20, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Only the account owner can run API executor actions or publish live." }, { status: 403, headers });
  }

  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);

  try {
    if (action === "run_task") {
      const prompt = clean(body?.prompt, 2000);
      if (prompt.length < 6) {
        return NextResponse.json({ error: "Enter a clear task instruction (at least 6 characters)." }, { status: 400, headers });
      }
      const requestedMode = clean(body?.mode, 30) as ExecutorIntent;
      const intent: ExecutorIntent = VALID_MODES.has(requestedMode)
        ? requestedMode
        : classifyExecutorIntent(prompt);
      const requestedEngine = clean(body?.engine, 30);
      const isHybridRequest = requestedEngine === "hybrid";
      const routerMode = normalizeRouterMode(requestedEngine);
      const [localHealth, dailyUsage] = await Promise.all([
        checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
        getDailyTokenUsage(),
      ]);
      const ceiling = estimatedCeilingForIntent(intent);
      const routeDecision = selectSmartProvider({
        mode: routerMode,
        localWorkerOnline: localHealth.online,
        localQueueDepth: localHealth.queueDepth,
        geminiConfigured: isGeminiConfigured(),
        usedTokens: dailyUsage.used,
        dailyCap: dailyUsage.cap,
        estimatedTokens: ceiling,
      });

      const shouldQueueLocal =
        !isHybridRequest &&
        (routerMode === "local_only" || routeDecision.selected === "local_gemma");

      // 100% Local Offline Gemma queue path (used when online/idle OR explicit `local_only`).
      // When `local_gemma`/`auto` is picked while the laptop worker is OFFLINE, the router
      // automatically fails over below to Gemini instead of leaving a stuck queued job.
      if (shouldQueueLocal) {
        const client = await db.getClient();
        try {
          await client.query("BEGIN");
          const insertedRun = await client.query(
            `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, tokens_used, actor_email)
             VALUES($1, 'local_gemma', 'auto', 'queued', $2, $3::jsonb, 0, $4)
             RETURNING id::text, tool_name, provider, tier, status, prompt, output_json, citations_json, warnings_json, tokens_used, created_at`,
            [intent, prompt, JSON.stringify({ mode: intent, engine: "local_gemma" }), actor.email]
          );
          const runId = String(insertedRun.rows[0].id);
          await client.query(
            `INSERT INTO public.local_ai_jobs(job_kind, run_id, mode, provider_used, prompt, context_text, status, created_by)
             VALUES('executor', $1::uuid, $2, 'local_gemma', $3, '', 'queued', $4)`,
            [runId, intent, prompt, actor.email]
          );
          await client.query(
            "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('LOCAL_GEMMA_EXECUTOR_QUEUED', 'ai_tool_run', $1, $2::jsonb)",
            [runId, JSON.stringify({ intent, engine: "local_gemma", actor: actor.email })]
          );
          await client.query("COMMIT");
          return NextResponse.json({ ok: true, queued: true, run: insertedRun.rows[0] }, { status: 202, headers });
        } catch (err) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw err;
        } finally {
          client.release();
        }
      }

      // Hybrid path: Gemini grounded web research -> enqueue free Local Gemma drafting
      // (or auto-complete on Gemini if Local Gemma is offline).
      if (isHybridRequest && localHealth.online) {
        let researchSummary = "";
        let researchCitations: Array<{ title: string; url: string }> = [];
        let researchWarnings: string[] = [];
        let researchTokens = 0;

        if (isGeminiConfigured()) {
          try {
            const research = await runGroundedWebResearch(prompt);
            researchSummary = research.summary;
            researchCitations = research.citations;
            researchWarnings = [...research.warnings, ...checkBrandSafety(research.summary)];
            researchTokens = research.tokensUsed;
          } catch (err) {
            const status = getGeminiProviderStatus(err);
            researchWarnings.push(
              status === 429
                ? "Gemini web search hit rate limit (429); queued Local Gemma to draft offline without live web results."
                : "Gemini web search was unavailable; queued Local Gemma to draft offline — verify external facts before publishing."
            );
          }
        } else {
          researchWarnings.push("GEMINI_API_KEY is not set; queued Local Gemma to draft offline without web search.");
        }

        const providerUsed = researchSummary ? "hybrid_gemini_gemma" : "local_gemma";
        const client = await db.getClient();
        try {
          await client.query("BEGIN");
          const insertedRun = await client.query(
            `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, output_json, citations_json, warnings_json, tokens_used, actor_email)
             VALUES($1, $2, 'auto', 'queued', $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9)
             RETURNING id::text, tool_name, provider, tier, status, prompt, output_json, citations_json, warnings_json, tokens_used, created_at`,
            [
              intent,
              providerUsed,
              prompt,
              JSON.stringify({ mode: intent, engine: "hybrid" }),
              JSON.stringify({ intent, researchSummary, blogDraft: null, socialDrafts: [], communityDraft: null, communityPostId: null }),
              JSON.stringify(researchCitations),
              JSON.stringify([...new Set(researchWarnings)]),
              researchTokens,
              actor.email,
            ]
          );
          const runId = String(insertedRun.rows[0].id);
          await client.query(
            `INSERT INTO public.local_ai_jobs(job_kind, run_id, mode, provider_used, prompt, context_text, citations_json, warnings_json, status, created_by)
             VALUES('executor', $1::uuid, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 'queued', $8)`,
            [
              runId,
              intent,
              providerUsed,
              prompt,
              researchSummary,
              JSON.stringify(researchCitations),
              JSON.stringify([...new Set(researchWarnings)]),
              actor.email,
            ]
          );
          await client.query(
            "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('LOCAL_GEMMA_HYBRID_QUEUED', 'ai_tool_run', $1, $2::jsonb)",
            [runId, JSON.stringify({ intent, providerUsed, researchTokens, actor: actor.email })]
          );
          await client.query("COMMIT");
          return NextResponse.json({ ok: true, queued: true, run: insertedRun.rows[0] }, { status: 202, headers });
        } catch (err) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw err;
        } finally {
          client.release();
        }
      }

      if (!isGeminiConfigured()) {
        // Zero-wait Tier 3 Personal Intelligence fallback when both Local Gemma & Gemini are unavailable.
        const topic = pickDailyContentTopic([prompt]);
        const pBlog = intent === "blog_post" || intent === "mixed_campaign" ? buildPersonalIntelligenceBlogDraft(topic, []) : null;
        const pComm = intent === "community_post" || intent === "mixed_campaign" ? buildPersonalIntelligenceCommunityDraft(topic) : null;
        const pSocial = intent === "social_pack" || intent === "mixed_campaign" ? buildPersonalIntelligenceSocialPack(topic) : [];
        const fallbackClient = await db.getClient();
        try {
          await fallbackClient.query("BEGIN");
          let blogRecord: Record<string, unknown> | null = null;
          if (pBlog) {
            const uniqueSlug = `${slugifyTitle(pBlog.slug)}-${randomBytes(3).toString("hex")}`;
            const ins = await fallbackClient.query(
              `INSERT INTO public.blog_posts(slug, title, excerpt, content_md, seo_title, seo_description, faq_json, sources_json, status, created_by)
               VALUES($1, $2, $3, $4, $5, $6, $7::jsonb, '[]'::jsonb, 'draft', $8)
               RETURNING id::text, slug, title, excerpt, seo_title, seo_description, status`,
              [uniqueSlug, pBlog.title, pBlog.excerpt, pBlog.content_md, pBlog.seo_title, pBlog.seo_description, JSON.stringify(pBlog.faq), actor.email]
            );
            blogRecord = ins.rows[0] as Record<string, unknown>;
          }
          const socialRecords: Array<Record<string, unknown>> = [];
          for (const item of pSocial) {
            const ins = await fallbackClient.query(
              `INSERT INTO public.social_drafts(platform, format, title, caption, hashtags, media_brief, status, created_by)
               VALUES($1, $2, $3, $4, $5, $6, 'draft', $7)
               RETURNING id::text, platform, format, title, caption, hashtags, media_brief, status`,
              [item.platform, item.format, item.title, item.caption, item.hashtags, item.media_brief, actor.email]
            );
            socialRecords.push(ins.rows[0] as Record<string, unknown>);
          }
          const needsApproval = Boolean(blogRecord || pComm);
          const researchSummary =
            intent === "web_research"
              ? `Live Google Search is unavailable (Local Gemma offline & GEMINI_API_KEY not set). Topic brief for "${topic.title}": ${topic.angle} Focus keyword: ${topic.focusKeyword}.`
              : `Local Gemma offline & GEMINI_API_KEY not set — drafted instantly from verified Pilani farm intelligence for "${topic.title}".`;
          const outJson = {
            intent,
            researchSummary,
            blogDraft: blogRecord,
            socialDrafts: socialRecords,
            communityDraft: pComm ? { content: pComm.content } : null,
            communityPostId: null,
            routing: { requested: routerMode, used: "self_mind", fallbackReason: "local_gemma_offline+gemini_not_configured" },
          };
          const insRun = await fallbackClient.query(
            `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, output_json, citations_json, warnings_json, tokens_used, actor_email)
             VALUES($1, 'self_mind', $2, $3, $4, $5::jsonb, $6::jsonb, '[]'::jsonb, $7::jsonb, 0, $8)
             RETURNING id::text, tool_name, provider, tier, status, prompt, output_json, citations_json, warnings_json, tokens_used, created_at`,
            [
              intent,
              needsApproval ? "approval" : "auto",
              needsApproval ? "awaiting_approval" : "completed",
              prompt,
              JSON.stringify({ mode: intent, engine: "self_mind" }),
              JSON.stringify(outJson),
              JSON.stringify(["Drafted via built-in Pilani farm intelligence (Local Gemma offline & Gemini unconfigured). Review facts before publishing."]),
              actor.email,
            ]
          );
          await fallbackClient.query("COMMIT");
          return NextResponse.json({ ok: true, run: insRun.rows[0], failover: true }, { headers });
        } catch (err) {
          await fallbackClient.query("ROLLBACK").catch(() => undefined);
          throw err;
        } finally {
          fallbackClient.release();
        }
      }
      const failoverNotice = routeDecision.fallbackReason
        ? `Local Gemma was unavailable (${routeDecision.fallbackReason.replaceAll("_", " ")}) — auto-routed to Gemini.`
        : isHybridRequest && !localHealth.online
          ? "Local Gemma was offline for hybrid drafting — auto-completed via Gemini."
          : null;
      const runStartedAt = Date.now();

      // Fail-closed preflight + reserve estimated token budget before any paid Gemini call
      let reservedRunId = "";
      const reserveClient = await db.getClient();
      try {
        await reserveClient.query("BEGIN");
        await reserveClient.query("SELECT pg_advisory_xact_lock(hashtext('central-ai-daily-budget')::bigint)");
        const cap = Number(process.env.CENTRAL_AI_DAILY_TOKEN_CAP || 100_000);
        const usageRes = await reserveClient.query(
          `SELECT COALESCE(SUM(tokens_used), 0)::int AS used
             FROM public.ai_tool_runs
            WHERE created_at >= (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')`
        );
        const used = Number(usageRes.rows[0]?.used || 0);
        if (used + ceiling > cap) {
          await reserveClient.query("ROLLBACK");
          return NextResponse.json(
            { error: `Daily token budget would be exceeded (${used.toLocaleString("en-IN")} / ${cap.toLocaleString("en-IN")} used; task reserves ~${ceiling.toLocaleString("en-IN")}). Resets at midnight IST.` },
            { status: 429, headers }
          );
        }
        const reserved = await reserveClient.query(
          `INSERT INTO public.ai_tool_runs(tool_name, tier, status, prompt, input_json, tokens_used, actor_email)
           VALUES($1, 'auto', 'failed', $2, $3::jsonb, $4, $5)
           RETURNING id::text`,
          [intent, prompt, JSON.stringify({ mode: intent, reserved: ceiling }), ceiling, actor.email]
        );
        reservedRunId = String(reserved.rows[0].id);
        await reserveClient.query("COMMIT");
      } catch (err) {
        await reserveClient.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        reserveClient.release();
      }

      let totalTokens = 0;
      try {
        const research = await runGroundedWebResearch(prompt);
        totalTokens += research.tokensUsed;
        const warnings = [
          ...(failoverNotice ? [failoverNotice] : []),
          ...research.warnings,
          ...checkBrandSafety(research.summary),
        ];
        let blogDraftPayload: Awaited<ReturnType<typeof generateBlogDraft>>["draft"] | null = null;
        let socialPayloads: Awaited<ReturnType<typeof generateSocialPack>>["items"] = [];
        let communityDraft: { content: string } | null = null;
        let latestVoiceAudit: { score: number; passed: boolean; slopHitsCount: number; flaggedPhrases: string[]; structuralWarnings: string[] } | null = null;
        let latestSelfEval: Record<string, unknown> | null = null;

        if (intent === "blog_post" || intent === "mixed_campaign") {
          const blogOut = await generateBlogDraft(prompt, research.summary);
          totalTokens += blogOut.tokensUsed;
          blogDraftPayload = blogOut.draft;
          latestVoiceAudit = blogOut.voiceAudit;
          latestSelfEval = blogOut.selfEval as unknown as Record<string, unknown>;
          warnings.push(...checkBrandSafety(`${blogDraftPayload.title} ${blogDraftPayload.content_md}`));
          if (!blogOut.voiceAudit.passed && blogOut.voiceAudit.flaggedPhrases.length > 0) {
            warnings.push(`Human voice check (${blogOut.voiceAudit.score}/100): review flagged terms (${blogOut.voiceAudit.flaggedPhrases.slice(0, 4).join(", ")}).`);
          }
        }
        if (intent === "social_pack" || intent === "mixed_campaign") {
          const socialOut = await generateSocialPack(prompt, research.summary);
          totalTokens += socialOut.tokensUsed;
          socialPayloads = socialOut.items;
          for (const item of socialPayloads) {
            warnings.push(...checkBrandSafety(`${item.title} ${item.caption}`));
          }
        }
        if (intent === "community_post" || intent === "mixed_campaign") {
          const commOut = await generateCommunityPostDraft(prompt, research.summary);
          totalTokens += commOut.tokensUsed;
          const safeContent = stripExternalUrls(commOut.draft.content).slice(0, 1500);
          warnings.push(...checkBrandSafety(safeContent));
          latestVoiceAudit = commOut.voiceAudit;
          latestSelfEval = commOut.selfEval as unknown as Record<string, unknown>;
          if (!commOut.voiceAudit.passed && commOut.voiceAudit.flaggedPhrases.length > 0) {
            warnings.push(`Human voice check (${commOut.voiceAudit.score}/100): review flagged terms (${commOut.voiceAudit.flaggedPhrases.slice(0, 4).join(", ")}).`);
          }
          communityDraft = { content: safeContent };
        }
        recordProviderSuccess("gemini");

        const uniqueWarnings = [...new Set(warnings)];
        const persistClient = await db.getClient();
        try {
          await persistClient.query("BEGIN");
          let blogRecord: Record<string, unknown> | null = null;
          if (blogDraftPayload) {
            const uniqueSlug = `${slugifyTitle(blogDraftPayload.slug)}-${randomBytes(3).toString("hex")}`;
            const inserted = await persistClient.query(
              `INSERT INTO public.blog_posts(slug, title, excerpt, content_md, seo_title, seo_description, faq_json, sources_json, status, created_by)
               VALUES($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, 'draft', $9)
               RETURNING id::text, slug, title, excerpt, seo_title, seo_description, status`,
              [
                uniqueSlug,
                blogDraftPayload.title,
                blogDraftPayload.excerpt,
                blogDraftPayload.content_md,
                blogDraftPayload.seo_title,
                blogDraftPayload.seo_description,
                JSON.stringify(blogDraftPayload.faq),
                JSON.stringify(research.citations),
                actor.email,
              ]
            );
            blogRecord = inserted.rows[0] as Record<string, unknown>;
          }

          const socialRecords: Array<Record<string, unknown>> = [];
          for (const item of socialPayloads) {
            const inserted = await persistClient.query(
              `INSERT INTO public.social_drafts(platform, format, title, caption, hashtags, media_brief, status, created_by)
               VALUES($1, $2, $3, $4, $5, $6, 'draft', $7)
               RETURNING id::text, platform, format, title, caption, hashtags, media_brief, status`,
              [item.platform, item.format, item.title, item.caption, item.hashtags, item.media_brief, actor.email]
            );
            socialRecords.push(inserted.rows[0] as Record<string, unknown>);
          }

          const needsApproval = Boolean(blogRecord || communityDraft);
          const outputJson = {
            intent,
            researchSummary: research.summary,
            blogDraft: blogRecord,
            socialDrafts: socialRecords,
            communityDraft,
            communityPostId: null,
            routing: {
              requested: routerMode,
              used: "gemini",
              fallbackReason: routeDecision.fallbackReason || (isHybridRequest && !localHealth.online ? "local_worker_offline" : null),
            },
            quality: latestVoiceAudit ? { voiceAudit: latestVoiceAudit, selfEval: latestSelfEval } : null,
          };

          const updated = await persistClient.query(
            `UPDATE public.ai_tool_runs
                SET tier = $2,
                    status = $3,
                    output_json = $4::jsonb,
                    citations_json = $5::jsonb,
                    warnings_json = $6::jsonb,
                    tokens_used = $7,
                    error_message = NULL
              WHERE id = $1::uuid
              RETURNING id::text, tool_name, tier, status, prompt, output_json, citations_json, warnings_json, tokens_used, created_at`,
            [
              reservedRunId,
              needsApproval ? "approval" : "auto",
              needsApproval ? "awaiting_approval" : "completed",
              JSON.stringify(outputJson),
              JSON.stringify(research.citations),
              JSON.stringify(uniqueWarnings),
              Math.max(1, totalTokens),
            ]
          );

          await persistClient.query(
            "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('CENTRAL_AI_EXECUTOR_RUN', 'ai_tool_run', $1, $2::jsonb)",
            [reservedRunId, JSON.stringify({ intent, tokensUsed: totalTokens, actor: actor.email })]
          );
          await persistClient.query("COMMIT");
          void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
            surface: "executor",
            providerRequested: routerMode,
            providerUsed: "gemini",
            fallbackReason: routeDecision.fallbackReason || (isHybridRequest && !localHealth.online ? "local_worker_offline" : null),
            cacheHit: false,
            tokensUsed: totalTokens,
            humanVoiceScore: latestVoiceAudit?.score ?? null,
            slopHitsCount: latestVoiceAudit?.slopHitsCount ?? 0,
            flaggedPhrases: latestVoiceAudit?.flaggedPhrases ?? [],
            selfEval: (latestSelfEval as unknown as Parameters<typeof recordAiQualityTelemetry>[1]["selfEval"]) ?? null,
            latencyMs: Date.now() - runStartedAt,
          });
          return NextResponse.json({ ok: true, run: updated.rows[0], failover: Boolean(failoverNotice) }, { headers });
        } catch (err) {
          await persistClient.query("ROLLBACK").catch(() => undefined);
          throw err;
        } finally {
          persistClient.release();
        }
      } catch (err) {
        recordProviderFailure("gemini");
        const msg = err instanceof Error ? err.message.slice(0, 400) : "Executor generation failed.";
        await db.query(
          "UPDATE public.ai_tool_runs SET status = 'failed', tokens_used = GREATEST($2, 0), error_message = $3 WHERE id = $1::uuid",
          [reservedRunId, totalTokens, msg]
        ).catch(() => undefined);
        throw err;
      }
    }

    if (action === "humanize_draft") {
      const text = clean(body?.text, 18000);
      const kind = body?.kind === "blog" ? "blog" : "community";
      if (text.length < 12) {
        return NextResponse.json({ error: "Enter at least 12 characters to rewrite." }, { status: 400, headers });
      }
      const result = await humanizeDraftText(text, kind);
      return NextResponse.json({ ok: true, ...result }, { headers });
    }

    if (action === "publish_blog") {
      const blogId = clean(body?.blogId, 40);
      const runId = clean(body?.runId, 40);
      if (!UUID_RE.test(blogId) || !UUID_RE.test(runId)) {
        return NextResponse.json({ error: "Valid blog ID and run ID are required." }, { status: 400, headers });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const runRow = await client.query(
          "SELECT status, output_json FROM public.ai_tool_runs WHERE id = $1::uuid FOR UPDATE",
          [runId]
        );
        if (!runRow.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Executor run not found." }, { status: 404, headers });
        }
        if (runRow.rows[0].status !== "awaiting_approval") {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This run is no longer awaiting approval." }, { status: 409, headers });
        }
        const outJson = (runRow.rows[0].output_json || {}) as Record<string, unknown>;
        const blogRef = (outJson.blogDraft || null) as Record<string, unknown> | null;
        if (!blogRef || String(blogRef.id) !== blogId) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Blog draft does not belong to this run." }, { status: 409, headers });
        }

        const updated = await client.query(
          `UPDATE public.blog_posts
              SET status = 'published', published_at = COALESCE(published_at, NOW()), updated_at = NOW()
            WHERE id = $1::uuid AND status = 'draft'
            RETURNING id::text, slug, title, status, published_at`,
          [blogId]
        );
        if (!updated.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Blog draft was already published or removed." }, { status: 409, headers });
        }

        const nextOut = { ...outJson, blogDraft: { ...blogRef, status: "published" } };
        const communityDone = Boolean(outJson.communityPostId);
        const stillPending = hasPendingArtifacts(nextOut, true, communityDone);

        await client.query(
          `UPDATE public.ai_tool_runs
              SET output_json = $2::jsonb,
                  status = $3,
                  executed_at = CASE WHEN $3 = 'executed' THEN NOW() ELSE executed_at END
            WHERE id = $1::uuid`,
          [runId, JSON.stringify(nextOut), stillPending ? "awaiting_approval" : "executed"]
        );
        await client.query(
          "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('BLOG_POST_PUBLISHED', 'blog_post', $1, $2::jsonb)",
          [blogId, JSON.stringify({ slug: updated.rows[0].slug, runId, actor: actor.email })]
        );
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, blog: updated.rows[0], url: `/blog/${updated.rows[0].slug}` }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "publish_community") {
      const runId = clean(body?.runId, 40);
      if (!UUID_RE.test(runId)) return NextResponse.json({ error: "Valid run ID is required." }, { status: 400, headers });
      const rawContent = clean(body?.content, 1800);
      const content = sanitizeKeepLadoLinks(rawContent);
      if (content.length < 10 || content.length > 1500) {
        return NextResponse.json({ error: "Community post content must be between 10 and 1,500 characters after removing external links." }, { status: 400, headers });
      }

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const runRow = await client.query(
          "SELECT status, output_json FROM public.ai_tool_runs WHERE id = $1::uuid FOR UPDATE",
          [runId]
        );
        if (!runRow.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Executor run not found." }, { status: 404, headers });
        }
        if (runRow.rows[0].status !== "awaiting_approval") {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This run is no longer awaiting approval." }, { status: 409, headers });
        }
        const outJson = (runRow.rows[0].output_json || {}) as Record<string, unknown>;
        if (!outJson.communityDraft || outJson.communityPostId) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Community post draft is missing or already published." }, { status: 409, headers });
        }

        let ownerUserId: string | null = null;
        const u = await client.query("SELECT id::text FROM public.users WHERE lower(email) = lower($1) LIMIT 1", [actor.email]);
        ownerUserId = u.rows[0]?.id ? String(u.rows[0].id) : null;
        if (!ownerUserId) {
          const fallbackUser = await client.query("SELECT id::text FROM public.users WHERE role IN ('admin','farm_manager') ORDER BY created_at ASC LIMIT 1");
          ownerUserId = fallbackUser.rows[0]?.id ? String(fallbackUser.rows[0].id) : null;
        }
        if (!ownerUserId) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Could not resolve an author user account for community posting." }, { status: 409, headers });
        }

        const inserted = await client.query(
          `INSERT INTO public.community_posts(user_id, author_name, content, status, moderation_note, moderated_by, moderated_at)
           VALUES($1::uuid, 'Lado Organics Farm', $2, 'approved', 'Published via Central AI Executor with owner approval.', $3, NOW())
           RETURNING id::text, author_name, status, created_at`,
          [ownerUserId, content, actor.email]
        );
        const postId = String(inserted.rows[0].id);
        const nextOut = { ...outJson, communityPostId: postId };
        const blogRef = (outJson.blogDraft || null) as Record<string, unknown> | null;
        const blogDone = blogRef?.status === "published";
        const stillPending = hasPendingArtifacts(nextOut, blogDone, true);

        await client.query(
          `UPDATE public.ai_tool_runs
              SET output_json = $2::jsonb,
                  status = $3,
                  executed_at = CASE WHEN $3 = 'executed' THEN NOW() ELSE executed_at END
            WHERE id = $1::uuid`,
          [runId, JSON.stringify(nextOut), stillPending ? "awaiting_approval" : "executed"]
        );
        await client.query(
          "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_POST_PUBLISHED_BY_AI', 'community_post', $1, $2::jsonb)",
          [postId, JSON.stringify({ runId, actor: actor.email })]
        );
        await client.query("COMMIT");
        // Learn from owner's real edits (ECC continuous-learning-v2 brand_voice instinct).
        const originalDraft = String((outJson.communityDraft as Record<string, unknown> | undefined)?.content || "");
        if (originalDraft && originalDraft.trim() !== content.trim()) {
          const lessons = extractOwnerEditLessons(originalDraft, content);
          void db.query(
            `INSERT INTO public.ai_edit_feedback(content_kind, run_id, ai_draft, owner_final, diff_summary, extracted_rules, created_by)
             VALUES('community', $1::uuid, $2, $3, $4, $5::jsonb, $6)`,
            [runId, originalDraft, content, lessons.diffSummary, JSON.stringify(lessons.rules), actor.email]
          ).catch(() => undefined);
          for (const rule of lessons.rules.slice(0, 2)) {
            void saveMemoryInstinct((sql, params) => db.query(sql, params), {
              scope: "global",
              domain: "brand_voice",
              triggerContext: "community_post",
              title: "Community post edit preference",
              content: rule,
              sourceType: "owner_edit",
              sourceId: runId,
              confidence: 0.72,
              ownerVerified: true,
            });
          }
        }
        return NextResponse.json({ ok: true, post: inserted.rows[0], url: "/community" }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "reject_run") {
      const runId = clean(body?.runId, 40);
      if (!UUID_RE.test(runId)) return NextResponse.json({ error: "Invalid run ID." }, { status: 400, headers });
      const rejected = await db.query(
        "UPDATE public.ai_tool_runs SET status = 'rejected', executed_at = NOW() WHERE id = $1::uuid AND status IN ('awaiting_approval', 'queued', 'running') RETURNING id::text",
        [runId]
      );
      if (!rejected.rows[0]) {
        return NextResponse.json({ error: "Only queued, running, or awaiting-approval runs can be dismissed." }, { status: 409, headers });
      }
      await db.query(
        "UPDATE public.local_ai_jobs SET status = 'cancelled', last_error = 'Dismissed by owner.', updated_at = NOW() WHERE run_id = $1::uuid AND status IN ('queued', 'running')",
        [runId]
      ).catch(() => undefined);
      await db.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('CENTRAL_AI_RUN_REJECTED', 'ai_tool_run', $1, $2::jsonb)",
        [runId, JSON.stringify({ actor: actor.email })]
      );
      return NextResponse.json({ ok: true }, { headers });
    }

    return NextResponse.json({ error: "Unsupported executor action." }, { status: 400, headers });
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json(
        { error: "Apply database migration 047_central_ai_executor.sql on Supabase first." },
        { status: 503, headers }
      );
    }
    const providerStatus = getGeminiProviderStatus(error);
    if (providerStatus === 429) {
      return NextResponse.json(
        {
          error:
            "Google Gemini API quota is exhausted (HTTP 429 RESOURCE_EXHAUSTED). Check billing/rate limits at https://aistudio.google.com/rate-limit or wait for quota reset.",
        },
        { status: 429, headers }
      );
    }
    if (providerStatus === 401 || providerStatus === 403) {
      return NextResponse.json(
        {
          error:
            "Google Gemini API key was rejected (HTTP " +
            providerStatus +
            "). Verify GEMINI_API_KEY and billing access in Vercel Environment Variables.",
        },
        { status: 502, headers }
      );
    }
    console.error("Central AI executor action failed:", error);
    return NextResponse.json({ error: "Executor action failed. Please try again." }, { status: 500, headers });
  }
}
