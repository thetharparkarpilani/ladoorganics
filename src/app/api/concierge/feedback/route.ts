import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Customer 👍/👎 feedback endpoint for learned Web Lado AI answers.
 * Negative votes drop confidence immediately and auto-hide entries once
 * negative_feedback overtakes positive_feedback (anti-poisoning guard).
 */
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "concierge_feedback", 30, 300);
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const cacheId = typeof body?.cacheId === "string" ? body.cacheId.trim() : "";
  const vote = body?.vote === "up" ? "up" : body?.vote === "down" ? "down" : "";

  if (!UUID_RE.test(cacheId) || !vote) {
    return NextResponse.json({ error: "Valid cacheId and vote ('up' or 'down') are required." }, { status: 400 });
  }

  try {
    const res = vote === "up"
      ? await db.query(
          `UPDATE public.ai_qa_cache
              SET positive_feedback = positive_feedback + 1,
                  confidence_score = LEAST(0.980, confidence_score + 0.040),
                  updated_at = NOW()
            WHERE id = $1::uuid
          RETURNING id::text, positive_feedback, negative_feedback, confidence_score, is_active`,
          [cacheId]
        )
      : await db.query(
          `UPDATE public.ai_qa_cache
              SET negative_feedback = negative_feedback + 1,
                  confidence_score = GREATEST(0.100, confidence_score - 0.180),
                  is_active = CASE
                    WHEN verified_by_owner = FALSE AND (negative_feedback + 1) >= positive_feedback + 1 THEN FALSE
                    ELSE is_active
                  END,
                  updated_at = NOW()
            WHERE id = $1::uuid
          RETURNING id::text, positive_feedback, negative_feedback, confidence_score, is_active`,
          [cacheId]
        );

    if (!res.rows[0]) {
      return NextResponse.json({ error: "Cached answer not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, feedback: res.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Concierge feedback failed:", error);
    return NextResponse.json({ error: "Could not record feedback." }, { status: 503 });
  }
}
