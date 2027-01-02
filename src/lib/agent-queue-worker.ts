/**
 * Shared zero-token in-process queue worker for all 24 Lado Organics agents.
 * Called directly by:
 *   - POST/GET /api/internal/agents/process
 *   - GET/POST /api/internal/agents/schedule
 *   - GET/POST /api/internal/central-ai/monitor
 *   - POST     /api/admin/agents (run_all_now / run_queue / create_task / review_task)
 *
 * Eliminates fragile self-HTTP `after(fetch(...))` dispatches that silently drop
 * tasks in serverless environments while keeping strict read-only, approval, and
 * policy fail-closed gates intact.
 */
import { db } from "@/lib/db";
import { evaluateLadoAgentTask } from "@/lib/lado-agent-rules";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { createLadoAgentSkillRegistry } from "@/lib/lado-agent-skill-registry";
import { evaluateAgentExecutionGate } from "@/lib/lado-agent-execution-policy";
import { recallRelevantMemories, saveMemoryInstinct } from "@/lib/ai-learning-loop";
import { incrementSkillUsage, loadActiveSkillsForAgent } from "@/lib/autonomous-daily-engine";

export const MAX_PER_RUN = 1;
export const MAX_ATTEMPTS = 3;
export const MAX_DRAIN_BATCHES = 30;
export const DRAIN_BUDGET_MS = 85_000;

const agentSkillRegistry = createLadoAgentSkillRegistry(LADO_AGENT_DEFINITIONS, evaluateLadoAgentTask);

const KNOWLEDGE_STOPWORDS = new Set([
  "daily", "sweep", "audit", "check", "review", "summary", "report", "status",
  "active", "agent", "agents", "owner", "task", "tasks", "using", "without",
  "published", "content", "records", "counts", "snapshot", "exception", "exceptions",
  "demand", "lado", "organics", "business", "customer", "customers", "product",
  "products", "order", "orders", "stock", "fresh", "read", "only", "immediate",
  "scheduled", "enabled", "runtime", "draft", "change", "changes", "verify",
  "verified", "approved", "missing", "open", "closed", "pending", "stale",
  "manager", "analyst", "compliance", "operations", "follow", "support",
  "knowledge", "entries", "facts", "policy", "policies", "queue", "health",
]);

type ClaimedTask = {
  id: string;
  assigned_agent_key: string;
  title: string;
  instruction: string;
  input: Record<string, unknown>;
  attempts: number;
  requires_approval: boolean;
  automatic_read_only_authorized: boolean;
};

type DraftResult = {
  summary: string;
  analysis: string;
  draft: string;
  recommendations: string[];
  missing_information: string[];
  proposed_subtasks: Array<{ agent_key: string; title: string; instruction: string }>;
};

export type DrainQueueResult = {
  claimed: number;
  completed: number;
  retried: number;
  failed: number;
  recovered: number;
};

async function evaluateTaskPolicy(task: ClaimedTask) {
  const requiresApproval = task.requires_approval !== false;
  const instruction = (task.title + " " + task.instruction).toLowerCase();
  const policyKey = !requiresApproval ? "read_only_business_data"
    : /\b(secret|credential|grant access|permission grant)\b/.test(instruction) ? "secrets_and_permissions"
    : /\b(refund|payment|charge|transfer money)\b/.test(instruction) ? "payments_refunds"
    : /\b(change price|update price|pricing change|edit catalogue|edit catalog|change product details)\b/.test(instruction) ? "catalogue_price_change"
    : /\b(send|email customer|whatsapp|message customer|contact customer)\b/.test(instruction) ? "customer_communication"
    : /\b(publish|post to|social media post)\b/.test(instruction) ? "public_publishing"
    : /\b(deploy|merge|production code|push code|edit code|modify code)\b/.test(instruction) ? "production_code_change"
    : "draft_internal_content";
  const policy = await db.query(
    "SELECT decision,enabled,risk_level FROM public.central_ai_policy_rules WHERE policy_key=$1 LIMIT 1",
    [policyKey]
  );
  const row = policy.rows[0] as { decision: "allow" | "require_approval" | "deny"; enabled: boolean; risk_level: string } | undefined;
  if (!row || !row.enabled) throw new Error("Central AI policy is missing or disabled; task stopped fail-closed.");

  let automaticReadOnlyAuthorized = false;
  if (!requiresApproval && task.automatic_read_only_authorized === true) {
    const readOnlyAuthorization = await db.query(
      `SELECT 1
       FROM public.lado_agent_tasks t
       JOIN public.lado_agents ag ON ag.agent_key=t.assigned_agent_key
       WHERE t.id=$1::uuid AND t.status='running' AND t.requires_approval=FALSE
         AND t.assigned_agent_key=$2 AND t.title=$3 AND t.instruction=$4 AND t.input=$5::jsonb
         AND ag.enabled=TRUE AND ag.runtime_ready=TRUE
         AND t.input->>'external_actions_enabled'='false'
         AND (
           (t.input->>'source'='daily-enabled-agent-schedule'
             AND t.requested_by='system:enabled-agent-schedule'
             AND t.input->>'execution_mode'='deterministic_no_ai')
           OR
           (t.input->>'source'='admin-auto-run'
             AND t.input->>'execution_mode'='deterministic_no_ai'
             AND (
               t.requested_by='system:cross-agent-handoff'
               OR EXISTS (
                 SELECT 1 FROM public.staff_accounts s
                 WHERE lower(s.email)=lower(t.requested_by)
                   AND s.role='owner' AND s.is_active=TRUE
               )
             ))
           OR
           (t.input->>'source' IN ('central-ai-mission','central-ai-mission-recovery')
             AND t.input->>'execution_mode'='deterministic_draft_only'
             AND EXISTS (
               SELECT 1
               FROM public.central_ai_mission_steps s
               JOIN public.central_ai_missions m ON m.id=s.mission_id
               WHERE s.id::text=t.input->>'mission_step_id'
                 AND m.id::text=t.input->>'mission_id'
                 AND m.owner_email=t.requested_by
                 AND s.agent_key=t.assigned_agent_key
                 AND s.title=t.title
                 AND COALESCE(NULLIF(s.description,''),s.title)=t.instruction
                 AND s.requires_owner_approval=FALSE
                 AND s.execution_mode='plan_only'
                 AND s.risk_level IN ('low','medium')
                 AND s.status='queued'
             ))
         )
       LIMIT 1`,
      [task.id, task.assigned_agent_key, task.title, task.instruction, JSON.stringify(task.input)],
    );
    automaticReadOnlyAuthorized = readOnlyAuthorization.rows.length === 1;
  }

  let ownerApprovalVerified = false;
  if (requiresApproval) {
    const approval = await db.query(
      "SELECT 1 FROM public.lado_agent_approvals a JOIN public.lado_agent_tasks t ON t.id=a.task_id WHERE a.task_id=$1::uuid AND a.requested_action='execute_task' AND a.status='approved' AND a.expires_at>NOW() AND a.action_fingerprint=a.approved_fingerprint AND a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval) LIMIT 1",
      [task.id],
    );
    ownerApprovalVerified = approval.rows.length === 1;
  }

  const gate = evaluateAgentExecutionGate({
    decision: row.decision,
    requiresApproval,
    ownerApprovalVerified,
    automaticReadOnlyAuthorized,
  });
  if (!gate.allowed) throw new Error(gate.reason + " No work was executed.");
  return {
    policyKey,
    decision: row.decision,
    riskLevel: row.risk_level,
    ownerApprovalVerified,
    approvalRequired: gate.approvalRequired,
    automaticReadOnlyAuthorized,
    executionMode: "draft_only" as const,
  };
}

