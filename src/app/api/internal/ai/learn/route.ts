import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedCronRequest } from "@/lib/internal-auth";
import { evolveDailyAgentSkills } from "@/lib/autonomous-daily-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily autonomous learning, skill evolution, memory hygiene & upgrade proposal job.
 * Never mutates prices, live posts, or production code — only evolves agent skills,
 * archives stale unverified instincts, and creates evidence-backed upgrade cards.
 */
async function runDailyLearning(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let archivedMemories = 0;
  let proposalsCreated = 0;
  let expiredCacheCleared = 0;

  try {
    // 1. Memory hygiene: archive unused, unverified instincts older than 90 days.
    const decayed = await db.query(
      `UPDATE public.ai_memory_items
          SET status = 'archived', updated_at = NOW()
        WHERE status = 'active'
          AND owner_verified = FALSE
          AND usage_count = 0
          AND updated_at < NOW() - INTERVAL '90 days'
      RETURNING id`
    );
    archivedMemories = decayed.rows.length;

    // 2. Deactivate expired non-verified cache entries.
    const staleCache = await db.query(
      `UPDATE public.ai_qa_cache
          SET is_active = FALSE, updated_at = NOW()
        WHERE is_active = TRUE
          AND verified_by_owner = FALSE
          AND expires_at <= NOW()
      RETURNING id`
    );
    expiredCacheCleared = staleCache.rows.length;

    // 3. Auto-propose promoting high-hit, zero-complaint cached answers into permanent ai_knowledge.
    const topHits = await db.query(
      `SELECT id::text, raw_question, hit_count, positive_feedback
         FROM public.ai_qa_cache
        WHERE is_active = TRUE
          AND verified_by_owner = FALSE
          AND promoted_knowledge_id IS NULL
          AND hit_count >= 5
          AND negative_feedback = 0
        ORDER BY hit_count DESC
        LIMIT 3`
    );
    for (const row of topHits.rows) {
      const q = String(row.raw_question || "").slice(0, 110);
      const inserted = await db.query(
        `INSERT INTO public.ai_upgrade_proposals(agent_key, category, title, evidence_json, proposed_change, expected_impact, status)
         SELECT 'lado-concierge', 'knowledge_gap', $1, $2::jsonb, $3, $4, 'proposed'
         WHERE NOT EXISTS (
           SELECT 1 FROM public.ai_upgrade_proposals
            WHERE status = 'proposed' AND title = $1
         )
         RETURNING id`,
        [
          `Promote FAQ: ${q}`,
          JSON.stringify({ cacheId: row.id, hitCount: row.hit_count, positiveVotes: row.positive_feedback }),
          `Verify and promote learned answer "${q}" into permanent ai_knowledge.`,
          `Saves ~${Math.max(1000, Number(row.hit_count || 5) * 650).toLocaleString("en-IN")} Gemini tokens/week.`,
        ]
      );
      if (inserted.rows.length) proposalsCreated += 1;
    }

    // 4. Flag weak human-voice drafts (< 80 avg over last 7d).
    const voiceCheck = await db.query(
      `SELECT COUNT(*)::int AS runs, ROUND(AVG(human_voice_score))::int AS avg_score
         FROM public.ai_quality_scores
        WHERE human_voice_score IS NOT NULL
          AND created_at >= NOW() - INTERVAL '7 days'`
    );
    const vRuns = Number(voiceCheck.rows[0]?.runs || 0);
    const vAvg = Number(voiceCheck.rows[0]?.avg_score || 100);
    if (vRuns >= 2 && vAvg < 80) {
      const ins = await db.query(
        `INSERT INTO public.ai_upgrade_proposals(agent_key, category, title, evidence_json, proposed_change, expected_impact, status)
         SELECT 'central-ai', 'voice_rule', 'Tighten Pilani human-voice rules', $1::jsonb,
                'Average human-voice score dropped below 80 this week. Add 2-3 edited real posts as brand_voice memory anchors.',
                'Raises blog & community draft scores above 85/100.', 'proposed'
         WHERE NOT EXISTS (
           SELECT 1 FROM public.ai_upgrade_proposals
            WHERE status = 'proposed' AND category = 'voice_rule' AND created_at > NOW() - INTERVAL '7 days'
         )
         RETURNING id`,
        [JSON.stringify({ runs7d: vRuns, avgVoiceScore: vAvg })]
      );
      if (ins.rows.length) proposalsCreated += 1;
    }

    const skillEvolution = await evolveDailyAgentSkills({
      actorEmail: "system:daily-ai-learning",
    }).catch((err) => {
      console.error("Daily skill evolution failed:", err);
      return { ok: false, skipped: false, createdOrUpdated: 0, error: "Skill evolution unavailable." };
    });

    return NextResponse.json(
      {
        ok: true,
        archivedMemories,
        expiredCacheCleared,
        proposalsCreated,
        skillEvolution,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Daily AI learning cron failed:", error);
    return NextResponse.json(
      { error: "Daily AI learning job failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function GET(req: NextRequest) { return runDailyLearning(req); }
export async function POST(req: NextRequest) { return runDailyLearning(req); }
