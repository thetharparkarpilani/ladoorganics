import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { countNonLadoExternalUrls, sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import { moderateCommunitySubmission } from "@/lib/community-moderation";
import { isMissingCommunitySchemaError, isValidUuid, requireCommunityMember } from "@/lib/community-server";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  const rateLimited = await enforceRateLimit(req, "community_comment", 25, 3600);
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

  const rawContent = typeof body.content === "string" ? body.content.trim() : "";
  const linksStrippedCount = countNonLadoExternalUrls(rawContent);
  const sanitizedContent = sanitizeKeepLadoLinks(rawContent);

  if (!sanitizedContent || sanitizedContent.length > 600) {
    return NextResponse.json(
      { error: "Comment must be between 1 and 600 characters." },
      { status: 400 }
    );
  }

  let client;
  try {
    // Verify post exists and run moderation BEFORE opening a DB transaction
    // so an AI call never holds a pooled connection/transaction open.
    const existsBefore = await db.query(
      "SELECT id FROM community_posts WHERE id = $1::uuid AND status = 'approved' LIMIT 1",
      [postId]
    );
    if (!existsBefore.rows[0]?.id) {
      return NextResponse.json({ error: "Approved community post not found." }, { status: 404 });
    }

    const decision = await moderateCommunitySubmission({
      kind: "comment",
      content: sanitizedContent,
      linksStrippedCount,
    });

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

    const inserted = await client.query(
      `INSERT INTO community_post_comments (post_id, user_id, author_name, content, status)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5)
       RETURNING id, post_id, author_name, content, status, created_at`,
      [postId, auth.identity.databaseUserId, auth.identity.fullName, sanitizedContent, decision.status]
    );

    const updated = await client.query(
      `UPDATE community_posts
       SET comments_count = (SELECT COUNT(*)::int FROM community_post_comments WHERE post_id = $1::uuid AND status = 'approved')
       WHERE id = $1::uuid
       RETURNING comments_count`,
      [postId]
    );

    await client.query("COMMIT");

    const row = inserted.rows[0];
    return NextResponse.json(
      {
        ok: true,
        autoPublished: decision.status === "approved",
        heldForReview: decision.status === "pending",
        moderationNote: decision.moderationNote,
        linksStripped: linksStrippedCount > 0,
        commentsCount: Number(updated.rows[0]?.comments_count || 0),
        comment: {
          id: row.id,
          authorName: row.author_name,
          content: row.content,
          status: row.status || "approved",
          createdAt: row.created_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => undefined);
    }
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { error: "Community comments table is unavailable right now." },
        { status: 503 }
      );
    }
    console.error("Failed to publish community comment:", error);
    return NextResponse.json({ error: "Could not publish your comment." }, { status: 500 });
  } finally {
    client?.release();
  }
}
