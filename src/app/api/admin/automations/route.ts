import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {getAdminActor} from "@/lib/admin-auth";
import {executeAutomationWorkflow,type AutomationAction,type AutomationMetric,type AutomationOperator} from "@/lib/admin-automation";
import {enforceRateLimit} from "@/lib/rate-limit";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store,max-age=0"};
const metrics=new Set<AutomationMetric>(["pending_orders","paid_orders_today","low_stock_variants","open_support_tickets","pending_agent_approvals","unapproved_batches"]);
const operators=new Set<AutomationOperator>(["gt","gte","lt","lte","eq"]);
const actions=new Set<AutomationAction>(["create_owner_alert","draft_report"]);
const clean=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function GET(req:NextRequest){
 const limited=await enforceRateLimit(req,"admin_automations_read",60,300);if(limited)return limited;
 const actor=await getAdminActor(req,"operations");if(!actor)return NextResponse.json({error:"Operations workspace access required."},{status:401,headers});
 try{
  const [workflows,runs]=await Promise.all([
   db.query("SELECT id::text,name,description,trigger_type,metric_key,operator,threshold,action_type,enabled,created_by,created_at,updated_at FROM public.automation_workflows ORDER BY updated_at DESC LIMIT 100"),
   db.query("SELECT r.id::text,r.workflow_id::text,w.name AS workflow_name,r.status,r.trigger_source,r.metric_value,r.result,r.error_message,r.started_at,r.completed_at FROM public.automation_runs r JOIN public.automation_workflows w ON w.id=r.workflow_id ORDER BY r.started_at DESC LIMIT 40")
  ]);
  return NextResponse.json({workflows:workflows.rows,runs:runs.rows,summary:{total:workflows.rows.length,enabled:workflows.rows.filter(x=>x.enabled).length,failedRuns:runs.rows.filter(x=>x.status==="failed").length}},{headers});
 }catch(error){console.error("Automation workspace read failed:",error);return NextResponse.json({error:"Automation schema is not installed. Apply migration 038."},{status:503,headers});}
}
export async function POST(req:NextRequest){
 const limited=await enforceRateLimit(req,"admin_automations_write",30,300);if(limited)return limited;
 const actor=await getAdminActor(req,"operations");if(!actor)return NextResponse.json({error:"Operations workspace access required."},{status:401,headers});
 const body=await req.json().catch(()=>null),action=clean(body?.action,30);
 try{
  if(action==="create"||action==="update"){
   const id=clean(body?.id,50),name=clean(body?.name,120),description=clean(body?.description,1000),trigger=clean(body?.triggerType,20);
   const metric=clean(body?.metricKey,50) as AutomationMetric,operator=clean(body?.operator,10) as AutomationOperator;
   const threshold=Number(body?.threshold),actionType=clean(body?.actionType,40) as AutomationAction;
   if(name.length<3||!["manual","daily","order_paid","stock_low"].includes(trigger)||!metrics.has(metric)||!operators.has(operator)||!Number.isFinite(threshold)||threshold<0||threshold>100000000||!actions.has(actionType))return NextResponse.json({error:"Enter a valid workflow name, trigger, metric, condition and safe action."},{status:400,headers});
   if(action==="create"){
    const saved=await db.query("INSERT INTO public.automation_workflows(name,description,trigger_type,metric_key,operator,threshold,action_type,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id::text",[name,description,trigger,metric,operator,threshold,actionType,actor.email]);
    await db.query("INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata) VALUES('AUTOMATION_WORKFLOW_CREATED','automation_workflow',$1,$2::jsonb)",[saved.rows[0].id,JSON.stringify({name,trigger,metric,actionType,actor:actor.email})]);
    return NextResponse.json({ok:true,id:saved.rows[0].id},{status:201,headers});
   }
   if(!UUID.test(id))return NextResponse.json({error:"Invalid workflow ID."},{status:400,headers});
   const saved=await db.query("UPDATE public.automation_workflows SET name=$2,description=$3,trigger_type=$4,metric_key=$5,operator=$6,threshold=$7,action_type=$8,updated_at=NOW() WHERE id=$1::uuid RETURNING id::text",[id,name,description,trigger,metric,operator,threshold,actionType]);
   if(!saved.rows[0])return NextResponse.json({error:"Workflow not found."},{status:404,headers});
   await db.query("INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata) VALUES('AUTOMATION_WORKFLOW_UPDATED','automation_workflow',$1,$2::jsonb)",[id,JSON.stringify({name,actor:actor.email})]);
   return NextResponse.json({ok:true,id},{headers});
  }
  if(action==="set_enabled"){
   const id=clean(body?.id,50);if(!UUID.test(id)||typeof body?.enabled!=="boolean")return NextResponse.json({error:"Choose a workflow and enabled state."},{status:400,headers});
   const saved=await db.query("UPDATE public.automation_workflows SET enabled=$2,updated_at=NOW() WHERE id=$1::uuid RETURNING id::text,enabled",[id,body.enabled]);
   if(!saved.rows[0])return NextResponse.json({error:"Workflow not found."},{status:404,headers});
   await db.query("INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata) VALUES('AUTOMATION_WORKFLOW_TOGGLED','automation_workflow',$1,$2::jsonb)",[id,JSON.stringify({enabled:body.enabled,actor:actor.email})]);
   return NextResponse.json({ok:true,workflow:saved.rows[0]},{headers});
  }
  if(action==="run"){
   const id=clean(body?.id,50);if(!UUID.test(id))return NextResponse.json({error:"Choose a valid workflow."},{status:400,headers});
   const result=await executeAutomationWorkflow(id,"manual",actor.email);
   await db.query("INSERT INTO public.audit_logs(action,entity_type,entity_id,metadata) VALUES('AUTOMATION_WORKFLOW_RUN','automation_workflow',$1,$2::jsonb)",[id,JSON.stringify({runId:("runId" in result)?result.runId:null,status:("status" in result)?result.status:"skipped",actor:actor.email})]);
   return NextResponse.json({ok:true,...result},{headers});
  }
  return NextResponse.json({error:"Unsupported automation action."},{status:400,headers});
 }catch(error){console.error("Automation workflow action failed:",error);return NextResponse.json({error:"Automation action failed."},{status:500,headers});}
}