async function recoverStaleTerminalTasks(): Promise<number> {
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const recovered = await client.query(
      `UPDATE public.lado_agent_tasks
       SET status='failed',
           last_error=COALESCE(NULLIF(last_error,''),'Task timed out after maximum retry attempts.'),
           updated_at=NOW()
       WHERE status='running'
         AND attempts>=$1
         AND started_at<NOW()-INTERVAL '10 minutes'
       RETURNING id::text,assigned_agent_key,input`,
      [MAX_ATTEMPTS],
    );
    for (const row of recovered.rows) {
      const taskId = String(row.id);
      const agentKey = String(row.assigned_agent_key || "");
      const input = (row.input || {}) as Record<string, unknown>;
      const missionId = typeof input.mission_id === "string" ? input.mission_id : "";
      const missionStepId = typeof input.mission_step_id === "string" ? input.mission_step_id : "";
      if (/^[0-9a-f-]{36}$/i.test(missionId) && /^[0-9a-f-]{36}$/i.test(missionStepId)) {
        await client.query("UPDATE public.central_ai_mission_steps SET status='blocked',updated_at=NOW() WHERE id=$1::uuid AND mission_id=$2::uuid", [missionStepId, missionId]);
        await client.query("UPDATE public.central_ai_missions SET status='blocked',updated_at=NOW() WHERE id=$1::uuid", [missionId]);
      }
      await client.query(
        "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.attempt_failed','Agent task marked failed after timing out at retry limit.',$3::jsonb,'system:agent-worker')",
        [agentKey, taskId, JSON.stringify({ error: "Task timed out after maximum retry attempts.", recovered: true })],
      );
    }
    await client.query("COMMIT");
    return recovered.rowCount || 0;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function claimTasks(): Promise<ClaimedTask[]> {
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const expired = await client.query(
      "UPDATE public.lado_agent_approvals a SET status='expired' WHERE a.status IN ('pending','approved') AND a.expires_at<=NOW() AND NOT EXISTS (SELECT 1 FROM public.lado_agent_approvals current_ai WHERE current_ai.task_id=a.task_id AND current_ai.requested_action=a.requested_action AND current_ai.status IN ('pending','approved') AND current_ai.expires_at>NOW()) AND EXISTS (SELECT 1 FROM public.lado_agent_tasks t WHERE t.id=a.task_id AND t.status IN ('queued','needs_approval','running')) RETURNING a.task_id::text,a.requested_action",
    );
    if (expired.rows.length) {
      await client.query(
        "INSERT INTO public.lado_agent_activity(task_id,event_type,summary,details,actor) SELECT task_id::uuid,'approval.expired','Agent approval expired; no provider request or external action was performed.',jsonb_build_object('requested_action',requested_action),'system:agent-worker' FROM jsonb_to_recordset($1::jsonb) AS x(task_id text,requested_action text)",
        [JSON.stringify(expired.rows)],
      );
    }
    const invalidated = await client.query(
      "UPDATE public.lado_agent_tasks t SET status='cancelled',last_error='Approval integrity check failed: the task target or payload changed after owner approval. Create a new task and request fresh approval.',updated_at=NOW() WHERE t.requires_approval=TRUE AND t.status IN ('queued','needs_approval') AND EXISTS (SELECT 1 FROM public.lado_agent_approvals a WHERE a.task_id=t.id AND a.requested_action='execute_task' AND a.status='approved' AND a.expires_at>NOW()) AND NOT EXISTS (SELECT 1 FROM public.lado_agent_approvals a WHERE a.task_id=t.id AND a.requested_action='execute_task' AND a.status='approved' AND a.expires_at>NOW() AND a.action_fingerprint=a.approved_fingerprint AND a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval)) RETURNING t.id::text,t.assigned_agent_key",
    );
    if (invalidated.rows.length) {
      await client.query(
        "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) SELECT assigned_agent_key,task_id::uuid,'approval.payload_mismatch','Task cancelled because its target or payload no longer matches the owner-approved fingerprint.',jsonb_build_object('reason','approval_fingerprint_mismatch'),'system:agent-worker' FROM jsonb_to_recordset($1::jsonb) AS x(task_id text,assigned_agent_key text)",
        [JSON.stringify(invalidated.rows)],
      );
    }
    await client.query(
      "UPDATE public.lado_agent_tasks t SET status='cancelled',last_error='Required execution approval expired. Create a new task and request owner approval.',updated_at=NOW() WHERE t.requires_approval=TRUE AND (t.status IN ('queued','needs_approval') OR (t.status='running' AND t.started_at<NOW()-INTERVAL '10 minutes')) AND NOT EXISTS (SELECT 1 FROM public.lado_agent_approvals a WHERE a.task_id=t.id AND a.requested_action='execute_task' AND a.status IN ('pending','approved') AND a.expires_at>NOW())",
    );
    // Expired AI permission stops only the model job; it must not cancel the deterministic task.
    await client.query(
      "UPDATE public.local_ai_jobs j SET status='cancelled',last_error='Owner AI permission expired before model use.',updated_at=NOW() WHERE j.status='queued' AND j.job_kind='agent_task' AND EXISTS (SELECT 1 FROM public.lado_agent_approvals a WHERE a.task_id=j.agent_task_id AND a.requested_action='use_ai_tokens' AND a.status='expired' AND NOT EXISTS (SELECT 1 FROM public.lado_agent_approvals current_ai WHERE current_ai.task_id=j.agent_task_id AND current_ai.requested_action='use_ai_tokens' AND current_ai.created_at>a.created_at AND current_ai.status IN ('pending','approved') AND current_ai.expires_at>NOW()))",
    );
    const result = await client.query(
      `WITH due AS (
        SELECT t.id
        FROM public.lado_agent_tasks t
        LEFT JOIN LATERAL (
          SELECT approval.status,approval.expires_at,approval.action_fingerprint,approval.approved_fingerprint,approval.risk_level,approval.requested_by
          FROM public.lado_agent_approvals approval
          WHERE approval.task_id=t.id AND approval.requested_action='execute_task'
          ORDER BY approval.created_at DESC
          LIMIT 1
        ) a ON TRUE
        JOIN public.lado_agents ag ON ag.agent_key=t.assigned_agent_key
        WHERE ag.enabled=TRUE AND ag.runtime_ready=TRUE
          AND (
            (
              t.requires_approval=TRUE
              AND a.status='approved' AND a.expires_at>NOW()
              AND a.action_fingerprint=a.approved_fingerprint
              AND a.action_fingerprint=public.lado_agent_approval_fingerprint('execute_task',a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval)
            )
            OR (
              t.requires_approval=FALSE
              AND t.input->>'external_actions_enabled'='false'
              AND (
                (
                  t.input->>'source'='daily-enabled-agent-schedule'
                  AND t.requested_by='system:enabled-agent-schedule'
                  AND t.input->>'execution_mode'='deterministic_no_ai'
                )
                OR (
                  t.input->>'source'='admin-auto-run'
                  AND t.input->>'execution_mode'='deterministic_no_ai'
                  AND (
                    t.requested_by='system:cross-agent-handoff'
                    OR EXISTS (
                      SELECT 1 FROM public.staff_accounts s
                      WHERE lower(s.email)=lower(t.requested_by)
                        AND s.role='owner' AND s.is_active=TRUE
                    )
                  )
                )
                OR (
                  t.input->>'source' IN ('central-ai-mission','central-ai-mission-recovery')
                  AND t.input->>'execution_mode'='deterministic_draft_only'
                  AND EXISTS (
                    SELECT 1
                    FROM public.central_ai_mission_steps s
                    JOIN public.central_ai_missions m ON m.id=s.mission_id
                    WHERE s.id::text=t.input->>'mission_step_id'
                      AND m.id::text=t.input->>'mission_id'
                      AND m.owner_email=t.requested_by
                      AND s.agent_key=t.assigned_agent_key
                      AND s.title=t.title
                      AND COALESCE(NULLIF(s.description,''),s.title)=t.instruction
                      AND s.requires_owner_approval=FALSE
                      AND s.execution_mode='plan_only'
                      AND s.risk_level IN ('low','medium')
                      AND s.status='queued'
                  )
                )
              )
            )
          )
          AND (
            t.input->>'source' NOT IN ('central-ai-mission','central-ai-mission-recovery')
            OR NOT EXISTS (
              SELECT 1
              FROM public.central_ai_mission_steps current_step
              CROSS JOIN LATERAL unnest(current_step.depends_on) AS dependency(step_order)
              JOIN public.central_ai_mission_steps dependency_step
                ON dependency_step.mission_id=current_step.mission_id
               AND dependency_step.step_order=dependency.step_order
              WHERE current_step.id::text=t.input->>'mission_step_id'
                AND dependency_step.status<>'completed'
            )
          )
          AND t.attempts<$1 AND (
            (t.status='queued' AND t.scheduled_at<=NOW())
            OR (t.status='running' AND t.started_at<NOW()-INTERVAL '10 minutes')
          )
        ORDER BY t.priority DESC,t.scheduled_at,t.created_at
        FOR UPDATE OF t SKIP LOCKED LIMIT $2
      )
      UPDATE public.lado_agent_tasks t
      SET status='running',attempts=t.attempts+1,started_at=NOW(),updated_at=NOW()
      FROM due WHERE t.id=due.id
      RETURNING t.id::text,t.assigned_agent_key,t.title,t.instruction,t.input,t.attempts,
        t.requires_approval,(t.requires_approval=FALSE) AS automatic_read_only_authorized`,
      [MAX_ATTEMPTS, MAX_PER_RUN],
    );
    await client.query("COMMIT");
    return result.rows as ClaimedTask[];
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function loadAgentContext(agentKey: string): Promise<Record<string, unknown>> {
  const client = await db.getClient();
  const context: Record<string, unknown> = {};
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = '1500ms'");
    const read = async (key: string, sql: string) => {
      const result = await client.query(sql);
      context[key] = result.rows;
    };
    const readOptional = async (key: string, sql: string) => {
      const sp = `sp_${key.replace(/[^a-z0-9_]/gi, "")}`;
      await client.query(`SAVEPOINT ${sp}`);
      try {
        const result = await client.query(sql);
        await client.query(`RELEASE SAVEPOINT ${sp}`);
        context[key] = result.rows;
      } catch {
        await client.query(`ROLLBACK TO SAVEPOINT ${sp}`).catch(() => undefined);
        await client.query(`RELEASE SAVEPOINT ${sp}`).catch(() => undefined);
        context[key] = [];
      }
    };
    await read("verified_business_knowledge", "SELECT title,category,content,source_label,source_url,verified_at FROM public.central_ai_knowledge_items WHERE owner_email=(SELECT email FROM public.staff_accounts WHERE role='owner' AND is_active=TRUE ORDER BY created_at LIMIT 1) AND verification_status='verified' AND (expires_at IS NULL OR expires_at>NOW()) ORDER BY updated_at DESC LIMIT 40");
    switch (agentKey) {
      case "central-manager":
        await read("agent_status", "SELECT agent_key,name,enabled,runtime_ready,last_heartbeat_at FROM public.lado_agents ORDER BY agent_key");
        await read("task_status", "SELECT status,COUNT(*)::int AS count FROM public.lado_agent_tasks GROUP BY status ORDER BY status");
        await read("task_outcomes_by_agent", "SELECT assigned_agent_key,status,COUNT(*)::int AS task_count FROM public.lado_agent_tasks GROUP BY assigned_agent_key,status ORDER BY assigned_agent_key,status");
        await read("order_status", "SELECT status,COUNT(*)::int AS count,COALESCE(SUM(total_inr),0)::bigint AS total_inr FROM public.orders GROUP BY status ORDER BY status");
        await read("inventory_summary", "SELECT COUNT(*) FILTER (WHERE v.stock_qty<=0)::int AS out_of_stock,COUNT(*) FILTER (WHERE v.stock_qty BETWEEN 1 AND 5)::int AS low_stock FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.is_active=TRUE");
        await read("returns_status", "SELECT status,COUNT(*)::int AS count FROM public.order_returns GROUP BY status ORDER BY status");
        await read("batch_status", "SELECT COUNT(*) FILTER (WHERE is_approved=FALSE)::int AS unapproved_batches FROM public.product_batches");
        await read("support_open", "SELECT COUNT(*) FILTER (WHERE status IN ('open','in_progress','waiting_customer'))::int AS open_tickets FROM public.support_tickets");
        await read("bookings_pending", "SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending_bookings FROM public.bookings");
        await read("community_health", "SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending_posts,(SELECT COUNT(*)::int FROM public.community_post_reports) AS total_reports FROM public.community_posts");
        await read("content_pipeline", "SELECT COUNT(*) FILTER (WHERE status='draft')::int AS blog_drafts,COUNT(*) FILTER (WHERE status='published')::int AS blog_published,(SELECT COUNT(*)::int FROM public.social_drafts WHERE status='draft') AS social_drafts FROM public.blog_posts");
        await read("erp_snapshot", "SELECT (SELECT COUNT(*)::int FROM public.farm_cattle) AS cattle_count,(SELECT COALESCE(SUM(yield_litres),0)::numeric FROM public.farm_milk_logs WHERE log_date>=CURRENT_DATE-INTERVAL '7 days') AS milk_7d_litres,(SELECT COUNT(*)::int FROM public.bilona_batches) AS bilona_batches");
        break;
      case "order-manager":
        await read("recent_orders", "SELECT order_number,status,payment_method,payment_status,total_inr,created_at FROM public.orders ORDER BY created_at DESC LIMIT 20");
        break;
      case "inventory-manager":
        await read(
          "inventory",
          `SELECT p.slug,p.name_en,p.business_category,v.sku,v.label,v.stock_qty,v.price_inr,v.is_default,
                  ROUND(COALESCE(sales.qty_30d,0)::numeric/30,2) AS daily_sales_rate
             FROM public.products p
             JOIN public.product_variants v ON v.product_id=p.id
             LEFT JOIN (
               SELECT oi.variant_sku,SUM(oi.quantity)::int AS qty_30d
                 FROM public.order_items oi
                 JOIN public.orders o ON o.id=oi.order_id
                WHERE o.status<>'cancelled' AND o.created_at>=NOW()-INTERVAL '30 days'
                GROUP BY oi.variant_sku
             ) sales ON sales.variant_sku=v.sku
            WHERE p.is_active=TRUE
            ORDER BY v.stock_qty ASC
            LIMIT 40`
        );
        break;
      case "customer-support":
        await read("published_knowledge", "SELECT category,title,question_patterns,answer FROM public.ai_knowledge WHERE is_published=TRUE ORDER BY sort_order ASC LIMIT 30");
        await read("published_products", "SELECT slug,name_en,description_en,business_category,storage_instructions FROM public.products WHERE is_active=TRUE ORDER BY name_en LIMIT 30");
        await read("open_ticket_summary", "SELECT status,COUNT(*)::int AS ticket_count FROM public.support_tickets GROUP BY status ORDER BY status");
        break;
      case "customer-follow-up":
        await read("contact_consent_aggregates", "SELECT whatsapp_opt_in,COUNT(*)::int AS customer_count FROM public.customer_profiles GROUP BY whatsapp_opt_in ORDER BY whatsapp_opt_in");
        await read("waitlist_status_aggregates", "SELECT status,COUNT(*)::int AS entry_count FROM public.prelaunch_waitlist GROUP BY status ORDER BY status");
        break;
      case "marketing-manager":
        await read("weekly_order_aggregates", "SELECT date_trunc('week',created_at)::date AS week,COUNT(*)::int AS order_count,SUM(total_inr)::numeric AS order_total_inr FROM public.orders WHERE created_at>=NOW()-INTERVAL '90 days' GROUP BY 1 ORDER BY 1 DESC");
        await read("popular_order_items", "SELECT item_title,SUM(quantity)::int AS quantity_ordered FROM public.order_items GROUP BY item_title ORDER BY quantity_ordered DESC LIMIT 10");
        break;
      case "social-media-manager":
        await read("published_products", "SELECT slug,name_en,description_en,production_method,storage_instructions FROM public.products WHERE is_active=TRUE ORDER BY name_en LIMIT 30");
        await read("published_site_content", "SELECT content_key,title,body FROM public.site_content WHERE is_published=TRUE ORDER BY content_key LIMIT 20");
        await read("social_pipeline", "SELECT status,platform,COUNT(*)::int AS draft_count FROM public.social_drafts GROUP BY status,platform ORDER BY status,platform");
        await read("blog_pipeline", "SELECT status,COUNT(*)::int AS post_count FROM public.blog_posts GROUP BY status ORDER BY status");
        break;
      case "seo-manager":
        await read("public_catalogue", "SELECT slug,name_en,description_en,business_category,production_method FROM public.products WHERE is_active=TRUE ORDER BY name_en LIMIT 50");
        await read("published_content_titles", "SELECT content_key,title,updated_at FROM public.site_content WHERE is_published=TRUE ORDER BY updated_at DESC LIMIT 30");
        await read("blog_seo_titles", "SELECT slug,title,seo_title,status,updated_at FROM public.blog_posts ORDER BY updated_at DESC LIMIT 20");
        break;
      case "sales-manager":
        await read("b2b_enquiry_aggregates", "SELECT status,COUNT(*)::int AS enquiry_count,COALESCE(SUM(CASE WHEN estimated_quantity ~ '^[0-9]+(\\.[0-9]+)?$' THEN estimated_quantity::numeric ELSE 0 END),0)::numeric AS requested_quantity FROM public.b2b_enquiries GROUP BY status ORDER BY status");
        await read("corporate_enquiry_aggregates", "SELECT status,COUNT(*)::int AS enquiry_count FROM public.corporate_enquiries GROUP BY status ORDER BY status");
        break;
      case "product-manager":
        await read("catalogue", "SELECT p.slug,p.name_en,p.description_en,p.sourcing_info,p.production_method,p.storage_instructions,p.business_category,v.sku,v.label,v.price_inr,v.stock_qty FROM public.products p LEFT JOIN public.product_variants v ON v.product_id=p.id WHERE p.is_active=TRUE ORDER BY p.name_en LIMIT 60");
        break;
      case "shipping-manager":
        await read("fulfilment_status", "SELECT status,COUNT(*)::int AS order_count FROM public.orders GROUP BY status ORDER BY status");
        await read("payment_status", "SELECT payment_status,COUNT(*)::int AS order_count FROM public.orders GROUP BY payment_status ORDER BY payment_status");
        break;
      case "returns-manager":
        await read("return_reason_aggregates", "SELECT status,reason,COUNT(*)::int AS request_count FROM public.order_returns GROUP BY status,reason ORDER BY status,reason");
        break;
      case "supplier-manager":
        await read(
          "supplier_directory",
          "SELECT name,company_name,category,(gst_number IS NOT NULL AND btrim(gst_number)<>'') AS has_gst,(phone IS NOT NULL AND btrim(phone)<>'') AS has_phone,(email IS NOT NULL AND btrim(email)<>'') AS has_email,is_active FROM public.suppliers ORDER BY is_active DESC,name LIMIT 40"
        );
        break;
      case "finance-analyst":
        await read("monthly_order_totals", "SELECT date_trunc('month',created_at)::date AS month,COUNT(*)::int AS order_count,SUM(total_inr)::numeric AS order_total_inr FROM public.orders GROUP BY 1 ORDER BY 1 DESC LIMIT 12");
        await read("refund_totals", "SELECT refund_method,SUM(amount_inr)::numeric AS refunded_inr,COUNT(*)::int AS refund_count FROM public.order_refunds GROUP BY refund_method ORDER BY refund_method");
        await read("expense_totals", "SELECT category,SUM(amount_inr)::numeric AS expense_inr,COUNT(*)::int AS expense_count FROM public.business_expenses GROUP BY category ORDER BY category");
        await read("purchase_totals", "SELECT category,SUM(total_cost_inr)::numeric AS purchase_inr,COUNT(*)::int AS entry_count FROM public.purchase_ledger GROUP BY category ORDER BY category");
        break;
      case "quality-compliance":
        await read("batch_records", "SELECT batch_code,product_slug,product_name,production_date,packaging_date,best_before_date,is_approved,quality_checks,lab_report_url,quantity_produced FROM public.product_batches ORDER BY created_at DESC LIMIT 30");
        break;
      case "website-operations":
        await read("published_content_health", "SELECT content_key,title,is_published,updated_at FROM public.site_content ORDER BY updated_at DESC LIMIT 30");
        await read("catalogue_health", "SELECT COUNT(*) FILTER (WHERE is_active)::int AS active_products,COUNT(*)::int AS total_products FROM public.products");
        break;
      case "herd-erp-manager":
        await readOptional("herd_cattle_summary", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS cattle_count,COUNT(*) FILTER (WHERE health_notes IS NOT NULL AND btrim(health_notes)<>'')::int AS with_health_notes FROM public.farm_cattle GROUP BY 1 ORDER BY 1");
        await readOptional("milk_yield_windows", "SELECT CASE WHEN log_date>=CURRENT_DATE-6 THEN 'last_7d' ELSE 'prev_7d' END AS window_key,COALESCE(SUM(yield_litres),0)::numeric AS total_litres,COALESCE(AVG(fat_percent),0)::numeric AS avg_fat_percent,COUNT(*)::int AS log_count FROM public.farm_milk_logs WHERE log_date>=CURRENT_DATE-13 GROUP BY 1");
        await readOptional("bilona_batch_records", "SELECT batch_code,batch_date::text,milk_litres,ghee_litres,jar_count,milk_cost_inr,packaging_cost_inr,labour_fuel_cost_inr,shipping_avg_inr,selling_price_per_jar_inr FROM public.bilona_batches ORDER BY batch_date DESC LIMIT 12");
        break;
      case "blog-editorial-manager":
        await readOptional("blog_editorial_rows", "SELECT slug,title,status,seo_title,seo_description,LENGTH(COALESCE(content_md,''))::int AS content_len,CASE WHEN jsonb_typeof(faq_json)='array' THEN jsonb_array_length(faq_json) ELSE 0 END::int AS faq_count,CASE WHEN jsonb_typeof(sources_json)='array' THEN jsonb_array_length(sources_json) ELSE 0 END::int AS source_count,updated_at FROM public.blog_posts ORDER BY updated_at DESC LIMIT 40");
        await readOptional("editorial_tool_runs", "SELECT tool_name,status,COUNT(*)::int AS run_count FROM public.ai_tool_runs WHERE created_at>=NOW()-INTERVAL '30 days' GROUP BY tool_name,status ORDER BY tool_name,status");
        break;
      case "community-moderator":
        await readOptional("community_post_aggregates", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS post_count,COALESCE(SUM(likes_count),0)::int AS total_likes,COALESCE(SUM(comments_count),0)::int AS total_comments FROM public.community_posts GROUP BY 1 ORDER BY 1");
        await readOptional("community_comment_aggregates", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS comment_count FROM public.community_post_comments GROUP BY 1 ORDER BY 1");
        await readOptional("community_report_aggregates", "SELECT COALESCE(reason,'other') AS reason,COUNT(*)::int AS report_count FROM public.community_post_reports GROUP BY 1 ORDER BY report_count DESC LIMIT 20");
        await readOptional("review_aggregates", "SELECT COALESCE(product_slug,'unknown') AS product_slug,is_approved,COUNT(*)::int AS review_count,COALESCE(AVG(rating),0)::numeric AS avg_rating FROM public.reviews GROUP BY 1,2 ORDER BY 1,2");
        break;
      case "stays-hospitality-manager":
        await readOptional("stay_bookings", "SELECT stay_slug,status,check_in::text,check_out::text,guests_count,nights_count,total_amount_inr,expires_at,created_at FROM public.bookings ORDER BY CASE WHEN status='pending' THEN 0 WHEN status='confirmed' THEN 1 ELSE 2 END,check_in ASC NULLS LAST,created_at DESC LIMIT 60");
        await readOptional("bhunga_stay_aggregates", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS booking_count FROM public.bhunga_bookings GROUP BY 1 ORDER BY 1");
        break;
      case "gau-seva-steward":
        await readOptional("cow_profile_summary", "SELECT COALESCE(is_sponsorable,FALSE) AS is_sponsorable,COUNT(*)::int AS cow_count FROM public.cow_profiles GROUP BY 1");
        await readOptional("sponsorship_aggregates", "SELECT COALESCE(plan_type,'unknown') AS plan_type,COALESCE(status,'unknown') AS status,CASE WHEN lower(COALESCE(calf_name,'')) LIKE '%general%' THEN 'general' ELSE 'named' END AS calf_label,COUNT(*)::int AS seva_count,COALESCE(SUM(amount_inr),0)::numeric AS total_inr FROM public.sponsorships GROUP BY 1,2,3 ORDER BY 1,2,3");
        break;
      case "loyalty-growth-manager":
        await readOptional("coupon_rows", "SELECT code,reward_type,discount_value,min_order_inr,max_uses,uses_count,is_active,expires_at FROM public.discount_coupons WHERE assigned_user_id IS NULL ORDER BY is_active DESC,created_at DESC LIMIT 40");
        await readOptional("redemption_totals", "SELECT COUNT(*)::int AS total_redemptions FROM public.coupon_redemptions");
        await readOptional("referral_aggregates", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS referral_count,COALESCE(SUM(points_awarded),0)::int AS points_sum FROM public.referrals GROUP BY 1 ORDER BY 1");
        await readOptional("loyalty_ledger_aggregates", "SELECT COALESCE(transaction_type,'unknown') AS transaction_type,COUNT(*)::int AS tx_count,COALESCE(SUM(points),0)::int AS total_points FROM public.loyalty_ledgers GROUP BY 1 ORDER BY 1");
        break;
      case "knowledge-librarian":
        await readOptional("knowledge_doc_aggregates", "SELECT COALESCE(folder,'general') AS folder,COALESCE(status,'draft') AS status,COALESCE(sync_to_ai,FALSE) AS sync_to_ai,COUNT(*)::int AS doc_count FROM public.lado_knowledge_docs GROUP BY 1,2,3 ORDER BY 1,2");
        await readOptional("knowledge_workflow_aggregates", "SELECT COALESCE(category,'general') AS category,COALESCE(enabled,FALSE) AS enabled,COUNT(*)::int AS wf_count FROM public.lado_knowledge_workflows GROUP BY 1,2 ORDER BY 1");
        await readOptional("memory_aggregates", "SELECT COALESCE(domain,'general') AS domain,COALESCE(status,'active') AS status,COUNT(*)::int AS mem_count FROM public.ai_memory_items GROUP BY 1,2 ORDER BY 1");
        await readOptional("skill_aggregates", "SELECT agent_key,COALESCE(status,'active') AS status,COUNT(*)::int AS skill_count FROM public.lado_agent_skills GROUP BY 1,2 ORDER BY 1");
        await readOptional("qa_cache_aggregates", "SELECT COUNT(*) FILTER (WHERE is_active=TRUE)::int AS active_entries,COALESCE(SUM(hit_count),0)::int AS total_hits,COALESCE(SUM(positive_feedback),0)::int AS positive_fb,COALESCE(SUM(negative_feedback),0)::int AS negative_fb FROM public.ai_qa_cache");
        break;
      case "security-audit-monitor":
        await readOptional("outbox_aggregates", "SELECT COALESCE(channel,'unknown') AS channel,COALESCE(status,'unknown') AS status,COUNT(*)::int AS msg_count FROM public.notification_outbox GROUP BY 1,2 ORDER BY 1,2");
        await readOptional("central_event_aggregates", "SELECT COALESCE(severity,'info') AS severity,(acknowledged_at IS NULL) AS unacked,COUNT(*)::int AS evt_count FROM public.central_ai_events GROUP BY 1,2 ORDER BY 1,2");
        await readOptional("automation_run_aggregates", "SELECT COALESCE(status,'unknown') AS status,COUNT(*)::int AS run_count FROM public.automation_runs WHERE started_at>=NOW()-INTERVAL '7 days' GROUP BY 1 ORDER BY 1");
        await readOptional("upgrade_proposal_aggregates", "SELECT COALESCE(status,'pending') AS status,COUNT(*)::int AS prop_count FROM public.ai_upgrade_proposals GROUP BY 1 ORDER BY 1");
        await readOptional("audit_action_aggregates", "SELECT COALESCE(action,'unknown') AS action,COUNT(*)::int AS action_count FROM public.audit_logs WHERE created_at>=NOW()-INTERVAL '7 days' GROUP BY 1 ORDER BY action_count DESC LIMIT 15");
        break;
      default:
        context.notice = "No business data adapter is enabled for this role.";
    }
    await client.query("COMMIT");
    return {
      source: "allowlisted_read_only_database_snapshot",
      snapshot_at: new Date().toISOString(),
      contains_customer_personal_data: false,
      data: context,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function savePolicyBlock(task: ClaimedTask, error: unknown) {
  const message = error instanceof Error ? error.message.slice(0, 300) : "Central AI policy blocked this task.";
  await db.query(
    "UPDATE public.lado_agent_tasks SET status='cancelled',last_error=$2,updated_at=NOW() WHERE id=$1::uuid AND status='running'",
    [task.id, message],
  );
  const missionId = typeof task.input?.mission_id === "string" ? task.input.mission_id : "";
  const missionStepId = typeof task.input?.mission_step_id === "string" ? task.input.mission_step_id : "";
  if (/^[0-9a-f-]{36}$/i.test(missionId) && /^[0-9a-f-]{36}$/i.test(missionStepId)) {
    await db.query("UPDATE public.central_ai_mission_steps SET status='blocked',updated_at=NOW() WHERE id=$1::uuid AND mission_id=$2::uuid", [missionStepId, missionId]);
    await db.query("UPDATE public.central_ai_missions SET status='blocked',updated_at=NOW() WHERE id=$1::uuid", [missionId]);
  }
  await db.query(
    "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.policy_blocked',$3,$4::jsonb,'system:agent-worker')",
    [task.assigned_agent_key, task.id, "Task stopped by Central AI policy; no action was performed.", JSON.stringify({ policy_blocked: true, reason: message })],
  );
}

async function saveFailure(task: ClaimedTask, error: unknown) {
  const terminal = task.attempts >= MAX_ATTEMPTS;
  const message = error instanceof Error ? error.message.slice(0, 300) : "Agent task failed.";
  await db.query(
    `UPDATE public.lado_agent_tasks
     SET status=$2,last_error=$3,
       scheduled_at=CASE WHEN $2='queued' THEN NOW()+make_interval(secs=>$4) ELSE scheduled_at END,
       updated_at=NOW()
     WHERE id=$1::uuid AND status='running'`,
    [task.id, terminal ? "failed" : "queued", message, 60 * 2 ** (task.attempts - 1)],
  );
  const missionId = typeof task.input?.mission_id === "string" ? task.input.mission_id : "";
  const missionStepId = typeof task.input?.mission_step_id === "string" ? task.input.mission_step_id : "";
  if (terminal && /^[0-9a-f-]{36}$/i.test(missionId) && /^[0-9a-f-]{36}$/i.test(missionStepId)) {
    await db.query("UPDATE public.central_ai_mission_steps SET status='blocked',updated_at=NOW() WHERE id=$1::uuid AND mission_id=$2::uuid", [missionStepId, missionId]);
    await db.query("UPDATE public.central_ai_missions SET status='blocked',updated_at=NOW() WHERE id=$1::uuid", [missionId]);
  }
  await db.query(
    "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.attempt_failed',$3,$4::jsonb,'system:agent-worker')",
    [task.assigned_agent_key, task.id, terminal ? "Agent task failed after retry limit." : "Agent task will be retried after a temporary failure.", JSON.stringify({ attempt: task.attempts, error: message })],
  );
}

async function createProposedSubtasks(
  client: Awaited<ReturnType<typeof db.getClient>>,
  parent: ClaimedTask,
  proposals: DraftResult["proposed_subtasks"],
): Promise<Array<{ id: string; agent_key: string; title: string }>> {
  const created: Array<{ id: string; agent_key: string; title: string }> = [];
  for (const proposal of proposals.slice(0, 5)) {
    const agent = LADO_AGENT_DEFINITIONS.find((item) => item.key === proposal.agent_key && item.key !== "central-manager");
    const title = typeof proposal.title === "string" ? proposal.title.trim().slice(0, 180) : "";
    const instruction = typeof proposal.instruction === "string" ? proposal.instruction.trim().slice(0, 5000) : "";
    if (!agent || title.length < 3 || instruction.length < 5) continue;
    const duplicate = await client.query(
      "SELECT id::text FROM public.lado_agent_tasks WHERE assigned_agent_key=$1 AND title=$2 AND status IN ('queued','needs_approval','running') AND created_at>NOW()-INTERVAL '24 hours' LIMIT 1",
      [agent.key, title],
    );
    if (duplicate.rows[0]) continue;
    const inserted = await client.query(
      "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',TRUE,'system:central-manager',$4::jsonb) RETURNING id::text",
      [agent.key, title, instruction, JSON.stringify({ source: "central-manager", parent_task_id: parent.id, conversation_id: parent.input?.conversation_id || null })],
    );
    const childId = inserted.rows[0]?.id as string | undefined;
    if (!childId) continue;
    await client.query(
      "INSERT INTO public.lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,'system:central-manager')",
      [childId, agent.risk],
    );
    await client.query(
      "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.delegated',$3,$4::jsonb,'system:central-manager')",
      [agent.key, childId, "Central Manager proposed a specialist task; owner approval is required.", JSON.stringify({ parent_task_id: parent.id, assigned_agent_key: agent.key })],
    );
    created.push({ id: childId, agent_key: agent.key, title });
  }
  return created;
}

function matchRelevantKnowledge(
  task: ClaimedTask,
  verifiedKnowledge: Array<{ title?: string; category?: string; content?: string; source_label?: string; source_url?: string; verified_at?: string }>
) {
  const source = typeof task.input?.source === "string" ? task.input.source : "";
  // Skip fuzzy matching on routine automated sweeps so unrelated boilerplate isn't pasted on every report.
  if (source === "daily-enabled-agent-schedule" || /^On-demand sweep:/i.test(task.title)) return [];

  const specificTerms = Array.from(
    new Set(
      (task.title + " " + task.instruction)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((term) => term.length >= 4 && !KNOWLEDGE_STOPWORDS.has(term))
    )
  );
  if (specificTerms.length < 2) return [];

  return verifiedKnowledge
    .map((item) => {
      const searchable = ((item.title || "") + " " + (item.content || "")).toLowerCase();
      const hits = specificTerms.filter((term) => searchable.includes(term)).length;
      return { item, hits };
    })
    .filter((entry) => entry.hits >= 2)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map((entry) => entry.item);
}

async function executeDraft(task: ClaimedTask) {
  const agent = LADO_AGENT_DEFINITIONS.find((item) => item.key === task.assigned_agent_key);
  if (!agent) throw new Error("Agent definition is unavailable.");
  const policyEvaluation = await evaluateTaskPolicy(task);
  const businessContext = await loadAgentContext(agent.key);
  const contextData = businessContext.data as Record<string, unknown>;
  if (agent.key === "central-manager") {
    try {
      const sk = await db.query("SELECT COUNT(*)::int AS active_skills FROM public.lado_agent_skills WHERE status='active'");
      const pipe = Array.isArray(contextData.content_pipeline) ? (contextData.content_pipeline as Array<Record<string, unknown>>) : [];
      if (pipe[0]) pipe[0].active_skills = Number(sk.rows[0]?.active_skills || 0);
    } catch {
      // Migration 053 not applied yet; default to 0 active skills cleanly.
    }
  }
  const skillExecution = agentSkillRegistry.execute({
    agentKey: agent.key,
    agentName: agent.name,
    title: task.title,
    instruction: task.instruction,
    context: contextData,
  });
  const result: DraftResult = skillExecution.result;
  const verifiedKnowledge = Array.isArray(contextData.verified_business_knowledge)
    ? (contextData.verified_business_knowledge as Array<{ title?: string; category?: string; content?: string; source_label?: string; source_url?: string; verified_at?: string }>)
    : [];
  const relevantKnowledge = matchRelevantKnowledge(task, verifiedKnowledge);
  if (relevantKnowledge.length) {
    result.analysis += "\n\nVerified owner-approved knowledge matches (source-backed):\n" + relevantKnowledge.map((item) =>
      "- " + (item.title || "Untitled") + " [" + (item.category || "business") + "]: " + (item.content || "") +
      " | Source: " + (item.source_label || item.source_url || "source label not recorded")
    ).join("\n");
    result.recommendations.push("Use the verified knowledge matches as source material; do not extend beyond their stated facts.");
  }

  // Recall active evolved skills authored by Central AI for this specialist.
  const activeSkills = await loadActiveSkillsForAgent(agent.key, 4);
  if (activeSkills.length) {
    result.analysis += "\n\nActive evolved agent skills:\n" + activeSkills
      .map((s) => `- [v${s.version} | ${s.source_provider}] ${s.title}: ${s.content_md.slice(0, 260).replace(/\s+/g, " ")}`)
      .join("\n");
    for (const skill of activeSkills.slice(0, 2)) {
      if (skill.checklist_json[0]) {
        result.recommendations.push(`[Skill v${skill.version}] ${skill.checklist_json[0]}`);
      }
    }
    await incrementSkillUsage(activeSkills.map((s) => s.id)).catch(() => undefined);
  }

  // Recall active institutional instincts scoped to this agent (untrusted context only).
  const recalledInstincts = await recallRelevantMemories(
    (sql, params) => db.query(sql, params),
    { agentKey: agent.key, domains: ["agent_lesson", "owner_preference", "workflow_sop"], limit: 4 }
  );
  if (recalledInstincts.length) {
    result.analysis += "\n\nLearned memory notes (historical evidence):\n" + recalledInstincts
      .map((m) => `- [${m.domain} | conf ${m.confidence.toFixed(2)}] ${m.title}: ${m.content}`)
      .join("\n");
  }

  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const delegatedTasks = task.assigned_agent_key === "central-manager"
      ? await createProposedSubtasks(client, task, result.proposed_subtasks)
      : [];
    const updated = await client.query(
      "UPDATE public.lado_agent_tasks SET status='completed',result=$2::jsonb,last_error=NULL,completed_at=NOW(),updated_at=NOW() WHERE id=$1::uuid AND status='running' RETURNING id",
      [task.id, JSON.stringify({
        ...result,
        skill_id: skillExecution.skillId,
        skill_version: skillExecution.skillVersion,
        approval_gate: skillExecution.approvalGate,
        skills_applied: activeSkills.map((s) => ({ skill_key: s.skill_key, title: s.title, version: s.version, source_provider: s.source_provider })),
        policy_evaluation: policyEvaluation,
        delegated_tasks: delegatedTasks,
        execution_mode: skillExecution.executionMode,
        ai_provider_called: skillExecution.aiProviderCalled,
        external_actions_taken: skillExecution.externalActionsTaken,
      })],
    );
    if (!updated.rowCount) throw new Error("Task lease was lost before result commit.");
    const missionId = typeof task.input?.mission_id === "string" ? task.input.mission_id : "";
    const missionStepId = typeof task.input?.mission_step_id === "string" ? task.input.mission_step_id : "";
    if (/^[0-9a-f-]{36}$/i.test(missionId) && /^[0-9a-f-]{36}$/i.test(missionStepId)) {
      await client.query(
        "UPDATE public.central_ai_mission_steps SET status='completed',evidence=evidence || jsonb_build_array(jsonb_build_object('task_id',$2::text,'summary',$3::text,'completed_at',NOW())),updated_at=NOW() WHERE id=$1::uuid AND mission_id=$4::uuid",
        [missionStepId, task.id, result.summary.slice(0, 1000), missionId],
      );
      await client.query(
        "UPDATE public.central_ai_missions m SET status=CASE WHEN NOT EXISTS (SELECT 1 FROM public.central_ai_mission_steps s WHERE s.mission_id=m.id AND s.status NOT IN ('completed','skipped')) THEN 'completed' ELSE 'in_progress' END,completed_at=CASE WHEN NOT EXISTS (SELECT 1 FROM public.central_ai_mission_steps s WHERE s.mission_id=m.id AND s.status NOT IN ('completed','skipped')) THEN NOW() ELSE NULL END,updated_at=NOW() WHERE m.id=$1::uuid",
        [missionId],
      );
      await client.query(
        "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('mission.step_completed','info','agent-worker','A deterministic mission step completed with recorded evidence.',$1::jsonb)",
        [JSON.stringify({ missionId, missionStepId, taskId: task.id, agentKey: task.assigned_agent_key })],
      );
    }
    await client.query(
      "UPDATE public.lado_agents SET last_heartbeat_at=NOW(),updated_at=NOW() WHERE agent_key=$1",
      [task.assigned_agent_key],
    );
    const alertEventType = `agent.exception.${task.assigned_agent_key}`;
    const hasActionableException =
      (task.assigned_agent_key === "inventory-manager" && /\b[1-9]\d*\s+(out of stock|critical|low stock)\b/i.test(result.summary))
      || (task.assigned_agent_key === "order-manager" && /\b[1-9]\d*\s+pending confirmation\b/i.test(result.summary))
      || (task.assigned_agent_key === "quality-compliance" && /\b[1-9]\d*\s+(unapproved|expired|expiring <=30d)\b/i.test(result.summary))
      || (task.assigned_agent_key === "returns-manager" && /\b[1-9]\d*\s+unresolved\b/i.test(result.summary));
    if (hasActionableException) {
      await client.query(
        `INSERT INTO public.central_ai_events(event_type,severity,source,summary,details)
         SELECT $1::text,'warning','agent-worker',$2::text,$3::jsonb
         WHERE NOT EXISTS (
           SELECT 1 FROM public.central_ai_events
           WHERE event_type=$1::text AND created_at>NOW()-INTERVAL '18 hours'
         )`,
        [
          alertEventType,
          `${agent.name}: ${result.summary.slice(0, 260)}`,
          JSON.stringify({ taskId: task.id, agentKey: task.assigned_agent_key }),
        ],
      );
    }
    await client.query(
      "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.draft_completed',$3,$4::jsonb,'system:agent-worker')",
      [task.assigned_agent_key, task.id, "Task completed for owner review: " + task.title, JSON.stringify({ policy_evaluation: policyEvaluation, execution_mode: "deterministic_no_ai", ai_provider_called: false, external_actions_taken: false, delegated_task_count: delegatedTasks.length })],
    );
    await client.query("COMMIT");

    if (hasActionableException) {
      await saveMemoryInstinct((sql, params) => db.query(sql, params), {
        scope: "agent",
        agentKey: task.assigned_agent_key,
        domain: "agent_lesson",
        triggerContext: "actionable_exception",
        title: `${agent.name} exception`,
        content: result.summary.slice(0, 400),
        sourceType: "agent_outcome",
        sourceId: task.id,
        confidence: 0.65,
      }).catch(() => undefined);
      if (task.assigned_agent_key === "inventory-manager") {
        await db.query(
          `INSERT INTO public.lado_agent_tasks(assigned_agent_key, title, instruction, input, requires_approval, requested_by, status)
           SELECT 'social-media-manager', 'Draft honest small-batch stock update', $1::text, $2::jsonb, FALSE, 'system:cross-agent-handoff', 'queued'
           WHERE NOT EXISTS (
             SELECT 1 FROM public.lado_agent_tasks
              WHERE requested_by = 'system:cross-agent-handoff'
                AND assigned_agent_key = 'social-media-manager'
                AND created_at > NOW() - INTERVAL '24 hours'
           )`,
          [
            `Inventory manager flagged low/out-of-stock SKUs: ${result.summary.slice(0, 300)}. Prepare one honest, human-voiced draft update mentioning small-batch churning (do NOT publish automatically or invent restock dates).`,
            JSON.stringify({ source: "admin-auto-run", execution_mode: "deterministic_no_ai", external_actions_enabled: false, parent_task_id: task.id }),
          ]
        ).catch(() => undefined);
      }
    }
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function drainAgentQueue(options?: {
  maxBatches?: number;
  budgetMs?: number;
}): Promise<DrainQueueResult> {
  const maxBatches = options?.maxBatches ?? MAX_DRAIN_BATCHES;
  const budgetMs = options?.budgetMs ?? DRAIN_BUDGET_MS;
  const startedAt = Date.now();
  let totalClaimed = 0, completed = 0, retried = 0, failed = 0, recovered = 0;

  try {
    recovered = await recoverStaleTerminalTasks();
  } catch (error) {
    console.error("Lado agent stale task recovery failed:", error);
  }

  for (let batch = 0; batch < maxBatches; batch++) {
    if (Date.now() - startedAt >= budgetMs) break;
    let tasks: ClaimedTask[];
    try {
      tasks = await claimTasks();
    } catch (error) {
      if (batch === 0) throw error;
      console.error("Lado agent queue claim failed mid-drain:", error);
      break;
    }
    if (!tasks.length) break;
    totalClaimed += tasks.length;
    for (const task of tasks) {
      try {
        const finished = await executeDraft(task);
        if (finished) completed++; else retried++;
      } catch (error) {
        console.error("Lado agent draft failed:", task.id, error);
        try {
          const message = error instanceof Error ? error.message : "";
          if (/Central AI policy|owner approval is required/i.test(message)) {
            await savePolicyBlock(task, error);
            failed++;
          } else {
            await saveFailure(task, error);
            if (task.attempts >= MAX_ATTEMPTS) failed++; else retried++;
          }
        } catch (saveError) {
          console.error("Could not persist Lado agent failure state:", task.id, saveError);
        }
      }
    }
  }

  return { claimed: totalClaimed, completed, retried, failed, recovered };
}
