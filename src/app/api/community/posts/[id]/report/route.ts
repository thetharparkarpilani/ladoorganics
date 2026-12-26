import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isMissingCommunitySchemaError, isValidUuid, requireCommunityMember } from "@/lib/community-server";

export const runtime = "nodejs";

const VALID_REASONS = new Set(["spam", "scam", "abuse", "unsafe_claim", "privacy", "other"]);
const AUTO_HIDE_REPORT_THRESHOLD = 3;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  const rateLimited = await enforceRateLimit(req, "community_report", 12, 3600);
  if (rateLimited) return rateLimited;

  const { id: postId } = await context.params;
  if (!isValidUuid(postId)) {
    return NextResponse.json({ error: "Invalid post identifier." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const reason = typeof body.reason === "string" ? body.reason.trim().toLowerCase() : "spam";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 300) || null : null;
  if (!VALID_REASONS.has(reason)) {
    return NextResponse.json({ error: "Select a valid report reason." }, { status: 400 });
  }

  let client;
  try {
    client = await db.getClient();
    await client.query("BEGIN");

    const exists = await client.query(
      "SELECT id, status FROM community_posts WHERE id = $1::uuid LIMIT 1",
      [postId]
    );
    if (!exists.rows[0]?.id) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    await client.query(
      `INSERT INTO public.community_post_reports (post_id, reporter_user_id, reason, details)
       VALUES ($1::uuid, $2::uuid, $3, $4)
       ON CONFLICT (post_id, reporter_user_id) DO UPDATE
         SET reason = EXCLUDED.reason,
             details = EXCLUDED.details`,
      [postId, auth.identity.databaseUserId, reason, details]
    );

    const countRes = await client.query(
      "SELECT COUNT(*)::int AS report_count FROM public.community_post_reports WHERE post_id = $1::uuid",
      [postId]
    );
    const reportCount = Number(countRes.rows[0]?.report_count || 0);
    let autoHidden = false;

    if (reportCount >= AUTO_HIDE_REPORT_THRESHOLD && exists.rows[0].status === "approved") {
      await client.query(
        `UPDATE community_posts
            SET status = 'pending',
                moderation_note = 'Auto-held for owner review after multiple member reports.'
          WHERE id = $1::uuid AND status = 'approved'`,
        [postId]
      );
      autoHidden = true;
    }

    await client.query("COMMIT");
    return NextResponse.json(
      { ok: true, reportCount, autoHidden },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => undefined);
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { error: "Community reporting is being set up. Run migration 049 in Supabase." },
        { status: 503 }
      );
    }
    console.error("Community report failed:", error);
    return NextResponse.json({ error: "Could not submit your report right now." }, { status: 500 });
  } finally {
    client?.release();
  }
}
