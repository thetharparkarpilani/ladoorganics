/**
 * Live database grounding context & pending-approval card builder for Lado AI (/api/admin/antigravity).
 * Extracted to keep route handler concise and maintainable (<800 lines).
 */
import { db } from "@/lib/db";
import { sanitizeKeepLadoLinks } from "@/lib/lado-internal-links";

export type StepLog = { label: string; detail: string; status: "done" | "note" | "warn" };

export type ArtifactCard = {
  kind: "blog" | "community" | "social" | "link" | "approval";
  title: string;
  preview: string;
  runId?: string;
  blogId?: string;
  communityPostId?: string;
  slug?: string;
  authorName?: string;
  contentMd?: string;
  seoTitle?: string;
  seoDescription?: string;
  faqs?: Array<{ q: string; a: string }>;
  href?: string;
  voiceScore?: number;
  status?: "draft" | "published";
  meta?: string;
};

export type LiveContext = {
  blogs: Array<{
    id: string;
    slug: string;
    title: string;
    status: string;
    excerpt: string;
    content_md: string;
    seo_title: string;
    seo_description: string;
    faq_json: Array<{ q: string; a: string }>;
    author_name: string;
    published_at: string | null;
  }>;
  pendingCommunityPosts: Array<{ id: string; author_name: string; content: string; created_at: string }>;
  pendingExecutorRuns: Array<{ id: string; tool_name: string; provider: string; status: string; prompt: string; output_json: Record<string, unknown> | null }>;
  agentApprovals: Array<{ approval_id: string; task_id: string; assigned_agent_key: string; title: string; risk_level: string }>;
  agentTasksAttention: Array<{ id: string; assigned_agent_key: string; title: string; status: string; requires_approval: boolean; last_error: string | null }>;
  pendingOrders: Array<{ order_number: string; total_inr: number; payment_method: string; payment_status: string; created_at: string }>;
  revenueInr: number;
  ordersTotal: number;
  variants: Array<{ name_en: string; label: string; sku: string; price_inr: number; stock_qty: number }>;
  socialDrafts: Array<{ id: string; platform: string; format: string; title: string; caption: string }>;
  counts: {
    customers: number;
    openTickets: number;
    pendingBookings: number;
    pendingSponsorships: number;
    pendingCommunity: number;
    cacheHits: number;
    openProposals: number;
    cattle: number;
    milk7dLitres: number;
    bilonaBatches: number;
  };
};

