import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTrustedInternalOrigin, isAuthorizedCronRequest } from "@/lib/internal-auth";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { taskRequiresAi } from "@/lib/lado-agent-rules";
import { executeAutomationWorkflow } from "@/lib/admin-automation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "no-store" };

const DAILY_CONTENT_REQUESTS: Array<{ agentKey: string; title: string; instruction: string }> = [
  {
    agentKey: "marketing-manager",
    title: "Daily SEO blog draft request",
    instruction: "Prepare one original SEO-focused 600–800 word blog draft for Lado Organics. Use only verified business and product facts in the approved context. Include an SEO title, meta description, one focus keyword, secondary keyword suggestions, clear H2 headings, two FAQs, and internal-link suggestions for relevant site pages. Never invent certifications, medical benefits, lab results, prices, statistics, testimonials, or customer stories. Clearly mark missing facts. Save the complete draft only in this agent task result. Do not create or publish a blog record.",
  },
  {
    agentKey: "social-media-manager",
    title: "Daily Lado community post draft request",
    instruction: "Prepare one original 2–4 paragraph community post for Lado Organics. Use only verified facts in the approved context. Keep the voice warm, authentic, and grounded in Pilani and the Tharparkar farm story. Add a thoughtful closing question and relevant hashtags. Do not invent certifications, medical benefits, lab results, prices, statistics, testimonials, or customer stories. Save the complete draft only in this agent task result. Do not publish to the Community page or any social platform.",
  },
];

const DAILY_CHECKS:Record<string,{title:string;instruction:string}> = {
 "central-manager":{title:"Daily central operations health check",instruction:"Review agent readiness, task queue, order status, inventory exceptions, returns and unapproved batch counts. Report measurable exceptions and propose only read-only specialist follow-up tasks. Do not change settings or business records."},
 "order-manager":{title:"Daily pending order exception review",instruction:"Review recent order statuses and identify pending-confirmation orders at least two days old. Report order references, totals and evidence needed. Do not contact customers or change orders."},
 "inventory-manager":{title:"Daily low-stock and out-of-stock review",instruction:"Identify active product variants with zero or low stock (five units or fewer). Report SKU, quantity and owner-reviewed replenishment priorities. Do not adjust stock."},
 "customer-support":{title:"Daily published support knowledge audit",instruction:"Check the number and coverage of published support knowledge entries and active product facts. Identify gaps without inventing customer-facing answers or changing published content."},
 "customer-follow-up":{title:"Daily customer consent and waitlist audit",instruction:"Review aggregate WhatsApp consent counts and waitlist statuses. Identify consent or queue anomalies. Do not load personal contact details or send outreach."},
 "marketing-manager":{title:"Daily marketing performance trend review",instruction:"Review weekly order totals and popular order items. Report measurable changes and product demand signals. Campaigns, promotions and spend are outside this audit."},
 "social-media-manager":{title:"Daily social content source audit",instruction:"Review approved product facts and published site content available as social source material. Identify missing factual inputs. This is a source-fact audit only; no original content generation or publishing."},
 "seo-manager":{title:"Daily product and content SEO audit",instruction:"Check active product description completeness and recently updated published content titles. Report short descriptions and stale content. Do not change metadata or publish."},
 "sales-manager":{title:"Daily sales pipeline summary",instruction:"Review aggregate B2B and corporate enquiry statuses and numeric requested quantities. Identify open pipeline volume. Do not access personal lead details or send follow-ups."},
 "product-manager":{title:"Daily product catalogue completeness audit",instruction:"Check active catalogue rows for missing descriptions, production methods, storage instructions and low stock indicators. Do not change catalogue fields or prices."},
 "shipping-manager":{title:"Daily fulfilment and payment status audit",instruction:"Review aggregate fulfilment and payment statuses. Identify non-terminal order volumes and reconciliation questions. Do not book carriers or send customer notifications."},
 "returns-manager":{title:"Daily unresolved returns summary",instruction:"Review aggregate return request statuses and reasons. Identify unresolved groups requiring policy review. Do not approve returns, issue refunds or restock inventory."},
 "supplier-manager":{title:"Daily supplier directory audit",instruction:"Review the supplier directory sample and active/inactive counts. Identify missing procurement evidence to verify before a purchase. Do not contact suppliers or create purchase orders."},
 "finance-analyst":{title:"Daily finance management summary",instruction:"Review monthly order totals, recorded refunds and business expenses. Clearly label gross order value and avoid claiming accounting profit. Do not change financial records or initiate payments."},
 "quality-compliance":{title:"Daily batch documentation review",instruction:"Review batch approval status, lab report links and best-before dates. Flag missing evidence and expired or unapproved batches. Do not approve or release any batch."},
 "website-operations":{title:"Daily website content health review",instruction:"Review site-content freshness and active product counts. Identify stale content requiring review. Do not edit source files, DNS or production deployments."}
};

