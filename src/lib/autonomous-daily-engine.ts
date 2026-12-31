/**
 * Server-side Daily Autonomous Orchestrator for Lado Organics Admin AI.
 *
 * Responsibilities:
 * 1. Central AI daily skill creation & version evolution (`public.lado_agent_skills`).
 * 2. Daily High-SEO Blog + Community Post + Social Pack pipeline — ALL drafts ONLY.
 * 3. Instant 3-tier execution with ZERO waiting for offline Local Gemma:
 *    Local Gemma (only if online & idle) -> Gemini API (with grounded search + fallback)
 *    -> Deterministic Personal Intelligence (`self_mind`) grounded in live Supabase rows.
 * 4. Strict owner gate: NEVER auto-publishes, NEVER reactivates archived skills,
 *    respects paused agents, fails closed on token-budget errors, and reserves budget
 *    under advisory lock before calling Gemini.
 */
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { isGeminiConfigured } from "@/lib/gemini";
import {
  checkLocalWorkerHealth,
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
} from "@/lib/ai-router";
import {
  checkBrandSafety,
  estimatedCeilingForIntent,
  generateBlogDraft,
  generateCommunityPostDraft,
  generateSocialPack,
  getDailyTokenUsage,
  runGroundedWebResearch,
  slugifyTitle,
} from "@/lib/central-ai-tools";
import { recordAiQualityTelemetry } from "@/lib/ai-learning-loop";
import { LADO_SEO_KEYWORDS, auditSeoAndLinks, sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import {
  buildDailySkillBlueprints,
  buildPersonalIntelligenceBlogDraft,
  buildPersonalIntelligenceCommunityDraft,
  buildPersonalIntelligenceSocialPack,
  getIstDateKey,
  pickDailyContentTopic,
  resolveAutonomousProvider,
  type AutonomousTier,
  type VerifiedProductFact,
} from "@/lib/autonomous-daily-helpers";

function isMissingSkillsTable(err: unknown): boolean {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
  return code === "42P01";
}

function isUniqueViolation(err: unknown): boolean {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
  return code === "23505";
}

export type ActiveAgentSkill = {
  id: string;
  agent_key: string;
  skill_key: string;
  title: string;
  content_md: string;
  checklist_json: string[];
  seo_keywords_json: string[];
  version: number;
  source_provider: string;
  usage_count: number;
  last_evolved_at: string;
};

export async function loadActiveSkillsForAgent(agentKey: string, limit = 5): Promise<ActiveAgentSkill[]> {
  try {
    const res = await db.query(
      `SELECT id::text, agent_key, skill_key, title, content_md,
              checklist_json, seo_keywords_json, version, source_provider,
              usage_count, last_evolved_at
         FROM public.lado_agent_skills
        WHERE agent_key = $1 AND status = 'active'
        ORDER BY version DESC, last_evolved_at DESC
        LIMIT $2`,
      [agentKey, Math.max(1, Math.min(12, limit))]
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      agent_key: String(r.agent_key),
      skill_key: String(r.skill_key),
      title: String(r.title),
      content_md: String(r.content_md),
      checklist_json: Array.isArray(r.checklist_json) ? r.checklist_json.map(String) : [],
      seo_keywords_json: Array.isArray(r.seo_keywords_json) ? r.seo_keywords_json.map(String) : [],
      version: Number(r.version || 1),
      source_provider: String(r.source_provider || "self_mind"),
      usage_count: Number(r.usage_count || 0),
      last_evolved_at: String(r.last_evolved_at),
    }));
  } catch (err) {
    if (!isMissingSkillsTable(err)) {
      console.error("Failed to load active agent skills:", err);
    }
    return [];
  }
}

export async function incrementSkillUsage(skillIds: string[]): Promise<void> {
  if (!skillIds.length) return;
  try {
    await db.query(
      `UPDATE public.lado_agent_skills
          SET usage_count = usage_count + 1, updated_at = NOW()
        WHERE id IN (SELECT jsonb_array_elements_text($1::jsonb)::uuid)`,
      [JSON.stringify(skillIds)]
    );
  } catch {
    // Non-fatal telemetry update
  }
}

