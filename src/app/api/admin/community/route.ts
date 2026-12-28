import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { stripExternalUrls } from "@/lib/community-sanitize";
import { sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import {
  deleteCommunityStorageObject,
  isMissingCommunitySchemaError,
  isValidUuid,
  recordCustomerNotification,
} from "@/lib/community-server";
import { sendCustomerWebPush } from "@/lib/web-push";
import { waitUntil } from "@vercel/functions";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_community_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "content");
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const [postsResult, commentsResult] = await Promise.all([
      db.query(
        `SELECT id, user_id, author_name, content, image_url, storage_path, status, moderation_note,
                moderated_by, moderated_at, likes_count, comments_count, created_at
           FROM community_posts
          ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                   created_at DESC
          LIMIT 80`
      ),
      db.query(
        `SELECT c.id, c.post_id, c.user_id, c.author_name, c.content, c.status, c.moderated_by,
                c.created_at, p.author_name AS post_author_name
           FROM community_post_comments c
           JOIN community_posts p ON p.id = c.post_id
          ORDER BY CASE c.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                   c.created_at DESC
          LIMIT 100`
      ),
    ]);

    return NextResponse.json(
      {
        posts: postsResult.rows.map((row) => ({
          ...row,
          content: sanitizeKeepLadoLinks(String(row.content || "")),
        })),
        comments: commentsResult.rows.map((row) => ({
          ...row,
          content: sanitizeKeepLadoLinks(String(row.content || "")),
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { posts: [], comments: [], migrationPending: true },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    console.error("Failed to fetch admin community moderation queue:", error);
    return NextResponse.json({ error: "Unable to load community queue." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_community_write", 40, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "content");
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const id = typeof body.id === "string" ? body.id.trim() : "";
  const note =
    typeof body.note === "string"
      ? stripExternalUrls(body.note.trim().slice(0, 240))
      : null;

  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Valid community item ID is required." }, { status: 400 });
  }

  let client;
  try {
    client = await db.getClient();
    await client.query("BEGIN");

    if (action === "edit_post") {
      const rawContent = typeof body.content === "string" ? body.content.trim() : "";
      const sanitizedContent = sanitizeKeepLadoLinks(rawContent);
      if (!sanitizedContent || sanitizedContent.length > 1500) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Post text must be between 1 and 1500 characters (external links are removed automatically)." },
          { status: 400 }
        );
      }
      const nextAuthor =
        typeof body.authorName === "string" && body.authorName.trim()
          ? stripExternalUrls(body.authorName.trim().slice(0, 80))
          : null;
      const updated = await client.query(
        `UPDATE community_posts
            SET content = $2,
                author_name = COALESCE($3, author_name),
                moderated_by = $4,
                moderated_at = NOW()
          WHERE id = $1::uuid
        RETURNING id, author_name, content, status, moderation_note, likes_count, comments_count, created_at`,
        [id, sanitizedContent, nextAuthor, actor.email]
      );
      if (!updated.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_POST_EDITED','community_post',$1,$2::jsonb)",
        [id, JSON.stringify({ editedBy: actor.email, length: sanitizedContent.length })]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, post: updated.rows[0] });
    }

    if (action === "edit_comment") {
      const rawContent = typeof body.content === "string" ? body.content.trim() : "";
      const sanitizedContent = sanitizeKeepLadoLinks(rawContent);
      if (!sanitizedContent || sanitizedContent.length > 600) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Comment must be between 1 and 600 characters (external links are removed automatically)." },
          { status: 400 }
        );
      }
      const updated = await client.query(
        `UPDATE community_post_comments
            SET content = $2,
                moderated_by = $3,
                moderated_at = NOW()
          WHERE id = $1::uuid
        RETURNING id, post_id, author_name, content, status, created_at`,
        [id, sanitizedContent, actor.email]
      );
      if (!updated.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Comment not found." }, { status: 404 });
      }
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_COMMENT_EDITED','community_comment',$1,$2::jsonb)",
        [id, JSON.stringify({ editedBy: actor.email, length: sanitizedContent.length })]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, comment: updated.rows[0] });
    }

    if (action === "approve_post") {
      const updated = await client.query(
        `UPDATE community_posts
            SET status = 'approved',
                moderation_note = NULL,
                moderated_by = $2,
                moderated_at = NOW()
          WHERE id = $1::uuid
        RETURNING id, user_id, author_name, status`,
        [id, actor.email]
      );
      if (!updated.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_POST_APPROVED','community_post',$1,$2::jsonb)",
        [id, JSON.stringify({ moderatedBy: actor.email })]
      );
      await recordCustomerNotification(client, {
        userId: String(updated.rows[0].user_id),
        kind: "community_post_approved",
        title: "Your Lado Community post is live",
        body: "Our Pilani steward approved your community post. Members can now view, like, and reply.",
        actionUrl: "/community",
      });
      await client.query("COMMIT");
      waitUntil(sendCustomerWebPush(String(updated.rows[0].user_id), {
        title: "Your Lado Community post is live",
        body: "Our Pilani steward approved your community post.",
        url: "/community",
      }));
      return NextResponse.json({ ok: true, status: "approved" });
    }

    if (action === "reject_post") {
      const updated = await client.query(
        `UPDATE community_posts
            SET status = 'rejected',
                moderation_note = $2,
                image_url = NULL,
                storage_path = NULL,
                moderated_by = $3,
                moderated_at = NOW()
          WHERE id = $1::uuid
        RETURNING id, user_id,
          (SELECT storage_path FROM community_posts WHERE id = $1::uuid) AS old_storage_path`,
        [id, note || "Post did not meet Pilani Walled Garden guidelines.", actor.email]
      );
      // Query storage path prior to clearing so cleanup removes orphan file cleanly
      const oldStoragePath = updated.rows[0]?.old_storage_path as string | null | undefined;
      if (!updated.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_POST_REJECTED','community_post',$1,$2::jsonb)",
        [id, JSON.stringify({ moderatedBy: actor.email, reason: note || "" })]
      );
      await recordCustomerNotification(client, {
        userId: String(updated.rows[0].user_id),
        kind: "community_post_rejected",
        title: "Update on your Community submission",
        body: note || "Your recent submission was not published in the Pilani Walled Garden.",
        actionUrl: "/community",
      });
      await client.query("COMMIT");
      waitUntil(sendCustomerWebPush(String(updated.rows[0].user_id), {
        title: "Update on your Community submission",
        body: note || "Your recent submission was not published in the Pilani Walled Garden.",
        url: "/community",
      }));
      const mediaDeleted = await deleteCommunityStorageObject(oldStoragePath);
      return NextResponse.json({ ok: true, status: "rejected", mediaDeleted });
    }

    if (action === "delete_post") {
      const deleted = await client.query(
        "DELETE FROM community_posts WHERE id = $1::uuid RETURNING id, storage_path",
        [id]
      );
      if (!deleted.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('COMMUNITY_POST_DELETED','community_post',$1,$2::jsonb)",
        [id, JSON.stringify({ moderatedBy: actor.email })]
      );
      await client.query("COMMIT");
      const mediaDeleted = await deleteCommunityStorageObject(
        deleted.rows[0].storage_path as string | null
      );
      return NextResponse.json({ ok: true, deleted: true, mediaDeleted });
    }

    if (action === "approve_comment" || action === "reject_comment") {
      const nextStatus = action === "approve_comment" ? "approved" : "rejected";
      const updated = await client.query(
        `UPDATE community_post_comments
            SET status = $2,
                moderated_by = $3,
                moderated_at = NOW()
          WHERE id = $1::uuid
        RETURNING id, post_id, user_id`,
        [id, nextStatus, actor.email]
      );
      if (!updated.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Comment not found." }, { status: 404 });
      }
      const postId = String(updated.rows[0].post_id);
      await client.query(
        `UPDATE community_posts
            SET comments_count = (
              SELECT COUNT(*)::int FROM community_post_comments
               WHERE post_id = $1::uuid AND status = 'approved'
            )
          WHERE id = $1::uuid`,
        [postId]
      );
      await client.query(
        "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES($1,'community_comment',$2,$3::jsonb)",
        [
          nextStatus === "approved" ? "COMMUNITY_COMMENT_APPROVED" : "COMMUNITY_COMMENT_REJECTED",
          id,
          JSON.stringify({ moderatedBy: actor.email, postId }),
        ]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, status: nextStatus });
    }

    await client.query("ROLLBACK");
    return NextResponse.json({ error: "Unsupported moderation action." }, { status: 400 });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => undefined);
    }
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { error: "Community moderation schema 033 is not applied yet." },
        { status: 503 }
      );
    }
    console.error("Admin community moderation failed:", error);
    return NextResponse.json({ error: "Moderation action failed." }, { status: 500 });
  } finally {
    client?.release();
  }
}
