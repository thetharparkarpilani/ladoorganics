import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
export async function GET(req:NextRequest){
 const actor=await getAdminActor(req,"staff");
 if(!actor)return NextResponse.json({error:"Owner or manager access required."},{status:401,headers});
 try{
  const [agents,tasks,approvals,activity]=await Promise.all([
   db.query("SELECT agent_key,name,description,agent_type,domain,risk_level,enabled,runtime_ready,last_heartbeat_at,updated_at FROM lado_agents ORDER BY CASE WHEN agent_type='central' THEN 0 ELSE 1 END,name"),
   db.query("SELECT id::text,assigned_agent_key,title,status,priority,requires_approval,requested_by,attempts,created_at,updated_at FROM lado_agent_tasks ORDER BY created_at DESC LIMIT 30"),
   db.query("SELECT COUNT(*)::int AS pending FROM lado_agent_approvals WHERE status='pending' AND expires_at>NOW()"),
   db.query("SELECT id,agent_key,event_type,summary,actor,created_at FROM lado_agent_activity ORDER BY created_at DESC LIMIT 30")
  ]);
  const rows=agents.rows as Array<{enabled:boolean;runtime_ready:boolean}>;
  return NextResponse.json({agents:agents.rows,tasks:tasks.rows,activity:activity.rows,summary:{total:rows.length,enabled:rows.filter(x=>x.enabled).length,runtimeReady:rows.filter(x=>x.runtime_ready).length,pendingApprovals:Number(approvals.rows[0]?.pending||0),queuedTasks:tasks.rows.filter(x=>x.status==="queued").length},runtime:{providerKeyDetected:Boolean(process.env.OPENAI_API_KEY||process.env.GEMINI_API_KEY),schedulerConfigured:Boolean(process.env.CRON_SECRET&&process.env.CRON_SECRET.length>=32),executionEnabled:false,note:"The control plane is installed. Execution remains disabled until provider tools, business integrations, scheduler and owner approval are verified."},registryCount:LADO_AGENT_DEFINITIONS.length},{headers});
 }catch(error){console.error("Lado agent dashboard read failed:",error);return NextResponse.json({error:"Agent control tables are not installed yet. Apply migration 036 in the approved database release."},{status:503,headers});}
}
export async function POST(req:NextRequest){
 const actor=await getAdminActor(req,"staff");
 if(!actor)return NextResponse.json({error:"Owner or manager access required."},{status:401,headers});
 const body=await req.json().catch(()=>null);
 const action=typeof body?.action==="string"?body.action:"";
 try{
  if(action==="create_task"){
   const title=typeof body.title==="string"?body.title.trim().slice(0,180):"";
   const instruction=typeof body.instruction==="string"?body.instruction.trim().slice(0,5000):"";
   const agentKey=typeof body.agentKey==="string"?body.agentKey:"central-manager";
   if(title.length<3||instruction.length<5||!LADO_AGENT_DEFINITIONS.some(x=>x.key===agentKey))return NextResponse.json({error:"Provide a valid agent, task title and instruction."},{status:400,headers});
   const inserted=await db.query("INSERT INTO lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',TRUE,$4,$5::jsonb) RETURNING id::text,title,status,assigned_agent_key,created_at",[agentKey,title,instruction,actor.email,JSON.stringify({source:"admin-console"})]);
   await db.query("INSERT INTO lado_agent_activity(agent_key,task_id,event_type,summary,actor) VALUES($1,$2::uuid,$3,$4,$5)",[agentKey,inserted.rows[0].id,"task.queued","Task queued for review: "+title,actor.email]);
   return NextResponse.json({task:inserted.rows[0],message:"Task saved to the queue. It will not execute until the agent runtime is configured and explicitly enabled."},{status:201,headers});
  }
  if(action==="pause_agent"){
   const agentKey=typeof body.agentKey==="string"?body.agentKey:"";
   if(!LADO_AGENT_DEFINITIONS.some(x=>x.key===agentKey))return NextResponse.json({error:"Unknown agent."},{status:400,headers});
   await db.query("UPDATE lado_agents SET enabled=FALSE,updated_at=NOW() WHERE agent_key=$1",[agentKey]);
   await db.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES($1,'agent.paused','Agent paused from admin console',$2)",[agentKey,actor.email]);
   return NextResponse.json({ok:true,enabled:false},{headers});
  }
  if(action==="enable_agent"){
   const agentKey=typeof body.agentKey==="string"?body.agentKey:"";
   if(!LADO_AGENT_DEFINITIONS.some(x=>x.key===agentKey))return NextResponse.json({error:"Unknown agent."},{status:400,headers});
   const current=await db.query("SELECT runtime_ready FROM lado_agents WHERE agent_key=$1",[agentKey]);
   if(!current.rows[0]?.runtime_ready)return NextResponse.json({error:"This agent cannot be enabled yet: its runtime and integrations have not passed readiness checks."},{status:409,headers});
   await db.query("UPDATE lado_agents SET enabled=TRUE,updated_at=NOW() WHERE agent_key=$1",[agentKey]);
   await db.query("INSERT INTO lado_agent_activity(agent_key,event_type,summary,actor) VALUES($1,'agent.enabled','Agent enabled after runtime readiness check',$2)",[agentKey,actor.email]);
   return NextResponse.json({ok:true,enabled:true},{headers});
  }
  return NextResponse.json({error:"Unsupported action."},{status:400,headers});
 }catch(error){console.error("Lado agent action failed:",error);return NextResponse.json({error:"Unable to complete this agent operation."},{status:503,headers});}
}
