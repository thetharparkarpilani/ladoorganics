import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { generateGeminiStructured, getGeminiProviderStatus, getGeminiRetryAfterSeconds, isGeminiConfigured } from "@/lib/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };

function scheduleApprovedAgentWork(req: NextRequest) {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 32) {
    console.error("Lado agent dispatch skipped: CRON_SECRET is missing or too short.");
    return false;
  }
  const workerUrl = new URL("/api/internal/agents/process", req.url);
  after(async () => {
    try {
      const response = await fetch(workerUrl, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}`, "cache-control": "no-store" },
        signal: AbortSignal.timeout(110_000),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("Lado agent dispatch returned a non-success response:", response.status, payload);
        return;
      }
      console.info("Lado agent dispatch completed:", payload);
    } catch (error) {
      console.error("Lado agent dispatch failed; approved tasks remain queued for retry:", error);
    }
  });
  return true;
}

export async function GET(req: NextRequest) {
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  try {
    const [agents, tasks, approvals, activity] = await Promise.all([
      db.query("SELECT agent_key,name,description,agent_type,domain,risk_level,enabled,runtime_ready,last_heartbeat_at,updated_at FROM lado_agents ORDER BY CASE WHEN agent_type='central' THEN 0 ELSE 1 END,name"),
      db.query("SELECT id::text,assigned_agent_key,title,status,priority,requires_approval,requested_by,attempts,result,last_error,completed_at,created_at,updated_at FROM lado_agent_tasks ORDER BY created_at DESC LIMIT 30"),
      db.query("SELECT a.id::text,a.task_id::text,a.requested_action,a.risk_level,a.status,a.requested_by,a.expires_at,a.created_at,t.title,t.assigned_agent_key FROM lado_agent_approvals a JOIN lado_agent_tasks t ON t.id=a.task_id WHERE a.status='pending' AND a.expires_at>NOW() ORDER BY a.created_at ASC LIMIT 30"),
      db.query("SELECT id,agent_key,event_type,summary,actor,created_at FROM lado_agent_activity ORDER BY created_at DESC LIMIT 30"),
    ]);
    const rows = agents.rows as Array<{ enabled: boolean; runtime_ready: boolean }>;
    return NextResponse.json({
      agents: agents.rows, tasks: tasks.rows, approvals: approvals.rows, activity: activity.rows,
      summary: {
        total: rows.length, enabled: rows.filter((x) => x.enabled).length,
        runtimeReady: rows.filter((x) => x.runtime_ready).length,
        pendingApprovals: approvals.rows.length,
        queuedTasks: tasks.rows.filter((x) => x.status === "queued").length,
      },
      runtime: {
        providerKeyDetected: isGeminiConfigured(),
        schedulerConfigured: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32),
        executionEnabled: isGeminiConfigured() && Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32),
        note: isGeminiConfigured() && Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 32)
          ? "The approval-gated draft worker is configured. It can read allowlisted, non-personal business summaries and produce internal drafts; it cannot change business records or send/publish anything."
          : "Draft runtime needs GEMINI_API_KEY and a CRON_SECRET of at least 32 characters. Agents remain disabled until the owner verifies the provider and enables them.",
      },
      registryCount: LADO_AGENT_DEFINITIONS.length,
    }, { headers });
  } catch (error) {
    console.error("Lado agent dashboard read failed:", error);
    return NextResponse.json({ error: "Agent control tables are not installed yet. Apply migration 036 in the approved database release." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "verify_draft_runtime") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can verify agent runtime readiness." }, { status: 403, headers });
      if (!isGeminiConfigured() || !process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) {
        return NextResponse.json({ error: "Configure GEMINI_API_KEY and a CRON_SECRET of at least 32 characters before verifying the draft runtime." }, { status: 409, headers });
      }
      const probe = await generateGeminiStructured<{ ok: boolean }>({
        systemInstruction: "Return only the requested JSON health response.",
        prompt: "Confirm the Lado Organics draft worker provider connection. Return {ok:true}.",
        schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
        maxOutputTokens: 128,
        timeoutMs: 90_000,
      });
      if (!probe?.ok) return NextResponse.json({ error: "The configured AI provider did not pass its live readiness check." }, { status: 503, headers });
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        await client.query("UPDATE lado_agents SET runtime_ready=TRUE,updated_at=NOW()");
        await client.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,details,actor) VALUES('central-manager','runtime.draft_verified','Gemini draft worker provider verified. No external business integrations are enabled.',$1::jsonb,$2)", [JSON.stringify({ mode: "draft_only", provider: "gemini", external_actions_enabled: false }), actor.email]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
      return NextResponse.json({ ok: true, message: "Draft runtime provider verified. Agents are still paused; enable only the agents you want to use." }, { headers });
    }

    if (action === "create_task") {
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 180) : "";
      const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, 5000) : "";
      const agentKey = typeof body.agentKey === "string" ? body.agentKey : "central-manager";
      const definition = LADO_AGENT_DEFINITIONS.find((item) => item.key === agentKey);
      if (title.length < 3 || instruction.length < 5 || !definition) {
        return NextResponse.json({ error: "Provide a valid agent, task title and instruction." }, { status: 400, headers });
      }

      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const inserted = await client.query(
          "INSERT INTO lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',TRUE,$4,$5::jsonb) RETURNING id::text,title,status,assigned_agent_key,created_at",
          [agentKey, title, instruction, actor.email, JSON.stringify({ source: "admin-console" })],
        );
        const task = inserted.rows[0];
        await client.query(
          "INSERT INTO lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,$3)",
          [task.id, definition.risk, actor.email],
        );
        await client.query(
          "INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,actor) VALUES($1,$2::uuid,'task.queued',$3,$4)",
          [agentKey, task.id, "Task queued and approval requested: " + title, actor.email],
        );
        await client.query("COMMIT");
        return NextResponse.json({
          task,
          message: "Task and its approval request were saved together. No agent has executed it.",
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
          "SELECT id::text,task_id::text,status FROM lado_agent_approvals WHERE id=$1::uuid FOR UPDATE",
          [approvalId],
        );
        if (!approval.rows[0] || approval.rows[0].status !== "pending") {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This approval is no longer pending." }, { status: 409, headers });
        }
        const taskId = approval.rows[0].task_id as string;
        await client.query(
          "UPDATE lado_agent_approvals SET status=$2,reviewed_by=$3,review_note=$4,reviewed_at=NOW() WHERE id=$1::uuid",
          [approvalId, decision, actor.email, note || null],
        );
        await client.query(
          "UPDATE lado_agent_tasks SET status=$2,updated_at=NOW() WHERE id=$1::uuid AND status='queued'",
          [taskId, decision === "approved" ? "queued" : "cancelled"],
        );
        await client.query(
          "INSERT INTO lado_agent_activity(task_id,event_type,summary,actor) VALUES($1::uuid,$2,$3,$4)",
          [taskId, "approval." + decision, "Task " + decision + " by an authorised manager. Execution remains disabled.", actor.email],
        );
        await client.query("COMMIT");
        const dispatchScheduled = decision === "approved" ? scheduleApprovedAgentWork(req) : false;
        return NextResponse.json({
          ok: true,
          status: decision,
          executionStarted: false,
          dispatchScheduled,
          message: decision === "approved"
            ? dispatchScheduled
              ? "Task approved. The draft worker has been dispatched in the background."
              : "Task approved, but automatic dispatch is unavailable; it remains queued."
            : "Task rejected and cancelled.",
        }, { headers });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (action === "run_queue") {
      if (actor.role !== "owner") return NextResponse.json({ error: "Only the account owner can dispatch approved agent tasks." }, { status: 403, headers });
      if (!isGeminiConfigured()) return NextResponse.json({ error: "GEMINI_API_KEY is not configured; no tasks were dispatched." }, { status: 409, headers });
      const dispatchScheduled = scheduleApprovedAgentWork(req);
      if (!dispatchScheduled) return NextResponse.json({ error: "CRON_SECRET is missing or invalid; approved tasks remain queued." }, { status: 503, headers });
      await db.query(
        "INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES('central-manager','queue.dispatch_requested','Owner requested immediate processing of approved tasks.',$1)",
        [actor.email],
      );
      return NextResponse.json({ ok: true, dispatchScheduled: true, message: "Approved task queue dispatched in the background." }, { headers });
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
      if (!current.rows[0]?.runtime_ready) return NextResponse.json({ error: "Verify the draft runtime before enabling this agent. Draft mode does not connect external business systems." }, { status: 409, headers });
      await db.query("UPDATE lado_agents SET enabled=TRUE,updated_at=NOW() WHERE agent_key=$1", [agentKey]);
      await db.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES($1,'agent.enabled','Agent enabled after runtime readiness check',$2)", [agentKey, actor.email]);
      return NextResponse.json({ ok: true, enabled: true }, { headers });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400, headers });
  } catch (error) {
    console.error("Lado agent action failed:", error);
    const providerStatus = getGeminiProviderStatus(error);
    if (providerStatus === 429 || providerStatus === 503) {
      return NextResponse.json({
        error: "Gemini is temporarily overloaded after primary and fallback attempts. No agents were enabled and no business data was changed.",
        retryAfterSeconds: getGeminiRetryAfterSeconds(error),
      }, { status: 503, headers });
    }
    const timedOut = error instanceof Error && /timeout|aborted|deadline/i.test(error.message);
    return NextResponse.json({
      error: timedOut
        ? "Gemini did not complete within the extended verification window. No agents were enabled and no business data was changed."
        : "Unable to complete this agent operation. Check the server logs for the underlying cause.",
    }, { status: timedOut ? 504 : 503, headers });
  }
}