export async function loadFullLiveContext(): Promise<LiveContext> {
  const [
    blogsRes,
    pendingCommRes,
    runsRes,
    agentApprovalsRes,
    agentTasksRes,
    ordersRes,
    orderTotalsRes,
    variantsRes,
    socialRes,
    countsRes,
  ] = await Promise.all([
    db.query(
      `SELECT id::text, slug, title, status, COALESCE(excerpt, '') AS excerpt,
              COALESCE(content_md, '') AS content_md, COALESCE(seo_title, '') AS seo_title,
              COALESCE(seo_description, '') AS seo_description, faq_json,
              COALESCE(author_name, 'Lado Organics Farm') AS author_name, published_at
         FROM public.blog_posts
        ORDER BY created_at DESC
        LIMIT 20`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT id::text, author_name, content, created_at
         FROM public.community_posts
        WHERE status = 'pending'
        ORDER BY created_at DESC
        LIMIT 10`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT id::text, tool_name, provider, status, left(prompt, 140) AS prompt, output_json
         FROM public.ai_tool_runs
        WHERE status IN ('awaiting_approval', 'queued')
        ORDER BY created_at DESC
        LIMIT 10`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT a.id::text AS approval_id, a.task_id::text, t.assigned_agent_key, t.title, a.risk_level
         FROM public.lado_agent_approvals a
         JOIN public.lado_agent_tasks t ON t.id = a.task_id
        WHERE a.status = 'pending' AND a.expires_at > NOW() AND a.requested_action = 'execute_task'
        ORDER BY a.created_at ASC
        LIMIT 15`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT id::text, assigned_agent_key, title, status, requires_approval, left(COALESCE(last_error, ''), 120) AS last_error
         FROM public.lado_agent_tasks
        WHERE status IN ('needs_approval', 'queued', 'failed')
        ORDER BY created_at DESC
        LIMIT 15`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT order_number, total_inr, payment_method, payment_status, created_at
         FROM public.orders
        WHERE status = 'pending_confirmation'
        ORDER BY created_at DESC
        LIMIT 15`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT COUNT(*)::int AS orders_total,
              COALESCE(SUM(total_inr) FILTER (WHERE payment_status = 'paid'), 0)::bigint AS revenue_inr
         FROM public.orders
        WHERE status <> 'cancelled'`
    ).catch(() => ({ rows: [{ orders_total: 0, revenue_inr: 0 }] })),
    db.query(
      `SELECT p.name_en, v.label, v.sku, v.price_inr, v.stock_qty
         FROM public.product_variants v
         JOIN public.products p ON p.id = v.product_id
        WHERE p.is_active = TRUE
        ORDER BY v.stock_qty ASC, p.created_at ASC
        LIMIT 25`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT id::text, platform, format, title, left(caption, 220) AS caption
         FROM public.social_drafts
        WHERE status = 'draft'
        ORDER BY created_at DESC
        LIMIT 10`
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT
         (SELECT COUNT(*)::int FROM public.users WHERE role = 'customer') AS customers,
         (SELECT COUNT(*)::int FROM public.support_tickets WHERE status IN ('open','in_progress','waiting_customer')) AS open_tickets,
         (SELECT COUNT(*)::int FROM public.bhunga_bookings WHERE status = 'pending') AS pending_bookings,
         (SELECT COUNT(*)::int FROM public.sponsorships WHERE status = 'pending') AS pending_sponsorships,
         (SELECT COUNT(*)::int FROM public.community_posts WHERE status = 'pending') AS pending_community,
         (SELECT COALESCE(SUM(hit_count), 0)::int FROM public.ai_qa_cache) AS cache_hits,
         (SELECT COUNT(*)::int FROM public.ai_upgrade_proposals WHERE status = 'proposed') AS open_proposals,
         (SELECT COUNT(*)::int FROM public.farm_cattle) AS cattle,
         (SELECT COALESCE(SUM(yield_litres), 0)::numeric FROM public.farm_milk_logs WHERE log_date >= CURRENT_DATE - INTERVAL '7 days') AS milk_7d,
         (SELECT COUNT(*)::int FROM public.bilona_batches) AS bilona_batches`
    ).catch(() => ({ rows: [{}] })),
  ]);

  const c = countsRes.rows[0] || {};
  const t = orderTotalsRes.rows[0] || {};

  return {
    blogs: blogsRes.rows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      status: String(r.status),
      excerpt: String(r.excerpt || ""),
      content_md: String(r.content_md || ""),
      seo_title: String(r.seo_title || ""),
      seo_description: String(r.seo_description || ""),
      faq_json: Array.isArray(r.faq_json) ? (r.faq_json as Array<{ q: string; a: string }>) : [],
      author_name: String(r.author_name || "Lado Organics Farm"),
      published_at: r.published_at ? String(r.published_at) : null,
    })),
    pendingCommunityPosts: pendingCommRes.rows.map((r) => ({
      id: String(r.id),
      author_name: String(r.author_name || "Lado Member"),
      content: sanitizeKeepLadoLinks(String(r.content || "")),
      created_at: String(r.created_at || ""),
    })),
    pendingExecutorRuns: runsRes.rows.map((r) => ({
      id: String(r.id),
      tool_name: String(r.tool_name),
      provider: String(r.provider),
      status: String(r.status),
      prompt: String(r.prompt || ""),
      output_json: (r.output_json || null) as Record<string, unknown> | null,
    })),
    agentApprovals: agentApprovalsRes.rows.map((r) => ({
      approval_id: String(r.approval_id),
      task_id: String(r.task_id),
      assigned_agent_key: String(r.assigned_agent_key),
      title: String(r.title),
      risk_level: String(r.risk_level),
    })),
    agentTasksAttention: agentTasksRes.rows.map((r) => ({
      id: String(r.id),
      assigned_agent_key: String(r.assigned_agent_key),
      title: String(r.title),
      status: String(r.status),
      requires_approval: Boolean(r.requires_approval),
      last_error: r.last_error ? String(r.last_error) : null,
    })),
    pendingOrders: ordersRes.rows.map((r) => ({
      order_number: String(r.order_number),
      total_inr: Number(r.total_inr || 0),
      payment_method: String(r.payment_method || ""),
      payment_status: String(r.payment_status || ""),
      created_at: String(r.created_at || ""),
    })),
    revenueInr: Number(t.revenue_inr || 0),
    ordersTotal: Number(t.orders_total || 0),
    variants: variantsRes.rows.map((r) => ({
      name_en: String(r.name_en),
      label: String(r.label),
      sku: String(r.sku),
      price_inr: Number(r.price_inr || 0),
      stock_qty: Number(r.stock_qty || 0),
    })),
    socialDrafts: socialRes.rows.map((r) => ({
      id: String(r.id),
      platform: String(r.platform),
      format: String(r.format),
      title: String(r.title),
      caption: String(r.caption || ""),
    })),
    counts: {
      customers: Number(c.customers || 0),
      openTickets: Number(c.open_tickets || 0),
      pendingBookings: Number(c.pending_bookings || 0),
      pendingSponsorships: Number(c.pending_sponsorships || 0),
      pendingCommunity: Number(c.pending_community || 0),
      cacheHits: Number(c.cache_hits || 0),
      openProposals: Number(c.open_proposals || 0),
      cattle: Number(c.cattle || 0),
      milk7dLitres: Number(c.milk_7d || 0),
      bilonaBatches: Number(c.bilona_batches || 0),
    },
  };
}

