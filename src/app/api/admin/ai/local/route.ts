import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  LOCAL_GEMMA_DEFAULT_MODEL,
  LOCAL_GEMMA_WORKER_ID,
  deriveWorkerDisplayStatus,
  isLoopbackRequestHost,
  pingLocalOllama,
} from "@/lib/local-gemma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function isMissingSchema(error: unknown): boolean {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "42P01" || code === "42703";
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_local_read", 60, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });

  const isLocalHost = isLoopbackRequestHost(req.headers.get("host"));
  const directOllama = isLocalHost
    ? await pingLocalOllama(process.env.OLLAMA_BASE_URL, 1_500)
    : null;

  try {
    const [workerRes, jobsRes, countsRes] = await Promise.all([
      db.query(
        `SELECT worker_id, label, model_name, status, active_job_id::text, last_heartbeat_at, metadata_json, updated_at
           FROM public.local_ai_workers
          WHERE worker_id = $1
          LIMIT 1`,
        [LOCAL_GEMMA_WORKER_ID]
      ),
      db.query(
        `SELECT id::text, job_kind, run_id::text, agent_task_id::text, mode, provider_used,
                prompt, status, attempts, worker_id, started_at, completed_at, last_error, created_at
           FROM public.local_ai_jobs
          ORDER BY created_at DESC
          LIMIT 25`
      ),
      db.query(
        `SELECT COUNT(*) FILTER (WHERE status = 'queued')::int AS queued,
                COUNT(*) FILTER (WHERE status = 'running')::int AS running,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'failed')::int AS failed
           FROM public.local_ai_jobs`
      ),
    ]);

    const workerRow = workerRes.rows[0] || null;
    const displayStatus = deriveWorkerDisplayStatus(workerRow);
    const activeJob = workerRow?.active_job_id
      ? jobsRes.rows.find((j) => String(j.id) === String(workerRow.active_job_id)) || null
      : null;

    return NextResponse.json(
      {
        worker: {
          workerId: LOCAL_GEMMA_WORKER_ID,
          label: workerRow?.label || "Laptop Gemma",
          modelName: workerRow?.model_name || LOCAL_GEMMA_DEFAULT_MODEL,
          status: displayStatus,
          lastHeartbeatAt: workerRow?.last_heartbeat_at || null,
          activeJobId: displayStatus === "busy" ? workerRow?.active_job_id || null : null,
          activeJobStartedAt: displayStatus === "busy" ? activeJob?.started_at || null : null,
          activeJobMode: displayStatus === "busy" ? activeJob?.mode || null : null,
        },
        counts: countsRes.rows[0] || { queued: 0, running: 0, completed: 0, failed: 0 },
        jobs: jobsRes.rows,
        isLocalHost,
        directOllama,
      },
      { headers }
    );
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json(
        {
          migrationPending: true,
          worker: {
            workerId: LOCAL_GEMMA_WORKER_ID,
            label: "Laptop Gemma",
            modelName: LOCAL_GEMMA_DEFAULT_MODEL,
            status: "offline",
            lastHeartbeatAt: null,
            activeJobId: null,
          },
          counts: { queued: 0, running: 0, completed: 0, failed: 0 },
          jobs: [],
          isLocalHost,
          directOllama,
        },
        { headers }
      );
    }
    console.error("Local Gemma status read failed:", error);
    return NextResponse.json({ error: "Unable to load local Gemma status." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_local_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Only the account owner can manage local Gemma jobs." }, { status: 403, headers });
  }

  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);
  const jobId = clean(body?.jobId, 40);
  const runId = clean(body?.runId, 40);

  try {
    if (action === "cancel_job") {
      if (!UUID_RE.test(jobId) && !UUID_RE.test(runId)) {
        return NextResponse.json({ error: "Provide a valid job ID or run ID." }, { status: 400, headers });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const updated = UUID_RE.test(jobId)
          ? await client.query(
              `UPDATE public.local_ai_jobs
                  SET status = 'cancelled', last_error = 'Cancelled by owner.', updated_at = NOW()
                WHERE id = $1::uuid AND status IN ('queued', 'running')
                RETURNING id::text, job_kind, run_id::text`,
              [jobId]
            )
          : await client.query(
              `UPDATE public.local_ai_jobs
                  SET status = 'cancelled', last_error = 'Cancelled by owner.', updated_at = NOW()
                WHERE run_id = $1::uuid AND status IN ('queued', 'running')
                RETURNING id::text, job_kind, run_id::text`,
              [runId]
            );
        if (!updated.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "No active queued or running job found." }, { status: 409, headers });
        }
        const linkedRunId = updated.rows[0].run_id as string | null;
        if (linkedRunId) {
          await client.query(
            `UPDATE public.ai_tool_runs
                SET status = 'rejected', error_message = 'Cancelled by owner before completion.', executed_at = NOW()
              WHERE id = $1::uuid AND status IN ('queued', 'running')`,
            [linkedRunId]
          );
        }
        await client.query(
          "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('LOCAL_GEMMA_JOB_CANCELLED', 'local_ai_job', $1, $2::jsonb)",
          [updated.rows[0].id, JSON.stringify({ actor: actor.email, runId: linkedRunId })]
        );
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, jobId: updated.rows[0].id }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === "retry_job") {
      if (!UUID_RE.test(jobId)) {
        return NextResponse.json({ error: "Provide a valid job ID." }, { status: 400, headers });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const updated = await client.query(
          `UPDATE public.local_ai_jobs
              SET status = 'queued', attempts = 0, last_error = NULL, updated_at = NOW()
            WHERE id = $1::uuid AND status IN ('failed', 'cancelled')
            RETURNING id::text, run_id::text`,
          [jobId]
        );
        if (!updated.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Only failed or cancelled jobs can be retried." }, { status: 409, headers });
        }
        if (updated.rows[0].run_id) {
          await client.query(
            "UPDATE public.ai_tool_runs SET status = 'queued', error_message = NULL WHERE id = $1::uuid",
            [updated.rows[0].run_id]
          );
        }
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, jobId: updated.rows[0].id }, { headers });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    }

    return NextResponse.json({ error: "Unsupported local Gemma action." }, { status: 400, headers });
  } catch (error) {
    if (isMissingSchema(error)) {
      return NextResponse.json({ error: "Apply migration 050_local_gemma_worker.sql first." }, { status: 503, headers });
    }
    console.error("Local Gemma action failed:", error);
    return NextResponse.json({ error: "Local Gemma action failed." }, { status: 500, headers });
  }
}
