import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { getTrustedInternalOrigin } from "@/lib/internal-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { classifyCentralRisk } from "@/lib/central-ai-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function routeAgent(message: string) {
  const text = message.toLowerCase();
  if (/\b(stock|inventory|replenish|out of stock)\b/.test(text)) return "inventory-manager";
  if (/\b(order|payment|checkout|fulfil|fulfill)\b/.test(text)) return "order-manager";
  if (/\b(customer|support|complaint|reply)\b/.test(text)) return "customer-support";
  if (/\b(marketing|campaign|promotion)\b/.test(text)) return "marketing-manager";
  if (/\b(instagram|social|facebook|reel|post)\b/.test(text)) return "social-media-manager";
  if (/\b(seo|search ranking|metadata)\b/.test(text)) return "seo-manager";
  if (/\b(sales|wholesale|b2b|lead)\b/.test(text)) return "sales-manager";
  if (/\b(product|catalogue|catalog|pricing|description)\b/.test(text)) return "product-manager";
  if (/\b(ship|dispatch|delivery|tracking)\b/.test(text)) return "shipping-manager";
  if (/\b(return|refund)\b/.test(text)) return "returns-manager";
  if (/\b(supplier|purchase|procurement)\b/.test(text)) return "supplier-manager";
  if (/\b(finance|revenue|expense|profit|accounts)\b/.test(text)) return "finance-analyst";
  if (/\b(quality|compliance|fssai|batch|lab report)\b/.test(text)) return "quality-compliance";
  if (/\b(website|code|bug|github|deploy|build|program|developer)\b/.test(text)) return "website-operations";
  return "central-manager";
}

function isWorkRequest(message: string) {
  const imperative = /^(please\s+)?(assign|ask|tell|delegate|make|create|build|fix|update|review|audit|check|prepare|run|investigate|implement|develop|deploy|publish|send|delete|change|do)\b/i;
  const conversational = /^(can you|could you|would you|please|i want you to|i need you to|tell the central agent to)\s+(please\s+)?(assign|ask|tell|delegate|make|create|build|fix|update|review|audit|check|prepare|run|investigate|implement|develop|deploy|publish|send|delete|change|do)\b/i;
  return imperative.test(message) || conversational.test(message)
    || /\b(assign this|give this work|give .* task|central agent|central ai)\b/i.test(message);
}

