import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedCronRequest } from "@/lib/internal-auth";
import { drainAgentQueue } from "@/lib/agent-queue-worker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };

function authorized(req: NextRequest): boolean {
  return isAuthorizedCronRequest(req);
}

async function monitor(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  const checkedAt = new Date().toISOString();
  const started = Date.now();
  try {
    await db.query("SELECT 1 AS database_ok");
    const [queue, agents, integrations] = await Promise.all([
      db.query("SELECT COUNT(*) FILTER (WHERE status='queued')::int AS queued,COUNT(*) FILTER (WHERE status='running')::int AS running,COUNT(*) FILTER (WHERE status='failed')::int AS failed,COUNT(*) FILTER (WHERE status='running' AND started_at<NOW()-INTERVAL '10 minutes')::int AS stale_running FROM public.lado_agent_tasks"),
      db.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE enabled)::int AS enabled,COUNT(*) FILTER (WHERE enabled AND runtime_ready)::int AS ready FROM public.lado_agents"),
      db.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE connection_status='connected')::int AS connected,COUNT(*) FILTER (WHERE connection_status='degraded')::int AS degraded FROM public.central_ai_integrations"),
    ]);
    const q = queue.rows[0] || { queued: 0, running: 0, failed: 0, stale_running: 0 };
    const a = agents.rows[0] || { total: 0, enabled: 0, ready: 0 };
    const i = integrations.rows[0] || { total: 0, connected: 0, degraded: 0 };
    const queueStatus = Number(q.stale_running) > 0 ? "degraded" : Number(q.failed) > 0 ? "degraded" : "healthy";
    const workforceStatus = Number(a.ready) === Number(a.total) && Number(a.total) > 0 ? "healthy" : "degraded";
    const integrationStatus = Number(i.degraded) > 0
      ? "degraded"
      : Number(i.total) > 0 && Number(i.connected) === Number(i.total)
        ? "healthy"
        : "unknown";
    const checks = [
      { key: "database", status: "healthy", latency: Date.now() - started, details: { reachable: true } },
      { key: "agent-queue", status: queueStatus, latency: null, details: q },
      { key: "agent-workforce", status: workforceStatus, latency: null, details: a },
      { key: "integrations", status: integrationStatus, latency: null, details: i },
    ];
    for (const check of checks) {
      await db.query(
        "INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details,checked_at) VALUES($1,$2,$3,$4::jsonb,$5::timestamptz)",
        [check.key, check.status, check.latency, JSON.stringify(check.details), checkedAt],
      );
    }
    if (Number(q.failed) > 0 || Number(q.stale_running) > 0) {
      const eventType = Number(q.stale_running) > 0 ? "agent_queue.stale_running" : "agent_queue.failed_tasks";
      const severity = Number(q.stale_running) > 0 ? "error" : "warning";
      const summary = Number(q.stale_running) > 0
        ? "Agent queue contains stale running tasks requiring recovery review."
        : "Agent queue contains failed tasks requiring review.";
      await db.query(
        "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) SELECT $1::text,$2::text,'central-ai-monitor',$3::text,$4::jsonb WHERE NOT EXISTS (SELECT 1 FROM public.central_ai_events WHERE event_type=$1::text AND created_at>NOW()-INTERVAL '30 minutes')",
        [eventType, severity, summary, JSON.stringify({ queue: q, checkedAt })],
      );
    }
    await db.query("DELETE FROM public.central_ai_health_checks WHERE checked_at<NOW()-INTERVAL '30 days'");

    // Self-healing: drain eligible queued or stale running tasks directly in-process.
    let recoveryDispatchScheduled = false;
    let recoveryResult = { claimed: 0, completed: 0, retried: 0, failed: 0, recovered: 0 };
    let queueAfter = q;
    if (Number(q.queued) > 0 || Number(q.stale_running) > 0) {
      try {
        recoveryResult = await drainAgentQueue({ maxBatches: 24, budgetMs: 28_000 });
        recoveryDispatchScheduled = true;
        const post = await db.query(
          "SELECT COUNT(*) FILTER (WHERE status='queued')::int AS queued,COUNT(*) FILTER (WHERE status='running')::int AS running,COUNT(*) FILTER (WHERE status='failed')::int AS failed,COUNT(*) FILTER (WHERE status='running' AND started_at<NOW()-INTERVAL '10 minutes')::int AS stale_running FROM public.lado_agent_tasks"
        );
        if (post.rows[0]) queueAfter = post.rows[0];
      } catch (err) {
        console.error("Monitor self-healing queue drain failed:", err);
      }
    }

    return NextResponse.json({ ok: true, checkedAt, durationMs: Date.now() - started, checks, queue: queueAfter, workforce: a, integrations: i, recoveryDispatchScheduled, recoveryResult, externalActionsTaken: false }, { headers });
  } catch (error) {
    console.error("Central AI proactive monitor failed:", error);
    return NextResponse.json({ error: "Central AI monitoring could not complete. No external action was taken." }, { status: 503, headers });
  }
}

export async function GET(req: NextRequest) { return monitor(req); }
export async function POST(req: NextRequest) { return monitor(req); }
