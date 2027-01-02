import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";
import { slugifyTitle } from "@/lib/central-ai-tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function sanitizeFaqs(raw: unknown): Array<{ q: string; a: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      q: sanitizeKeepLadoLinks(clean(item.q, 240)),
      a: sanitizeKeepLadoLinks(clean(item.a, 800)),
    }))
    .filter((item) => item.q.length > 0 && item.a.length > 0)
    .slice(0, 8);
}

function revalidateBlogRoutes(slug?: string | null) {
  try {
    revalidatePath("/blog");
    revalidatePath("/sitemap.xml");
    if (slug) revalidatePath(`/blog/${slug}`);
  } catch {
    // Non-fatal outside request cache context.
  }
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_blogs_read", 80, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "content");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });

  try {
    const id = clean(req.nextUrl.searchParams.get("id"), 40);
    if (id) {
      if (!UUID_RE.test(id)) return NextResponse.json({ error: "Invalid blog ID." }, { status: 400, headers });
      const single = await db.query(
        `SELECT id::text, slug, title, excerpt, content_md, seo_title, seo_description,
                faq_json, sources_json, author_name, status, published_at, created_at, updated_at
           FROM public.blog_posts
          WHERE id = $1::uuid
          LIMIT 1`,
        [id]
      );
      if (!single.rows[0]) return NextResponse.json({ error: "Blog not found." }, { status: 404, headers });
      return NextResponse.json({ post: single.rows[0] }, { headers });
    }

    const res = await db.query(
      `SELECT id::text, slug, title, excerpt, content_md, seo_title, seo_description,
              faq_json, sources_json, author_name, status, published_at, created_at, updated_at
         FROM public.blog_posts
        ORDER BY CASE status WHEN 'draft' THEN 0 WHEN 'published' THEN 1 ELSE 2 END,
                 COALESCE(published_at, created_at) DESC
        LIMIT 80`
    );
    return NextResponse.json({ posts: res.rows, isOwner: actor.role === "owner" }, { headers });
  } catch (error) {
    console.error("Failed to fetch admin blogs:", error);
    return NextResponse.json({ error: "Unable to load blogs." }, { status: 500, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_blogs_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "content");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400, headers });
  }

  const title = clean(body.title, 180);
  const excerpt = sanitizeKeepLadoLinks(clean(body.excerpt, 450));
  const contentMd = sanitizeKeepLadoLinks(typeof body.content_md === "string" ? body.content_md.trim().slice(0, 25000) : "");
  const seoTitle = clean(body.seo_title, 90) || title.slice(0, 65);
  const seoDescription = clean(body.seo_description, 190) || excerpt.slice(0, 155) || title;
  const authorName = clean(body.author_name, 80) || "Lado Organics Farm";
  const faqs = sanitizeFaqs(body.faq_json);
  const requestedStatus = body.status === "published" && actor.role === "owner" ? "published" : "draft";

  if (title.length < 4 || contentMd.length < 20) {
    return NextResponse.json({ error: "Title and article body are required." }, { status: 400, headers });
  }

  const baseSlug = slugifyTitle(clean(body.slug, 90) || title);
  const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;

  try {
    const ins = await db.query(
      `INSERT INTO public.blog_posts(
         slug, title, excerpt, content_md, seo_title, seo_description, faq_json, sources_json,
         author_name, status, published_at, created_by
       )
       VALUES($1, $2, $3, $4, $5, $6, $7::jsonb, '[]'::jsonb, $8, $9, CASE WHEN $9 = 'published' THEN NOW() ELSE NULL END, $10)
       RETURNING id::text, slug, title, excerpt, content_md, seo_title, seo_description,
                 faq_json, sources_json, author_name, status, published_at, created_at, updated_at`,
      [slug, title, excerpt, contentMd, seoTitle, seoDescription, JSON.stringify(faqs), authorName, requestedStatus, actor.email]
    );
    const post = ins.rows[0];
    await db.query(
      "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('BLOG_POST_CREATED','blog_post',$1,$2::jsonb)",
      [String(post.id), JSON.stringify({ slug, status: requestedStatus, actor: actor.email })]
    );
    if (requestedStatus === "published") revalidateBlogRoutes(slug);
    return NextResponse.json({ ok: true, post }, { status: 201, headers });
  } catch (error) {
    console.error("Failed to create blog post:", error);
    return NextResponse.json({ error: "Could not create blog post." }, { status: 500, headers });
  }
}

