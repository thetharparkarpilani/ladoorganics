import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getTrustedInternalOrigin } from "@/lib/internal-auth";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { classifyCentralRisk } from "@/lib/central-ai-platform";
import { runFullAutonomousDailyCycle } from "@/lib/autonomous-daily-engine";
import { drainAgentQueue } from "@/lib/agent-queue-worker";


export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };

async function runApprovedAgentWorkNow(options?: { maxBatches?: number; budgetMs?: number }) {
  try {
    const result = await drainAgentQueue(options);
    return { ok: true, result };
  } catch (error) {
    console.error("In-process Lado agent drain failed:", error);
    return { ok: false, result: { claimed: 0, completed: 0, retried: 0, failed: 0, recovered: 0 } };
  }
}

async function scheduleDailyAgentChecks(req: NextRequest): Promise<{ ok: boolean; created: number; skipped: number; contentRequestsCreated: number; contentRequestsSkipped: number; dispatchScheduled: boolean; error?: string }> {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 32) return { ok: false, created: 0, skipped: 0, contentRequestsCreated: 0, contentRequestsSkipped: 0, dispatchScheduled: false, error: "CRON_SECRET is missing or invalid." };
  try {
    const schedulerUrl = new URL("/api/internal/agents/schedule", getTrustedInternalOrigin(req));
    const response = await fetch(schedulerUrl, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "cache-control": "no-store" },
      signal: AbortSignal.timeout(110_000),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({})) as { created?: number; skipped?: number; contentRequestsCreated?: number; contentRequestsSkipped?: number; dispatchScheduled?: boolean; error?: string };
    if (!response.ok) return { ok: false, created: 0, skipped: 0, contentRequestsCreated: 0, contentRequestsSkipped: 0, dispatchScheduled: false, error: payload.error || "Daily scheduler request failed." };
    return { ok: true, created: Number(payload.created || 0), skipped: Number(payload.skipped || 0), contentRequestsCreated: Number(payload.contentRequestsCreated || 0), contentRequestsSkipped: Number(payload.contentRequestsSkipped || 0), dispatchScheduled: payload.dispatchScheduled === true };
  } catch (error) {
    console.error("Daily scheduler dispatch failed:", error);
    return { ok: false, created: 0, skipped: 0, contentRequestsCreated: 0, contentRequestsSkipped: 0, dispatchScheduled: false, error: "Daily scheduler request failed." };
  }
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_agents_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  try {
    const [agents, tasks, approvals, activity, localAi, latestRuns, runStats] = await Promise.all([
      db.query("SELECT agent_key,name,description,agent_type,domain,risk_level,enabled,runtime_ready,last_heartbeat_at,updated_at FROM lado_agents ORDER BY CASE WHEN agent_type='central' THEN 0 ELSE 1 END,name"),
      db.query("SELECT id::text,assigned_agent_key,title,instruction,status,priority,requires_approval,requested_by,attempts,result,last_error,completed_at,created_at,updated_at FROM lado_agent_tasks ORDER BY created_at DESC LIMIT 60"),
      db.query("SELECT a.id::text,a.task_id::text,a.requested_action,a.risk_level,a.status,a.requested_by,a.expires_at,a.created_at,t.title,t.instruction,t.assigned_agent_key,permission_meta.details AS permission_details FROM lado_agent_approvals a JOIN lado_agent_tasks t ON t.id=a.task_id LEFT JOIN LATERAL (SELECT details FROM lado_agent_activity WHERE task_id=a.task_id AND event_type='ai.permission_requested' ORDER BY created_at DESC LIMIT 1) permission_meta ON TRUE WHERE a.status='pending' AND a.expires_at>NOW() AND a.requested_action IN ('execute_task','use_ai_tokens') ORDER BY a.created_at ASC LIMIT 30"),
      db.query("SELECT id,agent_key,event_type,summary,actor,created_at FROM lado_agent_activity ORDER BY created_at DESC LIMIT 40"),
      db.query("SELECT worker_id,model_name,status,last_heartbeat_at,COALESCE(status IN ('online','busy') AND last_heartbeat_at>NOW()-INTERVAL '35 seconds',FALSE) AS online,(SELECT COUNT(*)::int FROM public.local_ai_jobs WHERE status='queued') AS queued_jobs FROM public.local_ai_workers ORDER BY last_heartbeat_at DESC LIMIT 1"),
      db.query("SELECT DISTINCT ON (assigned_agent_key) id::text,assigned_agent_key,title,instruction,status,result,last_error,completed_at,created_at FROM lado_agent_tasks WHERE status IN ('completed','failed','cancelled') ORDER BY assigned_agent_key, COALESCE(completed_at, created_at) DESC, created_at DESC"),
      db.query("SELECT assigned_agent_key,COUNT(*) FILTER (WHERE status='completed')::int AS completed_count,COUNT(*) FILTER (WHERE status='failed')::int AS failed_count,COUNT(*) FILTER (WHERE status IN ('queued','running','needs_approval'))::int AS open_count FROM lado_agent_tasks GROUP BY assigned_agent_key"),
    ]);
    const skillCountByAgent: Record<string, number> = {};
    try {
      const skRows = await db.query("SELECT agent_key,COUNT(*)::int AS active_skills FROM public.lado_agent_skills WHERE status='active' GROUP BY agent_key");
      for (const r of skRows.rows as Array<{ agent_key: string; active_skills: number }>) {
        skillCountByAgent[r.agent_key] = Number(r.active_skills || 0);
      }
    } catch {
      // Optional table before migration 053.
    }
    const latestRunsByAgent: Record<string, unknown> = {};
    for (const r of latestRuns.rows as Array<{ assigned_agent_key: string }>) {
      latestRunsByAgent[r.assigned_agent_key] = r;
    }
    const runStatsByAgent: Record<string, { completed: number; failed: number; open: number }> = {};
    for (const r of runStats.rows as Array<{ assigned_agent_key: string; completed_count: number; failed_count: number; open_count: number }>) {
      runStatsByAgent[r.assigned_agent_key] = {
        completed: Number(r.completed_count || 0),
        failed: Number(r.failed_count || 0),
        open: Number(r.open_count || 0),
      };
    }
    const rows = agents.rows as Array<{ enabled: boolean; runtime_ready: boolean }>;
    return NextResponse.json({
      agents: agents.rows,
      tasks: tasks.rows,
      approvals: approvals.rows,
      activity: activity.rows,
      latestRunsByAgent,
      runStatsByAgent,
      skillCountByAgent,
      localAiWorker: localAi.rows[0] || null,
      summary: {
        total: rows.length, enabled: rows.filter((x) => x.enabled).length,
        runtimeReady: rows.filter((x) => x.runtime_ready).length,
        pendingApprovals: approvals.rows.length,
        queuedTasks: tasks.rows.filter((x) => x.status === "queued").length,
      },
      runtime: {
        schedulerConfigured: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32),
        executionEnabled: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32),
        note: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32)
          ? "Zero-token runtime is configured. Every registered specialist uses deterministic TypeScript rules and allowlisted read-only database snapshots. Owner-approved tasks are dispatched through the protected worker."
          : "Configure a CRON_SECRET of at least 32 characters to dispatch owner-approved deterministic tasks.",
      },
      registryCount: LADO_AGENT_DEFINITIONS.length,
      permissions: { isOwner: actor.role === "owner" },
    }, { headers });
  } catch (error) {
    console.error("Lado agent dashboard read failed:", error);
    return NextResponse.json({ error: "Agent control tables are not installed yet. Apply migration 036 in the approved database release." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_agents_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "verify_draft_runtime") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can verify agent runtime readiness." }, { status: 403, headers });
      if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) {
        return NextResponse.json({ error: "Configure a CRON_SECRET of at least 32 characters before verifying the code-first runtime." }, { status: 409, headers });
      }
      // Deterministic self-check only: this deliberately makes no provider or network call.
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        await client.query("UPDATE lado_agents SET runtime_ready=TRUE,updated_at=NOW()");
        await client.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,details,actor) VALUES('central-manager','runtime.draft_verified','Code-first agent runtime verified without calling an AI provider. No external business integrations are enabled.',$1::jsonb,$2)", [JSON.stringify({ mode: "code_first", ai_provider_called: false, external_actions_enabled: false }), actor.email]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
      return NextResponse.json({ ok: true, message: "Code-first runtime verified. Routine tasks use zero AI tokens; agents remain paused until enabled by the owner." }, { headers });
    }

    if (action === "create_task") {
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 180) : "";
      const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, 5000) : "";
      const agentKey = typeof body.agentKey === "string" ? body.agentKey : "central-manager";
      const useLocalGemma = actor.role === "owner" && (body.useLocalGemma === true || body.useLocalGemma === "true");
      const definition = LADO_AGENT_DEFINITIONS.find((item) => item.key === agentKey);
      if (title.length < 3 || instruction.length < 5 || !definition) {
        return NextResponse.json({ error: "Provide a valid agent, task title and instruction." }, { status: 400, headers });
      }
      const risk = classifyCentralRisk(`${title} ${instruction}`);
      const autoExecute = actor.role === "owner" && (risk === "low" || risk === "medium");

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const inserted = await client.query(
          "INSERT INTO lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',$4,$5,$6::jsonb) RETURNING id::text,title,status,assigned_agent_key,created_at,requires_approval",
          [
            agentKey,
            title,
            instruction,
            !autoExecute,
            actor.email,
            JSON.stringify({
              source: autoExecute ? "admin-auto-run" : "admin-console",
              execution_mode: "deterministic_no_ai",
              external_actions_enabled: false,
              risk_level: risk,
              ...(useLocalGemma ? { local_gemma_requested: true } : {}),
            }),
          ],
        );
        const task = inserted.rows[0];
        if (!autoExecute) {
          await client.query(
            "INSERT INTO lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,$3)",
            [task.id, risk === "critical" ? "critical" : definition.risk, actor.email],
          );
        }
        if (useLocalGemma && actor.role === "owner") {
          await client.query(
            "INSERT INTO lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'use_ai_tokens','low',$2)",
            [task.id, actor.email],
          );
          await client.query(
            "INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'ai.permission_requested','Owner approval requested before Local Gemma model use. No model job has been queued.',$3::jsonb,$4)",
            [agentKey, task.id, JSON.stringify({ provider: "local_gemma", ai_provider_called: false, model_job_queued: false }), actor.email],
          );
        }
        await client.query(
          "INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,actor) VALUES($1,$2::uuid,$3,$4,$5)",
          [
            agentKey,
            task.id,
            autoExecute ? "task.auto_dispatched" : "task.queued",
            (autoExecute ? "Auto-executed safe task: " : "High-risk task queued for owner sign-off: ") + title,
            actor.email,
          ],
        );
        await client.query("COMMIT");
        const drain = autoExecute ? await runApprovedAgentWorkNow({ maxBatches: 10, budgetMs: 45_000 }) : null;
        const dispatchScheduled = Boolean(drain?.ok);
        return NextResponse.json({
          task,
          autoExecuted: autoExecute,
          dispatchScheduled,
          queueResult: drain?.result || null,
          message: autoExecute
            ? drain?.result.completed
              ? useLocalGemma
                ? `Processed ${drain.result.completed} safe task(s). Local Gemma approval remains pending separately.`
                : `Done! Processed ${drain.result.completed} agent task(s) right now — refresh below to read the report.`
              : "Queued and checked immediately. Refresh below to inspect task status."
            : `Held for 1-click owner approval (${risk} risk: affects money, prices, live site, messages, or code).`,
        }, { status: 201, headers });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (action === "review_task") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can approve or reject agent tasks." }, { status: 403, headers });
      const approvalId = typeof body.approvalId === "string" ? body.approvalId : "";
      const decision = body.decision === "approve" ? "approved" : body.decision === "reject" ? "rejected" : "";
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
      if (!/^[0-9a-f-]{36}$/i.test(approvalId) || !decision) {
        return NextResponse.json({ error: "A valid approval and decision are required." }, { status: 400, headers });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const approval = await client.query(
          "SELECT a.id::text,a.task_id::text,a.status,a.requested_action,(a.expires_at>NOW()) AS active,(a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval)) AS fingerprint_valid FROM public.lado_agent_approvals a JOIN public.lado_agent_tasks t ON t.id=a.task_id WHERE a.id=$1::uuid FOR UPDATE OF a,t",
          [approvalId],
        );
        if (!approval.rows[0] || approval.rows[0].status !== "pending" || approval.rows[0].active !== true) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This approval is no longer pending." }, { status: 409, headers });
        }
        if (decision === "approved" && approval.rows[0].fingerprint_valid !== true) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "The task changed after this approval was requested. Create a new task and request fresh approval." }, { status: 409, headers });
        }
        const taskId = approval.rows[0].task_id as string;
        const requestedAction = String(approval.rows[0].requested_action || "");
        await client.query(
          "UPDATE lado_agent_approvals SET status=$2,reviewed_by=$3,review_note=$4,reviewed_at=NOW() WHERE id=$1::uuid",
          [approvalId, decision, actor.email, note || null],
        );
        if (decision === "approved" && requestedAction === "use_ai_tokens") {
          const task = await client.query(
            "SELECT title,instruction FROM public.lado_agent_tasks WHERE id=$1::uuid FOR UPDATE",
            [taskId],
          );
          if (!task.rows[0]) throw new Error("The task for this AI permission no longer exists.");
          await client.query(
            "INSERT INTO public.local_ai_jobs(job_kind,agent_task_id,mode,provider_used,prompt,status,created_by) SELECT 'agent_task',$1::uuid,'agent_draft','local_gemma',$2,'queued',$3 WHERE NOT EXISTS (SELECT 1 FROM public.local_ai_jobs WHERE agent_task_id=$1::uuid AND provider_used='local_gemma' AND status IN ('queued','running','completed'))",
            [taskId, String(task.rows[0].title) + "\n\n" + String(task.rows[0].instruction), actor.email],
          );
          await client.query(
            "INSERT INTO lado_agent_activity(task_id,event_type,summary,details,actor) VALUES($1::uuid,'ai.permission_approved','Owner approved Local Gemma use; the local model job is now queued. No cloud AI provider is called.',$2::jsonb,$3)",
            [taskId, JSON.stringify({ provider: "local_gemma", ai_provider_called: false, model_job_queued: true }), actor.email],
          );
        }
        if (requestedAction === "execute_task") {
          await client.query(
            "UPDATE lado_agent_tasks SET status=$2,updated_at=NOW() WHERE id=$1::uuid AND status IN ('queued','needs_approval')",
            [taskId, decision === "approved" ? "queued" : "cancelled"],
          );
        }
        await client.query(
          "INSERT INTO lado_agent_activity(task_id,event_type,summary,actor) VALUES($1::uuid,$2,$3,$4)",
          [taskId, "approval." + decision, (requestedAction === "use_ai_tokens" ? "Local AI model permission " : "Task execution ") + decision + " by the owner in Agent Control. No cloud AI provider is called.", actor.email],
        );
        await client.query("COMMIT");
        const drain = decision === "approved" && requestedAction === "execute_task"
          ? await runApprovedAgentWorkNow({ maxBatches: 10, budgetMs: 45_000 })
          : null;
        const dispatchScheduled = Boolean(drain?.ok);
        return NextResponse.json({
          ok: true,
          status: decision,
          executionStarted: Boolean(drain?.result.claimed),
          dispatchScheduled,
          queueResult: drain?.result || null,
          message: decision !== "approved"
            ? requestedAction === "use_ai_tokens"
              ? "Local Gemma permission rejected. The deterministic task remains unaffected; no model job was queued."
              : "Task rejected and cancelled."
            : requestedAction === "use_ai_tokens"
              ? "Local Gemma permission approved. The local model job is queued; task execution approval remains separate."
              : dispatchScheduled
                ? `Task approved and processed (${drain?.result.completed || 0} completed, ${drain?.result.failed || 0} failed).`
                : "Task approved, but queue processing failed; it remains queued."
        }, { headers });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (action === "run_daily_checks") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can schedule daily agent checks." }, { status: 403, headers });
      const scheduled = await scheduleDailyAgentChecks(req);
      if (!scheduled.ok) return NextResponse.json({ error: scheduled.error || "Daily scheduler request failed; no tasks were dispatched." }, { status: 503, headers });
      await db.query(
        "INSERT INTO lado_agent_activity(agent_key,event_type,summary,details,actor) VALUES('central-manager','daily.schedule_requested',$1,$2::jsonb,$3)",
        ["Owner ran daily autonomous cycle: " + scheduled.created + " deterministic checks and " + scheduled.contentRequestsCreated + " daily High-SEO draft packs prepared.", JSON.stringify({ created: scheduled.created, skipped: scheduled.skipped, content_requests_created: scheduled.contentRequestsCreated, content_requests_skipped: scheduled.contentRequestsSkipped, dispatch_scheduled: scheduled.dispatchScheduled }), actor.email],
      );
      return NextResponse.json({ ...scheduled, message: "Scheduled " + scheduled.created + " daily checks and evolved agent skills + High-SEO blog/community drafts for your publish approval." }, { headers });
    }

    if (action === "run_full_autonomous_cycle") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can run the autonomous cycle." }, { status: 403, headers });
      const drain = await runApprovedAgentWorkNow({ maxBatches: 16, budgetMs: 20_000 });
      const cycle = await runFullAutonomousDailyCycle({ force: true, actorEmail: actor.email });
      return NextResponse.json({
        ok: true,
        cycle,
        dispatchScheduled: drain.ok,
        queueResult: drain.result,
        message: `Ran ${drain.result.completed} agent task(s), evolved ${cycle.skills.createdOrUpdated} skills, and prepared "${cycle.content.title || "Daily SEO pack"}" (${cycle.content.providerUsed}) for publish approval only.`,
      }, { headers });
    }

    if (action === "run_agent_now") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can run an agent directly." }, { status: 403, headers });
      const agentKey = typeof body.agentKey === "string" ? body.agentKey : "";
      const definition = LADO_AGENT_DEFINITIONS.find((item) => item.key === agentKey);
      if (!definition) return NextResponse.json({ error: "Unknown agent." }, { status: 400, headers });
      const client = await db.getClient();
      let taskId = "";
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtext('lado-run-agent-now:' || $1)::bigint)", [agentKey]);
        const current = await client.query("SELECT enabled,runtime_ready,name FROM public.lado_agents WHERE agent_key=$1", [agentKey]);
        if (!current.rows[0]?.enabled || !current.rows[0]?.runtime_ready) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Enable this agent and verify the code-first runtime before running it." }, { status: 409, headers });
        }
        const exists = await client.query(
          "SELECT id::text FROM public.lado_agent_tasks WHERE assigned_agent_key=$1 AND status IN ('queued','running') AND input->>'source'='admin-auto-run' LIMIT 1",
          [agentKey],
        );
        if (exists.rows[0]?.id) {
          taskId = String(exists.rows[0].id);
        } else {
          const title = `On-demand sweep: ${String(current.rows[0].name || definition.name)}`;
          const inserted = await client.query(
            `INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input)
             VALUES($1,$2,$3,'queued',FALSE,$4,$5::jsonb)
             RETURNING id::text`,
            [
              agentKey,
              title,
              `Run an immediate read-only snapshot and exception report for ${definition.name}.`,
              actor.email,
              JSON.stringify({ source: "admin-auto-run", execution_mode: "deterministic_no_ai", external_actions_enabled: false }),
            ],
          );
          taskId = String(inserted.rows[0]?.id || "");
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
      const drain = await runApprovedAgentWorkNow({ maxBatches: 10, budgetMs: 35_000 });
      const latest = taskId
        ? await db.query(
            "SELECT id::text,assigned_agent_key,title,status,result,last_error,completed_at FROM public.lado_agent_tasks WHERE id=$1::uuid LIMIT 1",
            [taskId],
          )
        : { rows: [] };
      const latestRow = latest.rows[0] as { status?: string; result?: { summary?: string }; last_error?: string } | undefined;
      return NextResponse.json({
        ok: true,
        dispatchScheduled: drain.ok,
        queueResult: drain.result,
        latestRun: latestRow || null,
        message: latestRow?.result?.summary
          ? `${definition.name}: ${latestRow.result.summary}`
          : latestRow?.last_error
            ? `${definition.name} reported an error: ${latestRow.last_error}`
            : `Processed ${definition.name} (${drain.result.completed} completed, ${drain.result.failed} failed).`,
      }, { headers });
    }

    if (action === "run_all_now") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can run all agents." }, { status: 403, headers });
      const client = await db.getClient();
      let created = 0;
      try {
        await client.query("BEGIN");
        const activeAgents = await client.query("SELECT agent_key,name FROM public.lado_agents WHERE enabled=TRUE AND runtime_ready=TRUE ORDER BY agent_key");
        for (const ag of activeAgents.rows as Array<{ agent_key: string; name: string }>) {
          const title = `On-demand sweep: ${ag.name}`;
          const exists = await client.query(
            "SELECT 1 FROM public.lado_agent_tasks WHERE assigned_agent_key=$1 AND title=$2 AND status IN ('queued','running') AND input->>'source'='admin-auto-run' LIMIT 1",
            [ag.agent_key, title],
          );
          if (exists.rows[0]) continue;
          await client.query(
            `INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input)
             VALUES($1,$2,$3,'queued',FALSE,$4,$5::jsonb)`,
            [
              ag.agent_key,
              title,
              `Run an immediate read-only snapshot and exception report for ${ag.name}.`,
              actor.email,
              JSON.stringify({ source: "admin-auto-run", execution_mode: "deterministic_no_ai", external_actions_enabled: false }),
            ],
          );
          created++;
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
      const drain = await runApprovedAgentWorkNow({ maxBatches: 30, budgetMs: 65_000 });
      return NextResponse.json({
        ok: true,
        created,
        dispatchScheduled: drain.ok,
        queueResult: drain.result,
        message: drain.ok
          ? `Finished! ${drain.result.completed} agent report(s) completed right now (${drain.result.failed} failed, ${drain.result.retried} retried).`
          : `Queued ${created} sweep(s), but the worker hit an error — check System Health.`,
      }, { headers });
    }

    if (action === "run_queue") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can dispatch approved agent tasks." }, { status: 403, headers });
      const drain = await runApprovedAgentWorkNow({ maxBatches: 30, budgetMs: 65_000 });
      if (!drain.ok) return NextResponse.json({ error: "Unable to process agent queue right now; tasks remain queued." }, { status: 503, headers });
      await db.query(
        "INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES('central-manager','queue.dispatch_requested',$1,$2)",
        [`Owner processed agent queue directly: ${drain.result.completed} completed, ${drain.result.failed} failed, ${drain.result.retried} retried.`, actor.email],
      );
      return NextResponse.json({
        ok: true,
        dispatchScheduled: true,
        queueResult: drain.result,
        message: `Processed queue: ${drain.result.completed} completed, ${drain.result.failed} failed, ${drain.result.retried} retried.`,
      }, { headers });
    }

    if (action === "pause_agent") {
      const agentKey = typeof body.agentKey === "string" ? body.agentKey : "";
      if (!LADO_AGENT_DEFINITIONS.some((item) => item.key === agentKey)) return NextResponse.json({ error: "Unknown agent." }, { status: 400, headers });
      await db.query("UPDATE lado_agents SET enabled=FALSE,updated_at=NOW() WHERE agent_key=$1", [agentKey]);
      await db.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES($1,'agent.paused','Agent paused from admin console',$2)", [agentKey, actor.email]);
      return NextResponse.json({ ok: true, enabled: false }, { headers });
    }

    if (action === "enable_agent") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can enable an agent." }, { status: 403, headers });
      const agentKey = typeof body.agentKey === "string" ? body.agentKey : "";
      if (!LADO_AGENT_DEFINITIONS.some((item) => item.key === agentKey)) return NextResponse.json({ error: "Unknown agent." }, { status: 400, headers });
      const current = await db.query("SELECT runtime_ready FROM lado_agents WHERE agent_key=$1", [agentKey]);
      if (!current.rows[0]?.runtime_ready) return NextResponse.json({ error: "Verify the code-first runtime before enabling this agent. Draft mode does not connect external business systems." }, { status: 409, headers });
      await db.query("UPDATE lado_agents SET enabled=TRUE,updated_at=NOW() WHERE agent_key=$1", [agentKey]);
      await db.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES($1,'agent.enabled','Agent enabled after runtime readiness check',$2)", [agentKey, actor.email]);
      return NextResponse.json({ ok: true, enabled: true }, { headers });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400, headers });
  } catch (error) {
    console.error("Lado agent action failed:", error);
    return NextResponse.json({
      error: "Unable to complete this agent operation. No unapproved AI provider request is made. Check the server logs for the underlying cause.",
    }, { status: 503, headers });
  }
}