export function buildPendingArtifactCards(ctx: LiveContext): ArtifactCard[] {
  const cards: ArtifactCard[] = [];
  const seenBlogIds = new Set<string>();
  for (const run of ctx.pendingExecutorRuns) {
    const out = run.output_json || {};
    const blogRef = (out.blogDraft || null) as Record<string, unknown> | null;
    const commRef = (out.communityDraft || null) as Record<string, unknown> | null;
    if (run.status === "awaiting_approval" && blogRef && blogRef.status !== "published" && blogRef.id) {
      const blogId = String(blogRef.id);
      seenBlogIds.add(blogId);
      const fullBlog = ctx.blogs.find((b) => b.id === blogId);
      cards.push({
        kind: "blog",
        title: String(fullBlog?.title || blogRef.title || "Draft Blog"),
        preview: String(fullBlog?.excerpt || blogRef.excerpt || "Draft blog ready to review and publish."),
        runId: run.id,
        blogId,
        slug: fullBlog?.slug || String(blogRef.slug || ""),
        authorName: fullBlog?.author_name || "Lado Organics Farm",
        contentMd: fullBlog?.content_md || "",
        seoTitle: fullBlog?.seo_title || "",
        seoDescription: fullBlog?.seo_description || "",
        faqs: fullBlog?.faq_json || [],
        status: "draft",
        meta: "Awaiting your approval",
      });
    }
    if (run.status === "awaiting_approval" && commRef && !out.communityPostId) {
      cards.push({
        kind: "community",
        title: "Pending Community Post",
        preview: sanitizeKeepLadoLinks(String(commRef.content || "")),
        runId: run.id,
        authorName: "Lado Organics Farm",
        status: "draft",
        meta: "Awaiting your approval",
      });
    }
    if (run.status === "queued") {
      cards.push({
        kind: "approval",
        title: `Stale queued run (${run.tool_name})`,
        preview: run.prompt,
        runId: run.id,
        meta: `${run.provider} · queued`,
      });
    }
  }
  for (const b of ctx.blogs) {
    if (b.status === "draft" && !seenBlogIds.has(b.id)) {
      cards.push({
        kind: "blog",
        title: b.title,
        preview: b.excerpt || b.content_md.slice(0, 220),
        blogId: b.id,
        slug: b.slug,
        authorName: b.author_name,
        contentMd: b.content_md,
        seoTitle: b.seo_title,
        seoDescription: b.seo_description,
        faqs: b.faq_json,
        status: "draft",
        meta: "Draft blog · ready to read/edit",
      });
    }
  }
  for (const p of ctx.pendingCommunityPosts) {
    cards.push({
      kind: "community",
      title: `Community Post by ${p.author_name}`,
      preview: p.content,
      communityPostId: p.id,
      authorName: p.author_name,
      status: "draft",
      meta: "Awaiting moderation",
    });
  }
  return cards;
}

export function summarizePendingStrip(ctx: LiveContext) {
  return {
    pendingOrders: ctx.pendingOrders.length,
    awaitingApprovals:
      ctx.pendingExecutorRuns.filter((r) => r.status === "awaiting_approval").length +
      ctx.agentApprovals.length,
    queuedRuns: ctx.pendingExecutorRuns.filter((r) => r.status === "queued").length,
    draftBlogs: ctx.blogs.filter((b) => b.status === "draft").length,
    draftSocial: ctx.socialDrafts.length,
    queuedTasks: ctx.agentTasksAttention.filter((t) => t.status === "queued").length,
    failedTasks: ctx.agentTasksAttention.filter((t) => t.status === "failed").length,
    openProposals: ctx.counts.openProposals,
  };
}