async function loadOperationalSnapshot() {
  const [productsRes, blogsRes, countsRes, qaRes, editRes, voiceRes, agentsRes] = await Promise.all([
    db.query(
      `SELECT p.name_en, p.slug, COALESCE(p.description_en, '') AS description_en,
              v.label, v.price_inr, v.stock_qty
         FROM public.products p
         LEFT JOIN public.product_variants v ON v.product_id = p.id AND v.is_default = TRUE
        WHERE p.is_active = TRUE
        ORDER BY p.created_at ASC
        LIMIT 20`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT slug, title, status, COALESCE(seo_title, '') AS seo_title,
              COALESCE(content_md, '') AS content_md
         FROM public.blog_posts
        ORDER BY created_at DESC
        LIMIT 40`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT
         (SELECT COUNT(*)::int FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.is_active=TRUE AND v.stock_qty<=0) AS out_of_stock,
         (SELECT COUNT(*)::int FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.is_active=TRUE AND v.stock_qty BETWEEN 1 AND 5) AS low_stock,
         (SELECT COUNT(*)::int FROM public.orders WHERE status='pending_confirmation') AS pending_orders,
         (SELECT COUNT(*)::int FROM public.support_tickets WHERE status IN ('open','in_progress','waiting_customer')) AS open_tickets,
         (SELECT COUNT(*)::int FROM public.product_batches WHERE is_approved=FALSE) AS unapproved_batches`
    ).catch(() => ({ rows: [{}] })),
    db.query(
      `SELECT raw_question
         FROM public.ai_qa_cache
        WHERE is_active = TRUE AND verified_by_owner = FALSE AND hit_count >= 2
        ORDER BY hit_count DESC
        LIMIT 5`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT extracted_rules
         FROM public.ai_edit_feedback
        ORDER BY created_at DESC
        LIMIT 8`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT ROUND(AVG(human_voice_score))::int AS avg_score
         FROM public.ai_quality_scores
        WHERE human_voice_score IS NOT NULL AND created_at >= NOW() - INTERVAL '7 days'`
    ).catch(() => ({ rows: [{ avg_score: null }] })),
    db.query(
      `SELECT agent_key
         FROM public.lado_agents
        WHERE enabled = TRUE AND runtime_ready = TRUE`
    ).then((res) => ({ loaded: true, rows: res.rows })).catch(() => ({ loaded: false, rows: [] })),
  ]);

  const products: VerifiedProductFact[] = productsRes.rows.map((r) => ({
    name: String(r.name_en || ""),
    slug: String(r.slug || ""),
    label: r.label ? String(r.label) : undefined,
    priceInr: r.price_inr !== null && r.price_inr !== undefined ? Number(r.price_inr) : undefined,
    stockQty: r.stock_qty !== null && r.stock_qty !== undefined ? Number(r.stock_qty) : undefined,
    description: String(r.description_en || ""),
  }));

  const agentsLoaded = agentsRes.loaded;
  const enabledAgents = new Set(agentsRes.rows.map((r) => String(r.agent_key)));
  const existingBlogRefs = blogsRes.rows.map((r) => `${String(r.slug || "")} ${String(r.title || "")}`);
  const publishedText = blogsRes.rows
    .filter((r) => r.status === "published")
    .map((r) => `${String(r.title || "")} ${String(r.seo_title || "")} ${String(r.content_md || "")}`)
    .join(" ")
    .toLowerCase();
  const activeKeywordsMissing = LADO_SEO_KEYWORDS.filter((kw) => !publishedText.includes(kw.toLowerCase()));
  const c = countsRes.rows[0] || {};
  const ownerEditLessons = editRes.rows
    .flatMap((r) => (Array.isArray(r.extracted_rules) ? r.extracted_rules.map(String) : []))
    .slice(0, 6);

  return {
    products,
    agentsLoaded,
    enabledAgents,
    existingBlogRefs,
    draftBlogs: blogsRes.rows.filter((r) => r.status === "draft").length,
    publishedBlogs: blogsRes.rows.filter((r) => r.status === "published").length,
    outOfStockCount: Number(c.out_of_stock || 0),
    lowStockCount: Number(c.low_stock || 0),
    pendingOrders: Number(c.pending_orders || 0),
    openTickets: Number(c.open_tickets || 0),
    unapprovedBatches: Number(c.unapproved_batches || 0),
    shortProductCount: products.filter((p) => (p.description || "").length < 80).length,
    topCachedQuestions: qaRes.rows.map((r) => String(r.raw_question || "")).filter(Boolean),
    ownerEditLessons,
    avgVoiceScore:
      voiceRes.rows[0]?.avg_score !== null && voiceRes.rows[0]?.avg_score !== undefined
        ? Number(voiceRes.rows[0].avg_score)
        : null,
    activeKeywordsMissing,
  };
}

