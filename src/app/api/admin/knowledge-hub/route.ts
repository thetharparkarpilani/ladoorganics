import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  STARTER_KNOWLEDGE_DOCS,
  STARTER_KNOWLEDGE_WORKFLOWS,
  slugifyKnowledgeKey,
  validateWorkflowNodes,
} from "@/lib/knowledge-hub-seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function isMissingSchema(error: unknown): boolean {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "42P01" || code === "42703";
}

/**
 * Advisory-locked AI memory sync executed on the caller's transaction client so
 * doc writes and ai_memory_items stay 100% atomic (zero drift / zero TOCTOU).
 */
async function syncDocToAiMemoryTx(
  client: PoolClient,
  doc: { slug: string; title: string; summary: string; contentMd: string; syncToAi: boolean }
) {
  const trigger = `knowledge_doc:${doc.slug}`;
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [trigger]);

  if (!doc.syncToAi) {
    await client.query(
      "UPDATE public.ai_memory_items SET status = 'archived', updated_at = NOW() WHERE trigger_context = $1::text AND status = 'active'",
      [trigger]
    );
    return;
  }

  const safeTitle = doc.title.trim().slice(0, 180);
  const combined = [doc.summary.trim(), doc.contentMd.trim()].filter(Boolean).join(" — ");
  const snippet = combined.replace(/\s+/g, " ").trim().slice(0, 1800);
  if (safeTitle.length < 3 || snippet.length < 5) {
    await client.query(
      "UPDATE public.ai_memory_items SET status = 'archived', updated_at = NOW() WHERE trigger_context = $1::text AND status = 'active'",
      [trigger]
    );
    return;
  }

  const existing = await client.query(
    "SELECT id::text FROM public.ai_memory_items WHERE trigger_context = $1::text AND status = 'active' ORDER BY updated_at DESC LIMIT 1",
    [trigger]
  );
  if (existing.rows[0]) {
    await client.query(
      `UPDATE public.ai_memory_items
          SET title = $2::text, content = $3::text, owner_verified = TRUE, confidence = 0.940, updated_at = NOW()
        WHERE id = $1::uuid`,
      [String(existing.rows[0].id), safeTitle, snippet]
    );
  } else {
    await client.query(
      `INSERT INTO public.ai_memory_items(
         scope, domain, trigger_context, title, content, source_type, confidence, owner_verified, status
       )
       VALUES('global', 'farm_fact', $1::text, $2::text, $3::text, 'manual', 0.940, TRUE, 'active')`,
      [trigger, safeTitle, snippet]
    );
  }
}

/**
 * Owner-only batched starter bootstrap/upgrade executed inside a single transaction.
 * - Inserts missing starter docs/workflows in 2 batched queries (never called from GET).
 * - Upgrades ONLY unmodified starter workflows (updated_at <= created_at + 5s AND no dataSource yet),
 *   so customized flows and dataSource-less v2 user edits are NEVER overwritten.
 * - Syncs newly added or active sync_to_ai starter docs into ai_memory_items atomically.
 */
