import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, isGeminiConfigured } from "@/lib/gemini";
import { sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import {
  buildPendingArtifactCards,
  loadFullLiveContext,
  summarizePendingStrip,
  type ArtifactCard,
  type StepLog,
} from "@/lib/antigravity-context";
import {
  checkBrandSafety,
  classifyExecutorIntent,
  generateBlogDraft,
  generateCommunityPostDraft,
  generateExecutiveReply,
  generateSocialPack,
  getDailyTokenUsage,
  runGroundedWebResearch,
  slugifyTitle,
} from "@/lib/central-ai-tools";
import {
  checkLocalWorkerHealth,
  recordProviderFailure,
  recordProviderSuccess,
  selectSmartProvider,
} from "@/lib/ai-router";
import {
  formatRecalledMemoriesForPrompt,
  recallRelevantMemories,
  recordAiQualityTelemetry,
} from "@/lib/ai-learning-loop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Fast GET: loads active thread + REAL live pending-approval counts (no stale lies).
 */
export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_antigravity_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  try {
    const requestedId = clean(req.nextUrl.searchParams.get("conversationId"), 40);
    const [convRes, pendingRes] = await Promise.all([
      db.query(
        `SELECT id::text, title, updated_at
           FROM public.ai_conversations
          WHERE owner_email = $1
          ORDER BY updated_at DESC
          LIMIT 20`,
        [actor.email]
      ),
      db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM public.orders WHERE status = 'pending_confirmation') AS pending_orders,
           (SELECT COUNT(*)::int FROM public.ai_tool_runs WHERE status = 'awaiting_approval') AS awaiting_runs,
           (SELECT COUNT(*)::int FROM public.lado_agent_approvals WHERE status = 'pending' AND expires_at > NOW()) AS agent_approvals,
           (SELECT COUNT(*)::int FROM public.social_drafts WHERE status = 'draft') AS draft_social,
           (SELECT COUNT(*)::int FROM public.lado_agent_tasks WHERE status = 'queued') AS queued_tasks,
           (SELECT COUNT(*)::int FROM public.lado_agent_tasks WHERE status = 'failed') AS failed_tasks,
           (SELECT COUNT(*)::int FROM public.ai_upgrade_proposals WHERE status = 'proposed') AS open_proposals`
      ),
    ]);
    const conversations = convRes.rows;
    const activeId =
      requestedId && UUID_RE.test(requestedId) && conversations.some((c) => c.id === requestedId)
        ? requestedId
        : conversations[0]?.id
          ? String(conversations[0].id)
          : null;

    let messages: Array<Record<string, unknown>> = [];
    if (activeId) {
      const msgRes = await db.query(
        `SELECT id::text, role, content, metadata, created_at
           FROM public.ai_messages
          WHERE conversation_id = $1::uuid AND owner_email = $2
          ORDER BY created_at ASC
          LIMIT 60`,
        [activeId, actor.email]
      );
      messages = msgRes.rows;
    }

    const p = pendingRes.rows[0] || {};
    return NextResponse.json(
      {
        isOwner: actor.role === "owner",
        activeConversationId: activeId,
        conversations,
        messages,
        pendingStrip: {
          pendingOrders: Number(p.pending_orders || 0),
          awaitingApprovals: Number(p.awaiting_runs || 0) + Number(p.agent_approvals || 0),
          draftSocial: Number(p.draft_social || 0),
          queuedTasks: Number(p.queued_tasks || 0),
          failedTasks: Number(p.failed_tasks || 0),
          openProposals: Number(p.open_proposals || 0),
        },
      },
      { headers }
    );
  } catch (error) {
    console.error("Antigravity window load failed:", error);
    return NextResponse.json({ error: "Unable to load AI window." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_antigravity_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  const body = await req.json().catch(() => null);
  const message = clean(body?.message, 4000);
  if (message.length < 2) {
    return NextResponse.json({ error: "Enter a message or task." }, { status: 400, headers });
  }

  const startedAt = Date.now();
  const steps: StepLog[] = [];
  const artifacts: ArtifactCard[] = [];
  let conversationId = clean(body?.conversationId, 40);
  let engineUsed = "self_mind";
  let failoverReason: string | null = null;
  let tokensUsed = 0;

  try {
    if (!conversationId || !UUID_RE.test(conversationId)) {
      const created = await db.query(
        "INSERT INTO public.ai_conversations(owner_email, title) VALUES($1, $2) RETURNING id::text",
        [actor.email, message.slice(0, 72)]
      );
      conversationId = String(created.rows[0].id);
    }

    // Load prior history BEFORE inserting current message so Gemini gets true multi-turn context.
    const [historyRes, ctx, localHealth, usage, memories] = await Promise.all([
      db.query(
        `SELECT role, content
           FROM public.ai_messages
          WHERE conversation_id = $1::uuid AND owner_email = $2
          ORDER BY created_at DESC
          LIMIT 8`,
        [conversationId, actor.email]
      ),
      loadFullLiveContext(),
      checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
      getDailyTokenUsage().catch(() => ({ used: 0, cap: 100_000, remaining: 100_000 })),
      recallRelevantMemories((sql, params) => db.query(sql, params), { limit: 5 }),
    ]);
    const recentHistory = historyRes.rows.reverse().map((r) => ({ role: String(r.role), content: String(r.content) }));

    await db.query(
      "INSERT INTO public.ai_messages(conversation_id, owner_email, role, content) VALUES($1::uuid, $2, 'user', $3)",
      [conversationId, actor.email, message]
    );

    const pending = summarizePendingStrip(ctx);
    steps.push({
      label: "Loaded full live database truth",
      detail: `${pending.awaitingApprovals} approval(s) · ${pending.pendingOrders} pending orders · ${ctx.blogs.length} blog(s) · ${pending.queuedTasks} queued / ${pending.failedTasks} failed tasks`,
      status: pending.awaitingApprovals > 0 || pending.failedTasks > 0 ? "warn" : "done",
    });

    const lower = message.toLowerCase();

    // Careful intent detection: never mistake "approval pending for blog post" for "create a new blog"!
    const mentionsExistingOrApproval =
      /\b(approval|approve|pending|intervention|waiting|already|which|show me|list|see|status|where|check|queued|failed|need me|needs my|missing|why)\b/.test(lower);
    const asksCreateNewContent =
      /^(?:please\s+|can you\s+|could you\s+)?(?:write|draft|create|generate|compose|prepare|make)\b/.test(lower) &&
      /\b(blog|article|seo|guide|community|instagram|facebook|reel|social|whatsapp|caption)\b/.test(lower) &&
      !/\b(approval|approve|already written|which blog|pending)\b/.test(lower);

    const asksApprovalsOrBrief =
      /\b(approval|approve|pending|intervention|attention|brief|today|status|summary|queued|failed|needs my|need my|what'?s left|agents? required)\b/.test(lower) &&
      !asksCreateNewContent;
    const asksBlogs =
      /\b(blog|blogs|article|articles)\b/.test(lower) && !asksCreateNewContent;
    const asksOrders =
      /\b(order|orders|payment|revenue|cod|upi)\b/.test(lower) && !asksCreateNewContent;
    const asksStock =
      /\b(stock|inventory|product|products|variant|sku|price|prices|low stock|out of stock|restock)\b/.test(lower) && !asksCreateNewContent;
    const asksSocial =
      /\b(social|instagram|facebook|whatsapp|reel|caption)\b/.test(lower) && !asksCreateNewContent;
    const asksAiStatus =
      /\b(cache|token|savings|gemma|gemini|memory|self.?upgrade|proposal)\b/.test(lower) && !asksCreateNewContent;

    let reply = "";

    // 1. ZERO-HALLUCINATION live deterministic handlers (exact real DB rows, 0 Gemini tokens!)
    if (asksBlogs && !asksApprovalsOrBrief) {
      steps.push({ label: "Read real blog_posts rows", detail: `${ctx.blogs.length} total blog(s)`, status: "done" });
      const live = ctx.blogs.filter((b) => b.status === "published");
      const drafts = ctx.blogs.filter((b) => b.status === "draft");
      const lines: string[] = ["### Real Blogs in Your Database\n"];
      lines.push(`**Published live (${live.length}):**`);
      if (live.length === 0) lines.push("- None published yet.");
      for (const b of live) lines.push(`- **${b.title}** — \`/blog/${b.slug}\``);
      lines.push(`\n**Drafts awaiting approval (${drafts.length}):**`);
      if (drafts.length === 0) lines.push("- No drafts waiting.");
      for (const b of drafts) lines.push(`- **${b.title}** — status: \`draft\``);
      reply = lines.join("\n");

      for (const b of live.slice(0, 3)) {
        artifacts.push({ kind: "link", title: b.title, preview: b.excerpt || "Published live on ladoorganics.in", href: `/blog/${b.slug}`, meta: "Live Blog" });
      }
      artifacts.push({ kind: "link", title: "Open Blogs & SEO Studio", preview: "Read, edit, optimize Google SEO words, and insert ladoorganics.in links.", href: "/admin/blogs", meta: "Editor" });
      artifacts.push(...buildPendingArtifactCards(ctx).filter((c) => c.kind === "blog"));
    } else if (asksApprovalsOrBrief) {
      steps.push({ label: "Checked all approval & work queues", detail: `${pending.awaitingApprovals} approval(s), ${pending.queuedRuns} stale run(s)`, status: "done" });
      const sections: string[] = ["### What Needs Your Attention Right Now\n"];

      // Approvals
      const execCards = buildPendingArtifactCards(ctx);
      sections.push(`**1. Pending AI & Content Approvals (${pending.awaitingApprovals}):**`);
      const awaitingOnly = execCards.filter((c) => c.kind === "blog" || c.kind === "community");
      if (awaitingOnly.length === 0 && ctx.agentApprovals.length === 0) {
        sections.push("- None awaiting approval.");
      } else {
        for (const c of awaitingOnly) sections.push(`- **${c.kind.toUpperCase()} DRAFT:** ${c.title} *(use the Publish card below)*`);
        for (const a of ctx.agentApprovals) sections.push(`- **Agent Approval (${a.assigned_agent_key}):** ${a.title} [risk: ${a.risk_level}]`);
      }

      // Stale queued Local Gemma runs
      const staleRuns = ctx.pendingExecutorRuns.filter((r) => r.status === "queued");
      if (staleRuns.length > 0) {
        sections.push(`\n**2. Stale Queued Offline Runs (${staleRuns.length}):**`);
        for (const r of staleRuns) sections.push(`- \`${r.tool_name}\` (${r.provider}): "${r.prompt}"`);
      }

      // Agent tasks queued / failed
      if (ctx.agentTasksAttention.length > 0) {
        sections.push(`\n**3. Agent Queue (${pending.queuedTasks} queued · ${pending.failedTasks} failed):**`);
        for (const t of ctx.agentTasksAttention.slice(0, 6)) {
          sections.push(`- [${t.status}] **${t.assigned_agent_key}** — ${t.title}${t.last_error ? ` (${t.last_error})` : ""}`);
        }
      }

      // Orders
      sections.push(`\n**4. Pending Orders (${ctx.pendingOrders.length}):**`);
      if (ctx.pendingOrders.length === 0) {
        sections.push("- No pending orders.");
      } else {
        for (const o of ctx.pendingOrders.slice(0, 8)) {
          sections.push(`- \`${o.order_number}\` — **₹${o.total_inr.toLocaleString("en-IN")}** (${o.payment_method}, ${o.payment_status})`);
        }
      }

      // Social, stays, tickets, proposals
      sections.push(`\n**5. Other Queues:**`);
      sections.push(`- **Social drafts:** ${ctx.socialDrafts.length} · **Community pending:** ${ctx.counts.pendingCommunity} · **Support tickets:** ${ctx.counts.openTickets}`);
      sections.push(`- **Bhunga stay requests:** ${ctx.counts.pendingBookings} · **Gau Seva pending:** ${ctx.counts.pendingSponsorships} · **AI Upgrade proposals:** ${ctx.counts.openProposals}`);
      sections.push(`- **Collected revenue:** ₹${ctx.revenueInr.toLocaleString("en-IN")} (${ctx.ordersTotal} non-cancelled orders)`);

      reply = sections.join("\n");
      artifacts.push(...execCards);
      if (ctx.pendingOrders.length > 0) {
        artifacts.push({ kind: "link", title: "Open Pending Orders", preview: `${ctx.pendingOrders.length} order(s) waiting confirmation.`, href: "/admin/orders", meta: "Orders" });
      }
      if (ctx.agentTasksAttention.length > 0) {
        artifacts.push({ kind: "link", title: "Open Agents (16)", preview: `${pending.queuedTasks} queued · ${pending.failedTasks} failed tasks.`, href: "/admin/agents", meta: "Agents" });
      }
    } else if (asksOrders) {
      steps.push({ label: "Read real orders rows", detail: `${ctx.ordersTotal} total · ${ctx.pendingOrders.length} pending`, status: "done" });
      reply =
        `### Orders & Payments (Live)\n\n` +
        `- **Non-cancelled orders:** ${ctx.ordersTotal} · **Collected revenue:** ₹${ctx.revenueInr.toLocaleString("en-IN")}\n` +
        `- **Pending confirmation (${ctx.pendingOrders.length}):**\n` +
        (ctx.pendingOrders.length
          ? ctx.pendingOrders.map((o) => `  - \`${o.order_number}\` — **₹${o.total_inr.toLocaleString("en-IN")}** (${o.payment_method})`).join("\n")
          : "  - None.");
      artifacts.push({ kind: "link", title: "Manage Orders", preview: "Confirm, pack, and update payment status.", href: "/admin/orders" });
    } else if (asksStock) {
      steps.push({ label: "Read real product_variants rows", detail: `${ctx.variants.length} active variant(s)`, status: "done" });
      reply =
        `### Live Products & Stock\n\n` +
        ctx.variants
          .map((v) => `- **${v.name_en}** (${v.label}, \`${v.sku}\`): **${v.stock_qty} in stock** · ₹${v.price_inr.toLocaleString("en-IN")}`)
          .join("\n");
      artifacts.push({ kind: "link", title: "Open Products & Stock", preview: "Update variant prices and stock levels.", href: "/admin/inventory" });
    } else if (asksSocial) {
      steps.push({ label: "Read real social_drafts rows", detail: `${ctx.socialDrafts.length} draft(s)`, status: "done" });
      reply = ctx.socialDrafts.length
        ? `### Social Media Drafts (${ctx.socialDrafts.length})\n\n` +
          ctx.socialDrafts.map((s) => `- **${s.platform} · ${s.format}:** ${s.title}`).join("\n")
        : "No social drafts are saved right now. Ask me to write a social pack whenever you're ready.";
      for (const s of ctx.socialDrafts.slice(0, 3)) {
        artifacts.push({ kind: "social", title: s.title, preview: s.caption, meta: `${s.platform} · ${s.format}`, status: "draft" });
      }
    } else if (asksAiStatus) {
      steps.push({ label: "Checked AI engine & cache metrics", detail: localHealth.online ? "Local Gemma online" : "Local Gemma offline → Gemini ready", status: "done" });
      reply =
        `### AI & Learning Status\n\n` +
        `- **Local Gemma:** ${localHealth.online ? `Online (${localHealth.status})` : "Offline (auto-failover to Gemini)"}\n` +
        `- **Gemini API:** ${isGeminiConfigured() ? `Ready (\`${getGeminiModel()}\` → fallback chain)` : "Missing `GEMINI_API_KEY`"}\n` +
        `- **Daily budget:** ${usage.used.toLocaleString("en-IN")} / ${usage.cap.toLocaleString("en-IN")} tokens used\n` +
        `- **Web Lado AI cache hits:** ${ctx.counts.cacheHits} answers served at **0 Gemini tokens**\n` +
        `- **Active memories:** ${memories.length} · **Upgrade proposals:** ${ctx.counts.openProposals}\n` +
        `- **Pending executor approvals:** ${pending.awaitingApprovals} · **Stale queued runs:** ${pending.queuedRuns}`;
    } else if (asksCreateNewContent && actor.role === "owner") {
      // 2. Content drafting with multi-model fallback & non-fatal research
      const intent = classifyExecutorIntent(message);
      const decision = selectSmartProvider({
        mode: "auto",
        localWorkerOnline: localHealth.online,
        localQueueDepth: localHealth.queueDepth,
        geminiConfigured: isGeminiConfigured(),
        usedTokens: usage.used,
        dailyCap: usage.cap,
        estimatedTokens: 4500,
      });
      failoverReason = decision.fallbackReason;
      const dReason = decision.fallbackReason || "";
      if (decision.selected === "local_gemma") {
        engineUsed = "self_mind";
        reply = "Local Gemma is online right now. Launch this draft from **Ultimate AI** to run it directly on your local worker with 0 cloud tokens.";
        steps.push({ label: "Local Gemma available", detail: "Direct local worker route", status: "note" });
      } else if (decision.selected !== "gemini") {
        reply =
          decision.budgetStatus === "degraded" || dReason.includes("daily_budget_degraded")
            ? `Daily AI token budget reached (**${usage.used.toLocaleString("en-IN")} / ${usage.cap.toLocaleString("en-IN")}** tokens). I skipped cloud generation to protect your budget.`
            : dReason.includes("gemini_circuit_open")
              ? "Gemini is temporarily paused after repeated errors (circuit breaker open). Please retry in ~2 minutes."
              : "I can't generate new drafts because `GEMINI_API_KEY` is not set and Local Gemma is offline.";
        steps.push({ label: "Provider guard", detail: dReason || "No live model available", status: "warn" });
      } else {
        engineUsed = "gemini";
        steps.push({
          label: "Routed automatically",
          detail: decision.fallbackReason === "local_worker_offline" ? "Local Gemma offline → Gemini fallback chain" : "Gemini fallback chain",
          status: "done",
        });
        try {
          let research = {
            summary: "",
            citations: [] as Array<{ title: string; url: string }>,
            tokensUsed: 0,
            grounded: false,
            warnings: [] as string[],
          };
          try {
            research = await runGroundedWebResearch(message);
            tokensUsed += research.tokensUsed;
            steps.push({
              label: "Researched topic",
              detail: research.grounded ? `${research.citations.length} web source(s)` : "Verified baseline facts",
              status: "done",
            });
          } catch {
            research.warnings.push("Web search unavailable — drafted directly from verified Pilani farm facts.");
            steps.push({ label: "Web search unavailable", detail: "Continued with verified Pilani facts", status: "note" });
          }

          const warnings = [...research.warnings, ...checkBrandSafety(research.summary)];
          let blogRecord: Record<string, unknown> | null = null;
          let communityDraft: { content: string } | null = null;
          const socialRecords: Array<Record<string, unknown>> = [];
          let topVoiceScore: number | undefined;

          if (intent === "blog_post" || intent === "mixed_campaign") {
            const blogOut = await generateBlogDraft(message, research.summary);
            tokensUsed += blogOut.tokensUsed;
            topVoiceScore = blogOut.voiceAudit.score;
            const slug = `${slugifyTitle(blogOut.draft.slug)}-${randomBytes(3).toString("hex")}`;
            const ins = await db.query(
              `INSERT INTO public.blog_posts(slug, title, excerpt, content_md, seo_title, seo_description, faq_json, sources_json, status, created_by)
               VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,'draft',$9)
               RETURNING id::text, slug, title, excerpt, content_md, seo_title, seo_description, faq_json, author_name, status`,
              [slug, blogOut.draft.title, blogOut.draft.excerpt, blogOut.draft.content_md, blogOut.draft.seo_title, blogOut.draft.seo_description, JSON.stringify(blogOut.draft.faq), JSON.stringify(research.citations), actor.email]
            );
            blogRecord = ins.rows[0];
            steps.push({
              label: "Drafted human-voiced blog",
              detail: `Voice score ${blogOut.voiceAudit.score}/100 · ${blogOut.voiceAudit.slopHitsCount} AI cliché(s)`,
              status: blogOut.voiceAudit.passed ? "done" : "note",
            });
          }
          if (intent === "social_pack" || intent === "mixed_campaign") {
            const socialOut = await generateSocialPack(message, research.summary);
            tokensUsed += socialOut.tokensUsed;
            for (const item of socialOut.items) {
              const ins = await db.query(
                `INSERT INTO public.social_drafts(platform, format, title, caption, hashtags, media_brief, status, created_by)
                 VALUES($1,$2,$3,$4,$5,$6,'draft',$7)
                 RETURNING id::text, platform, format, title, caption, status`,
                [item.platform, item.format, item.title, item.caption, item.hashtags, item.media_brief, actor.email]
              );
              socialRecords.push(ins.rows[0]);
            }
            steps.push({ label: "Drafted social pack", detail: `${socialRecords.length} caption(s) saved`, status: "done" });
          }
          if (intent === "community_post" || intent === "mixed_campaign") {
            const commOut = await generateCommunityPostDraft(message, research.summary);
            tokensUsed += commOut.tokensUsed;
            topVoiceScore = topVoiceScore ?? commOut.voiceAudit.score;
            const safeContent = sanitizeKeepLadoLinks(commOut.draft.content).slice(0, 1500);
            communityDraft = { content: safeContent };
            steps.push({
              label: "Drafted community post",
              detail: `Voice score ${commOut.voiceAudit.score}/100`,
              status: commOut.voiceAudit.passed ? "done" : "note",
            });
          }

          const needsApproval = Boolean(blogRecord || communityDraft);
          const runIns = await db.query(
            `INSERT INTO public.ai_tool_runs(tool_name, provider, tier, status, prompt, input_json, output_json, citations_json, warnings_json, tokens_used, actor_email)
             VALUES($1,'gemini',$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10)
             RETURNING id::text`,
            [
              intent,
              needsApproval ? "approval" : "auto",
              needsApproval ? "awaiting_approval" : "completed",
              message,
              JSON.stringify({ source: "antigravity" }),
              JSON.stringify({ intent, researchSummary: research.summary, blogDraft: blogRecord, socialDrafts: socialRecords, communityDraft, communityPostId: null }),
              JSON.stringify(research.citations),
              JSON.stringify([...new Set(warnings)]),
              Math.max(1, tokensUsed),
              actor.email,
            ]
          );
          const runId = String(runIns.rows[0].id);

          if (blogRecord) {
            artifacts.push({
              kind: "blog",
              title: String(blogRecord.title),
              preview: String(blogRecord.excerpt || ""),
              runId,
              blogId: String(blogRecord.id),
              slug: String(blogRecord.slug || ""),
              authorName: String(blogRecord.author_name || "Lado Organics Farm"),
              contentMd: String(blogRecord.content_md || ""),
              seoTitle: String(blogRecord.seo_title || ""),
              seoDescription: String(blogRecord.seo_description || ""),
              faqs: Array.isArray(blogRecord.faq_json) ? (blogRecord.faq_json as Array<{ q: string; a: string }>) : [],
              voiceScore: topVoiceScore,
              status: "draft",
              meta: "Awaiting your approval",
            });
          }
          if (communityDraft) {
            artifacts.push({
              kind: "community",
              title: "Community Post Draft",
              preview: communityDraft.content,
              runId,
              authorName: "Lado Organics Farm",
              voiceScore: topVoiceScore,
              status: "draft",
              meta: "Awaiting your approval",
            });
          }
          for (const s of socialRecords) {
            artifacts.push({ kind: "social", title: String(s.title), preview: String(s.caption), meta: `${String(s.platform)} · ${String(s.format)}`, status: "draft" });
          }

          reply = `Draft ready (${[
            blogRecord ? "1 SEO blog" : "",
            communityDraft ? "1 community post" : "",
            socialRecords.length ? `${socialRecords.length} social captions` : "",
          ].filter(Boolean).join(", ")}). Review below and click **Publish** when you approve.`;
          recordProviderSuccess("gemini");
        } catch (err) {
          recordProviderFailure("gemini");
          const msg = err instanceof Error ? err.message : "AI service busy.";
          reply = `Gemini models are temporarily busy right now. Nothing was published or lost — try again in a minute.\n\n*(Error: ${msg.slice(0, 140)})*`;
          steps.push({ label: "All fallback models busy", detail: msg.slice(0, 120), status: "warn" });
        }
      }
    } else if (isGeminiConfigured()) {
      // 3. Zero-hallucination conversational reasoning guarded by token budget & circuit breaker!
      const convDecision = selectSmartProvider({
        mode: "auto",
        localWorkerOnline: localHealth.online,
        localQueueDepth: localHealth.queueDepth,
        geminiConfigured: true,
        usedTokens: usage.used,
        dailyCap: usage.cap,
        estimatedTokens: 2500,
      });
      if (convDecision.selected !== "gemini") {
        engineUsed = "self_mind";
        failoverReason = convDecision.fallbackReason;
        const cReason = convDecision.fallbackReason || "";
        const heading =
          convDecision.selected === "local_gemma"
            ? "Local Gemma is online (cloud call skipped). Exact live pending status:"
            : convDecision.budgetStatus === "degraded" || cReason.includes("daily_budget_degraded")
              ? `Daily AI token budget reached (**${usage.used.toLocaleString("en-IN")} / ${usage.cap.toLocaleString("en-IN")}**). Exact live pending status:`
              : cReason.includes("gemini_circuit_open")
                ? "Gemini circuit breaker is temporarily open (~2 min cooldown). Exact live pending status:"
                : `Cloud AI paused (**${cReason || "provider guard"}**). Exact live pending status:`;
        reply =
          `${heading}\n\n` +
          `- **Pending approvals:** ${pending.awaitingApprovals} (${pending.draftBlogs} draft blog)\n` +
          `- **Pending orders:** ${pending.pendingOrders} · **Social drafts:** ${pending.draftSocial}\n` +
          `- **Agent queue:** ${pending.queuedTasks} queued · ${pending.failedTasks} failed`;
        steps.push({ label: "Provider guard", detail: cReason || "Served from live DB", status: "warn" });
        artifacts.push(...buildPendingArtifactCards(ctx));
      } else {
      engineUsed = "gemini";
      const memBlock = formatRecalledMemoriesForPrompt(memories);
      const compactTruth = JSON.stringify({
        blogs: ctx.blogs.map((b) => ({ title: b.title, url: `/blog/${b.slug}`, status: b.status })),
        pendingExecutorApprovals: buildPendingArtifactCards(ctx).map((c) => ({ kind: c.kind, title: c.title, meta: c.meta })),
        agentApprovals: ctx.agentApprovals,
        agentTasksAttention: ctx.agentTasksAttention,
        pendingOrders: ctx.pendingOrders,
        revenueInr: ctx.revenueInr,
        ordersTotal: ctx.ordersTotal,
        products: ctx.variants,
        socialDrafts: ctx.socialDrafts.map((s) => ({ platform: s.platform, format: s.format, title: s.title })),
        counts: ctx.counts,
      });
      steps.push({
        label: "Reasoned on full live DB truth",
        detail: `${recentHistory.length} prior turns · ${ctx.blogs.length} blogs · ${pending.awaitingApprovals} approvals`,
        status: "done",
      });
      try {
        const res = await generateExecutiveReply({
          prompt: message,
          history: recentHistory,
          liveContextJson: compactTruth,
          memoryContext: memBlock,
        });
        reply = res.text;
        tokensUsed = res.tokensUsed;
        failoverReason = localHealth.online ? null : "local_worker_offline";
        recordProviderSuccess("gemini");
        if (mentionsExistingOrApproval) {
          artifacts.push(...buildPendingArtifactCards(ctx));
        }
      } catch (err) {
        recordProviderFailure("gemini");
        const msg = err instanceof Error ? err.message : "temporary error";
        reply =
          `Gemini is temporarily busy (${msg.slice(0, 90)}), so here are your exact live pending counts:\n\n` +
          `- **Pending approvals:** ${pending.awaitingApprovals} (${pending.draftBlogs} draft blog)\n` +
          `- **Pending orders:** ${pending.pendingOrders} · **Social drafts:** ${pending.draftSocial}\n` +
          `- **Agent queue:** ${pending.queuedTasks} queued · ${pending.failedTasks} failed`;
        engineUsed = "self_mind";
        failoverReason = "gemini_error";
        artifacts.push(...buildPendingArtifactCards(ctx));
      }
      }
    } else {
      reply =
        `Live status:\n- **Pending approvals:** ${pending.awaitingApprovals}\n- **Pending orders:** ${pending.pendingOrders}\n- **Blogs:** ${ctx.blogs.filter((b) => b.status === "published").length} live, ${pending.draftBlogs} draft\n- **Social drafts:** ${pending.draftSocial}`;
      artifacts.push(...buildPendingArtifactCards(ctx));
    }

    const durationMs = Date.now() - startedAt;
    const metadata = { steps, artifacts, engineUsed, failoverReason, tokensUsed, durationMs };
    const savedMsg = await db.query(
      `INSERT INTO public.ai_messages(conversation_id, owner_email, role, content, metadata)
       VALUES($1::uuid, $2, 'assistant', $3, $4::jsonb)
       RETURNING id::text, role, content, metadata, created_at`,
      [conversationId, actor.email, reply.slice(0, 11800), JSON.stringify(metadata)]
    );
    await db.query("UPDATE public.ai_conversations SET updated_at = NOW() WHERE id = $1::uuid", [conversationId]);

    void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
      surface: "ultimate_ai",
      providerRequested: "auto",
      providerUsed: engineUsed,
      fallbackReason: failoverReason,
      cacheHit: false,
      tokensUsed,
      latencyMs: durationMs,
    });

    return NextResponse.json(
      { ok: true, conversationId, message: savedMsg.rows[0], pendingStrip: pending },
      { headers }
    );
  } catch (error) {
    console.error("Antigravity turn failed:", error);
    return NextResponse.json({ error: "Could not complete that request." }, { status: 500, headers });
  }
}
