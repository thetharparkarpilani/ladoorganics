import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { planCentralAIMission } from "@/lib/central-ai-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

export async function GET(req: NextRequest) {
  const startedAt = Date.now();
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  try {
    const [missions, integrations, policies, events, knowledge, agents, tasks] = await Promise.all([
      db.query("SELECT id::text,title,objective,status,risk_level,plan,missing_information,created_at,updated_at FROM public.central_ai_missions WHERE owner_email=$1 ORDER BY updated_at DESC LIMIT 30", [actor.email]),
      db.query("SELECT provider_key,display_name,capability,connection_status,last_checked_at,last_error FROM public.central_ai_integrations ORDER BY display_name"),
      db.query("SELECT policy_key,title,description,risk_level,decision,enabled,updated_at FROM public.central_ai_policy_rules ORDER BY risk_level DESC,title"),
      db.query("SELECT id::text,event_type,severity,source,summary,details,created_at FROM public.central_ai_events ORDER BY created_at DESC LIMIT 20"),
      db.query("SELECT id::text,title,category,source_label,source_url,verification_status,verified_at,updated_at FROM public.central_ai_knowledge_items WHERE owner_email=$1 ORDER BY updated_at DESC LIMIT 40", [actor.email]),
      db.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE enabled)::int AS enabled,COUNT(*) FILTER (WHERE runtime_ready)::int AS ready FROM public.lado_agents"),
      db.query("SELECT COUNT(*) FILTER (WHERE status='queued')::int AS queued,COUNT(*) FILTER (WHERE status='running')::int AS running,COUNT(*) FILTER (WHERE status='failed')::int AS failed,COUNT(*) FILTER (WHERE status='completed')::int AS completed FROM public.lado_agent_tasks WHERE requested_by=$1", [actor.email]),
    ]);
    await db.query(
      "INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) SELECT 'central-ai-control-plane','healthy',$1,$2::jsonb WHERE NOT EXISTS (SELECT 1 FROM public.central_ai_health_checks WHERE component_key='central-ai-control-plane' AND checked_at>NOW()-INTERVAL '5 minutes')",
      [Date.now() - startedAt, JSON.stringify({ database: "reachable", agents: agents.rows[0] || {}, taskQueue: tasks.rows[0] || {} })],
    );
    const healthChecks = await db.query("SELECT DISTINCT ON (component_key) component_key,status,latency_ms,details,checked_at FROM public.central_ai_health_checks ORDER BY component_key,checked_at DESC LIMIT 20");
    const integrationRows = integrations.rows as Array<{ connection_status: string }>;
    return NextResponse.json({
      missions: missions.rows,
      integrations: integrations.rows,
      policies: policies.rows,
      events: events.rows,
      knowledge: knowledge.rows,
      healthChecks: healthChecks.rows,
      summary: {
        agents: agents.rows[0] || { total: 0, enabled: 0, ready: 0 },
        tasks: tasks.rows[0] || { queued: 0, running: 0, failed: 0, completed: 0 },
        missions: missions.rows.length,
        connectedIntegrations: integrationRows.filter((item) => item.connection_status === "connected").length,
        totalIntegrations: integrationRows.length,
      },
      execution: { mode: "deterministic_code_first", aiProviderCalled: false, externalActionsEnabled: false },
      owner: actor.role === "owner",
    }, { headers });
  } catch (error) {
    console.error("Central AI control plane load failed:", error);
    return NextResponse.json({ error: "Mission Control schema is not installed. Apply migration 042_central_ai_mission_control.sql and retry." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);
  if (!["plan_mission","save_knowledge","verify_knowledge"].includes(action)) return NextResponse.json({ error: "Unsupported control-plane action." }, { status: 400, headers });
  const objective = clean(body?.objective, 5000);
  if (action === "plan_mission" && objective.length < 12) return NextResponse.json({ error: "Describe the objective in at least 12 characters." }, { status: 400, headers });

  if (action === "save_knowledge") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can add business knowledge." }, { status: 403, headers });
    const title = clean(body?.title, 180);
    const content = clean(body?.content, 20000);
    const category = clean(body?.category, 40);
    const sourceLabel = clean(body?.sourceLabel, 180);
    const sourceUrl = clean(body?.sourceUrl, 1000);
    if (title.length < 2 || content.length < 5 || !["business","product","policy","technical","customer_support","compliance","decision"].includes(category)) {
      return NextResponse.json({ error: "Enter a title, useful content and a valid category." }, { status: 400, headers });
    }
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) return NextResponse.json({ error: "Knowledge source URLs must use HTTPS." }, { status: 400, headers });
    const saved = await db.query(
      "INSERT INTO public.central_ai_knowledge_items(owner_email,title,category,content,source_label,source_url,verification_status) VALUES($1,$2,$3,$4,$5,$6,'unverified') RETURNING id::text,title,category,verification_status,created_at",
      [actor.email,title,category,content,sourceLabel || null,sourceUrl || null],
    );
    await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('knowledge.created','info','central-ai','An unverified knowledge item was added for owner review.',$1::jsonb)", [JSON.stringify({ knowledgeId: saved.rows[0].id, owner: actor.email })]);
    return NextResponse.json({ ok: true, item: saved.rows[0] }, { status: 201, headers });
  }
  if (action === "verify_knowledge") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can verify business knowledge." }, { status: 403, headers });
    const id = clean(body?.id, 50);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Invalid knowledge item." }, { status: 400, headers });
    const verified = await db.query("UPDATE public.central_ai_knowledge_items SET verification_status='verified',verified_by=$2,verified_at=NOW(),updated_at=NOW() WHERE id=$1::uuid AND owner_email=$2 AND verification_status IN ('unverified','stale') AND (source_label IS NOT NULL OR source_url IS NOT NULL) RETURNING id::text,title", [id,actor.email]);
    if (!verified.rows[0]) return NextResponse.json({ error: "Item not found, already reviewed, or missing a source reference. Add a source before verification." }, { status: 409, headers });
    await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('knowledge.verified','info','central-ai','The owner verified a knowledge item.',$1::jsonb)", [JSON.stringify({ knowledgeId: id, owner: actor.email })]);
    return NextResponse.json({ ok: true, item: verified.rows[0] }, { headers });
  }
  const plan = planCentralAIMission(objective);
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      "INSERT INTO public.central_ai_missions(owner_email,title,objective,status,risk_level,plan,missing_information) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb) RETURNING id::text",
      [actor.email, plan.title, plan.objective, plan.status, plan.riskLevel, JSON.stringify(plan), JSON.stringify(plan.missingInformation)],
    );
    const missionId = String(inserted.rows[0].id);
    for (const step of plan.steps) {
      await client.query(
        "INSERT INTO public.central_ai_mission_steps(mission_id,step_order,title,description,agent_key,status,risk_level,requires_owner_approval,execution_mode,depends_on) VALUES($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10::int[])",
        [missionId, step.order, step.title, step.description, step.agentKey, "planned", step.riskLevel, step.requiresOwnerApproval, step.executionMode, step.dependsOn],
      );
    }
    await client.query(
      "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('mission.planned',$1,'central-ai',$2,$3::jsonb)",
      [plan.riskLevel === "critical" ? "warning" : "info", "A new owner-scoped mission plan was created.", JSON.stringify({ missionId, owner: actor.email, stepCount: plan.steps.length, riskLevel: plan.riskLevel })],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true, missionId, plan }, { status: 201, headers });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Central AI mission planning failed:", error);
    return NextResponse.json({ error: "The mission plan could not be saved. No work was executed." }, { status: 503, headers });
  } finally {
    client.release();
  }
}