/**
 * Central AI Daily Skill Creator & Knowledge Upgrader.
 * Atomic advisory lock prevents duplicate runs; respects owner-archived skills & paused agents.
 */
export async function evolveDailyAgentSkills(options?: { force?: boolean; actorEmail?: string }) {
  const dateKey = getIstDateKey();
  const actor = options?.actorEmail || "system:central-ai-skill-evolution";
  const snap = await loadOperationalSnapshot();
  const nextTopic = pickDailyContentTopic(snap.existingBlogRefs);
  const allBlueprints = buildDailySkillBlueprints({
    dateKey,
    outOfStockCount: snap.outOfStockCount,
    lowStockCount: snap.lowStockCount,
    pendingOrders: snap.pendingOrders,
    openTickets: snap.openTickets,
    unapprovedBatches: snap.unapprovedBatches,
    draftBlogs: snap.draftBlogs,
    publishedBlogs: snap.publishedBlogs,
    topCachedQuestions: snap.topCachedQuestions,
    ownerEditLessons: snap.ownerEditLessons,
    shortProductCount: snap.shortProductCount,
    avgVoiceScore: snap.avgVoiceScore,
    activeKeywordsMissing: snap.activeKeywordsMissing,
    nextTopic,
  });
  const blueprints = snap.agentsLoaded
    ? allBlueprints.filter((bp) => snap.enabledAgents.has(bp.agentKey))
    : allBlueprints;
  if (blueprints.length === 0) {
    return { ok: true, skipped: true, dateKey, createdOrUpdated: 0, providerUsed: "no_enabled_agents" as const };
  }

  const client = await db.getClient();
  let createdOrUpdated = 0;
  let skillsTableAvailable = true;
  let skipped = false;
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [`lado-daily-skills-${dateKey}`]);

    if (!options?.force) {
      const already = await client
        .query(
          `SELECT COUNT(*)::int AS cnt
             FROM public.lado_agent_skills
            WHERE evidence_json->>'dateKey' = $1::text`,
          [dateKey]
        )
        .catch(() => ({ rows: [{ cnt: 0 }] }));
      if (Number(already.rows[0]?.cnt || 0) >= Math.max(1, blueprints.length)) {
        skipped = true;
        await client.query("COMMIT");
        return { ok: true, skipped: true, dateKey, createdOrUpdated: 0, providerUsed: "already_evolved_today" as const };
      }
    }

    for (const bp of blueprints) {
      try {
        const res = await client.query(
          `INSERT INTO public.lado_agent_skills(
             agent_key, skill_key, title, content_md, checklist_json, seo_keywords_json,
             version, source_provider, confidence, evidence_json, status, last_evolved_at, updated_at
           )
           VALUES($1::text, $2::text, $3::text, $4::text, $5::jsonb, $6::jsonb, 1, 'self_mind', 0.800, $7::jsonb, 'active', NOW(), NOW())
           ON CONFLICT (agent_key, skill_key) DO UPDATE SET
             title = EXCLUDED.title,
             content_md = EXCLUDED.content_md,
             checklist_json = EXCLUDED.checklist_json,
             seo_keywords_json = EXCLUDED.seo_keywords_json,
             version = CASE WHEN public.lado_agent_skills.content_md IS DISTINCT FROM EXCLUDED.content_md
                            THEN public.lado_agent_skills.version + 1
                            ELSE public.lado_agent_skills.version END,
             evidence_json = EXCLUDED.evidence_json,
             last_evolved_at = NOW(),
             updated_at = NOW()
           WHERE public.lado_agent_skills.status = 'active'`,
          [
            bp.agentKey,
            bp.skillKey,
            bp.title.slice(0, 160),
            bp.contentMd.slice(0, 8000),
            JSON.stringify(bp.checklist),
            JSON.stringify(bp.seoKeywords),
            JSON.stringify(bp.evidence),
          ]
        );
        if ((res.rowCount || 0) > 0) createdOrUpdated++;
      } catch (err) {
        if (isMissingSkillsTable(err)) {
          skillsTableAvailable = false;
          break;
        }
        console.error("Failed to evolve skill:", bp.agentKey, bp.skillKey, err);
      }
    }

    // Deduplicate daily SEO memory insight by trigger_context + dateKey.
    await client.query(
      `INSERT INTO public.ai_memory_items(
         scope, domain, trigger_context, title, content, source_type, confidence, status
       )
       SELECT 'global', 'seo_insight', $1::text, $2::text, $3::text, 'analytics', 0.780, 'active'
       WHERE NOT EXISTS (
         SELECT 1 FROM public.ai_memory_items
          WHERE trigger_context = $1::text AND status = 'active'
       )`,
      [
        `daily_skill_evolution:${dateKey}`,
        `Daily SEO focus (${dateKey})`,
        `Priority topic "${nextTopic.title}" (${nextTopic.focusKeyword}). Missing keywords: ${snap.activeKeywordsMissing.slice(0, 4).join(", ") || "none"}.`,
      ]
    ).catch(() => undefined);

    if (snap.activeKeywordsMissing.length >= 2) {
      await client
        .query(
          `INSERT INTO public.ai_upgrade_proposals(agent_key, category, title, evidence_json, proposed_change, expected_impact, status)
           SELECT 'seo-manager', 'knowledge_gap', $1::text, $2::jsonb, $3::text, $4::text, 'proposed'
           WHERE NOT EXISTS (
             SELECT 1 FROM public.ai_upgrade_proposals
              WHERE status = 'proposed' AND title = $1::text
           )`,
          [
            `Cover missing SEO keyword: ${snap.activeKeywordsMissing[0]}`,
            JSON.stringify({ dateKey, missingCount: snap.activeKeywordsMissing.length, keywords: snap.activeKeywordsMissing.slice(0, 5) }),
            `Review and publish the daily draft targeting "${nextTopic.focusKeyword}" and add ${snap.activeKeywordsMissing.slice(0, 3).join(", ")} naturally to product/blog copy.`,
            "Expands organic Google Search footprint for Pilani / Tharparkar queries.",
          ]
        )
        .catch(() => undefined);
    }

    await client
      .query(
        `INSERT INTO public.lado_agent_activity(agent_key, event_type, summary, details, actor)
         VALUES('central-manager', 'skills.daily_evolved', $1::text, $2::jsonb, $3::text)`,
        [
          skillsTableAvailable
            ? `Central AI created/upgraded ${createdOrUpdated} specialist skills for ${dateKey}.`
            : `Skill evolution ran for ${dateKey} (apply migration 053 to persist lado_agent_skills).`,
          JSON.stringify({ dateKey, createdOrUpdated, skillsTableAvailable, nextTopic: nextTopic.slug }),
          actor,
        ]
      )
      .catch(() => undefined);

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  return {
    ok: true,
    skipped,
    dateKey,
    createdOrUpdated,
    skillsTableAvailable,
    nextTopic: nextTopic.title,
    providerUsed: "self_mind" as AutonomousTier,
  };
}

