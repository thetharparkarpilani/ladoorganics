import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {getAdminActor} from "@/lib/admin-auth";
import {enforceRateLimit} from "@/lib/rate-limit";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 const limited=await enforceRateLimit(req,"admin_system_read",30,300);if(limited)return limited;
 const actor=await getAdminActor(req,"staff");if(!actor)return NextResponse.json({error:"Owner or manager access required."},{status:401});
 const checks:Record<string,{status:"ready"|"missing"|"degraded";detail:string}>={};
 try{const r=await db.query("SELECT NOW() AS checked_at");checks.database={status:"ready",detail:"PostgreSQL reachable. Checked "+new Date(r.rows[0].checked_at).toISOString()};}
 catch{checks.database={status:"degraded",detail:"Database connection failed. Check DATABASE_URL and certificate settings in the deployment environment."};}
 try {
  const agents=await db.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE enabled)::int AS enabled,COUNT(*) FILTER (WHERE runtime_ready)::int AS ready FROM public.lado_agents");
  const row=agents.rows[0];
  const healthy=Number(row.total)>0&&Number(row.enabled)===Number(row.total)&&Number(row.ready)===Number(row.total);
  checks.agent_runtime={status:healthy?"ready":"degraded",detail:String(row.enabled)+"/"+String(row.total)+" agents enabled; "+String(row.ready)+"/"+String(row.total)+" runtime-ready. Routine workflows use deterministic code; generative work still requires explicit permission."};
 } catch {
  checks.agent_runtime={status:"missing",detail:"Agent control tables are not available to this deployment."};
 }
 const has=(v:string|undefined)=>Boolean(v?.trim());
 const cron=has(process.env.CRON_SECRET)&&String(process.env.CRON_SECRET).length>=32;
 const smtp=has(process.env.SMTP_HOST)&&has(process.env.SMTP_USER)&&has(process.env.SMTP_PASS);
 checks.cron={status:cron?"ready":"missing",detail:cron?"Protected scheduled worker secret is configured.":"CRON_SECRET is missing or too short."};
 checks.email={status:smtp?"ready":"missing",detail:smtp?"SMTP credentials are present; delivery still depends on provider acceptance.":"SMTP_HOST, SMTP_USER or SMTP_PASS is missing."};
 checks.analytics={status:has(process.env.NEXT_PUBLIC_GTM_ID)||has(process.env.GTM_CONTAINER_ID)||has(process.env.GTM_ID)||has(process.env.GA_MEASUREMENT_ID)?"ready":"missing",detail:"Configuration presence only; no visitor identity or event payload is exposed."};
 checks.supabase_auth={status:has(process.env.NEXT_PUBLIC_SUPABASE_URL)&&has(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)?"ready":"missing",detail:"Supabase URL and publishable-key presence only; privileged keys are never returned."};
 checks.payment_gateway={status:has(process.env.RAZORPAY_KEY_ID)&&has(process.env.RAZORPAY_KEY_SECRET)?"ready":"missing",detail:"Gateway key presence only; live collection still obeys the application's payment safety gate."};
 checks.storage={status:has(process.env.NEXT_PUBLIC_SUPABASE_URL)&&has(process.env.SUPABASE_SERVICE_ROLE_KEY)?"ready":"missing",detail:"Storage configuration presence only; secret values are never returned."};
 const values=Object.values(checks);
 return NextResponse.json({checkedAt:new Date().toISOString(),environment:process.env.NODE_ENV||"unknown",runtime:"Next.js server / Node.js",checks,summary:{ready:values.filter(x=>x.status==="ready").length,total:values.length,missing:values.filter(x=>x.status==="missing").length,degraded:values.filter(x=>x.status==="degraded").length}},{headers:{"Cache-Control":"private,no-store,max-age=0"}});
}
