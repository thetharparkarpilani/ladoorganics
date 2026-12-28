import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { ownCommunityStoragePath, sanitizeCommunityImageUrl } from "@/lib/community-sanitize";
import { countNonLadoExternalUrls, sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import { moderateCommunitySubmission } from "@/lib/community-moderation";
import { isConfiguredOwnerEmail } from "@/lib/admin-auth";
import { isMissingCommunitySchemaError, requireCommunityMember } from "@/lib/community-server";

export const runtime = "nodejs";

type PostRow = {
  id: string;
  author_name: string;
  author_email?: string | null;
  author_role?: string | null;
  is_staff_author?: boolean | null;
  moderated_by?: string | null;
  content: string;
  image_url: string | null;
  status: string;
  moderation_note: string | null;
  likes_count: number;
  comments_count: number;
  viewer_has_liked: boolean;
  created_at: string;
};

const EXECUTOR_MODERATION_NOTE = "Published via Central AI Executor with owner approval.";

function resolvePostAuthorFlags(row: {
  author_name: string;
  author_email?: string | null;
  author_role?: string | null;
  is_staff_author?: boolean | null;
  moderation_note?: string | null;
  moderated_by?: string | null;
}): { isAdminPost: boolean; isOfficialBrand: boolean } {
  const role = String(row.author_role || "").toLowerCase();
  const email = String(row.author_email || "").trim().toLowerCase();
  const isExecutorPost =
    Boolean(row.moderated_by) && String(row.moderation_note || "") === EXECUTOR_MODERATION_NOTE;
  const isAdminPost =
    role === "admin" ||
    role === "farm_manager" ||
    Boolean(row.is_staff_author) ||
    isConfiguredOwnerEmail(email) ||
    isExecutorPost;
  const isOfficialBrand =
    isAdminPost && /^lado organics(\s+farm)?$/i.test(String(row.author_name || "").trim());
  return { isAdminPost, isOfficialBrand };
}

type CommentRow = {
  id: string;
  post_id: string;
  author_name: string;
  content: string;
  status: string;
  created_at: string;
};

export async function GET(req: NextRequest) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  try {
    const postsResult = await db.query(
      `SELECT
         p.id,
         p.author_name,
         u.email AS author_email,
         u.role AS author_role,
         EXISTS (
           SELECT 1
           FROM public.staff_accounts sa
           WHERE sa.is_active = TRUE AND lower(sa.email) = lower(u.email)
         ) AS is_staff_author,
         p.moderated_by,
         p.content,
         p.image_url,
         p.status,
         p.moderation_note,
         p.likes_count,
         p.comments_count,
         p.created_at,
         EXISTS (
           SELECT 1
           FROM community_post_likes l
           WHERE l.post_id = p.id AND l.user_id = $1::uuid
         ) AS viewer_has_liked
       FROM community_posts p
       LEFT JOIN public.users u ON u.id = p.user_id
       WHERE p.status = 'approved' OR p.user_id = $1::uuid
       ORDER BY p.created_at DESC
       LIMIT 30`,
      [auth.identity.databaseUserId]
    );

    const posts = postsResult.rows as PostRow[];
    const commentsByPost = new Map<string, CommentRow[]>();

    if (posts.length > 0) {
      const commentsResult = await db.query(
        `SELECT id, post_id, author_name, content, status, created_at
         FROM community_post_comments
         WHERE post_id IN (
           SELECT id FROM community_posts
           WHERE status = 'approved' OR user_id = $1::uuid
           ORDER BY created_at DESC
           LIMIT 30
         )
           AND (status = 'approved' OR user_id = $1::uuid)
         ORDER BY created_at ASC
         LIMIT 300`,
        [auth.identity.databaseUserId]
      );
      for (const row of commentsResult.rows as CommentRow[]) {
        const list = commentsByPost.get(row.post_id) || [];
        list.push(row);
        commentsByPost.set(row.post_id, list);
      }
    }

    return NextResponse.json(
      {
        viewer: { name: auth.identity.fullName },
        posts: posts.map((post) => {
          const { isAdminPost, isOfficialBrand } = resolvePostAuthorFlags(post);
          return {
            id: post.id,
            authorName: post.author_name,
            isAdminPost,
            isOfficialBrand,
            content: sanitizeKeepLadoLinks(String(post.content || "")),
            imageUrl: post.image_url,
            status: post.status || "approved",
            moderationNote: post.moderation_note,
            likesCount: Number(post.likes_count || 0),
            commentsCount: Number(post.comments_count || 0),
            viewerHasLiked: Boolean(post.viewer_has_liked),
            createdAt: post.created_at,
            comments: (commentsByPost.get(post.id) || []).map((c) => ({
              id: c.id,
              authorName: c.author_name,
              content: sanitizeKeepLadoLinks(String(c.content || "")),
              status: c.status || "approved",
              createdAt: c.created_at,
            })),
          };
        }),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        {
          viewer: { name: auth.identity.fullName },
          posts: [],
          migrationPending: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    console.error("Failed to fetch community feed:", error);
    return NextResponse.json({ error: "Could not load the community feed." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  const rateLimited = await enforceRateLimit(req, "community_post", 10, 3600);
  if (rateLimited) return rateLimited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (Array.isArray(body.images) && body.images.length > 1) {
    return NextResponse.json(
      { error: "Only 1 image per post is permitted." },
      { status: 400 }
    );
  }

  const rawContent = typeof body.content === "string" ? body.content.trim() : "";
  const linksStrippedCount = countNonLadoExternalUrls(rawContent);
  const sanitizedContent = sanitizeKeepLadoLinks(rawContent);

  if (!sanitizedContent || sanitizedContent.length > 1500) {
    return NextResponse.json(
      { error: "Post text must be between 1 and 1500 characters." },
      { status: 400 }
    );
  }

  const expectedSupabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const safeImageUrl = sanitizeCommunityImageUrl(body.imageUrl, expectedSupabaseOrigin);
  // Derived from the URL on the server: a client-supplied path could name another member's file.
  const storagePath = safeImageUrl && expectedSupabaseOrigin
    ? ownCommunityStoragePath(
        safeImageUrl,
        expectedSupabaseOrigin,
        process.env.SUPABASE_COMMUNITY_BUCKET?.trim() || "community-media",
        auth.identity.databaseUserId
      )
    : null;
  if (body.imageUrl && !storagePath) {
    return NextResponse.json(
      { error: "Only uploaded Supabase community media is accepted (1 image max)." },
      { status: 400 }
    );
  }

  try {
    const decision = await moderateCommunitySubmission({
      kind: "post",
      content: sanitizedContent,
      linksStrippedCount,
    });
    const inserted = await db.query(
      `INSERT INTO community_posts (user_id, author_name, content, image_url, storage_path, status, moderation_note)
       VALUES ($1::uuid, $2, $3, $4, $5, $6, $7)
       RETURNING id, author_name, content, image_url, status, moderation_note, likes_count, comments_count, created_at`,
      [
        auth.identity.databaseUserId,
        auth.identity.fullName,
        sanitizedContent,
        safeImageUrl,
        storagePath,
        decision.status,
        decision.moderationNote,
      ]
    );

    const row = inserted.rows[0] as Omit<PostRow, "viewer_has_liked">;
    const authorMeta = await db.query(
      `SELECT u.email AS author_email,
              u.role AS author_role,
              EXISTS (
                SELECT 1
                FROM public.staff_accounts sa
                WHERE sa.is_active = TRUE AND lower(sa.email) = lower(u.email)
              ) AS is_staff_author
         FROM public.users u
        WHERE u.id = $1::uuid
        LIMIT 1`,
      [auth.identity.databaseUserId]
    );
    const meta = (authorMeta.rows[0] || {}) as {
      author_email?: string | null;
      author_role?: string | null;
      is_staff_author?: boolean | null;
    };
    const { isAdminPost, isOfficialBrand } = resolvePostAuthorFlags({
      author_name: row.author_name,
      author_email: meta.author_email,
      author_role: meta.author_role,
      is_staff_author: meta.is_staff_author,
      moderation_note: row.moderation_note,
    });
    return NextResponse.json(
      {
        ok: true,
        autoPublished: decision.status === "approved",
        heldForReview: decision.status === "pending",
        moderationSource: decision.source,
        linksStripped: linksStrippedCount > 0,
        post: {
          id: row.id,
          authorName: row.author_name,
          isAdminPost,
          isOfficialBrand,
          content: row.content,
          imageUrl: row.image_url,
          status: row.status || "approved",
          moderationNote: row.moderation_note,
          likesCount: Number(row.likes_count || 0),
          commentsCount: Number(row.comments_count || 0),
          viewerHasLiked: false,
          createdAt: row.created_at,
          comments: [],
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { error: "Community feed database migration 032_community_feed.sql has not been applied yet." },
        { status: 503 }
      );
    }
    console.error("Failed to publish community post:", error);
    return NextResponse.json({ error: "Could not publish your post right now." }, { status: 500 });
  }
}
