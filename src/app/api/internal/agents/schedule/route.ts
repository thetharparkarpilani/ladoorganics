import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedCronRequest } from "@/lib/internal-auth";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { taskRequiresAi } from "@/lib/lado-agent-rules";
import { executeAutomationWorkflow } from "@/lib/admin-automation";
import { runFullAutonomousDailyCycle } from "@/lib/autonomous-daily-engine";
import { drainAgentQueue } from "@/lib/agent-queue-worker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "no-store" };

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
 "website-operations":{title:"Daily website content health review",instruction:"Review site-content freshness and active product counts. Identify stale content requiring review. Do not edit source files, DNS or production deployments."},
 "herd-erp-manager":{title:"Daily herd, milk yield and Bilona economics review",instruction:"Review aggregate cattle statuses, 7-day versus prior 7-day milk yield, average fat percentage and Bilona jar unit economics. Report variances only. Do not alter ERP records."},
 "blog-editorial-manager":{title:"Daily blog SEO and editorial queue audit",instruction:"Review published and unpublished article counts, missing SEO titles or descriptions, FAQ coverage, source counts and recent editorial tool run status. This is an audit only; do not write posts or publish."},
 "community-moderator":{title:"Daily community and product review moderation audit",instruction:"Review aggregate pending community posts, comments, abuse reports and unapproved product reviews without loading personal member contact details. Do not delete or approve items."},
 "stays-hospitality-manager":{title:"Daily Bhunga stays and arrivals review",instruction:"Review aggregate stay bookings, upcoming check-ins in the next 14 days and expiring pending holds without loading guest personal details. Do not confirm or cancel bookings."},
 "gau-seva-steward":{title:"Daily Gau Seva profile and sponsorship summary",instruction:"Review sponsorable cow profile counts and aggregate sponsorship statuses, plan totals and general Gau Seva counts without loading sponsor personal details."},
 "loyalty-growth-manager":{title:"Daily coupons, referrals and loyalty points audit",instruction:"Review active coupons nearing expiry or usage caps, aggregate redemption totals, referral pipeline statuses and loyalty ledger balance. Do not change coupon limits or issue points."},
 "knowledge-librarian":{title:"Daily Knowledge Hub, skills and QA cache audit",instruction:"Review Knowledge Hub doc sync counts, enabled workflow totals, active evolved agent skills, institutional memory notes and QA cache hit efficiency."},
 "security-audit-monitor":{title:"Daily delivery outbox, event and security audit",instruction:"Review failed and queued notification outbox totals, unacknowledged Central AI events, 7-day automation run results, pending upgrade proposals and top audit action counts."}
};

function authorized(req:NextRequest):boolean{
 return isAuthorizedCronRequest(req);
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

  await client.query("COMMIT");
 }catch(error){
  await client.query("ROLLBACK").catch(()=>undefined);
  console.error("Lado daily agent scheduler failed:",error);
  return NextResponse.json({error:"Unable to schedule daily agent checks. No external action was performed."},{status:503,headers});
 }finally{client.release();}

 // Drain queued deterministic agent checks directly in-process (no fragile self-HTTP after()).
 let queueResult = { claimed: 0, completed: 0, retried: 0, failed: 0, recovered: 0 };
 let dispatchScheduled = false;
 try {
   queueResult = await drainAgentQueue({ maxBatches: 20, budgetMs: 25_000 });
   dispatchScheduled = true;
 } catch (error) {
   console.error("Scheduled in-process agent queue drain failed:", error);
 }

 // Autonomous daily evolution + High-SEO draft pack (zero waiting on offline Local Gemma).
 // Owner approval is required ONLY for live publishing (blogs stay draft, community awaits approval).
 let dailyAutonomy: Awaited<ReturnType<typeof runFullAutonomousDailyCycle>> | null = null;
 try {
   dailyAutonomy = await runFullAutonomousDailyCycle({ actorEmail: "system:daily-autonomous-cycle" });
   if (dailyAutonomy.content && !dailyAutonomy.content.skipped) {
     contentRequestsCreated = 1;
   } else {
     contentRequestsSkipped = 1;
   }
 } catch (error) {
   console.error("Daily autonomous skill/content cycle failed:", error);
   contentRequestsSkipped = 1;
 }

 try {
  const daily=await db.query("SELECT id::text FROM public.automation_workflows WHERE enabled=TRUE AND trigger_type='daily' ORDER BY created_at");
  for(const row of daily.rows as Array<{id:string}>){
   try {
    const result=await executeAutomationWorkflow(row.id,"daily_scheduler","system:daily-workflow-scheduler");
    if("skipped" in result)workflowSkipped++;else workflowRuns++;
   } catch(error) { workflowSkipped++;console.error("Daily workflow failed:",row.id,error); }
  }
 } catch(error) { console.error("Daily workflow scheduler unavailable:",error); }
 return NextResponse.json({
   ok:true,
   created,
   skipped,
   contentRequestsCreated,
   contentRequestsSkipped,
   workflowRuns,
   workflowSkipped,
   dispatchScheduled,
   queueResult,
   dailyAutonomy,
   mode:"autonomous_draft_only_publish_approval_only",
   autoPublished:false,
   external_actions_taken:false,
 },{headers});
}

export async function POST(req:NextRequest){return GET(req);}
