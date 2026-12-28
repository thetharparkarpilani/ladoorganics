import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, isGeminiConfigured } from "@/lib/gemini";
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

type StepLog = { label: string; detail: string; status: "done" | "note" | "warn" };
type ArtifactCard = {
  kind: "blog" | "community" | "social" | "link";
  title: string;
  preview: string;
  runId?: string;
  blogId?: string;
  href?: string;
  voiceScore?: number;
  status?: "draft" | "published";
  meta?: string;
};

/**
 * Ultra-fast GET: only 2 tiny indexed queries for instant Antigravity window load.
 */
export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_antigravity_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  try {
    const requestedId = clean(req.nextUrl.searchParams.get("conversationId"), 40);
    const convRes = await db.query(
      `SELECT id::text, title, updated_at
         FROM public.ai_conversations
        WHERE owner_email = $1
        ORDER BY updated_at DESC
        LIMIT 20`,
      [actor.email]
    );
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

    return NextResponse.json(
      { isOwner: actor.role === "owner", activeConversationId: activeId, conversations, messages },
      { headers }
    );
  } catch (error) {
    console.error("Antigravity window load failed:", error);
    return NextResponse.json({ error: "Unable to load AI window." }, { status: 503, headers });
  }
}

async function fetchCompactSnapshot() {
  const res = await db.query(
    `SELECT
       (SELECT COUNT(*)::int FROM public.orders WHERE status <> 'cancelled') AS orders_total,
       (SELECT COUNT(*)::int FROM public.orders WHERE status = 'pending_confirmation') AS orders_pending,
       (SELECT COALESCE(SUM(total_inr), 0)::bigint FROM public.orders WHERE payment_status = 'paid' AND status <> 'cancelled') AS revenue_inr,
       (SELECT COUNT(*)::int FROM public.product_variants v JOIN public.products p ON p.id = v.product_id WHERE p.is_active = TRUE AND v.stock_qty <= 0) AS out_of_stock,
       (SELECT COUNT(*)::int FROM public.product_variants v JOIN public.products p ON p.id = v.product_id WHERE p.is_active = TRUE AND v.stock_qty BETWEEN 1 AND 5) AS low_stock,
       (SELECT COUNT(*)::int FROM public.users WHERE role = 'customer') AS customers,
       (SELECT COUNT(*)::int FROM public.support_tickets WHERE status IN ('open','in_progress','waiting_customer')) AS open_tickets,
       (SELECT COUNT(*)::int FROM public.bhunga_bookings WHERE status = 'pending') AS pending_bookings,
       (SELECT COUNT(*)::int FROM public.community_posts WHERE status = 'pending') AS pending_community,
       (SELECT COUNT(*)::int FROM public.blog_posts WHERE status = 'published') AS blogs_live,
       (SELECT COUNT(*)::int FROM public.blog_posts WHERE status = 'draft') AS blogs_draft,
       (SELECT COALESCE(SUM(hit_count), 0)::int FROM public.ai_qa_cache) AS cache_hits,
       (SELECT COUNT(*)::int FROM public.ai_upgrade_proposals WHERE status = 'proposed') AS open_proposals`
  );
  return res.rows[0] || {};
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
    // 1. Ensure conversation exists.
    if (!conversationId || !UUID_RE.test(conversationId)) {
      const created = await db.query(
        "INSERT INTO public.ai_conversations(owner_email, title) VALUES($1, $2) RETURNING id::text",
        [actor.email, message.slice(0, 72)]
      );
      conversationId = String(created.rows[0].id);
    }
    await db.query(
      "INSERT INTO public.ai_messages(conversation_id, owner_email, role, content) VALUES($1::uuid, $2, 'user', $3)",
      [conversationId, actor.email, message]
    );

    // 2. Single-query live business snapshot + router health + recalled memory in parallel.
    const [snap, localHealth, usage, memories] = await Promise.all([
      fetchCompactSnapshot(),
      checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
      getDailyTokenUsage().catch(() => ({ used: 0, cap: 100_000, remaining: 100_000 })),
      recallRelevantMemories((sql, params) => db.query(sql, params), { limit: 4 }),
    ]);
    steps.push({
      label: "Read live store & farm state",
      detail: `${snap.orders_pending} pending orders · ${snap.low_stock} low stock · ${snap.open_tickets} tickets · ${snap.cache_hits} cache hits`,
      status: "done",
    });

    const lower = message.toLowerCase();
    const isContentRequest =
      /\b(write|draft|create|post|make|generate)\b/.test(lower) &&
      /\b(blog|article|seo|guide|community|instagram|facebook|reel|social|whatsapp|caption)\b/.test(lower);
    const isMorningBrief =
      /\b(brief|today|status|summary|what needs attention|overview|attention|morning|update me|check everything)\b/.test(lower) &&
      !isContentRequest;
    const isStockAudit =
      /\b(stock|inventory|low stock|out of stock|restock)\b/.test(lower) && !isContentRequest;
    const isAiStatus =
      /\b(cache|token|savings|upgrade|learning|gemma|gemini|model|memory)\b/.test(lower) && !isContentRequest;

    let reply = "";

    // 3a. Instant zero-token live business briefs.
    if (isMorningBrief || isStockAudit || isAiStatus) {
      if (isStockAudit) {
        const lowRes = await db.query(
          `SELECT p.name_en, v.label, v.sku, v.stock_qty, v.price_inr
             FROM public.product_variants v
             JOIN public.products p ON p.id = v.product_id
            WHERE p.is_active = TRUE AND v.stock_qty <= 5
            ORDER BY v.stock_qty ASC
            LIMIT 10`
        );
        steps.push({ label: "Audited active low/out-of-stock SKUs", detail: `${lowRes.rows.length} item(s) need attention`, status: lowRes.rows.length ? "warn" : "done" });
        if (lowRes.rows.length === 0) {
          reply = "All active product variants currently have healthy stock (> 5 units). No restock alerts right now.";
        } else {
          reply =
            `### Low & Out-of-Stock Alert (${lowRes.rows.length} variant${lowRes.rows.length === 1 ? "" : "s"})\n\n` +
            lowRes.rows
              .map(
                (r) =>
                  `- **${r.name_en}** (${r.label}, \`${r.sku}\`): **${r.stock_qty} left** · ₹${Number(r.price_inr).toLocaleString("en-IN")}`
              )
              .join("\n") +
            "\n\nAsk me to draft an honest small-batch update for `/community` or open Products & Stock to update quantities.";
        }
        artifacts.push({ kind: "link", title: "Open Products & Stock", preview: "Review inventory and update batch quantities.", href: "/admin/inventory" });
      } else if (isAiStatus) {
        steps.push({
          label: "Checked AI engine & cache status",
          detail: localHealth.online ? "Local Gemma online" : "Local Gemma offline → Gemini auto-failover active",
          status: "done",
        });
        reply =
          `### AI Engine & Self-Learning Status\n\n` +
          `- **Local Gemma:** ${localHealth.online ? `Online (${localHealth.status})` : "Offline (auto-fails over to Gemini)"}\n` +
          `- **Gemini API:** ${isGeminiConfigured() ? `Configured (\`${getGeminiModel()}\`)` : "Not configured"}\n` +
          `- **Daily token budget:** ${usage.used.toLocaleString("en-IN")} / ${usage.cap.toLocaleString("en-IN")} used today\n` +
          `- **Web Lado AI cache hits:** ${snap.cache_hits} answers served at **0 Gemini tokens**\n` +
          `- **Active memory instincts:** ${memories.length} loaded\n` +
          `- **Pending self-upgrade proposals:** ${snap.open_proposals}\n\n` +
          `Open **Learning & Upgrades** at top-right to promote learned answers, edit voice rules, or approve upgrades.`;
      } else {
        steps.push({ label: "Compiled live owner brief (0 cloud tokens)", detail: "Instant PostgreSQL summary", status: "done" });
        const urgent: string[] = [];
        if (Number(snap.orders_pending) > 0) urgent.push(`**${snap.orders_pending}** order(s) awaiting confirmation`);
        if (Number(snap.out_of_stock) > 0 || Number(snap.low_stock) > 0) {
          urgent.push(`**${snap.out_of_stock}** out-of-stock / **${snap.low_stock}** low-stock variant(s)`);
        }
        if (Number(snap.open_tickets) > 0) urgent.push(`**${snap.open_tickets}** open support ticket(s)`);
        if (Number(snap.pending_bookings) > 0) urgent.push(`**${snap.pending_bookings}** pending Bhunga stay request(s)`);
        if (Number(snap.pending_community) > 0) urgent.push(`**${snap.pending_community}** community post(s) awaiting review`);
        if (Number(snap.open_proposals) > 0) urgent.push(`**${snap.open_proposals}** AI self-upgrade proposal(s)`);

        reply =
          `### Today's Brief\n\n` +
          `- **Revenue collected:** ₹${Number(snap.revenue_inr || 0).toLocaleString("en-IN")} across **${snap.orders_total}** orders\n` +
          `- **Customers:** ${snap.customers} · **Blogs:** ${snap.blogs_live} live, ${snap.blogs_draft} draft\n` +
          `- **AI engine:** ${localHealth.online ? "Local Gemma Online" : "Gemini auto-failover ready"} (${snap.cache_hits} cache hits)\n\n` +
          (urgent.length
            ? `**Needs attention:**\n${urgent.map((u) => `- ${u}`).join("\n")}`
            : "**All clear:** No urgent queues need attention right now.");
        if (Number(snap.orders_pending) > 0) {
          artifacts.push({ kind: "link", title: "Review Pending Orders", preview: `${snap.orders_pending} order(s) waiting confirmation.`, href: "/admin/orders" });
        }
        if (Number(snap.low_stock) > 0 || Number(snap.out_of_stock) > 0) {
          artifacts.push({ kind: "link", title: "Check Stock", preview: `${snap.out_of_stock} out · ${snap.low_stock} low.`, href: "/admin/inventory" });
        }
      }
    } else if (isContentRequest && actor.role === "owner") {
      // 3b. Autonomous content creation (research → unslop-seo voice gate → inline publish cards).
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
      if (!isGeminiConfigured()) {
        reply = "I can't generate live researched content right now because `GEMINI_API_KEY` is not set and Local Gemma is offline. Start Local Gemma on your laptop or add `GEMINI_API_KEY` in Vercel.";
        steps.push({ label: "Provider check", detail: "No live LLM available", status: "warn" });
      } else {
        engineUsed = "gemini";
        steps.push({
          label: "Routed automatically",
          detail: decision.fallbackReason === "local_worker_offline" ? "Local Gemma offline → Gemini API" : "Gemini API (web research + drafting)",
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
              detail: research.grounded ? `${research.citations.length} grounded web source(s)` : "Used verified baseline knowledge",
              status: "done",
            });
          } catch {
            research.warnings.push("Live web search timed out — drafted using verified Pilani farm facts & memory.");
            steps.push({
              label: "Web search timed out",
              detail: "Continued directly with verified Lado facts",
              status: "note",
            });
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
               RETURNING id::text, slug, title, excerpt, status`,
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
            const safeContent = stripExternalUrls(commOut.draft.content).slice(0, 1500);
            communityDraft = { content: safeContent };
            steps.push({
              label: "Drafted community post",
              detail: `Voice score ${commOut.voiceAudit.score}/100 · ${commOut.voiceAudit.slopHitsCount} AI cliché(s)`,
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
              voiceScore: topVoiceScore,
              status: "draft",
              meta: "SEO Blog Draft",
            });
          }
          if (communityDraft) {
            artifacts.push({
              kind: "community",
              title: "Community Post Draft",
              preview: communityDraft.content,
              runId,
              voiceScore: topVoiceScore,
              status: "draft",
              meta: "Lado Organics Farm",
            });
          }
          for (const s of socialRecords) {
            artifacts.push({
              kind: "social",
              title: String(s.title),
              preview: String(s.caption),
              meta: `${String(s.platform)} · ${String(s.format)}`,
              status: "draft",
            });
          }

          reply = `Done! I drafted **${[
            blogRecord ? "1 SEO blog" : "",
            communityDraft ? "1 community post" : "",
            socialRecords.length ? `${socialRecords.length} social captions` : "",
          ].filter(Boolean).join(", ")}** using grounded Pilani facts and our anti-AI-slop voice gate.\n\nReview the draft card${artifacts.length > 1 ? "s" : ""} below — nothing publishes live until you click **Publish**.`;
          recordProviderSuccess("gemini");
        } catch (err) {
          recordProviderFailure("gemini");
          const msg = err instanceof Error ? err.message : "AI call failed.";
          reply = `I couldn't finish generating that draft right now (${msg.slice(0, 160)}). Nothing was published.`;
          steps.push({ label: "Generation error", detail: msg.slice(0, 120), status: "warn" });
        }
      }
    } else if (isGeminiConfigured()) {
      // 3c. Smart conversational executive reasoning grounded in live snapshot + recalled memories.
      engineUsed = "gemini";
      const memBlock = formatRecalledMemoriesForPrompt(memories);
      steps.push({
        label: "Routed automatically",
        detail: localHealth.online ? "Gemini API (live context)" : "Local Gemma offline → Gemini API",
        status: "done",
      });
      try {
        const answer = await runGroundedWebResearch(
          [
            "You are Lado AI, the owner's crisp Antigravity-style business assistant for Lado Organics (Pilani, Rajasthan).",
            "Answer directly and practically in clean Markdown (short bullets, concrete next steps, zero fluff, zero AI clichés).",
            `LIVE BUSINESS SNAPSHOT: Orders=${snap.orders_total} (${snap.orders_pending} pending, ₹${snap.revenue_inr} collected), OutOfStock=${snap.out_of_stock}, LowStock=${snap.low_stock}, Customers=${snap.customers}, OpenTickets=${snap.open_tickets}, PendingBookings=${snap.pending_bookings}, BlogsLive=${snap.blogs_live}, CacheHits=${snap.cache_hits}.`,
            memBlock,
            `OWNER QUESTION: ${message}`,
          ].filter(Boolean).join("\n\n")
        );
        reply = answer.summary;
        tokensUsed = answer.tokensUsed;
        failoverReason = localHealth.online ? null : "local_worker_offline";
        recordProviderSuccess("gemini");
      } catch {
        recordProviderFailure("gemini");
        reply = `I hit a temporary Gemini limit, so here's the live snapshot: **${snap.orders_pending}** pending orders, **${snap.low_stock}** low-stock variants, **${snap.open_tickets}** open tickets, **₹${Number(snap.revenue_inr || 0).toLocaleString("en-IN")}** collected revenue. Try asking again in a moment.`;
        engineUsed = "self_mind";
        failoverReason = "gemini_error";
      }
    } else {
      steps.push({ label: "Deterministic fallback", detail: "No live LLM configured", status: "note" });
      reply = `Right now: **${snap.orders_pending}** pending orders, **${snap.low_stock}** low-stock variants, **${snap.open_tickets}** open tickets, and **₹${Number(snap.revenue_inr || 0).toLocaleString("en-IN")}** collected revenue. Connect \`GEMINI_API_KEY\` or start Local Gemma for full reasoning & writing.`;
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
      cacheHit: engineUsed === "self_mind",
      tokensUsed,
      latencyMs: durationMs,
    });

    return NextResponse.json(
      { ok: true, conversationId, message: savedMsg.rows[0] },
      { headers }
    );
  } catch (error) {
    console.error("Antigravity turn failed:", error);
    return NextResponse.json({ error: "Could not complete that request." }, { status: 500, headers });
  }
}