export async function PATCH(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_blogs_write", 40, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "content");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });

  const body = await req.json().catch(() => null);
  const id = clean(body?.id, 40);
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Valid blog ID is required." }, { status: 400, headers });

  const title = clean(body.title, 180);
  const excerpt = sanitizeKeepLadoLinks(clean(body.excerpt, 450));
  const contentMd = sanitizeKeepLadoLinks(typeof body.content_md === "string" ? body.content_md.trim().slice(0, 25000) : "");
  const seoTitle = clean(body.seo_title, 90) || title.slice(0, 65);
  const seoDescription = clean(body.seo_description, 190) || excerpt.slice(0, 155) || title;
  const authorName = clean(body.author_name, 80) || "Lado Organics Farm";
  const faqs = sanitizeFaqs(body.faq_json);

  if (title.length < 4 || contentMd.length < 20) {
    return NextResponse.json({ error: "Title and article body are required." }, { status: 400, headers });
  }

  let requestedStatus: "draft" | "published" | null = null;
  if (body.status === "draft" || body.status === "published") {
    if (body.status === "published" && actor.role !== "owner") {
      return NextResponse.json({ error: "Only the account owner can publish blogs live." }, { status: 403, headers });
    }
    requestedStatus = body.status;
  }

  try {
    const existingRes = await db.query("SELECT slug, status FROM public.blog_posts WHERE id = $1::uuid LIMIT 1", [id]);
    if (!existingRes.rows[0]) return NextResponse.json({ error: "Blog post not found." }, { status: 404, headers });
    const oldSlug = String(existingRes.rows[0].slug);
    const currentStatus = String(existingRes.rows[0].status);
    if (currentStatus === "published" && actor.role !== "owner") {
      return NextResponse.json({ error: "Only the account owner can edit an already-published blog post." }, { status: 403, headers });
    }
    const rawSlugInput = clean(body.slug, 90);
    if (rawSlugInput && !/[a-z0-9]/i.test(rawSlugInput)) {
      return NextResponse.json({ error: "Enter a valid URL slug with letters or numbers." }, { status: 400, headers });
    }
    const nextSlug = rawSlugInput ? slugifyTitle(rawSlugInput) : oldSlug;
    if (!nextSlug || nextSlug.length < 2) {
      return NextResponse.json({ error: "Enter a valid URL slug with letters or numbers." }, { status: 400, headers });
    }
    const nextStatus = requestedStatus || currentStatus;

    const updated = await db.query(
      `UPDATE public.blog_posts
          SET slug = $2,
              title = $3,
              excerpt = $4,
              content_md = $5,
              seo_title = $6,
              seo_description = $7,
              faq_json = $8::jsonb,
              author_name = $9,
              status = $10,
              published_at = CASE WHEN $10 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
              updated_at = NOW()
        WHERE id = $1::uuid AND ($11::boolean OR status <> 'published')
      RETURNING id::text, slug, title, excerpt, content_md, seo_title, seo_description,
                faq_json, sources_json, author_name, status, published_at, created_at, updated_at`,
      [id, nextSlug, title, excerpt, contentMd, seoTitle, seoDescription, JSON.stringify(faqs), authorName, nextStatus, actor.role === "owner"]
    );
    const post = updated.rows[0];
    if (!post) {
      return NextResponse.json({ error: "Only the account owner can edit an already-published blog post." }, { status: 403, headers });
    }
    await db.query(
      "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('BLOG_POST_UPDATED','blog_post',$1,$2::jsonb)",
      [id, JSON.stringify({ slug: nextSlug, status: nextStatus, actor: actor.email })]
    );
    revalidateBlogRoutes(oldSlug);
    revalidateBlogRoutes(nextSlug);
    return NextResponse.json({ ok: true, post, url: `/blog/${nextSlug}` }, { headers });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
    if (code === "23505") {
      return NextResponse.json({ error: "That URL slug is already used by another blog post." }, { status: 409, headers });
    }
    console.error("Failed to update blog post:", error);
    return NextResponse.json({ error: "Could not save blog changes." }, { status: 500, headers });
  }
}

export async function DELETE(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_blogs_write", 20, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Only the account owner can delete blog posts." }, { status: 403, headers });
  }
  const id = clean(req.nextUrl.searchParams.get("id"), 40);
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Valid blog ID is required." }, { status: 400, headers });

  try {
    const deleted = await db.query(
      "DELETE FROM public.blog_posts WHERE id = $1::uuid RETURNING id::text, slug",
      [id]
    );
    if (!deleted.rows[0]) return NextResponse.json({ error: "Blog not found." }, { status: 404, headers });
    await db.query(
      "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('BLOG_POST_DELETED','blog_post',$1,$2::jsonb)",
      [id, JSON.stringify({ slug: deleted.rows[0].slug, actor: actor.email })]
    );
    revalidateBlogRoutes(String(deleted.rows[0].slug));
    return NextResponse.json({ ok: true, deleted: true }, { headers });
  } catch (error) {
    console.error("Failed to delete blog post:", error);
    return NextResponse.json({ error: "Could not delete blog post." }, { status: 500, headers });
  }
}