function authorized(req:NextRequest):boolean{
 return isAuthorizedCronRequest(req);
}

function dispatchWorker(req:NextRequest){
 const secret=process.env.CRON_SECRET||"";
 if(secret.length<32)return false;
 const url=new URL("/api/internal/agents/process",getTrustedInternalOrigin(req));
 after(async()=>{
  try{
   const response=await fetch(url,{method:"POST",headers:{authorization:"Bearer "+secret,"cache-control":"no-store"},cache:"no-store",signal:AbortSignal.timeout(110000)});
   if(!response.ok)console.error("Scheduled Lado agent worker returned",response.status,await response.text().catch(()=> ""));
  }catch(error){console.error("Scheduled Lado agent worker dispatch failed; approved read-only tasks remain queued.",error);}
 });
 return true;
}

export async function GET(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:"Unauthorized."},{status:401,headers});
 const client=await db.getClient();
 let created=0,skipped=0,contentRequestsCreated=0,contentRequestsSkipped=0,workflowRuns=0,workflowSkipped=0;
 try{
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('lado-agent-daily-scheduler')::bigint)");
  await client.query(
    "UPDATE public.local_ai_jobs j SET status='cancelled',last_error='Held: no current owner AI permission. Create a fresh task and approve model use.',updated_at=NOW() WHERE j.status='queued' AND ((j.job_kind='agent_task' AND (NOT EXISTS (SELECT 1 FROM public.lado_agent_tasks t WHERE t.id=j.agent_task_id AND t.status NOT IN ('cancelled','failed') AND EXISTS (SELECT 1 FROM public.lado_agent_approvals ai WHERE ai.task_id=t.id AND ai.requested_action='use_ai_tokens' AND ai.status='approved' AND ai.expires_at>NOW() AND ai.action_fingerprint=ai.approved_fingerprint AND ai.action_fingerprint=public.lado_agent_approval_fingerprint(ai.requested_action,ai.risk_level,ai.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval))))) OR (j.job_kind='executor' AND NOT EXISTS (SELECT 1 FROM public.ai_tool_runs r WHERE r.id=j.run_id AND r.status IN ('queued','running') AND r.input_json->>'allow_model_use'='true')))",
  );
  await client.query(
    "UPDATE public.lado_agent_tasks t SET status='cancelled',updated_at=NOW() WHERE t.status IN ('queued','needs_approval') AND t.input->>'source'='daily-content-draft-schedule' AND EXISTS (SELECT 1 FROM public.lado_agent_approvals a WHERE a.task_id=t.id AND a.requested_action='use_ai_tokens' AND a.status IN ('pending','expired','approved') AND a.expires_at<=NOW())",
  );
  const enabled=await client.query("SELECT agent_key FROM public.lado_agents WHERE enabled=TRUE AND runtime_ready=TRUE ORDER BY agent_key");
  for(const row of enabled.rows as Array<{agent_key:string}>){
   const check=DAILY_CHECKS[row.agent_key];
   const definition=LADO_AGENT_DEFINITIONS.find(agent=>agent.key===row.agent_key);
   if(!check||!definition||taskRequiresAi(check.title,check.instruction)){skipped++;continue;}
   const existing=await client.query(
    "SELECT id FROM public.lado_agent_tasks WHERE assigned_agent_key=$1 AND (status IN ('queued','needs_approval','running') OR (title=$2 AND created_at>=date_trunc('day',NOW()) AND input->>'source'='daily-enabled-agent-schedule')) LIMIT 1",
    [row.agent_key,check.title],
   );
   if(existing.rows[0]){skipped++;continue;}
   const inserted=await client.query(
    "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',FALSE,'system:enabled-agent-schedule',$4::jsonb) RETURNING id::text",
    [row.agent_key,check.title,check.instruction,JSON.stringify({source:"daily-enabled-agent-schedule",execution_mode:"deterministic_no_ai",external_actions_enabled:false})],
   );
   const taskId=inserted.rows[0]?.id as string|undefined;
   if(!taskId)continue;
   await client.query(
    "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'task.daily_scheduled',$3,$4::jsonb,'system:enabled-agent-schedule')",
    [row.agent_key,taskId,"Daily read-only task scheduled under owner-enabled agent setting; worker will verify the allowlisted source and read-only policy before execution.",JSON.stringify({execution_mode:"deterministic_no_ai",ai_provider_called:false,external_actions_allowed:false})],
   );
   created++;
  }

  // Content tasks are requests only: each needs a separate owner approval for Local Gemma.
  // The local worker will not call a model until the use_ai_tokens approval is granted.
  const enabledContentAgents = await client.query(
    "SELECT agent_key FROM public.lado_agents WHERE enabled=TRUE AND runtime_ready=TRUE AND agent_key IN ('marketing-manager','social-media-manager') ORDER BY agent_key",
  );
  const enabledContentKeys = new Set((enabledContentAgents.rows as Array<{ agent_key: string }>).map((row) => row.agent_key));
  for (const request of DAILY_CONTENT_REQUESTS) {
    if (!enabledContentKeys.has(request.agentKey)) {
      contentRequestsSkipped++;
      continue;
    }
    const existing = await client.query(
      "SELECT id FROM public.lado_agent_tasks WHERE assigned_agent_key=$1 AND title=$2 AND (status IN ('queued','needs_approval','running') OR (created_at>=date_trunc('day',NOW()) AND input->>'source'='daily-content-draft-schedule')) LIMIT 1",
      [request.agentKey, request.title],
    );
    if (existing.rows[0]) {
      contentRequestsSkipped++;
      continue;
    }
    const inserted = await client.query(
      "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',FALSE,'system:daily-content-draft-schedule',$4::jsonb) RETURNING id::text",
      [request.agentKey, request.title, request.instruction, JSON.stringify({ source: "daily-content-draft-schedule", execution_mode: "local_gemma_draft_only", external_actions_enabled: false, model_permission_required: true })],
    );
    const taskId = String(inserted.rows[0]?.id || "");
    if (!taskId) continue;
    await client.query(
      "INSERT INTO public.lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'use_ai_tokens','low','system:daily-content-draft-schedule')",
      [taskId],
    );
    await client.query(
      "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'ai.permission_requested',$3,$4::jsonb,'system:daily-content-draft-schedule')",
      [request.agentKey, taskId, "Daily content draft request queued for owner AI-permission review. No model job was queued or executed.", JSON.stringify({ provider: "local_gemma", ai_provider_called: false, model_job_queued: false, external_actions_enabled: false })],
    );
    contentRequestsCreated++;
  }

  await client.query("COMMIT");
 }catch(error){
  await client.query("ROLLBACK").catch(()=>undefined);
  console.error("Lado daily agent scheduler failed:",error);
  return NextResponse.json({error:"Unable to schedule daily agent checks. No external action was performed."},{status:503,headers});
 }finally{client.release();}
 try {
  const daily=await db.query("SELECT id::text FROM public.automation_workflows WHERE enabled=TRUE AND trigger_type='daily' ORDER BY created_at");
  for(const row of daily.rows as Array<{id:string}>){
   try {
    const result=await executeAutomationWorkflow(row.id,"daily_scheduler","system:daily-workflow-scheduler");
    if("skipped" in result)workflowSkipped++;else workflowRuns++;
   } catch(error) { workflowSkipped++;console.error("Daily workflow failed:",row.id,error); }
  }
 } catch(error) { console.error("Daily workflow scheduler unavailable:",error); }
 const dispatchScheduled=dispatchWorker(req);
 return NextResponse.json({ok:true,created,skipped,contentRequestsCreated,contentRequestsSkipped,workflowRuns,workflowSkipped,dispatchScheduled,mode:"daily_deterministic_checks_and_approval_gated_content_requests",ai_provider_called:false,external_actions_taken:false},{headers});
}

export async function POST(req:NextRequest){return GET(req);}
