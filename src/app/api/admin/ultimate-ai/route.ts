import { randomBytes } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { getTrustedInternalOrigin } from "@/lib/internal-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { classifyCentralRisk, planCentralAIMission } from "@/lib/central-ai-platform";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { getGeminiProviderStatus, isGeminiConfigured } from "@/lib/gemini";
import { LOCAL_GEMMA_WORKER_ID, deriveWorkerDisplayStatus, isLocalGemmaEnabled } from "@/lib/local-gemma";
import { stripExternalUrls } from "@/lib/community-sanitize";
import {
  checkBrandSafety,
  classifyExecutorIntent,
  generateBlogDraft,
  generateCommunityPostDraft,
  generateSocialPack,
  getDailyTokenUsage,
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
import { recordAiQualityTelemetry } from "@/lib/ai-learning-loop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

type EngineMode = "auto" | "local_gemma" | "hybrid" | "cloud_gemini";

function wantsContentWork(goal: string): boolean {
  return /\b(blog|article|seo\s+post|guide|instagram|facebook|reel|social|carousel|hashtag|whatsapp\s+status|shorts?|community|member\s+post|campaign|research|strategy|write|draft|content|plan|ideas?|copy)\b/i.test(goal);
}

function dispatchAgentWorker(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 32) return false;
  const workerUrl = new URL("/api/internal/agents/process", getTrustedInternalOrigin(req));
  after(async () => {
    try {
      await fetch(workerUrl, {
        method: "POST",
        headers: { authorization: "Bearer " + secret, "cache-control": "no-store" },
        cache: "no-store",
        signal: AbortSignal.timeout(110_000),
      });
    } catch (err) {
      console.error("Ultimate AI agent worker dispatch failed:", err);
    }
  });
  return true;
}

