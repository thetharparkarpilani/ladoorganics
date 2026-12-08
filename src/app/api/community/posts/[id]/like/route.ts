import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isMissingCommunitySchemaError, isValidUuid, requireCommunityMember } from "@/lib/community-server";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  const rateLimited = await enforceRateLimit(req, "community_like", 60, 600);
  if (rateLimited) return rateLimited;

  const { id: postId } = await context.params;
  if (!isValidUuid(postId)) {
    return NextResponse.json({ error: "Invalid post identifier." }, { status: 400 });
  }

  let client;
  try {
    client = await db.getClient();
    await client.query("BEGIN");

    const exists = await client.query(
      "SELECT id FROM community_posts WHERE id = $1::uuid AND status = 'approved' LIMIT 1",
      [postId]
    );
    if (!exists.rows[0]?.id) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Approved community post not found." }, { status: 404 });
    }

    const removed = await client.query(
      "DELETE FROM community_post_likes WHERE post_id = $1::uuid AND user_id = $2::uuid RETURNING id",
      [postId, auth.identity.databaseUserId]
    );

    let liked = false;
    if (removed.rows.length === 0) {
      await client.query(
        `INSERT INTO community_post_likes (post_id, user_id)
         VALUES ($1::uuid, $2::uuid)
         ON CONFLICT (post_id, user_id) DO NOTHING`,
        [postId, auth.identity.databaseUserId]
      );
      liked = true;
    }

    const updated = await client.query(
      `UPDATE community_posts
       SET likes_count = (SELECT COUNT(*)::int FROM community_post_likes WHERE post_id = $1::uuid)
       WHERE id = $1::uuid
       RETURNING likes_count`,
      [postId]
    );

    await client.query("COMMIT");
    return NextResponse.json({
      ok: true,
      liked,
      likesCount: Number(updated.rows[0]?.likes_count || 0),
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => undefined);
    }
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { error: "Community feed database tables are unavailable right now." },
        { status: 503 }
      );
    }
    console.error("Failed to toggle community post like:", error);
    return NextResponse.json({ error: "Could not update like state." }, { status: 500 });
  } finally {
    client?.release();
  }
}
