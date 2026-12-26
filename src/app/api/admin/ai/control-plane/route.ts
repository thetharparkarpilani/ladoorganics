import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getTrustedInternalOrigin } from "@/lib/internal-auth";
import { classifyCentralRisk, maxCentralRisk, planCentralAIMission, type CentralRisk } from "@/lib/central-ai-platform";
import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { evaluateLadoAgentTask } from "@/lib/lado-agent-rules";
import { createLadoAgentSkillRegistry } from "@/lib/lado-agent-skill-registry";
import { LADO_CUSTOMER_SKILL_CATALOG, LADO_CUSTOMER_SKILL_HANDLER_IDS, LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS, LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS, LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS, LADO_CUSTOMER_FALLBACK_SKILL_IDS } from "@/lib/lado-customer-skills";
import { LADO_REFERENCE_SKILL_GUIDES } from "@/lib/lado-reference-skill-guides";
import nodemailer from "nodemailer";
import { createSign } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const agentSkillRegistry = createLadoAgentSkillRegistry(LADO_AGENT_DEFINITIONS, evaluateLadoAgentTask);
const skillCatalog = [...agentSkillRegistry.list(), ...LADO_CUSTOMER_SKILL_CATALOG];

function scheduleMissionWorker(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 32) return false;
  const workerUrl = new URL("/api/internal/agents/process", getTrustedInternalOrigin(req));
  after(async () => {
    try {
      const response = await fetch(workerUrl, {
        method: "POST",
        headers: { authorization: "Bearer " + secret, "cache-control": "no-store" },
        cache: "no-store",
        signal: AbortSignal.timeout(110_000),
      });
      if (!response.ok) console.error("Central AI mission worker returned:", response.status);
    } catch (error) {
      console.error("Central AI mission worker dispatch failed:", error);
    }
  });
  return true;
}

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_control_plane_read", 60, 300);
  if (limited) return limited;
  const startedAt = Date.now();
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  try {
    const [missions, integrations, policies, events, knowledge, agents, tasks, aiUsage] = await Promise.all([
      db.query("SELECT m.id::text,m.title,m.objective,m.status,m.risk_level,m.plan,m.missing_information,m.created_at,m.updated_at,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id::text,'step_order',s.step_order,'title',s.title,'agent_key',s.agent_key,'status',s.status,'risk_level',s.risk_level,'execution_mode',s.execution_mode,'evidence',s.evidence) ORDER BY s.step_order) FROM public.central_ai_mission_steps s WHERE s.mission_id=m.id),'[]'::jsonb) AS steps FROM public.central_ai_missions m WHERE m.owner_email=$1 ORDER BY m.updated_at DESC LIMIT 30", [actor.email]),
      db.query("SELECT provider_key,display_name,capability,connection_status,last_checked_at,last_error FROM public.central_ai_integrations ORDER BY display_name"),
      db.query("SELECT policy_key,title,description,risk_level,decision,enabled,updated_at FROM public.central_ai_policy_rules ORDER BY risk_level DESC,title"),
      db.query("SELECT id::text,event_type,severity,source,summary,details,created_at FROM public.central_ai_events ORDER BY created_at DESC LIMIT 20"),
      db.query("SELECT id::text,title,category,source_label,source_url,verification_status,verified_at,updated_at FROM public.central_ai_knowledge_items WHERE owner_email=$1 ORDER BY updated_at DESC LIMIT 40", [actor.email]),
      db.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE enabled)::int AS enabled,COUNT(*) FILTER (WHERE runtime_ready)::int AS ready FROM public.lado_agents"),
      db.query("SELECT COUNT(*) FILTER (WHERE status='queued')::int AS queued,COUNT(*) FILTER (WHERE status='running')::int AS running,COUNT(*) FILTER (WHERE status='failed')::int AS failed,COUNT(*) FILTER (WHERE status='completed')::int AS completed FROM public.lado_agent_tasks WHERE requested_by=$1", [actor.email]),
      db.query("SELECT COUNT(*)::int AS calls_30d,COUNT(*) FILTER (WHERE details->>'provider'='gemini')::int AS gemini_calls_30d,COUNT(*) FILTER (WHERE details->>'provider'='openai')::int AS openai_calls_30d,COALESCE(SUM(NULLIF(details->>'total_tokens','')::bigint),0)::bigint AS reported_tokens_30d,COALESCE(SUM(NULLIF(details->>'estimated_total_tokens','')::bigint),0)::bigint AS estimated_tokens_30d,(SELECT COUNT(*)::int FROM public.local_ai_jobs WHERE created_at>=NOW()-INTERVAL '30 days' AND status='completed') AS local_gemma_jobs_30d,(SELECT COUNT(*)::int FROM public.central_ai_events WHERE event_type='concierge.skill_executed' AND created_at>=NOW()-INTERVAL '30 days') AS deterministic_workflows_30d,(SELECT COALESCE(SUM(jsonb_array_length(details->'skill_ids')),0)::int FROM public.central_ai_events WHERE event_type='concierge.skill_executed' AND created_at>=NOW()-INTERVAL '30 days') AS deterministic_skill_runs_30d FROM public.central_ai_events WHERE event_type='concierge.ai_provider_call' AND created_at>=NOW()-INTERVAL '30 days'"),
    ]);
    await db.query(
      "INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) SELECT 'central-ai-control-plane','healthy',$1,$2::jsonb WHERE NOT EXISTS (SELECT 1 FROM public.central_ai_health_checks WHERE component_key='central-ai-control-plane' AND checked_at>NOW()-INTERVAL '5 minutes')",
      [Date.now() - startedAt, JSON.stringify({ database: "reachable", agents: agents.rows[0] || {}, taskQueue: tasks.rows[0] || {} })],
    );
    const healthChecks = await db.query("SELECT DISTINCT ON (component_key) component_key,status,latency_ms,details,checked_at FROM public.central_ai_health_checks ORDER BY component_key,checked_at DESC LIMIT 20");
    const integrationRows = integrations.rows as Array<{ connection_status: string }>;
    return NextResponse.json({
      missions: missions.rows,
      integrations: integrations.rows,
      policies: policies.rows,
      events: events.rows,
      knowledge: knowledge.rows,
      healthChecks: healthChecks.rows,
      skills: skillCatalog,
      referenceSkills: LADO_REFERENCE_SKILL_GUIDES,
      summary: {
        agents: agents.rows[0] || { total: 0, enabled: 0, ready: 0 },
        tasks: tasks.rows[0] || { queued: 0, running: 0, failed: 0, completed: 0 },
        missions: missions.rows.length,
        connectedIntegrations: integrationRows.filter((item) => item.connection_status === "connected").length,
        totalIntegrations: integrationRows.length,
        registeredSkills: skillCatalog.length,
        deterministicSkills: agentSkillRegistry.list().length + LADO_CUSTOMER_SKILL_HANDLER_IDS.length,
        nativeCustomerSkillHandlers: LADO_CUSTOMER_SKILL_HANDLER_IDS.length,
        customerRouteResolverEntries: LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS.length,
        customerLegacyRouteResolverEntries: LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS.length,
        customerNativeHandlerAliases: LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS.length,
        customerFallbackEntries: LADO_CUSTOMER_FALLBACK_SKILL_IDS.length,
        agentWorkflowHandlers: agentSkillRegistry.list().length,
        referenceSkillGuides: LADO_REFERENCE_SKILL_GUIDES.length,
        aiUsage: aiUsage.rows[0] || { calls_30d: 0, gemini_calls_30d: 0, openai_calls_30d: 0, reported_tokens_30d: 0, estimated_tokens_30d: 0, deterministic_workflows_30d: 0, deterministic_skill_runs_30d: 0 },
      },
      execution: { mode: "deterministic_code_first", aiProviderCalled: false, externalActionsEnabled: false, registeredSkillCount: skillCatalog.length },
      owner: actor.role === "owner",
    }, { headers });
  } catch (error) {
    console.error("Central AI control plane load failed:", error);
    return NextResponse.json({ error: "Mission Control schema is not installed. Apply migration 042_central_ai_mission_control.sql and retry." }, { status: 503, headers });
  }
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_control_plane_write", 30, 300);
  if (limited) return limited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) return NextResponse.json({ error: "Owner or manager access required." }, { status: 401, headers });
  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 40);
  if (!["plan_mission","save_knowledge","verify_knowledge","queue_mission","retry_mission_step","check_email_connection","check_github_connection","check_supabase_connection"].includes(action)) return NextResponse.json({ error: "Unsupported control-plane action." }, { status: 400, headers });
  if (action === "check_supabase_connection") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can verify provider connections." }, { status: 403, headers });
    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
    if (!supabaseUrl || !serviceKey) {
      await db.query("UPDATE public.central_ai_integrations SET connection_status='not_configured',last_checked_at=NOW(),last_error='Supabase URL or server-side secret key is missing.',updated_at=NOW() WHERE provider_key='supabase'");
      return NextResponse.json({ ok: false, connectionStatus: "not_configured", error: "SUPABASE_URL and a server-side SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) are required in the secure deployment environment. No data was changed." }, { status: 409, headers });
    }
    const started = Date.now();
    try {
      const endpoint = new URL("/rest/v1/central_ai_missions?select=id&limit=1", supabaseUrl);
      const response = await fetch(endpoint, {
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      });
      if (!response.ok) throw Object.assign(new Error("Supabase REST health query failed"), { code: "SUPABASE_REST_HTTP_" + response.status });
      const latency = Date.now() - started;
      await db.query("UPDATE public.central_ai_integrations SET connection_status='connected',last_checked_at=NOW(),last_error=NULL,metadata=metadata || $1::jsonb,updated_at=NOW() WHERE provider_key='supabase'", [JSON.stringify({ verification: "authenticated_read_only_rest_query", table: "central_ai_missions", latency_ms: latency })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('supabase-rest','healthy',$1,$2::jsonb)", [latency, JSON.stringify({ authenticated: true, operation: "read_only", data_changed: false })]);
      await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('integration.supabase_verified','info','central-ai-control-plane','Supabase authenticated read-only health check succeeded.',$1::jsonb)", [JSON.stringify({ latency_ms: latency, actor: actor.email })]);
      return NextResponse.json({ ok: true, connectionStatus: "connected", latencyMs: latency, message: "Supabase authenticated read-only API check succeeded. No data was changed." }, { headers });
    } catch (error) {
      const failure = error as { code?: string };
      const safeCode = typeof failure?.code === "string" ? failure.code.replace(/[^A-Z0-9_-]/gi, "").slice(0,50) : "SUPABASE_VERIFY_FAILED";
      await db.query("UPDATE public.central_ai_integrations SET connection_status='degraded',last_checked_at=NOW(),last_error=$1,metadata=metadata || $2::jsonb,updated_at=NOW() WHERE provider_key='supabase'", [safeCode, JSON.stringify({ verification: "authenticated_read_only_rest_query" })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('supabase-rest','degraded',$1,$2::jsonb)", [Date.now() - started, JSON.stringify({ error_code: safeCode, data_changed: false })]);
      return NextResponse.json({ ok: false, connectionStatus: "degraded", error: "Supabase verification failed (" + safeCode + "). Check the project URL, server-side secret key and API availability. No data was changed." }, { status: 502, headers });
    }
  }

  if (action === "check_github_connection") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can verify provider connections." }, { status: 403, headers });
    const appId = process.env.GITHUB_APP_ID || "";
    const installationId = process.env.GITHUB_APP_INSTALLATION_ID || "";
    const privateKey = (process.env.GITHUB_APP_PRIVATE_KEY || "").replace(/\\n/g, "\n");
    const repository = process.env.GITHUB_REPOSITORY || "thetharparkarpilani/ladoorganics";
    const configured = Boolean(appId && installationId && privateKey.includes("BEGIN") && repository.includes("/"));
    if (!configured) {
      await db.query("UPDATE public.central_ai_integrations SET connection_status='not_configured',last_checked_at=NOW(),last_error='GitHub App credentials or repository configuration are incomplete.',updated_at=NOW() WHERE provider_key='github'");
      return NextResponse.json({ ok: false, connectionStatus: "not_configured", error: "Configure GITHUB_APP_ID, GITHUB_APP_INSTALLATION_ID, GITHUB_APP_PRIVATE_KEY and optionally GITHUB_REPOSITORY in the secure deployment environment. No repository changes were made." }, { status: 409, headers });
    }
    const started = Date.now();
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ iat: now - 60, exp: now + 540, iss: appId });
    try {
      const signer = createSign("RSA-SHA256");
      signer.update(unsigned);
      signer.end();
      const appJwt = unsigned + "." + signer.sign(privateKey, "base64url");
      const tokenResponse = await fetch("https://api.github.com/app/installations/" + encodeURIComponent(installationId) + "/access_tokens", {
        method: "POST",
        headers: { Authorization: "Bearer " + appJwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Lado-Organics-Central-AI" },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      });
      if (!tokenResponse.ok) throw Object.assign(new Error("GitHub installation token request failed"), { code: "GITHUB_TOKEN_HTTP_" + tokenResponse.status });
      const tokenData = await tokenResponse.json() as { token?: string; permissions?: Record<string, string> };
      if (!tokenData.token) throw Object.assign(new Error("GitHub did not issue an installation token"), { code: "GITHUB_TOKEN_MISSING" });
      const [owner, repo] = repository.split("/");
      if (!owner || !repo || repository.split("/").length !== 2) throw Object.assign(new Error("Invalid repository configuration"), { code: "GITHUB_REPOSITORY_INVALID" });
      const repoResponse = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo), {
        headers: { Authorization: "Bearer " + tokenData.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Lado-Organics-Central-AI" },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      });
      if (!repoResponse.ok) throw Object.assign(new Error("GitHub App cannot access the configured repository"), { code: "GITHUB_REPO_HTTP_" + repoResponse.status });
      const repoData = await repoResponse.json() as { full_name?: string; permissions?: { pull?: boolean; push?: boolean } };
      const perms = tokenData.permissions || {};
      const missing: string[] = [];
      if (perms.contents !== "write") missing.push("Contents: write");
      if (perms.pull_requests !== "write") missing.push("Pull requests: write");
      if (perms.actions !== "read" && perms.actions !== "write") missing.push("Actions: read");
      if (repoData.permissions?.push !== true) missing.push("Repository push access");
      if (repoData.permissions?.pull !== true) missing.push("Repository read access");
      const latency = Date.now() - started;
      const connected = missing.length === 0;
      const message = connected
        ? "GitHub App installation and repository access verified with code-write, pull-request and CI-read permissions. No repository changes were made."
        : "GitHub App can access the repository, but required permissions are missing: " + missing.join(", ") + ". No repository changes were made.";
      await db.query("UPDATE public.central_ai_integrations SET connection_status=$1,last_checked_at=NOW(),last_error=$2,metadata=metadata || $3::jsonb,updated_at=NOW() WHERE provider_key='github'", [connected ? "connected" : "degraded", connected ? null : "Missing permissions: " + missing.join(", "), JSON.stringify({ verification: "installation_and_repository_access", repository: repoData.full_name || repository, permissions: perms, latency_ms: latency })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('github-app',$1,$2,$3::jsonb)", [connected ? "healthy" : "degraded", latency, JSON.stringify({ repository: repoData.full_name || repository, missing_permissions: missing, write_performed: false })]);
      await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES($1,$2,'central-ai-control-plane',$3,$4::jsonb)", [connected ? "integration.github_verified" : "integration.github_permissions_missing", connected ? "info" : "warning", message, JSON.stringify({ repository: repoData.full_name || repository, missing_permissions: missing, actor: actor.email })]);
      return NextResponse.json({ ok: connected, connectionStatus: connected ? "connected" : "degraded", latencyMs: latency, repository: repoData.full_name || repository, missingPermissions: missing, message }, { status: connected ? 200 : 409, headers });
    } catch (error) {
      const failure = error as { code?: string };
      const safeCode = typeof failure?.code === "string" ? failure.code.replace(/[^A-Z0-9_-]/gi, "").slice(0,50) : "GITHUB_APP_VERIFY_FAILED";
      await db.query("UPDATE public.central_ai_integrations SET connection_status='degraded',last_checked_at=NOW(),last_error=$1,metadata=metadata || $2::jsonb,updated_at=NOW() WHERE provider_key='github'", [safeCode, JSON.stringify({ verification: "installation_and_repository_access" })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('github-app','degraded',$1,$2::jsonb)", [Date.now() - started, JSON.stringify({ error_code: safeCode, write_performed: false })]);
      return NextResponse.json({ ok: false, connectionStatus: "degraded", error: "GitHub App verification failed (" + safeCode + "). Check the App ID, installation ID, private key, repository access and permissions. No repository changes were made." }, { status: 502, headers });
    }
  }

  if (action === "check_email_connection") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can verify provider connections." }, { status: 403, headers });
    const host = process.env.SMTP_HOST || "";
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER || "";
    const pass = process.env.SMTP_PASS || "";
    const from = process.env.SMTP_FROM || "";
    const configured = Boolean(host && Number.isInteger(port) && port > 0 && port < 65536 && user && pass && from);
    if (!configured) {
      await db.query("UPDATE public.central_ai_integrations SET connection_status='not_configured',last_checked_at=NOW(),last_error='Required SMTP configuration is incomplete.',updated_at=NOW() WHERE provider_key='email'");
      return NextResponse.json({ ok: false, connectionStatus: "not_configured", error: "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM must be configured in the secure deployment environment. No email was sent." }, { status: 409, headers });
    }
    const started = Date.now();
    const transporter = nodemailer.createTransport({
      host, port, secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
      tls: { minVersion: "TLSv1.2" },
    });
    try {
      await transporter.verify();
      const latency = Date.now() - started;
      await db.query("UPDATE public.central_ai_integrations SET connection_status='connected',last_checked_at=NOW(),last_error=NULL,metadata=metadata || $1::jsonb,updated_at=NOW() WHERE provider_key='email'", [JSON.stringify({ verification: "smtp_auth_handshake", latency_ms: latency, from_configured: true })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('email-smtp','healthy',$1,$2::jsonb)", [latency, JSON.stringify({ authenticated: true, send_performed: false })]);
      await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('integration.email_verified','info','central-ai-control-plane','SMTP server connection and authentication verified; no message was sent.',$1::jsonb)", [JSON.stringify({ latency_ms: latency, actor: actor.email })]);
      return NextResponse.json({ ok: true, connectionStatus: "connected", latencyMs: latency, message: "SMTP connection and authentication verified. No email was sent." }, { headers });
    } catch (error) {
      const failure = error as { code?: string; responseCode?: number };
      const safeCode = typeof failure?.code === "string" ? failure.code.replace(/[^A-Z0-9_-]/gi, "").slice(0,40) : "SMTP_VERIFY_FAILED";
      const safeResponse = Number.isInteger(failure?.responseCode) ? failure.responseCode : null;
      await db.query("UPDATE public.central_ai_integrations SET connection_status='degraded',last_checked_at=NOW(),last_error=$1,metadata=metadata || $2::jsonb,updated_at=NOW() WHERE provider_key='email'", [safeCode, JSON.stringify({ verification: "smtp_auth_handshake", response_code: safeResponse })]);
      await db.query("INSERT INTO public.central_ai_health_checks(component_key,status,latency_ms,details) VALUES('email-smtp','degraded',$1,$2::jsonb)", [Date.now() - started, JSON.stringify({ error_code: safeCode, response_code: safeResponse, send_performed: false })]);
      await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('integration.email_verification_failed','warning','central-ai-control-plane','SMTP verification failed; no message was sent.',$1::jsonb)", [JSON.stringify({ error_code: safeCode, response_code: safeResponse, actor: actor.email })]);
      return NextResponse.json({ ok: false, connectionStatus: "degraded", error: "SMTP verification failed (" + safeCode + "). Check the SMTP host, port, TLS mode and credentials in the secure deployment environment. No email was sent." }, { status: 502, headers });
    } finally {
      transporter.close();
    }
  }

  const objective = clean(body?.objective, 5000);
  if (action === "plan_mission" && objective.length < 12) return NextResponse.json({ error: "Describe the objective in at least 12 characters." }, { status: 400, headers });

  if (action === "retry_mission_step") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can resume a blocked mission step." }, { status: 403, headers });
    const missionId = clean(body?.missionId, 50);
    const stepId = clean(body?.stepId, 50);
    if (!/^[0-9a-f-]{36}$/i.test(missionId) || !/^[0-9a-f-]{36}$/i.test(stepId)) return NextResponse.json({ error: "Invalid mission or step reference." }, { status: 400, headers });
    const client = await db.getClient();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "SELECT m.id::text AS mission_id,m.objective,m.risk_level AS mission_risk_level,s.id::text AS step_id,s.title,s.description,s.agent_key,s.execution_mode,s.status,s.risk_level,s.requires_owner_approval,a.enabled,a.runtime_ready FROM public.central_ai_missions m JOIN public.central_ai_mission_steps s ON s.mission_id=m.id LEFT JOIN public.lado_agents a ON a.agent_key=s.agent_key WHERE m.id=$1::uuid AND s.id=$2::uuid AND m.owner_email=$3 FOR UPDATE OF m,s",
        [missionId, stepId, actor.email],
      );
      const step = result.rows[0] as { mission_id: string; objective: string; mission_risk_level: CentralRisk; step_id: string; title: string; description: string; agent_key: string | null; execution_mode: string; status: string; risk_level: CentralRisk; requires_owner_approval: boolean; enabled: boolean | null; runtime_ready: boolean | null } | undefined;
      if (!step) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Mission step not found." }, { status: 404, headers }); }
      if (step.status !== "blocked" || step.execution_mode !== "plan_only" || !step.agent_key || step.enabled !== true || step.runtime_ready !== true) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Only blocked, plan-only steps with an enabled and runtime-ready specialist can be resumed." }, { status: 409, headers });
      }
      const missionRisk = maxCentralRisk(step.mission_risk_level, classifyCentralRisk(step.objective));
      const effectiveRisk = maxCentralRisk(missionRisk, step.risk_level);
      const requiresOwnerApproval = step.requires_owner_approval || effectiveRisk === "high" || effectiveRisk === "critical";
      const instruction = (step.description || step.title).slice(0,5000);
      const taskResult = await client.query(
        "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',$4,$5,$6::jsonb) RETURNING id::text",
        [step.agent_key, step.title.slice(0,180), instruction, requiresOwnerApproval, actor.email, JSON.stringify({ source: "central-ai-mission-recovery", mission_id: missionId, mission_step_id: step.step_id, execution_mode: "deterministic_draft_only", external_actions_enabled: false })],
      );
      const taskId = String(taskResult.rows[0].id);
      if (requiresOwnerApproval) {
        await client.query("INSERT INTO public.lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,$3)", [taskId, effectiveRisk, actor.email]);
      }
      const recoveryStatus = requiresOwnerApproval ? "needs_approval" : "queued";
      await client.query("UPDATE public.central_ai_mission_steps SET status=$2,requires_owner_approval=$3,risk_level=$4,updated_at=NOW() WHERE id=$1::uuid", [step.step_id, recoveryStatus, requiresOwnerApproval, effectiveRisk]);
      await client.query("UPDATE public.central_ai_missions SET status=$2,risk_level=$3,completed_at=NULL,updated_at=NOW() WHERE id=$1::uuid", [missionId, requiresOwnerApproval ? "needs_approval" : "in_progress", effectiveRisk]);
      await client.query("INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'mission.step_requeued',$3,$4::jsonb,$5)", [step.agent_key, taskId, requiresOwnerApproval ? "Blocked mission step requeued; fresh owner approval is required." : "Blocked read-only mission step requeued under the existing owner-approved mission plan.", JSON.stringify({ missionId, stepId: step.step_id, recovery: true, requiresOwnerApproval, riskLevel: effectiveRisk }), actor.email]);
      await client.query("COMMIT");
      const dispatchScheduled = scheduleMissionWorker(req);
      return NextResponse.json({ ok: true, missionId, stepId: step.step_id, taskId, dispatchScheduled, message: requiresOwnerApproval ? "Mission step requeued. A fresh owner approval is required before execution." : dispatchScheduled ? "Read-only mission step requeued and worker dispatch scheduled; the worker will enforce the read-only policy before execution." : "Read-only mission step requeued; automatic dispatch is unavailable, so it remains queued for the configured scheduler." }, { status: 201, headers });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Central AI mission recovery failed:", error);
      return NextResponse.json({ error: "Mission recovery could not be queued. No work was executed." }, { status: 503, headers });
    } finally { client.release(); }
  }

  if (action === "queue_mission") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can queue a mission for execution approval." }, { status: 403, headers });
    const missionId = clean(body?.missionId, 50);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(missionId)) return NextResponse.json({ error: "Invalid mission reference." }, { status: 400, headers });
    const client = await db.getClient();
    try {
      await client.query("BEGIN");
      const missionResult = await client.query(
        "SELECT id::text,status,missing_information,objective,risk_level FROM public.central_ai_missions WHERE id=$1::uuid AND owner_email=$2 FOR UPDATE",
        [missionId, actor.email],
      );
      const mission = missionResult.rows[0] as { id: string; status: string; missing_information: unknown; objective: string; risk_level: CentralRisk } | undefined;
      if (!mission) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Mission not found." }, { status: 404, headers }); }
      if (!["planned","needs_approval"].includes(mission.status)) { await client.query("ROLLBACK"); return NextResponse.json({ error: "This mission is not eligible for queueing." }, { status: 409, headers }); }
      const missionPlan = planCentralAIMission(mission.objective);
      const missionRisk = maxCentralRisk(mission.risk_level, missionPlan.riskLevel);
      const missing = [...new Set([...(Array.isArray(mission.missing_information) ? mission.missing_information : []), ...missionPlan.missingInformation])];
      if (missing.length) {
        await client.query("UPDATE public.central_ai_missions SET missing_information=$2::jsonb,risk_level=$3,updated_at=NOW() WHERE id=$1::uuid", [missionId, JSON.stringify(missing), missionRisk]);
        await client.query("COMMIT");
        return NextResponse.json({ error: "Resolve the mission's missing information before queueing it.", missingInformation: missing }, { status: 409, headers });
      }
      const stepsResult = await client.query(
        "SELECT s.id::text,s.step_order,s.title,s.description,s.agent_key,s.execution_mode,s.status,s.risk_level,s.requires_owner_approval,a.enabled,a.runtime_ready FROM public.central_ai_mission_steps s LEFT JOIN public.lado_agents a ON a.agent_key=s.agent_key WHERE s.mission_id=$1::uuid ORDER BY s.step_order FOR UPDATE OF s",
        [missionId],
      );
      const steps = stepsResult.rows as Array<{ id: string; step_order: number; title: string; description: string; agent_key: string | null; execution_mode: string; status: string; risk_level: CentralRisk; requires_owner_approval: boolean; enabled: boolean | null; runtime_ready: boolean | null }>;
      if (!steps.length) { await client.query("ROLLBACK"); return NextResponse.json({ error: "This mission has no executable steps." }, { status: 409, headers }); }
      const effectiveMissionRisk = steps.reduce((risk, step) => maxCentralRisk(risk, step.risk_level), missionRisk);
      const plannedSteps = missionPlan.steps.map((step) => step.agentKey + ":" + step.title);
      const storedSteps = steps.map((step) => (step.agent_key || "") + ":" + step.title);
      if (plannedSteps.length !== storedSteps.length || plannedSteps.some((signature, index) => signature !== storedSteps[index])) {
        await client.query("UPDATE public.central_ai_missions SET risk_level=$2,updated_at=NOW() WHERE id=$1::uuid", [missionId, effectiveMissionRisk]);
        await client.query("COMMIT");
        return NextResponse.json({ error: "This mission's saved steps are out of date with its current objective and safety classification. Generate a fresh mission plan before queueing.", replanRequired: true, updatedRiskLevel: effectiveMissionRisk }, { status: 409, headers });
      }
      const unsupported = steps.filter((step) => step.execution_mode !== "plan_only" || !step.agent_key || step.enabled !== true || step.runtime_ready !== true);
      if (unsupported.length) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Mission cannot be queued yet. Every step must be a plan-only deterministic task assigned to an enabled, runtime-ready specialist.", blockedSteps: unsupported.map((step) => ({ order: step.step_order, title: step.title, agent: step.agent_key, mode: step.execution_mode, enabled: step.enabled, runtimeReady: step.runtime_ready })) }, { status: 409, headers });
      }
      const queued: Array<{ taskId: string; title: string; agentKey: string; approvalStatus: string }> = [];
      for (const step of steps) {
        if (step.status === "needs_approval" || step.status === "queued" || step.status === "running" || step.status === "completed") continue;
        if (!step.agent_key) throw new Error("A mission step has no assigned specialist.");
        const effectiveRisk = maxCentralRisk(effectiveMissionRisk, step.risk_level);
        const requiresOwnerApproval = step.requires_owner_approval || effectiveRisk === "high" || effectiveRisk === "critical";
        const instruction = (step.description || step.title).slice(0, 5000);
        if (instruction.trim().length < 5) throw new Error("A mission step does not contain enough instruction to execute safely.");
        const taskResult = await client.query(
          "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES($1,$2,$3,'queued',$4,$5,$6::jsonb) RETURNING id::text",
          [step.agent_key, step.title.slice(0,180), instruction, requiresOwnerApproval, actor.email, JSON.stringify({ source: "central-ai-mission", mission_id: missionId, mission_step_id: step.id, mission_step_order: step.step_order, execution_mode: "deterministic_draft_only", external_actions_enabled: false })],
        );
        const taskId = String(taskResult.rows[0].id);
        if (requiresOwnerApproval) {
          await client.query(
            "INSERT INTO public.lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task',$2,$3)",
            [taskId, effectiveRisk, actor.email],
          );
        }
        const stepQueueStatus = requiresOwnerApproval ? "needs_approval" : "queued";
        await client.query(
          "INSERT INTO public.lado_agent_activity(agent_key,task_id,event_type,summary,details,actor) VALUES($1,$2::uuid,'mission.step_queued',$3,$4::jsonb,$5)",
          [step.agent_key, taskId, requiresOwnerApproval ? "Mission step queued and awaiting separate owner approval." : "Read-only mission step queued under explicit allow policy; no external action is enabled.", JSON.stringify({ missionId, missionStepId: step.id, stepOrder: step.step_order, externalActionsEnabled: false, requiresOwnerApproval, riskLevel: effectiveRisk }), actor.email],
        );
        await client.query("UPDATE public.central_ai_mission_steps SET status=$2,requires_owner_approval=$3,risk_level=$4,updated_at=NOW() WHERE id=$1::uuid", [step.id, stepQueueStatus, requiresOwnerApproval, effectiveRisk]);
        queued.push({ taskId, title: step.title, agentKey: step.agent_key, approvalStatus: requiresOwnerApproval ? "pending" : "not_required" });
      }
      const approvalRequired = steps.some((step) => (step.requires_owner_approval || ["high", "critical"].includes(maxCentralRisk(effectiveMissionRisk, step.risk_level))) && !["completed","skipped"].includes(step.status));
      await client.query("UPDATE public.central_ai_missions SET status=$2,risk_level=$3,updated_at=NOW() WHERE id=$1::uuid", [missionId, approvalRequired ? "needs_approval" : "in_progress", effectiveMissionRisk]);
      await client.query(
        "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('mission.queued_for_approval','info','central-ai',$1,$2::jsonb)",
        [approvalRequired ? "Mission steps queued; approval is still required for the flagged steps." : "Read-only mission steps queued under explicit allow policy; no external action is enabled.", JSON.stringify({ missionId, owner: actor.email, queuedCount: queued.length, approvalRequired })],
      );
      await client.query("COMMIT");
      const dispatchScheduled = queued.length > 0 ? scheduleMissionWorker(req) : false;
      return NextResponse.json({ ok: true, missionId, queued, dispatchScheduled, message: approvalRequired ? dispatchScheduled ? "Mission steps are queued; flagged steps require separate owner approval. Eligible read-only steps have been dispatched to the policy-gated worker." : "Mission steps are queued; flagged steps require separate owner approval. Eligible read-only steps remain queued for the configured scheduler." : dispatchScheduled ? "Read-only mission steps are queued and worker dispatch is scheduled. The worker will verify the source, task and policy before execution." : "Read-only mission steps are queued under explicit allow policy; automatic dispatch is unavailable, so they remain queued for the configured scheduler." }, { status: 201, headers });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Central AI mission queue failed:", error);
      return NextResponse.json({ error: "Mission steps could not be queued. No work was executed." }, { status: 503, headers });
    } finally { client.release(); }
  }

  if (action === "save_knowledge") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can add business knowledge." }, { status: 403, headers });
    const title = clean(body?.title, 180);
    const content = clean(body?.content, 20000);
    const category = clean(body?.category, 40);
    const sourceLabel = clean(body?.sourceLabel, 180);
    const sourceUrl = clean(body?.sourceUrl, 1000);
    if (title.length < 2 || content.length < 5 || !["business","product","policy","technical","customer_support","compliance","decision"].includes(category)) {
      return NextResponse.json({ error: "Enter a title, useful content and a valid category." }, { status: 400, headers });
    }
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) return NextResponse.json({ error: "Knowledge source URLs must use HTTPS." }, { status: 400, headers });
    const saved = await db.query(
      "INSERT INTO public.central_ai_knowledge_items(owner_email,title,category,content,source_label,source_url,verification_status) VALUES($1,$2,$3,$4,$5,$6,'unverified') RETURNING id::text,title,category,verification_status,created_at",
      [actor.email,title,category,content,sourceLabel || null,sourceUrl || null],
    );
    await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('knowledge.created','info','central-ai','An unverified knowledge item was added for owner review.',$1::jsonb)", [JSON.stringify({ knowledgeId: saved.rows[0].id, owner: actor.email })]);
    return NextResponse.json({ ok: true, item: saved.rows[0] }, { status: 201, headers });
  }
  if (action === "verify_knowledge") {
    if (actor.role !== "owner") return NextResponse.json({ error: "Only the owner can verify business knowledge." }, { status: 403, headers });
    const id = clean(body?.id, 50);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Invalid knowledge item." }, { status: 400, headers });
    const verified = await db.query("UPDATE public.central_ai_knowledge_items SET verification_status='verified',verified_by=$2,verified_at=NOW(),updated_at=NOW() WHERE id=$1::uuid AND owner_email=$2 AND verification_status IN ('unverified','stale') AND (source_label IS NOT NULL OR source_url IS NOT NULL) RETURNING id::text,title", [id,actor.email]);
    if (!verified.rows[0]) return NextResponse.json({ error: "Item not found, already reviewed, or missing a source reference. Add a source before verification." }, { status: 409, headers });
    await db.query("INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('knowledge.verified','info','central-ai','The owner verified a knowledge item.',$1::jsonb)", [JSON.stringify({ knowledgeId: id, owner: actor.email })]);
    return NextResponse.json({ ok: true, item: verified.rows[0] }, { headers });
  }
  const plan = planCentralAIMission(objective);
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      "INSERT INTO public.central_ai_missions(owner_email,title,objective,status,risk_level,plan,missing_information) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb) RETURNING id::text",
      [actor.email, plan.title, plan.objective, plan.status, plan.riskLevel, JSON.stringify(plan), JSON.stringify(plan.missingInformation)],
    );
    const missionId = String(inserted.rows[0].id);
    for (const step of plan.steps) {
      await client.query(
        "INSERT INTO public.central_ai_mission_steps(mission_id,step_order,title,description,agent_key,status,risk_level,requires_owner_approval,execution_mode,depends_on) VALUES($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10::int[])",
        [missionId, step.order, step.title, step.description, step.agentKey, "planned", step.riskLevel, step.requiresOwnerApproval, step.executionMode, step.dependsOn],
      );
    }
    await client.query(
      "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES('mission.planned',$1,'central-ai',$2,$3::jsonb)",
      [plan.riskLevel === "critical" ? "warning" : "info", "A new owner-scoped mission plan was created.", JSON.stringify({ missionId, owner: actor.email, stepCount: plan.steps.length, riskLevel: plan.riskLevel })],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true, missionId, plan }, { status: 201, headers });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Central AI mission planning failed:", error);
    return NextResponse.json({ error: "The mission plan could not be saved. No work was executed." }, { status: 503, headers });
  } finally {
    client.release();
  }
}