/**
 * Daily Deep-Researched High-SEO Blog + Community Post + Social Pack pipeline.
 * ALL outputs are saved strictly as DRAFT / awaiting_approval (owner approves publishing ONLY).
 * Zero waiting for offline Local Gemma -> instant Gemini (with budget reservation & circuit breaker)
 * -> Personal Intelligence fallback.
 */
export async function runDailySeoContentPipeline(options?: { force?: boolean; actorEmail?: string }) {
  const dateKey = getIstDateKey();
  const actor = options?.actorEmail || "system:daily-auto-seo";
  const startedAt = Date.now();
  const ceiling = estimatedCeilingForIntent("mixed_campaign");

  const [snap, localHealth] = await Promise.all([
    loadOperationalSnapshot(),
    checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
  ]);

  const anyContentAgentEnabled =
    !snap.agentsLoaded ||
    snap.enabledAgents.has("marketing-manager") ||
    snap.enabledAgents.has("seo-manager") ||
    snap.enabledAgents.has("social-media-manager");
  if (!anyContentAgentEnabled) {
    return {
      ok: true,
      skipped: true,
      dateKey,
      reason: "Content agents (marketing/seo/social) are paused by owner.",
    };
  }

  const topic = pickDailyContentTopic(snap.existingBlogRefs);
  const geminiCircuitOpen = isProviderCircuitOpen("gemini");

  // Step 1: Atomically claim today's slot AND reserve Gemini token budget BEFORE any API call.
  // Fails closed to `self_mind` on budget-read errors or exhausted cap.
  let reservedRunId = "";
  let providerUsed: AutonomousTier = "self_mind";
  let fallbackReason: string | null = null;
  let geminiBudgetDegraded = false;
  const reserveClient = await db.getClient();
  try {
    await reserveClient.query("BEGIN");
    await reserveClient.query("SELECT pg_advisory_xact_lock(hashtext('central-ai-daily-budget')::bigint)");

    if (!options?.force) {
      const existing = await reserveClient.query(
        `SELECT id::text
           FROM public.ai_tool_runs
          WHERE input_json->>'daily_date_ist' = $1::text
            AND input_json->>'source' = 'daily-auto-seo'
            AND status IN ('queued', 'running', 'awaiting_approval', 'executed', 'completed')
          LIMIT 1`,
        [dateKey]
      );
      if (existing.rows[0]) {
        await reserveClient.query("COMMIT");
        return {
          ok: true,
          skipped: true,
          dateKey,
          runId: String(existing.rows[0].id),
          reason: "Daily High-SEO draft pack already prepared today.",
        };
      }
    }

    let used = 0;
    let cap = Number(process.env.CENTRAL_AI_DAILY_TOKEN_CAP || 100_000);
    try {
      const usage = await getDailyTokenUsage();
      used = usage.used;
      cap = usage.cap;
      geminiBudgetDegraded = used + ceiling > cap;
    } catch {
      geminiBudgetDegraded = true;
    }

    const route = resolveAutonomousProvider({
      localWorkerOnline: localHealth.online,
      localQueueDepth: localHealth.queueDepth,
      geminiConfigured: isGeminiConfigured(),
      geminiBudgetDegraded,
      geminiCircuitOpen,
    });
    fallbackReason = route.fallbackReason;
    providerUsed =
      isGeminiConfigured() && !geminiBudgetDegraded && !geminiCircuitOpen ? "gemini" : "self_mind";

    const reservedInput = {
      source: options?.force ? "daily-auto-seo-manual" : "daily-auto-seo",
      daily_date_ist: dateKey,
      topic_key: topic.key,
      reserved: providerUsed === "gemini" ? ceiling : 0,
    };
    const inserted = await reserveClient.query(
      `INSERT INTO public.ai_tool_runs(
         tool_name, provider, tier, status, prompt, input_json, tokens_used, actor_email
       )
       VALUES('mixed_campaign', $1::text, 'approval', 'running', $2::text, $3::jsonb, $4::int, $5::text)
       RETURNING id::text`,
      [
        providerUsed,
        `Daily High-SEO Pack (${dateKey}): ${topic.title}`,
        JSON.stringify(reservedInput),
        providerUsed === "gemini" ? ceiling : 0,
        actor,
      ]
    );
    reservedRunId = String(inserted.rows[0].id);
    await reserveClient.query("COMMIT");
  } catch (err) {
    await reserveClient.query("ROLLBACK").catch(() => undefined);
    if (isUniqueViolation(err)) {
      return { ok: true, skipped: true, dateKey, reason: "Daily High-SEO pack already claimed concurrently." };
    }
    throw err;
  } finally {
    reserveClient.release();
  }

  let tokensUsed = 0;
  let warnings: string[] = [];
  let citations: Array<{ title: string; url: string }> = [];
  let researchSummary = "";

  let blogDraft: {
    title: string;
    slug: string;
    excerpt: string;
    seo_title: string;
    seo_description: string;
    content_md: string;
    faq: Array<{ q: string; a: string }>;
  };
  let communityContent = "";
  let socialItems: Array<{
    platform: "instagram" | "facebook" | "youtube_short" | "whatsapp";
    format: "reel" | "carousel" | "post" | "story" | "status";
    title: string;
    caption: string;
    hashtags: string;
    media_brief: string;
  }> = [];
  let voiceScore = 95;
  let slopHitsCount = 0;
  let flaggedPhrases: string[] = [];

  if (providerUsed === "gemini") {
    try {
      const researchPrompt = `Deep SEO research for Lado Organics (Pilani, Rajasthan): "${topic.title}". Focus keyword: "${topic.focusKeyword}". Secondary keywords: ${topic.secondaryKeywords.join(", ")}. Ground ONLY in verified farm facts, zero medical cure claims.`;
      const research = await runGroundedWebResearch(researchPrompt);
      tokensUsed += research.tokensUsed;
      researchSummary = research.summary;
      citations = research.citations;
      warnings.push(...research.warnings, ...checkBrandSafety(research.summary));

      const [blogOut, commOut, socialOut] = await Promise.all([
        generateBlogDraft(topic.title, research.summary),
        generateCommunityPostDraft(topic.title, research.summary),
        generateSocialPack(topic.title, research.summary),
      ]);
      tokensUsed += blogOut.tokensUsed + commOut.tokensUsed + socialOut.tokensUsed;
      blogDraft = blogOut.draft;
      communityContent = sanitizeKeepLadoLinks(commOut.draft.content).slice(0, 1500);
      socialItems = socialOut.items;
      voiceScore = blogOut.voiceAudit.score;
      slopHitsCount = blogOut.voiceAudit.slopHitsCount;
      flaggedPhrases = blogOut.voiceAudit.flaggedPhrases;
      warnings.push(...checkBrandSafety(`${blogDraft.title} ${blogDraft.content_md} ${communityContent}`));
      recordProviderSuccess("gemini");
    } catch (err) {
      recordProviderFailure("gemini");
      providerUsed = "self_mind";
      const errMsg = err instanceof Error ? err.message.slice(0, 120) : "Gemini unavailable";
      fallbackReason = `${fallbackReason ? `${fallbackReason}+` : ""}gemini_fallback:${errMsg}`;
      warnings.push("Gemini API was unavailable/quota-limited; drafted immediately using verified live database intelligence.");
      const pBlog = buildPersonalIntelligenceBlogDraft(topic, snap.products);
      const pComm = buildPersonalIntelligenceCommunityDraft(topic);
      blogDraft = pBlog;
      communityContent = pComm.content;
      socialItems = buildPersonalIntelligenceSocialPack(topic);
      voiceScore = pBlog.voiceAudit.score;
      slopHitsCount = pBlog.voiceAudit.slopHitsCount;
      flaggedPhrases = pBlog.voiceAudit.flaggedPhrases;
      researchSummary = `Prepared from live Lado Organics catalog (${snap.products.length} active products) and Pilani farm knowledge for topic "${topic.title}".`;
    }
  } else {
    warnings.push(
      geminiBudgetDegraded
        ? "Daily Gemini token cap reached — drafted immediately using verified live database intelligence."
        : geminiCircuitOpen
          ? "Gemini circuit temporarily open — drafted immediately using verified live database intelligence."
          : "Gemini API unavailable — drafted immediately using verified live database intelligence."
    );
    const pBlog = buildPersonalIntelligenceBlogDraft(topic, snap.products);
    const pComm = buildPersonalIntelligenceCommunityDraft(topic);
    blogDraft = pBlog;
    communityContent = pComm.content;
    socialItems = buildPersonalIntelligenceSocialPack(topic);
    voiceScore = pBlog.voiceAudit.score;
    slopHitsCount = pBlog.voiceAudit.slopHitsCount;
    flaggedPhrases = pBlog.voiceAudit.flaggedPhrases;
    researchSummary = `Prepared from live Lado Organics catalog (${snap.products.length} active products) and Pilani farm knowledge for topic "${topic.title}".`;
  }

  const seoAudit = auditSeoAndLinks({
    title: blogDraft.title,
    excerpt: blogDraft.excerpt,
    seoTitle: blogDraft.seo_title,
    seoDescription: blogDraft.seo_description,
    content: blogDraft.content_md,
    kind: "blog",
  });

  const uniqueWarnings = [...new Set(warnings)];
  const uniqueSlug = `${slugifyTitle(blogDraft.slug)}-${randomBytes(3).toString("hex")}`;
  const client = await db.getClient();
  let blogId = "";
  try {
    await client.query("BEGIN");
    const insertedBlog = await client.query(
      `INSERT INTO public.blog_posts(
         slug, title, excerpt, content_md, seo_title, seo_description,
         faq_json, sources_json, status, author_name, created_by
       )
       VALUES($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::jsonb, $8::jsonb, 'draft', 'Lado Organics Farm', $9::text)
       RETURNING id::text, slug, title, excerpt, seo_title, seo_description, status`,
      [
        uniqueSlug,
        blogDraft.title.slice(0, 180),
        blogDraft.excerpt.slice(0, 400),
        sanitizeKeepLadoLinks(blogDraft.content_md),
        blogDraft.seo_title.slice(0, 70),
        blogDraft.seo_description.slice(0, 165),
        JSON.stringify(blogDraft.faq),
        JSON.stringify(citations),
        actor,
      ]
    );
    const blogRecord = insertedBlog.rows[0] as Record<string, unknown>;
    blogId = String(blogRecord.id);

    const socialRecords: Array<Record<string, unknown>> = [];
    for (const item of socialItems) {
      const insertedSocial = await client.query(
        `INSERT INTO public.social_drafts(platform, format, title, caption, hashtags, media_brief, status, created_by)
         VALUES($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, 'draft', $7::text)
         RETURNING id::text, platform, format, title, caption, hashtags, media_brief, status`,
        [item.platform, item.format, item.title, item.caption, item.hashtags, item.media_brief, actor]
      );
      socialRecords.push(insertedSocial.rows[0] as Record<string, unknown>);
    }

    const outputJson = {
      intent: "mixed_campaign",
      source: options?.force ? "daily-auto-seo-manual" : "daily-auto-seo",
      topicKey: topic.key,
      focusKeyword: topic.focusKeyword,
      seoScore: seoAudit.score,
      voiceScore,
      researchSummary,
      blogDraft: blogRecord,
      socialDrafts: socialRecords,
      communityDraft: { content: communityContent },
      communityPostId: null,
      routing: { requested: "auto", used: providerUsed, fallbackReason },
    };

    await client.query(
      `UPDATE public.ai_tool_runs
          SET provider = $2::text,
              status = 'awaiting_approval',
              output_json = $3::jsonb,
              citations_json = $4::jsonb,
              warnings_json = $5::jsonb,
              tokens_used = $6::int
        WHERE id = $1::uuid`,
      [
        reservedRunId,
        providerUsed,
        JSON.stringify(outputJson),
        JSON.stringify(citations),
        JSON.stringify(uniqueWarnings),
        Math.max(0, tokensUsed),
      ]
    );

    await client.query(
      `INSERT INTO public.lado_agent_activity(agent_key, event_type, summary, details, actor)
       VALUES('marketing-manager', 'content.daily_draft_ready', $1::text, $2::jsonb, $3::text)`,
      [
        `Daily High-SEO blog + community + social pack ready for owner publish approval: "${blogDraft.title}" (SEO ${seoAudit.score}/100, Voice ${voiceScore}/100).`,
        JSON.stringify({ runId: reservedRunId, blogId, slug: uniqueSlug, providerUsed, seoScore: seoAudit.score, voiceScore, dateKey }),
        actor,
      ]
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    await db.query(
      "UPDATE public.ai_tool_runs SET status = 'failed', tokens_used = GREATEST($2::int, 0), error_message = $3::text WHERE id = $1::uuid",
      [reservedRunId, tokensUsed, err instanceof Error ? err.message.slice(0, 300) : "Draft persistence failed."]
    ).catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  void recordAiQualityTelemetry((sql, params) => db.query(sql, params), {
    surface: "executor",
    providerRequested: "auto",
    providerUsed,
    fallbackReason,
    cacheHit: false,
    tokensUsed,
    humanVoiceScore: voiceScore,
    slopHitsCount,
    flaggedPhrases,
    latencyMs: Date.now() - startedAt,
  });

  return {
    ok: true,
    skipped: false,
    dateKey,
    runId: reservedRunId,
    blogId,
    slug: uniqueSlug,
    title: blogDraft.title,
    providerUsed,
    fallbackReason,
    seoScore: seoAudit.score,
    voiceScore,
    socialCount: socialItems.length,
    tokensUsed,
    awaitingOwnerPublishApproval: true,
  };
}

export async function runFullAutonomousDailyCycle(options?: { force?: boolean; actorEmail?: string }) {
  const skills = await evolveDailyAgentSkills(options);
  const content = await runDailySeoContentPipeline(options);
  return { ok: true, skills, content, autoPublished: false };
}
