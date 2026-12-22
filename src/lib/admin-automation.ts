import { db } from "@/lib/db";
export type AutomationMetric = "pending_orders" | "low_stock_variants" | "open_support_tickets" | "pending_agent_approvals" | "unapproved_batches";
export type AutomationOperator = "gt" | "gte" | "lt" | "lte" | "eq";
export type AutomationAction = "create_owner_alert" | "draft_report";
const metricQueries: Record<AutomationMetric,string> = {
 pending_orders:"SELECT COUNT(*)::numeric AS value FROM public.orders WHERE status='pending_confirmation'",
 low_stock_variants:"SELECT COUNT(*)::numeric AS value FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.is_active=TRUE AND v.stock_qty<=5",
 open_support_tickets:"SELECT COUNT(*)::numeric AS value FROM public.support_tickets WHERE status IN ('open','in_progress','waiting_customer')",
 pending_agent_approvals:"SELECT COUNT(*)::numeric AS value FROM public.lado_agent_approvals WHERE status='pending' AND expires_at>NOW()",
 unapproved_batches:"SELECT COUNT(*)::numeric AS value FROM public.product_batches WHERE is_approved=FALSE"
};
export async function readAutomationMetric(metric:AutomationMetric):Promise<number>{
 const query=metricQueries[metric];if(!query)throw new Error("Unsupported automation metric.");
 const result=await db.query(query);return Number(result.rows[0]?.value||0);
}
export function automationConditionMatches(value:number,operator:AutomationOperator,threshold:number):boolean{
 switch(operator){case "gt":return value>threshold;case "gte":return value>=threshold;case "lt":return value<threshold;case "lte":return value<=threshold;case "eq":return value===threshold;default:return false;}
}
export async function executeAutomationWorkflow(workflowId:string,triggerSource:"manual"|"daily_scheduler",actor:string){
 const found=await db.query("SELECT id::text,name,description,trigger_type,metric_key,operator,threshold,action_type,enabled FROM public.automation_workflows WHERE id=$1::uuid LIMIT 1",[workflowId]);
 const workflow=found.rows[0] as {id:string;name:string;description:string;trigger_type:"manual"|"daily";metric_key:AutomationMetric;operator:AutomationOperator;threshold:string|number;action_type:AutomationAction;enabled:boolean}|undefined;
 if(!workflow)throw new Error("Workflow not found.");
 if(triggerSource==="daily_scheduler"&&(!workflow.enabled||workflow.trigger_type!=="daily"))return {skipped:true,reason:"Workflow is disabled or not scheduled daily."};
 const day=triggerSource==="daily_scheduler"?new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"}):null;
 const key=day?workflowId+":daily:"+day:null;
 const inserted=await db.query("INSERT INTO public.automation_runs(workflow_id,status,trigger_source,idempotency_key) VALUES($1::uuid,'running',$2,$3) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id::text",[workflowId,triggerSource,key]);
 if(!inserted.rows[0])return {skipped:true,reason:"This daily workflow has already run today."};
 const runId=String(inserted.rows[0].id);
 try{
  const metricValue=await readAutomationMetric(workflow.metric_key),threshold=Number(workflow.threshold);
  const matched=automationConditionMatches(metricValue,workflow.operator,threshold);
  const actionResult=matched?(workflow.action_type==="create_owner_alert"
   ?{type:"owner_alert",title:workflow.name,message:workflow.metric_key.replaceAll("_"," ")+" is "+metricValue+"; condition "+workflow.operator+" "+threshold+" matched. Review this item in the admin workspace.",requiresOwnerReview:true,externalActionPerformed:false}
   :{type:"report_draft",title:workflow.name,metric:workflow.metric_key,value:metricValue,threshold,generatedAt:new Date().toISOString(),externalActionPerformed:false})
   :{type:"no_action",message:"Condition did not match; no action was taken.",externalActionPerformed:false};
  const result={workflowName:workflow.name,metric:workflow.metric_key,operator:workflow.operator,threshold,matched,action:actionResult,actor};
  await db.query("UPDATE public.automation_runs SET status=$2,metric_value=$3,result=$4::jsonb,completed_at=NOW() WHERE id=$1::uuid",[runId,matched?"completed":"skipped",metricValue,JSON.stringify(result)]);
  return {runId,status:matched?"completed":"skipped",metricValue,matched,result};
 }catch(error){
  const message=error instanceof Error?error.message.slice(0,500):"Workflow execution failed.";
  await db.query("UPDATE public.automation_runs SET status='failed',error_message=$2,completed_at=NOW() WHERE id=$1::uuid",[runId,message]);throw error;
 }
}
