import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { checkLocalWorkerHealth, getRouterMetricsSnapshot } from "@/lib/ai-router";
import { saveMemoryInstinct, type MemoryDomain } from "@/lib/ai-learning-loop";
import { runFullAutonomousDailyCycle } from "@/lib/autonomous-daily-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const VALID_DOMAINS = new Set<MemoryDomain>([
  "brand_voice",
  "farm_fact",
  "seo_insight",
  "agent_lesson",
  "owner_preference",
  "campaign_result",
  "workflow_sop",
]);

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_learning_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  try {
    const [worker, cacheStats, topCached, memories, editFeedback, proposals, qualitySummary, skillsRes] = await Promise.all([
      checkLocalWorkerHealth((sql, params) => db.query(sql, params)),
      db.query(
        `SELECT COUNT(*)::int AS total_entries,
                COUNT(*) FILTER (WHERE is_active = TRUE AND expires_at > NOW())::int AS active_entries,
                COALESCE(SUM(hit_count), 0)::int AS total_hits,
                COALESCE(SUM(positive_feedback), 0)::int AS positive_votes,
                COALESCE(SUM(negative_feedback), 0)::int AS negative_votes
           FROM public.ai_qa_cache`
      ),
      db.query(
        `SELECT id::text, locale, raw_question, answer_text, answer_class, confidence_score,
                hit_count, positive_feedback, negative_feedback, verified_by_owner, is_active, expires_at
           FROM public.ai_qa_cache
          ORDER BY verified_by_owner DESC, hit_count DESC, updated_at DESC
          LIMIT 30`
      ),
      db.query(
        `SELECT id::text, scope, agent_key, domain, title, content, confidence, status, owner_verified, usage_count, updated_at
           FROM public.ai_memory_items
          WHERE status = 'active'
          ORDER BY owner_verified DESC, confidence DESC, updated_at DESC
          LIMIT 40`
      ),
      db.query(
        `SELECT id::text, content_kind, diff_summary, extracted_rules, created_by, created_at
           FROM public.ai_edit_feedback
          ORDER BY created_at DESC
          LIMIT 15`
      ),
      db.query(
        `SELECT id::text, agent_key, category, title, evidence_json, proposed_change, expected_impact, status, created_at
           FROM public.ai_upgrade_proposals
          ORDER BY CASE status WHEN 'proposed' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 25`
      ),
      db.query(
        `SELECT COUNT(*)::int AS total_events,
                COUNT(*) FILTER (WHERE cache_hit = TRUE)::int AS cache_hits,
                COUNT(*) FILTER (WHERE fallback_reason IS NOT NULL)::int AS failovers,
                COALESCE(SUM(tokens_used), 0)::bigint AS tokens_used,
                COALESCE(SUM(tokens_saved_est), 0)::bigint AS tokens_saved_est,
                ROUND(AVG(human_voice_score))::int AS avg_voice_score
           FROM public.ai_quality_scores
          WHERE created_at >= NOW() - INTERVAL '30 days'`
      ),
      db.query(
        `SELECT id::text, agent_key, skill_key, title, content_md, checklist_json,
                seo_keywords_json, version, source_provider, confidence, usage_count, last_evolved_at
           FROM public.lado_agent_skills
          WHERE status = 'active'
          ORDER BY last_evolved_at DESC, agent_key ASC
          LIMIT 60`
      ).catch(() => ({ rows: [] })),
    ]);

    const qs = qualitySummary.rows[0] || {};
    const totalEvents = Number(qs.total_events || 0);
    const cacheHits = Number(qs.cache_hits || 0);

    return NextResponse.json(
      {
        localWorker: worker,
        routerCircuits: getRouterMetricsSnapshot(),
        metrics30d: {
          totalEvents,
          cacheHits,
          cacheHitRate: totalEvents > 0 ? Math.round((cacheHits / totalEvents) * 100) : 0,
          failovers: Number(qs.failovers || 0),
          tokensUsed: Number(qs.tokens_used || 0),
          tokensSavedEst: Number(qs.tokens_saved_est || 0),
          avgVoiceScore: qs.avg_voice_score !== null && qs.avg_voice_score !== undefined ? Number(qs.avg_voice_score) : null,
        },
        cacheStats: cacheStats.rows[0] || {},
        learnedAnswers: topCached.rows,
        memories: memories.rows,
        skills: skillsRes.rows,
        editFeedback: editFeedback.rows,
        upgradeProposals: proposals.rows,
      },
      { headers }
    );
  } catch (error) {
    console.error("Admin AI learning load failed:", error);
    return NextResponse.json({ error: "Unable to load AI learning telemetry." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_learning_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Owner role required for AI memory/knowledge updates." }, { status: 403, headers });
  }

  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);

  try {
    if (action === "promote_cache_to_knowledge") {
      const cacheId = clean(body?.cacheId, 40);
      if (!UUID_RE.test(cacheId)) return NextResponse.json({ error: "Valid cacheId required." }, { status: 400, headers });
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const cacheRes = await client.query(
          "SELECT id::text, raw_question, normalized_question, answer_text FROM public.ai_qa_cache WHERE id = $1::uuid FOR UPDATE",
          [cacheId]
        );
        const item = cacheRes.rows[0];
        if (!item) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Learned answer not found." }, { status: 404, headers });
        }
        const title = clean(body?.title || item.raw_question, 160);
        const answer = clean(body?.answer || item.answer_text, 4000);
        const patterns = clean(body?.questionPatterns || `${item.raw_question}, ${item.normalized_question}`, 1200);
        const ins = await client.query(
          `INSERT INTO public.ai_knowledge(category, title, question_patterns, answer, is_published, sort_order)
           VALUES('learned', $1, $2, $3, TRUE, 90)
           RETURNING id::text, title`,
          [title, patterns, answer]
        );
        await client.query(
          `UPDATE public.ai_qa_cache
              SET verified_by_owner = TRUE,
                  source_provider = 'owner_verified',
                  confidence_score = 0.980,
                  promoted_knowledge_id = $2::uuid,
                  is_active = TRUE,
                  updated_at = NOW()
            WHERE id = $1::uuid`,
          [cacheId, ins.rows[0].id]
        );
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, knowledge: ins.rows[0] }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "delete_cache") {
      const cacheId = clean(body?.cacheId, 40);
      if (!UUID_RE.test(cacheId)) return NextResponse.json({ error: "Valid cacheId required." }, { status: 400, headers });
      const res = await db.query(
        "UPDATE public.ai_qa_cache SET is_active = FALSE, updated_at = NOW() WHERE id = $1::uuid AND is_active = TRUE RETURNING id::text",
        [cacheId]
      );
      if (!res.rowCount) return NextResponse.json({ error: "Active learned answer not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true }, { headers });
    }

    if (action === "add_memory") {
      const domainRaw = clean(body?.domain, 40) as MemoryDomain;
      if (!VALID_DOMAINS.has(domainRaw)) {
        return NextResponse.json({ error: "Invalid memory domain." }, { status: 400, headers });
      }
      const id = await saveMemoryInstinct((sql, params) => db.query(sql, params), {
        scope: body?.agentKey ? "agent" : "global",
        agentKey: clean(body?.agentKey, 64) || null,
        domain: domainRaw,
        title: clean(body?.title, 180),
        content: clean(body?.content, 2000),
        sourceType: "manual",
        confidence: 0.92,
        ownerVerified: true,
      });
      if (!id) return NextResponse.json({ error: "Title (3+ chars) and content (5+ chars) required." }, { status: 400, headers });
      return NextResponse.json({ ok: true, id }, { headers });
    }

    if (action === "supersede_memory") {
      const memoryId = clean(body?.memoryId, 40);
      if (!UUID_RE.test(memoryId)) return NextResponse.json({ error: "Valid memoryId required." }, { status: 400, headers });
      const res = await db.query(
        "UPDATE public.ai_memory_items SET status = 'superseded', updated_at = NOW() WHERE id = $1::uuid AND status = 'active' RETURNING id::text",
        [memoryId]
      );
      if (!res.rowCount) return NextResponse.json({ error: "Active memory item not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true }, { headers });
    }

    if (action === "review_proposal") {
      const proposalId = clean(body?.proposalId, 40);
      const decision = clean(body?.decision, 20);
      if (!UUID_RE.test(proposalId) || (decision !== "approved" && decision !== "dismissed")) {
        return NextResponse.json({ error: "Valid proposalId and decision ('approved' or 'dismissed') required." }, { status: 400, headers });
      }
      const res = await db.query(
        `UPDATE public.ai_upgrade_proposals
            SET status = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
          WHERE id = $1::uuid AND status = 'proposed'
          RETURNING id::text`,
        [proposalId, decision, actor.email]
      );
      if (!res.rowCount) return NextResponse.json({ error: "Pending proposal not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true }, { headers });
    }

    if (action === "run_daily_cycle") {
      const cycle = await runFullAutonomousDailyCycle({ force: true, actorEmail: actor.email });
      return NextResponse.json({ ok: true, cycle }, { headers });
    }

    if (action === "archive_skill") {
      const skillId = clean(body?.skillId, 40);
      if (!UUID_RE.test(skillId)) return NextResponse.json({ error: "Valid skillId required." }, { status: 400, headers });
      const res = await db.query(
        "UPDATE public.lado_agent_skills SET status = 'archived', updated_at = NOW() WHERE id = $1::uuid AND status = 'active' RETURNING id::text",
        [skillId]
      );
      if (!res.rowCount) return NextResponse.json({ error: "Active skill not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true }, { headers });
    }

    return NextResponse.json({ error: "Unknown learning action." }, { status: 400, headers });
  } catch (error) {
    console.error("Admin AI learning action failed:", error);
    return NextResponse.json({ error: "Could not complete AI learning update." }, { status: 500, headers });
  }
}