async function captureLiveBusinessSnapshot() {
  const [orders, stock, erp, content, bookings, support, community] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='pending_confirmation')::int AS pending, COALESCE(SUM(total_inr) FILTER (WHERE payment_status='paid'),0)::bigint AS revenue_inr FROM public.orders WHERE status <> 'cancelled'`),
    db.query(`SELECT COUNT(*)::int AS variants, COUNT(*) FILTER (WHERE v.stock_qty<=0)::int AS out_of_stock, COUNT(*) FILTER (WHERE v.stock_qty BETWEEN 1 AND 5)::int AS low_stock, COALESCE(SUM(v.stock_qty),0)::int AS total_units FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.is_active=TRUE`),
    db.query(`SELECT (SELECT COUNT(*)::int FROM public.farm_cattle) AS cattle, (SELECT COALESCE(SUM(yield_litres),0)::numeric FROM public.farm_milk_logs WHERE log_date>=CURRENT_DATE-INTERVAL '7 days') AS milk_7d_litres, (SELECT COUNT(*)::int FROM public.bilona_batches) AS bilona_batches`).catch(() => ({ rows: [{ cattle: 0, milk_7d_litres: 0, bilona_batches: 0 }] })),
    db.query(`SELECT (SELECT COUNT(*)::int FROM public.blog_posts WHERE status='published') AS blogs_published, (SELECT COUNT(*)::int FROM public.blog_posts WHERE status='draft') AS blogs_draft, (SELECT COUNT(*)::int FROM public.social_drafts WHERE status='draft') AS social_drafts`).catch(() => ({ rows: [{ blogs_published: 0, blogs_draft: 0, social_drafts: 0 }] })),
    db.query(`SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending_bookings FROM public.bookings`).catch(() => ({ rows: [{ pending_bookings: 0 }] })),
    db.query(`SELECT COUNT(*) FILTER (WHERE status IN ('open','in_progress','waiting_customer'))::int AS open_tickets FROM public.support_tickets`).catch(() => ({ rows: [{ open_tickets: 0 }] })),
    db.query(`SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending_posts FROM public.community_posts`).catch(() => ({ rows: [{ pending_posts: 0 }] })),
  ]);
  return {
    captured_at: new Date().toISOString(),
    orders: orders.rows[0] || { total: 0, pending: 0, revenue_inr: 0 },
    stock: stock.rows[0] || { variants: 0, out_of_stock: 0, low_stock: 0, total_units: 0 },
    erp: erp.rows[0] || { cattle: 0, milk_7d_litres: 0, bilona_batches: 0 },
    content: content.rows[0] || { blogs_published: 0, blogs_draft: 0, social_drafts: 0 },
    pending_bookings: Number(bookings.rows[0]?.pending_bookings || 0),
    open_tickets: Number(support.rows[0]?.open_tickets || 0),
    pending_community: Number(community.rows[0]?.pending_posts || 0),
  };
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ultimate_ai_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  try {
    const [missionsRes, workerRes, runsRes, snapshot] = await Promise.all([
      db.query(
        `SELECT m.id::text, m.title, m.objective, m.status, m.risk_level, m.plan, m.missing_information,
                m.created_at, m.updated_at, m.completed_at,
                COALESCE((
                  SELECT jsonb_agg(
                    jsonb_build_object(
                      'id', s.id::text,
                      'step_order', s.step_order,
                      'title', s.title,
                      'description', s.description,
                      'agent_key', s.agent_key,
                      'status', s.status,
                      'risk_level', s.risk_level,
                      'requires_owner_approval', s.requires_owner_approval,
                      'execution_mode', s.execution_mode,
                      'evidence', s.evidence
                    ) ORDER BY s.step_order
                  )
                  FROM public.central_ai_mission_steps s
                  WHERE s.mission_id = m.id
                ), '[]'::jsonb) AS steps
           FROM public.central_ai_missions m
          WHERE m.owner_email = $1
          ORDER BY m.created_at DESC
          LIMIT 20`,
        [actor.email]
      ),
      db.query(
        "SELECT status, model_name, last_heartbeat_at FROM public.local_ai_workers WHERE worker_id = $1 LIMIT 1",
        [LOCAL_GEMMA_WORKER_ID]
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT id::text, tool_name, provider, status, prompt, output_json, citations_json, warnings_json, tokens_used, error_message, created_at
           FROM public.ai_tool_runs
          ORDER BY created_at DESC
          LIMIT 30`
      ).catch(() => ({ rows: [] })),
      captureLiveBusinessSnapshot(),
    ]);

    const workerRow = workerRes.rows[0] as { status?: string; model_name?: string; last_heartbeat_at?: string } | undefined;
    return NextResponse.json(
      {
        isOwner: actor.role === "owner",
        geminiConfigured: isGeminiConfigured(),
        localGemma: {
          status: deriveWorkerDisplayStatus(workerRow),
          modelName: workerRow?.model_name || "gemma4:e4b",
        },
        snapshot,
        missions: missionsRes.rows,
        runs: runsRes.rows,
      },
      { headers }
    );
  } catch (error) {
    console.error("Ultimate AI GET failed:", error);
    return NextResponse.json({ error: "Unable to load Ultimate AI workspace." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ultimate_ai_write", 25, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Only the account owner can launch Ultimate AI goals." }, { status: 403, headers });
  }

  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);

  if (action === "execute_goal") {
    const goal = clean(body?.goal, 4000);
    if (goal.length < 6) {
      return NextResponse.json({ error: "Describe your goal in at least 6 characters." }, { status: 400, headers });
    }
    const rawEngine = clean(body?.engine, 24);
    const engine: EngineMode =
      rawEngine === "auto" || rawEngine === "local_gemma" || rawEngine === "hybrid" || rawEngine === "cloud_gemini"
        ? rawEngine
        : "auto";

    const risk = classifyCentralRisk(goal);
    const missionPlan = planCentralAIMission(goal);
    const needsContent = wantsContentWork(goal);
    const allowModelUse = body?.allowModelUse === true;
    const contentIntent: ExecutorIntent = classifyExecutorIntent(goal);
    const title = goal.length > 96 ? `${goal.slice(0, 93)}...` : goal;

    // Step 1: Capture real live business snapshot immediately.
    const snapshot = await captureLiveBusinessSnapshot();
    const snapshotSummary = `Live snapshot: ${snapshot.orders.total} orders (${snapshot.orders.pending} pending, ₹${Number(snapshot.orders.revenue_inr || 0).toLocaleString("en-IN")} collected) · ${snapshot.stock.total_units} stock units (${snapshot.stock.out_of_stock} out, ${snapshot.stock.low_stock} low) · ${snapshot.erp.cattle} cattle, ${snapshot.erp.milk_7d_litres}L milk (7d) · ${snapshot.content.blogs_published} published blogs, ${snapshot.content.social_drafts} social drafts.`;

    // Step 2: Optionally run/queue real content + research executor work.
    let executorRunId: string | null = null;
    let executorStatus: "none" | "completed" | "queued" | "failed" = "none";
    let executorProvider = "self_mind";
    let executorSummary = "";
    let executorWarnings: string[] = [];
    if (needsContent && !allowModelUse) {
      executorSummary = "Content generation paused: explicit AI permission was not granted for this goal. No model or API call was made.";
      executorWarnings.push("No AI provider or local model was called because the owner did not enable per-goal AI permission.");
    }

    if (needsContent && allowModelUse) {
      const localEnabled = isLocalGemmaEnabled();
      const [localHealth, tokenUsage] = await Promise.all([
        checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
        getDailyTokenUsage().catch(() => ({ used: 0, cap: 100_000, remaining: 100_000 })),
      ]);
      const effectiveEngine: EngineMode = !localEnabled && engine === "local_gemma" ? "auto" : engine;
      const route = selectSmartProvider({
        mode: normalizeRouterMode(effectiveEngine === "hybrid" ? "auto" : effectiveEngine),
        localWorkerOnline: localEnabled && localHealth.online,
        localQueueDepth: localHealth.queueDepth,
        geminiConfigured: isGeminiConfigured(),
        usedTokens: tokenUsage.used,
        dailyCap: tokenUsage.cap,
        estimatedTokens: 6000,
      });
      const tryCloud = route.selected === "gemini";

      const reason = route.fallbackReason || "";
      if (route.budgetStatus === "degraded" || reason.includes("daily_budget_degraded")) {
        executorWarnings.push(`Daily AI token budget reached (${tokenUsage.used.toLocaleString("en-IN")} / ${tokenUsage.cap.toLocaleString("en-IN")}) — cloud generation paused.`);
      } else if (reason.includes("gemini_circuit_open")) {
        executorWarnings.push("Gemini circuit breaker is temporarily open after repeated failures — please retry in 2 minutes.");
      } else if (engine === "local_gemma" && !localHealth.online) {
        executorWarnings.push(
          localEnabled
            ? "Local Gemma is offline — the draft is queued for the local worker; no cloud fallback is used."
            : "Local Gemma is disabled in this deployment — routed automatically via Smart Router."
        );
      }

      if (tryCloud) {
        let geminiCallFailed = false;
        try {
          const research = await runGroundedWebResearch(goal);
          let totalTokens = research.tokensUsed;
          const warnings = [...research.warnings, ...checkBrandSafety(research.summary)];
          let blogRecord: Record<string, unknown> | null = null;
          const socialRecords: Array<Record<string, unknown>> = [];
          let communityDraft: { content: string } | null = null;

          let blogOut: Awaited<ReturnType<typeof generateBlogDraft>> | null = null;
          let socialOut: Awaited<ReturnType<typeof generateSocialPack>> | null = null;
          let commOut: Awaited<ReturnType<typeof generateCommunityPostDraft>> | null = null;

          if (contentIntent === "blog_post" || contentIntent === "mixed_campaign") {
            blogOut = await generateBlogDraft(goal, research.summary);
            totalTokens += blogOut.tokensUsed;
          }
          if (contentIntent === "social_pack" || contentIntent === "mixed_campaign") {
            socialOut = await generateSocialPack(goal, research.summary);
            totalTokens += socialOut.tokensUsed;
          }
          if (contentIntent === "community_post" || contentIntent === "mixed_campaign") {
            commOut = await generateCommunityPostDraft(goal, research.summary);
            totalTokens += commOut.tokensUsed;
          }
          recordProviderSuccess("gemini");

          // Persist generated drafts separately from provider circuit tracking so DB issues don't trip Gemini breaker.
          if (blogOut) {
            const slug = `${slugifyTitle(blogOut.draft.slug)}-${randomBytes(3).toString("hex")}`;
            const ins = await db.query(
              `INSERT INTO public.blog_posts(slug, title, excerpt, content_md, seo_title, seo_description, faq_json, sources_json, status, created_by)
               VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,'draft',$9)
               RETURNING id::text, slug, title, excerpt, status`,
              [slug, blogOut.draft.title, blogOut.draft.excerpt, blogOut.draft.content_md, blogOut.draft.seo_title, blogOut.draft.seo_description, JSON.stringify(blogOut.draft.faq), JSON.stringify(research.citations), actor.email]
            );
            blogRecord = ins.rows[0] as Record<string, unknown>;
            warnings.push(...checkBrandSafety(`${blogOut.draft.title} ${blogOut.draft.content_md}`));
          }
          if (socialOut) {
            for (const item of socialOut.items) {
              const ins = await db.query(
                `INSERT INTO public.social_drafts(platform, format, title, caption, hashtags, media_brief, status, created_by)
                 VALUES($1,$2,$3,$4,$5,$6,'draft',$7)
                 RETURNING id::text, platform, format, title, caption, hashtags, media_brief, status`,
                [item.platform, item.format, item.title, item.caption, item.hashtags, item.media_brief, actor.email]
              );
              socialRecords.push(ins.rows[0] as Record<string, unknown>);
              warnings.push(...checkBrandSafety(`${item.title} ${item.caption}`));
            }
          }
          if (commOut) {
            const safeContent = stripExternalUrls(commOut.draft.content).slice(0, 1500);
            communityDraft = { content: safeContent };
            warnings.push(...checkBrandSafety(safeContent));
          }

          const needsReview = Boolean(blogRecord || communityDraft);
          const runIns = await db.query(
            `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, output_json, citations_json, warnings_json, tokens_used, actor_email)
             VALUES($1,'gemini',$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10)
             RETURNING id::text`,
            [
              contentIntent,
              needsReview ? "approval" : "auto",
              needsReview ? "awaiting_approval" : "completed",
              goal,
              JSON.stringify({ source: "ultimate-ai", engine, allow_model_use: allowModelUse }),
              JSON.stringify({ intent: contentIntent, researchSummary: research.summary, blogDraft: blogRecord, socialDrafts: socialRecords, communityDraft, communityPostId: null }),
              JSON.stringify(research.citations),
              JSON.stringify([...new Set(warnings)]),
              Math.max(1, totalTokens),
              actor.email,
            ]
          );
          executorRunId = String(runIns.rows[0].id);
          executorStatus = "completed";
          executorProvider = "gemini";
          executorSummary = `Completed via Gemini (${totalTokens.toLocaleString("en-IN")} tokens): ${blogRecord ? "1 blog draft, " : ""}${socialRecords.length ? `${socialRecords.length} social drafts, ` : ""}${communityDraft ? "1 community draft, " : ""}research brief ready.`;
          executorWarnings = [...new Set(warnings)];
          void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
            surface: "ultimate_ai",
            providerRequested: engine,
            providerUsed: "gemini",
            fallbackReason: route.fallbackReason,
            cacheHit: false,
            tokensUsed: totalTokens,
          });
        } catch (err) {
          geminiCallFailed = true;
          const status = getGeminiProviderStatus(err);
          if (status !== null || (err instanceof Error && /gemini|quota|429|timeout|fetch/i.test(err.message))) {
            recordProviderFailure("gemini");
          }
          executorWarnings.push(
            status === 429
              ? localEnabled ? "Gemini quota reached (429) — handed off to Local Gemma queue." : "Gemini quota reached (429) — fell back to live Self-Mind snapshot."
              : localEnabled ? "Gemini unavailable — handed off to Local Gemma queue." : "Gemini unavailable — fell back to live Self-Mind snapshot."
          );
        }
        // Keep exact failure cause for telemetry when Gemini threw after routing selected it.
        if (geminiCallFailed && executorStatus === "none" && !localEnabled) {
          executorStatus = "failed";
          executorProvider = "self_mind";
          executorSummary = `Cloud generation failed (${executorWarnings[executorWarnings.length - 1] || "Gemini unavailable"}). Live business snapshot saved without publishing.`;
          void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
            surface: "ultimate_ai",
            providerRequested: engine,
            providerUsed: "self_mind",
            fallbackReason: "gemini_error",
            cacheHit: false,
            tokensUsed: 0,
          });
        }
      }

      // Queue Local Gemma ONLY when explicitly enabled; otherwise degrade cleanly to Self-Mind snapshot.
      if (executorStatus === "none" && !localEnabled) {
        executorStatus = "failed";
        executorProvider = "self_mind";
        executorSummary = `No cloud draft created (${executorWarnings[0] || "AI provider unavailable"}). Live business snapshot saved without spending tokens.`;
        void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
          surface: "ultimate_ai",
          providerRequested: engine,
          providerUsed: "self_mind",
          fallbackReason: route.fallbackReason || "gemini_unavailable",
          cacheHit: false,
          tokensUsed: 0,
        });
      }

      if (executorStatus === "none" && localEnabled) {
        let researchSummary = "";
        let researchCitations: Array<{ title: string; url: string }> = [];
        let researchTokens = 0;

        if (engine === "hybrid" && isGeminiConfigured() && route.budgetStatus !== "degraded" && !route.fallbackReason?.includes("gemini_circuit_open")) {
          try {
            const research = await runGroundedWebResearch(goal);
            researchSummary = research.summary;
            researchCitations = research.citations;
            researchTokens = research.tokensUsed;
            recordProviderSuccess("gemini");
            executorWarnings.push(...research.warnings, ...checkBrandSafety(research.summary));
          } catch {
            recordProviderFailure("gemini");
            executorWarnings.push("Hybrid web search unavailable — queued Local Gemma offline.");
          }
        }

        const providerUsed = researchSummary ? "hybrid_gemini_gemma" : "local_gemma";
        const runIns = await db.query(
          `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, output_json, citations_json, warnings_json, tokens_used, actor_email)
           VALUES($1,$2,'auto','queued',$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8,$9)
           RETURNING id::text`,
          [
            contentIntent,
            providerUsed,
            goal,
            JSON.stringify({ source: "ultimate-ai", engine, allow_model_use: allowModelUse }),
            JSON.stringify({ intent: contentIntent, researchSummary, blogDraft: null, socialDrafts: [], communityDraft: null, communityPostId: null }),
            JSON.stringify(researchCitations),
            JSON.stringify([...new Set(executorWarnings)]),
            researchTokens,
            actor.email,
          ]
        );
        executorRunId = String(runIns.rows[0].id);
        await db.query(
          `INSERT INTO public.local_ai_jobs(job_kind, run_id, mode, provider_used, prompt, context_text, citations_json, warnings_json, status, created_by)
           VALUES('executor', $1::uuid, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 'queued', $8)`,
          [executorRunId, contentIntent, providerUsed, goal, researchSummary, JSON.stringify(researchCitations), JSON.stringify([...new Set(executorWarnings)]), actor.email]
        );
        executorStatus = "queued";
        executorProvider = providerUsed;
        executorSummary = `Queued ${contentIntent.replaceAll("_", " ")} on ${providerUsed === "hybrid_gemini_gemma" ? "Hybrid (Search + Local Gemma)" : "Local Gemma (0 cloud tokens)"}.`;
      }
    }

    // Step 3: Persist Mission + Steps + auto-dispatch safe Specialist Agent Tasks.
    const specialistKeys = [
      ...new Set(
        missionPlan.steps
          .map((s) => s.agentKey)
          .filter((k) => LADO_AGENT_DEFINITIONS.some((d) => d.key === k))
      ),
    ].slice(0, 3);
    if (!specialistKeys.length) specialistKeys.push("central-manager");

    const client = await db.getClient();
    let missionId = "";
    try {
      await client.query("BEGIN");
      const hasHighRisk = risk === "high" || risk === "critical";
      const missionStatus =
        executorStatus === "queued"
          ? "in_progress"
          : specialistKeys.length > 0
            ? "in_progress"
            : hasHighRisk
              ? "needs_approval"
              : "completed";

      const mIns = await client.query(
        `INSERT INTO public.central_ai_missions(owner_email, title, objective, status, risk_level, plan, missing_information)
         VALUES($1, $2, $3, $4, $5, $6::jsonb, '[]'::jsonb)
         RETURNING id::text`,
        [
          actor.email,
          title,
          goal,
          missionStatus,
          risk,
          JSON.stringify({
            engine,
            content_intent: needsContent ? contentIntent : null,
            executor_run_id: executorRunId,
            executor_provider: executorProvider,
            warnings: executorWarnings,
            snapshot,
          }),
        ]
      );
      missionId = String(mIns.rows[0].id);

      let order = 1;
      // Step 1: Completed Live Snapshot
      await client.query(
        `INSERT INTO public.central_ai_mission_steps(mission_id, step_order, title, description, agent_key, status, risk_level, requires_owner_approval, execution_mode, evidence, depends_on)
         VALUES($1::uuid, $2, 'Gather live business & ERP snapshot', $3, 'central-manager', 'completed', 'low', FALSE, 'deterministic', $4::jsonb, '{}'::int[])`,
        [
          missionId,
          order++,
          "Real-time read across orders, inventory, herd/milk/Bilona ERP, content, stays, support, and community.",
          JSON.stringify([{ summary: snapshotSummary, completed_at: new Date().toISOString() }]),
        ]
      );

      // Step 2..N: Specialist agent tasks (safe read-only auto-dispatched immediately!)
      for (const agentKey of specialistKeys) {
        const def = LADO_AGENT_DEFINITIONS.find((d) => d.key === agentKey)!;
        const stepTitle = `${def.name}: analyze goal`;
        const stepIns = await client.query(
          `INSERT INTO public.central_ai_mission_steps(mission_id, step_order, title, description, agent_key, status, risk_level, requires_owner_approval, execution_mode, evidence, depends_on)
           VALUES($1::uuid, $2, $3, $4, $5, 'queued', 'low', FALSE, 'plan_only', '[]'::jsonb, ARRAY[1])
           RETURNING id::text`,
          [missionId, order++, stepTitle, goal, agentKey]
        );
        const stepId = String(stepIns.rows[0].id);
        await client.query(
          `INSERT INTO public.lado_agent_tasks(assigned_agent_key, title, instruction, status, requires_approval, requested_by, input)
           VALUES($1, $2, $3, 'queued', FALSE, $4, $5::jsonb)`,
          [
            agentKey,
            stepTitle,
            goal,
            actor.email,
            JSON.stringify({
              source: "central-ai-mission",
              execution_mode: "deterministic_draft_only",
              external_actions_enabled: false,
              mission_id: missionId,
              mission_step_id: stepId,
            }),
          ]
        );
      }

      // Optional Content / Research step
      if (needsContent) {
        await client.query(
          `INSERT INTO public.central_ai_mission_steps(mission_id, step_order, title, description, agent_key, status, risk_level, requires_owner_approval, execution_mode, evidence, depends_on)
           VALUES($1::uuid, $2, $3, $4, 'marketing-manager', $5, 'medium', FALSE, 'plan_only', $6::jsonb, ARRAY[1])`,
          [
            missionId,
            order++,
            `Generate ${contentIntent.replaceAll("_", " ")} (${!allowModelUse ? "waiting for explicit AI permission" : executorProvider === "gemini" ? "Gemini API" : executorProvider === "hybrid_gemini_gemma" ? "Hybrid Search + Gemma" : executorProvider === "self_mind" ? "Self-Mind fallback" : "Local Gemma"})`,
            allowModelUse
              ? executorStatus === "failed"
                ? "AI content generation did not complete. Review the warning below and retry once the provider is available."
                : "Prepares drafts inside Blog, Social Drafts, and Community Preview — ready for owner review before any publishing."
              : "Content generation is waiting for explicit per-goal AI permission. No model or API call was made.",
            !allowModelUse ? "needs_approval" : executorStatus === "completed" ? "completed" : executorStatus === "failed" ? "failed" : "queued",
            JSON.stringify([{ summary: executorSummary, run_id: executorRunId, at: new Date().toISOString() }]),
          ]
        );
      }

      // High-risk final confirmation step (never silently executed!)
      if (hasHighRisk) {
        await client.query(
          `INSERT INTO public.central_ai_mission_steps(mission_id, step_order, title, description, agent_key, status, risk_level, requires_owner_approval, execution_mode, evidence, depends_on)
           VALUES($1::uuid, $2, 'Owner confirmation for live/irreversible action', $3, 'central-manager', 'needs_approval', $4, TRUE, 'external_action', '[]'::jsonb, '{}'::int[])`,
          [
            missionId,
            order++,
            "All analysis and drafts are prepared automatically. Final actions affecting money, prices, live publishing, customer messages, or code wait for your 1-click sign-off.",
            risk,
          ]
        );
      }

      await client.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ULTIMATE_AI_GOAL_STARTED', 'central_ai_mission', $1, $2::jsonb)",
        [missionId, JSON.stringify({ engine, risk, specialists: specialistKeys, executorRunId, actor: actor.email })]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Ultimate AI goal persist failed:", err);
      return NextResponse.json({ error: "Unable to create goal execution plan." }, { status: 500, headers });
    } finally {
      client.release();
    }

    const workerDispatched = dispatchAgentWorker(req);
    return NextResponse.json(
      {
        ok: true,
        missionId,
        executorRunId,
        executorStatus,
        workerDispatched,
        message:
          needsContent && !allowModelUse
            ? "Goal launched. Live snapshot and deterministic specialist tasks are running. Content generation is paused until you explicitly authorize the selected AI engine; no model or API was called."
            : executorStatus === "queued"
              ? "Goal launched! Live snapshot done, specialist agents dispatched, and content draft queued for the selected engine."
              : executorStatus === "failed"
                ? `Goal launched with live snapshot and specialist tasks, but content drafting paused (${executorWarnings[0] || "AI provider unavailable"}).`
                : "Goal launched! Live snapshot done, drafts ready, and specialist agents are finishing now.",
      },
      { status: 201, headers }
    );
  }

  if (action === "cancel_goal") {
    const missionId = clean(body?.missionId, 40);
    if (!UUID_RE.test(missionId)) return NextResponse.json({ error: "Invalid goal ID." }, { status: 400, headers });
    const client = await db.getClient();
    try {
      await client.query("BEGIN");
      const missionRes = await client.query(
        "UPDATE public.central_ai_missions SET status = 'cancelled', updated_at = NOW() WHERE id = $1::uuid AND owner_email = $2 AND status NOT IN ('completed', 'failed', 'cancelled') RETURNING id::text",
        [missionId, actor.email]
      );
      if (!missionRes.rowCount) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Active goal not found or already finished." }, { status: 409, headers });
      }
      await client.query(
        "UPDATE public.central_ai_mission_steps SET status = 'cancelled', updated_at = NOW() WHERE mission_id = $1::uuid AND status IN ('planned','queued','needs_approval')",
        [missionId]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true }, { headers });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Ultimate AI cancel_goal failed:", err);
      return NextResponse.json({ error: "Unable to cancel this goal." }, { status: 500, headers });
    } finally {
      client.release();
    }
  }

  if (action === "run_worker_now") {
    const dispatched = dispatchAgentWorker(req);
    return NextResponse.json({ ok: true, dispatched, message: dispatched ? "Agent worker dispatched." : "CRON_SECRET unavailable." }, { headers });
  }

  return NextResponse.json({ error: "Unsupported Ultimate AI action." }, { status: 400, headers });
}