async function answerQuestion(message: string) {
  const q = message.toLowerCase();
  if (/\b(order|orders|revenue|sales|paid|pending)\b/.test(q)) {
    const r = await db.query(`SELECT COUNT(*)::int AS orders,
      COUNT(*) FILTER (WHERE status='pending_confirmation')::int AS pending,
      COUNT(*) FILTER (WHERE payment_status='paid')::int AS paid_orders,
      COALESCE(SUM(total_inr) FILTER (WHERE payment_status='paid'),0)::bigint AS collected
      FROM orders WHERE status <> 'cancelled'`);
    const x = r.rows[0] || {};
    return { answer: `Order snapshot: ${Number(x.orders || 0)} non-cancelled orders, ${Number(x.pending || 0)} awaiting confirmation, ${Number(x.paid_orders || 0)} marked paid, and ₹${Number(x.collected || 0).toLocaleString("en-IN")} recorded as collected revenue. This is a live database snapshot, not a settlement reconciliation.`, source: "orders" };
  }
  if (/\b(stock|inventory|variant|out of stock)\b/.test(q)) {
    const r = await db.query(`SELECT COUNT(*)::int AS variants,
      COUNT(*) FILTER (WHERE v.stock_qty<=0)::int AS out_of_stock,
      COUNT(*) FILTER (WHERE v.stock_qty BETWEEN 1 AND 5)::int AS low_stock,
      COALESCE(SUM(v.stock_qty),0)::int AS units
      FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.is_active=TRUE`);
    const x = r.rows[0] || {};
    return { answer: `Inventory snapshot: ${Number(x.variants || 0)} active product variants, ${Number(x.units || 0)} units recorded, ${Number(x.out_of_stock || 0)} out of stock and ${Number(x.low_stock || 0)} at low stock (1–5 units). No stock was changed.`, source: "inventory" };
  }
  if (/\b(customer|customers)\b/.test(q)) {
    const r = await db.query("SELECT COUNT(*)::int AS total FROM users WHERE role='customer'");
    return { answer: `There are ${Number(r.rows[0]?.total || 0)} customer accounts recorded. I have not exposed personal contact details.`, source: "customers" };
  }
  if (/\b(agent|agents|task|tasks|approval|approvals|central)\b/.test(q)) {
    const r = await db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE enabled)::int AS enabled,
      COUNT(*) FILTER (WHERE runtime_ready)::int AS ready FROM lado_agents`);
    const t = await db.query(`SELECT COUNT(*) FILTER (WHERE status='queued')::int AS queued,
      COUNT(*) FILTER (WHERE status='needs_approval')::int AS approval FROM lado_agent_tasks`);
    return { answer: `Agent control plane: ${Number(r.rows[0]?.total || 0)} registered agents, ${Number(r.rows[0]?.enabled || 0)} enabled, ${Number(r.rows[0]?.ready || 0)} runtime-ready. Task queue: ${Number(t.rows[0]?.queued || 0)} queued and ${Number(t.rows[0]?.approval || 0)} waiting for approval. Routine worker rules are deterministic; no model API is called for this answer.`, source: "agents" };
  }
  return { answer: "I can answer live questions about orders and collected revenue, inventory and low stock, customer totals, and agent/task status. I can also turn a clear instruction into a Central Agent task for owner approval. I do not invent missing facts, send messages, publish content, change prices, refund payments, edit production code, or deploy from this chat.", source: "help" };
}

export async function GET(req: NextRequest) {
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  try {
    const conversations = await db.query("SELECT id::text,title,created_at,updated_at FROM ai_conversations WHERE owner_email=$1 ORDER BY updated_at DESC LIMIT 30", [actor.email]);
    const recent = await db.query("SELECT id::text,title,status,assigned_agent_key,created_at,completed_at,last_error,result FROM lado_agent_tasks WHERE requested_by=$1 ORDER BY created_at DESC LIMIT 20", [actor.email]);
    const pendingApprovals = actor.role === "owner" ? await db.query("SELECT a.id::text AS approval_id,a.task_id::text,a.requested_action,a.risk_level,a.expires_at,t.title,t.instruction,t.assigned_agent_key FROM lado_agent_approvals a JOIN lado_agent_tasks t ON t.id=a.task_id WHERE a.status='pending' AND a.expires_at>clock_timestamp() AND a.requested_action IN ('execute_task','use_ai_tokens') ORDER BY a.created_at ASC LIMIT 20") : { rows: [] };
    const selectedId = clean(req.nextUrl.searchParams.get("conversationId"), 40);
    let messages: Array<Record<string, unknown>> = [];
    if (selectedId) {
      if (!uuid(selectedId)) return NextResponse.json({ error: "Invalid conversation." }, { status: 400, headers });
      const owned = await db.query("SELECT id FROM ai_conversations WHERE id=$1::uuid AND owner_email=$2", [selectedId, actor.email]);
      if (!owned.rows[0]) return NextResponse.json({ error: "Conversation not found." }, { status: 404, headers });
      const history = await db.query("SELECT role,content,metadata,created_at FROM ai_messages WHERE conversation_id=$1::uuid AND owner_email=$2 ORDER BY created_at ASC LIMIT 100", [selectedId, actor.email]);
      messages = history.rows as Array<Record<string, unknown>>;
    }
    return NextResponse.json({ conversations: conversations.rows, recentTasks: recent.rows, pendingApprovals: pendingApprovals.rows, isOwner: actor.role === "owner", messages }, { headers });
  } catch (error) {
    console.error("Central AI history load failed:", error);
    return NextResponse.json({ error: "Central AI storage is unavailable. Check migration 040 and database connectivity." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_ai_chat", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const body = await req.json().catch(() => null);
  const message = clean(body?.message, 5000);
  let conversationId = clean(body?.conversationId, 40);
  if (message.length < 2) return NextResponse.json({ error: "Enter a message of at least two characters." }, { status: 400, headers });
  if (conversationId && !uuid(conversationId)) return NextResponse.json({ error: "Invalid conversation." }, { status: 400, headers });

  {
    const client = await db.getClient();
    try {
      await client.query("BEGIN");
      if (conversationId) {
        const found = await client.query("SELECT id FROM ai_conversations WHERE id=$1::uuid AND owner_email=$2 FOR UPDATE", [conversationId, actor.email]);
        if (!found.rows[0]) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Conversation not found." }, { status: 404, headers }); }
      } else {
        const created = await client.query("INSERT INTO ai_conversations(owner_email,title) VALUES($1,$2) RETURNING id::text", [actor.email, message.slice(0, 72)]);
        conversationId = created.rows[0].id as string;
      }
      await client.query("INSERT INTO ai_messages(conversation_id,owner_email,role,content) VALUES($1::uuid,$2,'user',$3)", [conversationId, actor.email, message]);
      await client.query("UPDATE ai_conversations SET updated_at=NOW() WHERE id=$1::uuid", [conversationId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Central AI message save failed:", error);
      return NextResponse.json({ error: "Unable to save this message." }, { status: 503, headers });
    } finally {
      client.release();
    }
  }

  try {
    let responseText = "";
    let metadata: Record<string, unknown> = { mode: "deterministic_code_first", ai_provider_called: false };
    let task: Record<string, unknown> | null = null;
    const approvalCommand = message.match(/^(?:please\s+)?(approve|reject)(?:\s+(?:that|this))?(?:\s+(AI|model|Local Gemma)\s+(?:use|permission))?(?:\s+task)?(?:\s+([0-9a-f-]{36}))?\s*[.!]?$/i);
    if (approvalCommand) {
      if (actor.role !== "owner") {
        return NextResponse.json({ error: "Only the account owner can approve or reject tasks." }, { status: 403, headers });
      }
      const decision = approvalCommand[1].toLowerCase() === "approve" ? "approved" : "rejected";
      const requestedTaskId = approvalCommand[3] || "";
      if (requestedTaskId && !uuid(requestedTaskId)) return NextResponse.json({ error: "Invalid task ID." }, { status: 400, headers });
      let approvalId = "";
      let taskId = "";
      const approvalRequestedAction = approvalCommand[2] ? "use_ai_tokens" : "execute_task";
      const reviewClient = await db.getClient();
      try {
        await reviewClient.query("BEGIN");
        const pending = requestedTaskId
          ? await reviewClient.query("SELECT a.id::text AS approval_id,a.task_id::text,a.requested_action FROM lado_agent_approvals a JOIN lado_agent_tasks t ON t.id=a.task_id WHERE a.task_id=$1::uuid AND a.requested_action=$2 AND a.status='pending' AND ($3='rejected' OR a.expires_at>clock_timestamp()) AND ($3='rejected' OR a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval)) ORDER BY a.created_at DESC LIMIT 2 FOR UPDATE OF a,t", [requestedTaskId, approvalRequestedAction, decision])
          : await reviewClient.query("SELECT a.id::text AS approval_id,a.task_id::text,a.requested_action FROM lado_agent_approvals a JOIN lado_agent_tasks t ON t.id=a.task_id WHERE t.input->>'conversation_id'=$1 AND a.requested_action=$2 AND a.status='pending' AND ($3='rejected' OR a.expires_at>clock_timestamp()) AND ($3='rejected' OR a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval)) ORDER BY a.created_at DESC LIMIT 2 FOR UPDATE OF a,t", [conversationId, approvalRequestedAction, decision]);
        if (pending.rows.length !== 1) {
          await reviewClient.query("ROLLBACK");
          const reason = pending.rows.length > 1 ? "There is more than one pending task in this conversation. Specify the approval type and full task ID." : "I could not find one matching unexpired pending approval for this conversation. Open the approval card or provide its full task ID.";
          return NextResponse.json({ error: reason }, { status: 409, headers });
        }
        approvalId = String(pending.rows[0].approval_id);
        taskId = String(pending.rows[0].task_id);
        const requestedAction = String(pending.rows[0].requested_action || "execute_task");
        await reviewClient.query("UPDATE lado_agent_approvals SET status=$2,reviewed_by=$3,review_note='Owner decision submitted in Central AI chat.',reviewed_at=NOW() WHERE id=$1::uuid", [approvalId, decision, actor.email]);
        if (requestedAction === "execute_task") {
          await reviewClient.query("UPDATE lado_agent_tasks SET status=$2,updated_at=NOW() WHERE id=$1::uuid AND status IN ('queued','needs_approval')", [taskId, decision === "approved" ? "queued" : "cancelled"]);
        } else if (requestedAction === "use_ai_tokens" && decision === "rejected") {
          await reviewClient.query(
            "UPDATE public.local_ai_jobs SET status='cancelled',last_error='Owner rejected Local Gemma model permission.',updated_at=NOW() WHERE agent_task_id=$1::uuid AND provider_used='local_gemma' AND status='queued'",
            [taskId],
          );
        } else if (decision === "approved" && requestedAction === "use_ai_tokens") {
          const taskRow = await reviewClient.query("SELECT title,instruction FROM lado_agent_tasks WHERE id=$1::uuid FOR UPDATE", [taskId]);
          if (!taskRow.rows[0]) throw new Error("The task for this AI permission no longer exists.");
          await reviewClient.query(
            "INSERT INTO public.local_ai_jobs(job_kind,agent_task_id,mode,provider_used,prompt,status,created_by) SELECT 'agent_task',$1::uuid,'agent_draft','local_gemma',$2,'queued',$3 WHERE NOT EXISTS (SELECT 1 FROM public.local_ai_jobs WHERE agent_task_id=$1::uuid AND provider_used='local_gemma' AND status IN ('queued','running','completed'))",
            [taskId, String(taskRow.rows[0].title) + "\n\n" + String(taskRow.rows[0].instruction), actor.email],
          );
        }
        await reviewClient.query("INSERT INTO lado_agent_activity(task_id,event_type,summary,actor) VALUES($1::uuid,$2,$3,$4)", [taskId, "approval." + decision, (requestedAction === "use_ai_tokens" ? "Local AI model permission " : "Task execution ") + decision + " by owner directly in Central AI chat.", actor.email]);
        await reviewClient.query("COMMIT");
      } catch (error) {
        await reviewClient.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        reviewClient.release();
      }
      let dispatchScheduled = false;
      const secret = process.env.CRON_SECRET || "";
      if (decision === "approved" && approvalRequestedAction === "execute_task" && secret.length >= 32) {
        dispatchScheduled = true;
        const workerUrl = new URL("/api/internal/agents/process", getTrustedInternalOrigin(req));
        after(async () => {
          try {
            const response = await fetch(workerUrl, { method: "POST", headers: { authorization: "Bearer " + secret, "cache-control": "no-store" }, cache: "no-store", signal: AbortSignal.timeout(110000) });
            if (!response.ok) console.error("Central AI approval dispatch failed:", response.status);
          } catch (error) { console.error("Central AI approval dispatch failed; approved task remains queued:", error); }
        });
      }
      responseText = decision === "approved"
        ? approvalRequestedAction === "use_ai_tokens"
          ? "Local Gemma permission approved. The local model job is queued; task execution approval remains separate."
          : (dispatchScheduled ? "Approved. The task is now queued and the deterministic worker has been dispatched. I will show its result in the task queue when it completes." : "Approved. The task is queued, but automatic dispatch is unavailable because the worker secret is not configured.")
        : approvalRequestedAction === "use_ai_tokens"
          ? "Local Gemma permission rejected. The deterministic task remains unaffected and no model job was queued."
          : "Rejected. The task has been cancelled and will not run.";
      metadata = { ...metadata, intent: "review_approval", task_id: taskId, approval_id: approvalId, approval_status: decision, dispatch_scheduled: dispatchScheduled };
    } else if (isWorkRequest(message)) {
      const requestedAiMode = clean(body?.aiMode, 24);
      const aiMode: "self_mind" | "local_gemma" | "gemini" =
        requestedAiMode === "local_gemma" || requestedAiMode === "gemini"
          ? requestedAiMode
          : "self_mind";
      const wantsLocalGemma = aiMode === "local_gemma" && actor.role === "owner";
      const agentKey = routeAgent(message);
      const definition = LADO_AGENT_DEFINITIONS.find((agent) => agent.key === agentKey) || LADO_AGENT_DEFINITIONS[0];
      const title = message.slice(0, 160);
      const risk = classifyCentralRisk(message);
      const autoExecute = actor.role === "owner" && (risk === "low" || risk === "medium");
      let taskId = "";
      let approvalId = "";
      const taskClient = await db.getClient();
      try {
        await taskClient.query("BEGIN");
        const inserted = await taskClient.query(
          "INSERT INTO lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',$4,$5,$6::jsonb) RETURNING id::text,title,status,assigned_agent_key,created_at,requires_approval",
          [
            agentKey,
            title,
            message,
            !autoExecute,
            actor.email,
            JSON.stringify({
              source: autoExecute ? "admin-auto-run" : "central-ai-chat",
              conversation_id: conversationId,
              routed_by: "deterministic_intent_router",
              execution_mode: "deterministic_no_ai",
              external_actions_enabled: false,
              ai_mode: aiMode,
              risk_level: risk,
              ...(wantsLocalGemma ? { local_gemma_requested: true } : {}),
            }),
          ],
        );
        task = inserted.rows[0] as Record<string, unknown>;
        taskId = String(task.id);
        if (!autoExecute) {
          const approvalResult = await taskClient.query("INSERT INTO lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,$3) RETURNING id::text", [taskId, risk === "critical" ? "critical" : definition.risk, actor.email]);
          approvalId = String(approvalResult.rows[0]?.id || "");
          task.approval_id = approvalId;
        }
        if (wantsLocalGemma) {
          await taskClient.query(
            "INSERT INTO lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'use_ai_tokens','low',$2)",
            [taskId, actor.email],
          );
          await taskClient.query(
            "INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'ai.permission_requested','Owner approval requested before Local Gemma model use. No model job has been queued.',$3::jsonb,$4)",
            [agentKey, taskId, JSON.stringify({ provider: "local_gemma", ai_provider_called: false, model_job_queued: false }), actor.email],
          );
        }
        await taskClient.query("INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,actor,details) VALUES($1,$2::uuid,$3,$4,$5,$6::jsonb)", [agentKey, taskId, autoExecute ? "task.auto_dispatched" : "task.queued", (autoExecute ? "Central AI auto-executed safe task: " : "Central AI held high-risk task for owner approval: ") + title, actor.email, JSON.stringify({ conversation_id: conversationId, deterministic_routing: true, ai_mode: aiMode, local_gemma: wantsLocalGemma, auto_executed: autoExecute })]);
        await taskClient.query("COMMIT");
      } catch (error) {
        await taskClient.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        taskClient.release();
      }
      if (autoExecute) {
        const secret = process.env.CRON_SECRET || "";
        if (secret.length >= 32) {
          const workerUrl = new URL("/api/internal/agents/process", getTrustedInternalOrigin(req));
          after(async () => {
            try {
              await fetch(workerUrl, { method: "POST", headers: { authorization: "Bearer " + secret, "cache-control": "no-store" }, cache: "no-store", signal: AbortSignal.timeout(110000) });
            } catch (error) { console.error("Central AI auto-run dispatch failed:", error); }
          });
        }
      }
      responseText = autoExecute
        ? wantsLocalGemma
          ? `Running now via **${definition.name}** (safe read/draft task — no approval needed). Local Gemma enrichment is waiting for a separate owner AI-permission approval.`
          : `Running now via **${definition.name}** (safe read/draft task — instant result will appear in the task queue).`
        : `Held for 1-click owner approval (${risk} risk) via **${definition.name}**. Review and approve below to run.`;
      metadata = { ...metadata, intent: "delegate_task", ai_mode: aiMode, agent_key: agentKey, task_id: taskId, task_title: title, approval_id: approvalId || undefined, risk_level: risk, approval_required: !autoExecute, auto_executed: autoExecute };
    } else {
      const result = await answerQuestion(message);
      responseText = result.answer;
      metadata = { ...metadata, intent: "answer_question", source: result.source };
    }
    await db.query("INSERT INTO ai_messages(conversation_id,owner_email,role,content,metadata) VALUES($1::uuid,$2,'assistant',$3,$4::jsonb)", [conversationId, actor.email, responseText, JSON.stringify(metadata)]);
    await db.query("UPDATE ai_conversations SET updated_at=NOW() WHERE id=$1::uuid", [conversationId]);
    return NextResponse.json({ conversationId, response: { role: "assistant", content: responseText, metadata }, task }, { headers });
  } catch (error) {
    console.error("Central AI request failed:", error);
    return NextResponse.json({ error: "I saved your message, but could not complete the request. No external action or AI provider call was made." }, { status: 503, headers });
  }
}