async function upgradeStarterBlueprints(actorEmail: string) {
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('lado_knowledge_hub_seed')::bigint)");

    const docPayload = STARTER_KNOWLEDGE_DOCS.map((doc) => ({
      slug: doc.slug,
      folder: doc.folder,
      title: doc.title,
      summary: doc.summary,
      content_md: doc.contentMd,
      checklist_json: doc.checklist,
      tags: doc.tags,
      is_pinned: doc.isPinned,
      sync_to_ai: doc.syncToAi,
      sort_order: doc.sortOrder,
    }));

    const insertedDocs = await client.query(
      `INSERT INTO public.lado_knowledge_docs(
         slug, folder, title, summary, content_md, checklist_json, tags,
         is_pinned, sync_to_ai, sort_order, updated_by
       )
       SELECT r.slug, r.folder, r.title, r.summary, r.content_md, r.checklist_json,
              ARRAY(SELECT jsonb_array_elements_text(COALESCE(r.tags, '[]'::jsonb))),
              r.is_pinned, r.sync_to_ai, r.sort_order, $2::text
         FROM jsonb_to_recordset($1::jsonb) AS r(
           slug text, folder text, title text, summary text, content_md text,
           checklist_json jsonb, tags jsonb, is_pinned boolean, sync_to_ai boolean, sort_order int
         )
       ON CONFLICT (slug) DO NOTHING
       RETURNING slug, title, summary, content_md, sync_to_ai`,
      [JSON.stringify(docPayload), actorEmail]
    );

    const insertedSlugs = new Set(insertedDocs.rows.map((r) => String(r.slug)));
    for (const row of insertedDocs.rows) {
      if (row.sync_to_ai) {
        await syncDocToAiMemoryTx(client, {
          slug: String(row.slug),
          title: String(row.title),
          summary: String(row.summary || ""),
          contentMd: String(row.content_md || ""),
          syncToAi: true,
        });
      }
    }

    // Ensure any previously seeded active starter doc marked sync_to_ai also has an ai_memory_items row.
    const existingSynced = await client.query(
      `SELECT slug, title, summary, content_md
         FROM public.lado_knowledge_docs
        WHERE status = 'active' AND sync_to_ai = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM public.ai_memory_items m
             WHERE m.trigger_context = ('knowledge_doc:' || slug) AND m.status = 'active'
          )`
    );
    for (const row of existingSynced.rows) {
      if (insertedSlugs.has(String(row.slug))) continue;
      await syncDocToAiMemoryTx(client, {
        slug: String(row.slug),
        title: String(row.title),
        summary: String(row.summary || ""),
        contentMd: String(row.content_md || ""),
        syncToAi: true,
      });
    }

    const wfPayload = STARTER_KNOWLEDGE_WORKFLOWS.map((wf) => ({
      slug: wf.slug,
      name: wf.name,
      category: wf.category,
      summary: wf.summary,
      enabled: wf.enabled,
      nodes_json: wf.nodes,
    }));

    const insertedWfs = await client.query(
      `INSERT INTO public.lado_knowledge_workflows(
         slug, name, category, summary, enabled, nodes_json, updated_by
       )
       SELECT r.slug, r.name, r.category, r.summary, r.enabled, r.nodes_json, $2::text
         FROM jsonb_to_recordset($1::jsonb) AS r(
           slug text, name text, category text, summary text, enabled boolean, nodes_json jsonb
         )
       ON CONFLICT (slug) DO NOTHING`,
      [JSON.stringify(wfPayload), actorEmail]
    );

    const upgradedWfs = await client.query(
      `UPDATE public.lado_knowledge_workflows AS t
          SET name = r.name,
              category = r.category,
              summary = r.summary,
              nodes_json = r.nodes_json,
              updated_by = $2::text,
              updated_at = NOW()
         FROM jsonb_to_recordset($1::jsonb) AS r(
           slug text, name text, category text, summary text, enabled boolean, nodes_json jsonb
         )
        WHERE t.slug = r.slug
          AND t.updated_at <= t.created_at + INTERVAL '5 seconds'
          AND NOT EXISTS (
            SELECT 1
              FROM jsonb_array_elements(COALESCE(t.nodes_json, '[]'::jsonb)) AS elem
             WHERE COALESCE(NULLIF(btrim(elem->>'dataSource'), ''), '') <> ''
          )`,
      [JSON.stringify(wfPayload), actorEmail]
    );

    await client.query("COMMIT");
    return {
      addedDocs: insertedDocs.rowCount ?? 0,
      addedWorkflows: insertedWfs.rowCount ?? 0,
      upgradedWorkflows: upgradedWfs.rowCount ?? 0,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function GET(req: NextRequest) {
  const actor = await getAdminActor(req, "content");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  const limited = await enforceRateLimit(req, "admin_knowledge_hub_read", 60, 300);
  if (limited) return limited;

  try {
    // Strictly read-only: zero seeding or writes happen on GET.
    const [docsRes, workflowsRes, liveStatsRes] = await Promise.all([
      db.query(
        `SELECT id::text, slug, folder, title, summary, content_md, checklist_json,
                tags, is_pinned, sync_to_ai, status, sort_order, updated_by, created_at, updated_at
           FROM public.lado_knowledge_docs
          WHERE status = 'active'
          ORDER BY is_pinned DESC, folder ASC, sort_order ASC, updated_at DESC`
      ),
      db.query(
        `SELECT id::text, slug, name, category, summary, enabled, nodes_json, updated_by, created_at, updated_at
           FROM public.lado_knowledge_workflows
          ORDER BY category ASC, name ASC`
      ),
      db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM public.lado_agents WHERE enabled = TRUE) AS active_agents,
           (SELECT COUNT(*)::int FROM public.blog_posts WHERE status = 'draft') AS draft_blogs,
           (SELECT COUNT(*)::int FROM public.products WHERE is_active = TRUE) AS active_products`
      ).catch(() => ({ rows: [{}] })),
    ]);

    return NextResponse.json(
      {
        docs: docsRes.rows,
        workflows: workflowsRes.rows,
        liveStats: liveStatsRes.rows[0] || {},
        isOwner: actor.role === "owner",
      },
      { headers }
    );
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json(
        { error: "Apply migration 054_knowledge_hub_docs_and_workflows.sql first." },
        { status: 503, headers }
      );
    }
    console.error("Knowledge Hub load failed:", error);
    return NextResponse.json({ error: "Unable to load Knowledge Hub." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const actor = await getAdminActor(req, "content");
  if (!actor) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  const limited = await enforceRateLimit(req, "admin_knowledge_hub_write", 40, 300);
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);
  const isOwner = actor.role === "owner";

  try {
    if (action === "upgrade_starter_blueprints") {
      if (!isOwner) {
        return NextResponse.json({ error: "Only the account owner can refresh starter blueprints." }, { status: 403, headers });
      }
      const stats = await upgradeStarterBlueprints(actor.email);
      return NextResponse.json({ ok: true, ...stats }, { headers });
    }

    if (action === "create_doc") {
      const title = clean(body?.title, 160);
      const folder = clean(body?.folder, 60) || "Notes & Ideas";
      const summary = clean(body?.summary, 320);
      const contentMd = clean(body?.contentMd, 30000);
      const checklist = Array.isArray(body?.checklist)
        ? body.checklist.map((item: unknown) => clean(item, 240)).filter(Boolean).slice(0, 30)
        : [];
      const tags = Array.isArray(body?.tags)
        ? body.tags.map((item: unknown) => clean(item, 32).toLowerCase()).filter(Boolean).slice(0, 12)
        : [];
      const isPinned = body?.isPinned === true;
      if (title.length < 2) {
        return NextResponse.json({ error: "Enter a document title (at least 2 characters)." }, { status: 400, headers });
      }
      if (folder.length < 2) {
        return NextResponse.json({ error: "Folder name must be at least 2 characters." }, { status: 400, headers });
      }
      if (body?.syncToAi === true && !isOwner) {
        return NextResponse.json({ error: "Only the account owner can share docs directly into AI memory." }, { status: 403, headers });
      }
      const syncToAi = isOwner && body?.syncToAi === true;
      const slug = `${slugifyKnowledgeKey(title)}-${randomBytes(2).toString("hex")}`;

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const res = await client.query(
          `INSERT INTO public.lado_knowledge_docs(
             slug, folder, title, summary, content_md, checklist_json, tags,
             is_pinned, sync_to_ai, sort_order, updated_by
           )
           VALUES($1::text, $2::text, $3::text, $4::text, $5::text, $6::jsonb, $7::text[], $8::boolean, $9::boolean, 200, $10::text)
           RETURNING id::text, slug, folder, title, summary, content_md, checklist_json, tags, is_pinned, sync_to_ai, status, sort_order, updated_by, created_at, updated_at`,
          [slug, folder, title, summary, contentMd, JSON.stringify(checklist), tags, isPinned, syncToAi, actor.email]
        );
        if (syncToAi) {
          await syncDocToAiMemoryTx(client, { slug, title, summary, contentMd, syncToAi: true });
        }
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, doc: res.rows[0] }, { status: 201, headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "update_doc") {
      const id = clean(body?.id, 40);
      const title = clean(body?.title, 160);
      const folder = clean(body?.folder, 60) || "Startup & Business";
      const summary = clean(body?.summary, 320);
      const contentMd = clean(body?.contentMd, 30000);
      const checklist = Array.isArray(body?.checklist)
        ? body.checklist.map((item: unknown) => clean(item, 240)).filter(Boolean).slice(0, 30)
        : [];
      const tags = Array.isArray(body?.tags)
        ? body.tags.map((item: unknown) => clean(item, 32).toLowerCase()).filter(Boolean).slice(0, 12)
        : [];
      const isPinned = body?.isPinned === true;
      if (!UUID_RE.test(id) || title.length < 2) {
        return NextResponse.json({ error: "Valid document ID and title (2+ chars) required." }, { status: 400, headers });
      }
      if (folder.length < 2) {
        return NextResponse.json({ error: "Folder name must be at least 2 characters." }, { status: 400, headers });
      }
      const requestedSync = body?.syncToAi === true;
      if (!isOwner && requestedSync) {
        return NextResponse.json({ error: "Only the account owner can share docs directly into AI memory." }, { status: 403, headers });
      }

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const res = await client.query(
          `UPDATE public.lado_knowledge_docs
              SET folder = $2::text,
                  title = $3::text,
                  summary = $4::text,
                  content_md = $5::text,
                  checklist_json = $6::jsonb,
                  tags = $7::text[],
                  is_pinned = $8::boolean,
                  sync_to_ai = CASE WHEN $9::boolean THEN $10::boolean ELSE sync_to_ai END,
                  updated_by = $11::text,
                  updated_at = NOW()
            WHERE id = $1::uuid AND status = 'active'
              AND ($9::boolean OR sync_to_ai = FALSE)
            RETURNING id::text, slug, folder, title, summary, content_md, checklist_json, tags, is_pinned, sync_to_ai, status, sort_order, updated_by, created_at, updated_at`,
          [id, folder, title, summary, contentMd, JSON.stringify(checklist), tags, isPinned, isOwner, requestedSync, actor.email]
        );
        if (!res.rows[0]) {
          await client.query("ROLLBACK");
          const exists = await db.query(
            "SELECT sync_to_ai FROM public.lado_knowledge_docs WHERE id = $1::uuid AND status = 'active' LIMIT 1",
            [id]
          );
          if (exists.rows[0]?.sync_to_ai) {
            return NextResponse.json({ error: "Only the account owner can edit AI-synced docs." }, { status: 403, headers });
          }
          return NextResponse.json({ error: "Document not found." }, { status: 404, headers });
        }
        if (isOwner) {
          await syncDocToAiMemoryTx(client, {
            slug: String(res.rows[0].slug),
            title,
            summary,
            contentMd,
            syncToAi: requestedSync,
          });
        }
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, doc: res.rows[0] }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "archive_doc") {
      const id = clean(body?.id, 40);
      if (!UUID_RE.test(id)) return NextResponse.json({ error: "Valid document ID required." }, { status: 400, headers });

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const res = await client.query(
          `UPDATE public.lado_knowledge_docs
              SET status = 'archived', updated_by = $2::text, updated_at = NOW()
            WHERE id = $1::uuid AND status = 'active'
              AND ($3::boolean OR sync_to_ai = FALSE)
            RETURNING slug`,
          [id, actor.email, isOwner]
        );
        if (!res.rows[0]) {
          await client.query("ROLLBACK");
          const exists = await db.query(
            "SELECT sync_to_ai FROM public.lado_knowledge_docs WHERE id = $1::uuid AND status = 'active' LIMIT 1",
            [id]
          );
          if (exists.rows[0]?.sync_to_ai) {
            return NextResponse.json({ error: "Only the account owner can archive AI-synced docs." }, { status: 403, headers });
          }
          return NextResponse.json({ error: "Active document not found." }, { status: 404, headers });
        }
        if (isOwner && res.rows[0]?.slug) {
          await syncDocToAiMemoryTx(client, {
            slug: String(res.rows[0].slug),
            title: "",
            summary: "",
            contentMd: "",
            syncToAi: false,
          });
        }
        await client.query("COMMIT");
        return NextResponse.json({ ok: true }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "create_workflow") {
      const name = clean(body?.name, 140);
      const category = clean(body?.category, 50) || "Admin · Operations";
      const summary = clean(body?.summary, 320);
      const nodes = validateWorkflowNodes(body?.nodes);
      if (name.length < 2) {
        return NextResponse.json({ error: "Enter a workflow name (2+ characters)." }, { status: 400, headers });
      }
      if (category.length < 2) {
        return NextResponse.json({ error: "Workflow category must be at least 2 characters." }, { status: 400, headers });
      }
      const slug = `${slugifyKnowledgeKey(name)}-${randomBytes(2).toString("hex")}`;
      const res = await db.query(
        `INSERT INTO public.lado_knowledge_workflows(slug, name, category, summary, enabled, nodes_json, updated_by)
         VALUES($1::text, $2::text, $3::text, $4::text, TRUE, $5::jsonb, $6::text)
         RETURNING id::text, slug, name, category, summary, enabled, nodes_json, updated_by, created_at, updated_at`,
        [
          slug,
          name,
          category,
          summary,
          JSON.stringify(
            nodes.length
              ? nodes
              : [{ id: "step-1", type: "trigger", title: "Start", detail: "Describe what triggers this workflow." }]
          ),
          actor.email,
        ]
      );
      return NextResponse.json({ ok: true, workflow: res.rows[0] }, { status: 201, headers });
    }

    if (action === "save_workflow") {
      const id = clean(body?.id, 40);
      const name = clean(body?.name, 140);
      const category = clean(body?.category, 50) || "Admin · Operations";
      const summary = clean(body?.summary, 320);
      const enabled = body?.enabled !== false;
      const nodes = validateWorkflowNodes(body?.nodes);
      if (!UUID_RE.test(id) || name.length < 2) {
        return NextResponse.json({ error: "Valid workflow ID and name (2+ chars) required." }, { status: 400, headers });
      }
      if (category.length < 2) {
        return NextResponse.json({ error: "Workflow category must be at least 2 characters." }, { status: 400, headers });
      }
      if (nodes.length === 0) {
        return NextResponse.json({ error: "Keep at least 1 step in the workflow." }, { status: 400, headers });
      }
      const res = await db.query(
        `UPDATE public.lado_knowledge_workflows
            SET name = $2::text,
                category = $3::text,
                summary = $4::text,
                enabled = $5::boolean,
                nodes_json = $6::jsonb,
                updated_by = $7::text,
                updated_at = NOW()
          WHERE id = $1::uuid
          RETURNING id::text, slug, name, category, summary, enabled, nodes_json, updated_by, created_at, updated_at`,
        [id, name, category, summary, enabled, JSON.stringify(nodes), actor.email]
      );
      if (!res.rows[0]) return NextResponse.json({ error: "Workflow not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true, workflow: res.rows[0] }, { headers });
    }

    if (action === "toggle_workflow") {
      const id = clean(body?.id, 40);
      const enabled = body?.enabled === true;
      if (!UUID_RE.test(id)) return NextResponse.json({ error: "Valid workflow ID required." }, { status: 400, headers });
      const res = await db.query(
        `UPDATE public.lado_knowledge_workflows
            SET enabled = $2::boolean, updated_by = $3::text, updated_at = NOW()
          WHERE id = $1::uuid
          RETURNING id::text, enabled`,
        [id, enabled, actor.email]
      );
      if (!res.rows[0]) return NextResponse.json({ error: "Workflow not found." }, { status: 404, headers });
      return NextResponse.json({ ok: true, workflow: res.rows[0] }, { headers });
    }

    return NextResponse.json({ error: "Unsupported Knowledge Hub action." }, { status: 400, headers });
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json(
        { error: "Apply migration 054_knowledge_hub_docs_and_workflows.sql first." },
        { status: 503, headers }
      );
    }
    console.error("Knowledge Hub action failed:", error);
    return NextResponse.json({ error: "Unable to save Knowledge Hub update." }, { status: 500, headers });
  }
}
