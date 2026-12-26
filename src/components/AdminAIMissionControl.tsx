"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getAdminClientToken } from "@/lib/admin-client";

type Mission = { id: string; title: string; objective: string; status: string; risk_level: string; missing_information: string[]; created_at: string; steps?: Array<{ id: string; step_order: number; title: string; agent_key: string; status: string; risk_level: string; execution_mode: string; evidence: Array<{ task_id?: string; summary?: string; completed_at?: string }> }> };
type Integration = { provider_key: string; display_name: string; capability: string; connection_status: string; last_checked_at?: string | null; last_error?: string | null };
type Policy = { policy_key: string; title: string; description: string; risk_level: string; decision: string; enabled: boolean };
type EventItem = { id: string; event_type: string; severity: string; source: string; summary: string; created_at: string };
type KnowledgeItem = { id: string; title: string; category: string; source_label?: string | null; source_url?: string | null; verification_status: string; verified_at?: string | null };
type HealthCheck = { component_key: string; status: string; latency_ms: number | null; checked_at: string; details: Record<string, unknown> };
type Skill = { id: string; agentKey?: string; name: string; description: string; domain: string; risk?: string; version: number; executionMode: string; implementation?: string; handlerId?: string; approvalGate?: string; aiProviderCalled?: boolean; externalActionsEnabled?: boolean; requiresApproval?: boolean; requiredPermissions?: string[]; allowedActions?: string[]; inputSchema?: Record<string, unknown>; outputSchema?: Record<string, unknown>; errorHandling?: string };
type ReferenceSkill = { id: string; name: string; description: string; sourcePath: string; sourceUrl: string; targetAgents: string[]; version: number; executionMode: "instruction_reference"; referenceOnly: true; modelRequiredForListing: false };
type Summary = { agents: { total: number; enabled: number; ready: number }; tasks: { queued: number; running: number; failed: number; completed: number }; missions: number; connectedIntegrations: number; totalIntegrations: number; registeredSkills: number; deterministicSkills: number; nativeCustomerSkillHandlers: number; customerRouteResolverEntries: number; customerLegacyRouteResolverEntries: number; customerNativeHandlerAliases: number; customerFallbackEntries: number; agentWorkflowHandlers: number; referenceSkillGuides: number; aiUsage: { calls_30d: number; gemini_calls_30d: number; openai_calls_30d: number; local_gemma_jobs_30d?: number; reported_tokens_30d: number | string; estimated_tokens_30d: number | string; deterministic_workflows_30d: number; deterministic_skill_runs_30d: number } };

const statusTone: Record<string, string> = { connected: "text-emerald-300 bg-emerald-300/10", healthy: "text-emerald-300 bg-emerald-300/10", not_configured: "text-amber-200 bg-amber-200/10", degraded: "text-amber-200 bg-amber-200/10", down: "text-rose-300 bg-rose-300/10", disabled: "text-white/45 bg-white/5" };

export default function AdminAIMissionControl() {
  const [objective, setObjective] = useState("");
  const [missions, setMissions] = useState<Mission[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [healthChecks, setHealthChecks] = useState<HealthCheck[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [referenceSkills, setReferenceSkills] = useState<ReferenceSkill[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [knowledgeDraft, setKnowledgeDraft] = useState({ title: "", category: "business", content: "", sourceLabel: "", sourceUrl: "" });
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [latestPlan, setLatestPlan] = useState<{ title: string; riskLevel: string; steps: Array<{ order: number; title: string; description: string; agentKey: string; executionMode: string; requiresOwnerApproval: boolean }>; missingInformation: string[]; safeguards: string[]; simulation: { mode: string; affectedAreas: string[]; potentialImpacts: string[]; rollbackConsiderations: string[]; externalSideEffects: boolean } } | null>(null);

  const load = useCallback(async () => {
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { headers: { "x-admin-token": token }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mission Control is unavailable.");
      setMissions(data.missions || []); setIntegrations(data.integrations || []); setPolicies(data.policies || []); setEvents(data.events || []); setKnowledge(data.knowledge || []); setHealthChecks(data.healthChecks || []); setSkills(data.skills || []); setReferenceSkills(data.referenceSkills || []); setIsOwner(data.owner === true); setSummary(data.summary || null);
    } catch (e) { setError(e instanceof Error ? e.message : "Mission Control is unavailable."); }
    finally { setLoading(false); }
  }, []);

  const hasActiveTasks = Boolean(summary && (Number(summary.tasks.queued || 0) > 0 || Number(summary.tasks.running || 0) > 0));
  useEffect(() => {
    void load();
    const intervalMs = hasActiveTasks ? 8000 : 60000;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, intervalMs);
    return () => window.clearInterval(timer);
  }, [load, hasActiveTasks]);

  const planMission = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || objective.trim().length < 12) return;
    setBusy(true); setError(""); setNotice(""); setLatestPlan(null);
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "plan_mission", objective }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mission planning failed.");
      setLatestPlan(data.plan); setObjective(""); setNotice("Mission plan saved. No agent or external action was executed."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Mission planning failed."); }
    finally { setBusy(false); }
  };

  const retryMissionStep = async (missionId: string, stepId: string) => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "retry_mission_step", missionId, stepId }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mission step recovery failed.");
      setNotice(data.message || "Step requeued for fresh owner approval.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Mission step recovery failed."); }
    finally { setBusy(false); }
  };

  const queueMission = async (missionId: string) => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "queue_mission", missionId }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mission could not be queued.");
      setNotice(data.message || "Mission steps queued for owner approval. No work has executed.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Mission could not be queued."); }
    finally { setBusy(false); }
  };

  const saveKnowledge = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "save_knowledge", ...knowledgeDraft }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Knowledge item could not be saved.");
      setKnowledgeDraft({ title: "", category: "business", content: "", sourceLabel: "", sourceUrl: "" });
      setNotice("Knowledge saved as unverified. Verify its source before agents rely on it."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Knowledge item could not be saved."); }
    finally { setBusy(false); }
  };

  const checkSupabaseConnection = async () => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "check_supabase_connection" }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Supabase verification failed.");
      setNotice(data.message || "Supabase read-only connection verified.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Supabase verification failed."); await load(); }
    finally { setBusy(false); }
  };

  const checkGitHubConnection = async () => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "check_github_connection" }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "GitHub App verification failed.");
      setNotice(data.message || "GitHub App installation verified. No repository changes were made.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "GitHub App verification failed."); await load(); }
    finally { setBusy(false); }
  };

  const checkEmailConnection = async () => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "check_email_connection" }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Email connection verification failed.");
      setNotice(data.message || "SMTP connection verified. No email was sent.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Email connection verification failed."); await load(); }
    finally { setBusy(false); }
  };

  const verifyKnowledge = async (id: string) => {
    if (busy || !isOwner) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const response = await fetch("/api/admin/ai/control-plane", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ action: "verify_knowledge", id }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Knowledge verification failed.");
      setNotice("Knowledge source verified by the owner."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Knowledge verification failed."); }
    finally { setBusy(false); }
  };

  return <main className="space-y-7 text-emerald-50">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-[10px] font-bold tracking-[.28em] text-emerald-300/60">LADO INTELLIGENCE / MISSION CONTROL</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">AI Mission Control</h1><p className="mt-2 max-w-3xl text-sm text-emerald-50/55">Plan business objectives, inspect the agent workforce, review policy boundaries and see integration readiness. Planning is deterministic and does not call an external AI provider.</p></div>
      <div className="flex flex-wrap gap-2"><a href="/admin/automations" className="rounded-xl border border-white/15 px-3 py-2 text-xs hover:bg-white/5">Automation Studio ↗</a><a href="/admin/agents" className="rounded-xl border border-white/15 px-3 py-2 text-xs hover:bg-white/5">Agent Workforce ↗</a><a href="/admin/system" className="rounded-xl border border-white/15 px-3 py-2 text-xs hover:bg-white/5">System Health ↗</a><a href="/admin/ai" className="rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-xs text-emerald-100 hover:bg-emerald-300/15">← Central AI chat</a></div>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {[{ label: "Agents ready", value: summary ? summary.agents.ready + " / " + summary.agents.total : "—", detail: "Enabled " + (summary?.agents.enabled ?? "—") }, { label: "Task queue", value: summary ? summary.tasks.queued + " queued" : "—", detail: (summary?.tasks.running ?? "—") + " running · " + (summary?.tasks.failed ?? "—") + " failed" }, { label: "Missions", value: summary?.missions ?? "—", detail: "Owner-scoped plans" }, { label: "Integrations", value: summary ? summary.connectedIntegrations + " / " + summary.totalIntegrations : "—", detail: "Provider connections verified" }, { label: "Executable skills", value: summary?.deterministicSkills ?? "—", detail: (summary?.nativeCustomerSkillHandlers ?? 0) + " native customer · " + (summary?.agentWorkflowHandlers ?? 0) + " agent handlers · " + (summary?.customerLegacyRouteResolverEntries ?? 0) + " legacy resolvers · " + (summary?.customerNativeHandlerAliases ?? 0) + " aliases · " + (summary?.customerFallbackEntries ?? 0) + " fallback" }, { label: "Reference guides", value: summary?.referenceSkillGuides ?? referenceSkills.length, detail: "Instruction-only library" }].map((item) => <article key={item.label} className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-4"><p className="text-[10px] uppercase tracking-[.2em] text-emerald-100/40">{item.label}</p><p className="mt-2 text-2xl font-semibold">{item.value}</p><p className="mt-1 text-xs text-white/40">{item.detail}</p></article>)}
    </section>

    <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[10px] font-bold tracking-[.22em] text-emerald-300/60">CODE-FIRST CAPABILITIES</p><h2 className="mt-2 text-xl font-semibold">Deterministic Skill Library</h2><p className="mt-1 text-xs text-white/40">Native customer handlers, agent workflow handlers and concierge route-resolver catalogue entries. Each card identifies its implementation layer.</p></div>
        <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-100">{skills.length} registered</span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {skills.map((skill) => <article key={skill.id} className="rounded-xl border border-white/5 bg-black/15 p-3">
          <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-white/90">{skill.name}</p><span className="shrink-0 rounded-full bg-emerald-300/10 px-2 py-1 text-[9px] uppercase text-emerald-100">{(skill.implementation || skill.executionMode).replace(/_/g, " ")}</span></div>
          <p className="mt-1 text-[10px] uppercase tracking-wider text-emerald-100/45">{skill.domain} · v{skill.version} · {skill.executionMode.replace(/_/g, " ")}{skill.handlerId ? " · via " + skill.handlerId : ""}{skill.risk ? " · " + skill.risk + " risk" : ""}</p>
          <p className="mt-2 text-xs leading-relaxed text-white/45">{skill.description}</p>
          <p className="mt-2 text-[10px] text-white/35">{skill.approvalGate === "task_policy_before_execution" ? "Approval: checked per task before execution" : skill.requiresApproval ? "Approval: owner required" : "Approval: not required for public read"}</p>
          <p className="mt-1 text-[10px] text-white/30">{(skill.allowedActions || skill.requiredPermissions || []).join(" · ")}</p>
          <details className="mt-2 border-t border-white/5 pt-2">
            <summary className="cursor-pointer text-[10px] text-emerald-100/60">Input / output contract</summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-2 text-[9px] leading-relaxed text-white/45">{JSON.stringify({ input: skill.inputSchema, output: skill.outputSchema, errorHandling: skill.errorHandling }, null, 2)}</pre>
          </details>
        </article>)}
        {!skills.length && <p className="text-sm text-white/35">{loading ? "Loading skill registry…" : "No registered skills are available."}</p>}
      </div>
    </section>

    <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[10px] font-bold tracking-[.22em] text-emerald-300/60">AI USAGE MONITOR</p><h2 className="mt-2 text-xl font-semibold">Customer Concierge AI usage · last 30 days</h2><p className="mt-1 text-xs text-white/40">Deterministic customer skills resolve routine questions locally. Only unresolved open-ended Concierge requests are counted here.</p></div>
        <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/65">{Number(summary?.aiUsage?.calls_30d || 0).toLocaleString("en-IN")} provider calls</span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[{ label: "Local Gemma jobs", value: Number(summary?.aiUsage?.local_gemma_jobs_30d || 0).toLocaleString("en-IN") }, { label: "Gemini calls", value: summary?.aiUsage?.gemini_calls_30d ?? 0 }, { label: "OpenAI calls", value: summary?.aiUsage?.openai_calls_30d ?? 0 }, { label: "Provider-reported tokens", value: Number(summary?.aiUsage?.reported_tokens_30d || 0).toLocaleString("en-IN") }, { label: "Estimated tokens", value: Number(summary?.aiUsage?.estimated_tokens_30d || 0).toLocaleString("en-IN") }, { label: "Deterministic skill runs", value: Number(summary?.aiUsage?.deterministic_skill_runs_30d || 0).toLocaleString("en-IN") }, { label: "Deterministic workflows", value: Number(summary?.aiUsage?.deterministic_workflows_30d || 0).toLocaleString("en-IN") }, { label: "Routine customer AI calls", value: "0 by design" }].map((item) => <article key={item.label} className="rounded-xl border border-white/5 bg-black/15 p-3"><p className="text-[10px] uppercase tracking-wider text-white/35">{item.label}</p><p className="mt-2 text-lg font-semibold text-white/85">{item.value}</p></article>)}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-white/30">Provider-reported token totals are shown where available; Gemini usage is estimated from character counts. No prompt text, customer messages, emails, phone numbers or order identifiers are stored. This is usage telemetry, not a billing statement.</p>
    </section>

    <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[10px] font-bold tracking-[.22em] text-emerald-300/60">EXISTING REPOSITORY SKILLS</p><h2 className="mt-2 text-xl font-semibold">Reference Skill Guides</h2><p className="mt-1 text-xs text-white/40">Portable Agent Skills documentation from the repository. These guides inform owner workflows; they are not counted as executable code skills and listing them uses no model API.</p></div>
        <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/65">{referenceSkills.length} guides</span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {referenceSkills.map((guide) => <article key={guide.id} className="rounded-xl border border-white/5 bg-black/15 p-3">
          <p className="text-sm font-semibold text-white/90">{guide.name}</p>
          <p className="mt-1 text-[10px] uppercase tracking-wider text-emerald-100/45">Reference only · v{guide.version}</p>
          <p className="mt-2 text-xs leading-relaxed text-white/45">{guide.description}</p>
          <p className="mt-2 text-[10px] text-white/30">Agents: {guide.targetAgents.join(" · ")}</p>
          <a className="mt-2 inline-flex text-[10px] text-emerald-200 underline underline-offset-2" href={guide.sourceUrl} target="_blank" rel="noreferrer">Open source guide</a>
        </article>)}
        {!referenceSkills.length && <p className="text-sm text-white/35">{loading ? "Loading reference guides…" : "No reference guides are available."}</p>}
      </div>
    </section>

    {error ? <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-sm text-rose-100">{error}</p> : null}
    {notice ? <p role="status" className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-100">{notice}</p> : null}

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
      <form onSubmit={planMission} className="space-y-4 rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
        <div><p className="text-[10px] font-bold tracking-[.22em] text-emerald-300/60">OBJECTIVE PLANNER</p><h2 className="mt-2 text-xl font-semibold">Create a business mission</h2><p className="mt-1 text-xs text-white/45">Describe the outcome. Central AI will produce a dependency-aware plan, risk classification, specialist assignments and missing-information checklist.</p></div>
        <textarea value={objective} onChange={(event) => setObjective(event.target.value)} minLength={12} maxLength={5000} rows={5} placeholder="Example: Audit the storefront checkout, identify conversion blockers, prepare a tested fix proposal and report the evidence." className="w-full resize-y rounded-xl border border-white/10 bg-black/25 p-3 text-sm text-white outline-none focus:border-emerald-300/40" />
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-[11px] text-white/35">Deterministic planner · zero model API calls</span><button disabled={busy || objective.trim().length < 12} className="rounded-xl bg-emerald-300 px-5 py-2.5 text-sm font-bold text-[#07110c] disabled:opacity-40">{busy ? "Planning…" : "Generate mission plan"}</button></div>
      </form>
      <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
        <p className="text-[10px] font-bold tracking-[.22em] text-emerald-300/60">POLICY GUARDRAILS</p><h2 className="mt-2 text-xl font-semibold">Execution boundaries</h2>
        <div className="mt-4 space-y-3">{policies.map((policy) => <div key={policy.policy_key} className="flex items-start justify-between gap-3 border-b border-white/5 pb-3 last:border-0"><div><p className="text-sm font-medium">{policy.title}</p><p className="mt-1 text-xs text-white/40">{policy.description}</p></div><span className={"shrink-0 rounded-full px-2 py-1 text-[9px] uppercase tracking-wider " + (policy.decision === "deny" ? "bg-rose-300/10 text-rose-200" : policy.decision === "require_approval" ? "bg-amber-200/10 text-amber-100" : "bg-emerald-300/10 text-emerald-200")}>{policy.decision.replaceAll("_", " ")}</span></div>)}</div>
      </section>
    </section>

    {latestPlan && <section className="space-y-4 rounded-2xl border border-emerald-300/20 bg-[#0c1b15] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] tracking-[.2em] text-emerald-300/60">NEW MISSION PLAN</p><h2 className="mt-1 text-lg font-semibold">{latestPlan.title}</h2></div><span className="rounded-full bg-amber-200/10 px-3 py-1 text-xs text-amber-100">{latestPlan.riskLevel} risk</span></div>
      <ol className="space-y-3">{latestPlan.steps.map((step) => <li key={step.order} className="flex gap-3 rounded-xl border border-white/5 bg-black/15 p-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-300/10 text-xs text-emerald-200">{step.order}</span><div className="min-w-0"><p className="text-sm font-medium">{step.title}</p><p className="mt-1 text-xs text-white/45">{step.description}</p><p className="mt-2 text-[10px] uppercase tracking-wider text-emerald-200/60">{step.agentKey} · {step.executionMode.replaceAll("_", " ")}{step.requiresOwnerApproval ? " · owner approval required" : ""}</p></div></li>)}</ol>
      {latestPlan.missingInformation.length > 0 && <div className="rounded-xl border border-amber-200/15 bg-amber-200/5 p-3"><p className="text-xs font-semibold text-amber-100">Missing information</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-50/70">{latestPlan.missingInformation.map((item) => <li key={item}>{item}</li>)}</ul></div>}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-cyan-200/15 bg-cyan-200/5 p-3"><p className="text-xs font-semibold text-cyan-100">Static impact simulation</p><p className="mt-1 text-[10px] text-cyan-50/50">Potential blast radius · not a live production simulation</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-cyan-50/75">{latestPlan.simulation.affectedAreas.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div className="rounded-xl border border-white/10 bg-black/15 p-3"><p className="text-xs font-semibold">Rollback considerations</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-white/50">{latestPlan.simulation.rollbackConsiderations.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </div>
      <p className="text-xs text-white/45">{latestPlan.safeguards.join(" ")}</p>
    </section>}

    <section className="grid gap-5 xl:grid-cols-2">
      <div className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5"><h2 className="text-lg font-semibold">Integration readiness</h2><p className="mt-1 text-xs text-white/40">Connection state only. Credentials are never displayed here.</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{integrations.map((item) => <div key={item.provider_key} className="rounded-xl border border-white/5 bg-black/15 p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{item.display_name}</p><span className={"rounded-full px-2 py-1 text-[9px] uppercase " + (statusTone[item.connection_status] || statusTone.disabled)}>{item.connection_status.replaceAll("_", " ")}</span></div><p className="mt-2 text-[11px] text-white/40">{item.capability}</p>{item.last_error && <p className="mt-2 text-[10px] text-rose-200">{item.last_error}</p>}{isOwner && item.provider_key === "email" && <button type="button" disabled={busy} onClick={() => void checkEmailConnection()} className="mt-3 rounded-lg border border-emerald-200/20 px-3 py-1.5 text-[10px] font-semibold text-emerald-100 disabled:opacity-40">{busy ? "Checking…" : "Verify SMTP (no email sent)"}</button>}{isOwner && item.provider_key === "supabase" && <button type="button" disabled={busy} onClick={() => void checkSupabaseConnection()} className="mt-3 rounded-lg border border-emerald-200/20 px-3 py-1.5 text-[10px] font-semibold text-emerald-100 disabled:opacity-40">{busy ? "Checking…" : "Verify Supabase API"}</button>}{isOwner && item.provider_key === "github" && <button type="button" disabled={busy} onClick={() => void checkGitHubConnection()} className="mt-3 rounded-lg border border-emerald-200/20 px-3 py-1.5 text-[10px] font-semibold text-emerald-100 disabled:opacity-40">{busy ? "Checking…" : "Verify GitHub App permissions"}</button>}</div>)}</div></div>
      <div className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5"><h2 className="text-lg font-semibold">Recent system events</h2><p className="mt-1 text-xs text-white/40">Operational events and warnings recorded by Central AI.</p><div className="mt-4 space-y-3">{events.length ? events.map((item) => <div key={item.id} className="flex gap-3 border-b border-white/5 pb-3 last:border-0"><span className={"mt-1 h-2 w-2 shrink-0 rounded-full " + (item.severity === "critical" || item.severity === "error" ? "bg-rose-300" : item.severity === "warning" ? "bg-amber-200" : "bg-emerald-300")} /><div className="min-w-0"><p className="text-sm">{item.summary}</p><p className="mt-1 text-[10px] text-white/35">{item.event_type} · {new Date(item.created_at).toLocaleString()}</p></div></div>) : <p className="text-sm text-white/35">{loading ? "Loading events…" : "No system events recorded yet."}</p>}</div></div>
    </section>

    <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.2em] text-emerald-300/60">LIVE TELEMETRY</p><h2 className="mt-2 text-lg font-semibold">Control-plane health</h2><p className="mt-1 text-xs text-white/40">A successful database-backed heartbeat is recorded at most once every five minutes while Mission Control is open.</p></div><span className="rounded-full bg-emerald-300/10 px-3 py-1 text-[10px] text-emerald-200">DB HEALTH CHECK</span></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{healthChecks.length ? healthChecks.map((item) => <article key={item.component_key} className="rounded-xl border border-white/5 bg-black/15 p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{item.component_key.replaceAll("-", " ")}</p><span className={"rounded-full px-2 py-1 text-[9px] uppercase " + (statusTone[item.status] || statusTone.disabled)}>{item.status}</span></div><p className="mt-2 text-xs text-white/40">{item.latency_ms === null ? "Latency unavailable" : item.latency_ms + " ms"} · {new Date(item.checked_at).toLocaleString()}</p></article>) : <p className="text-sm text-white/35">{loading ? "Loading health telemetry…" : "No health checks recorded yet."}</p>}</div>
    </section>

    <section className="grid gap-5 xl:grid-cols-[minmax(300px,.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={saveKnowledge} className="space-y-3 rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5">
        <div><p className="text-[10px] font-bold tracking-[.2em] text-emerald-300/60">KNOWLEDGE VAULT</p><h2 className="mt-2 text-lg font-semibold">Capture verified business context</h2><p className="mt-1 text-xs text-white/40">New records start unverified. Owner verification requires a source reference.</p></div>
        {isOwner ? <>
          <input value={knowledgeDraft.title} onChange={(e) => setKnowledgeDraft({ ...knowledgeDraft, title: e.target.value })} required minLength={2} maxLength={180} placeholder="Knowledge title" className="w-full rounded-lg border border-white/10 bg-black/20 p-2.5 text-sm text-white" />
          <select value={knowledgeDraft.category} onChange={(e) => setKnowledgeDraft({ ...knowledgeDraft, category: e.target.value })} className="w-full rounded-lg border border-white/10 bg-[#14221a] p-2.5 text-sm"><option value="business">Business</option><option value="product">Product</option><option value="policy">Policy</option><option value="technical">Technical</option><option value="customer_support">Customer support</option><option value="compliance">Compliance</option><option value="decision">Decision</option></select>
          <textarea value={knowledgeDraft.content} onChange={(e) => setKnowledgeDraft({ ...knowledgeDraft, content: e.target.value })} required minLength={5} maxLength={20000} rows={4} placeholder="Record the exact fact, policy or decision. Keep assumptions separate." className="w-full rounded-lg border border-white/10 bg-black/20 p-2.5 text-sm text-white" />
          <input value={knowledgeDraft.sourceLabel} onChange={(e) => setKnowledgeDraft({ ...knowledgeDraft, sourceLabel: e.target.value })} maxLength={180} placeholder="Source name or document reference" className="w-full rounded-lg border border-white/10 bg-black/20 p-2.5 text-sm text-white" />
          <input value={knowledgeDraft.sourceUrl} onChange={(e) => setKnowledgeDraft({ ...knowledgeDraft, sourceUrl: e.target.value })} type="url" placeholder="https:// source URL (optional)" className="w-full rounded-lg border border-white/10 bg-black/20 p-2.5 text-sm text-white" />
          <button disabled={busy} className="w-full rounded-lg bg-emerald-300 px-4 py-2.5 text-sm font-bold text-[#07110c] disabled:opacity-40">{busy ? "Saving…" : "Save unverified knowledge"}</button>
        </> : <p className="text-xs text-white/45">Owner access is required to add or verify knowledge.</p>}
      </form>
      <div className="space-y-3 rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5"><h2 className="text-lg font-semibold">Knowledge records</h2><p className="text-xs text-white/40">Unverified records are not approved business facts.</p>{knowledge.length ? knowledge.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/15 p-3"><div><p className="text-sm font-medium">{item.title}</p><p className="mt-1 text-[10px] text-white/40">{item.category.replaceAll("_", " ")} · {item.source_label || item.source_url || "No source reference"}</p></div><div className="flex items-center gap-2"><span className={"rounded-full px-2 py-1 text-[9px] uppercase " + (item.verification_status === "verified" ? "bg-emerald-300/10 text-emerald-200" : "bg-amber-200/10 text-amber-100")}>{item.verification_status}</span>{isOwner && item.verification_status !== "verified" && (item.source_label || item.source_url) && <button disabled={busy} onClick={() => void verifyKnowledge(item.id)} className="rounded-lg border border-emerald-300/20 px-2 py-1 text-[10px] text-emerald-100 disabled:opacity-40">Verify</button>}</div></article>) : <p className="text-sm text-white/35">{loading ? "Loading knowledge…" : "No knowledge records yet."}</p>}</div>
    </section>

    <section className="rounded-2xl border border-emerald-100/10 bg-[#0b1713] p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Mission history</h2><span className="text-[10px] text-white/35">Refreshes every 15 seconds</span></div><div className="mt-4 space-y-2">{missions.length ? missions.map((mission) => <article key={mission.id} className="rounded-xl border border-white/5 bg-black/15 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{mission.title}</p><span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase text-white/55">{mission.status} · {mission.risk_level}</span></div><p className="mt-1 text-xs text-white/40">{mission.objective}</p>{mission.steps && mission.steps.length > 0 && <div className="mt-3 space-y-2">{mission.steps.map((step) => <div key={step.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-black/15 px-3 py-2"><div className="min-w-0"><p className="text-xs text-white/80">{step.step_order}. {step.title}</p><p className="mt-0.5 text-[10px] text-white/35">{step.agent_key} · {step.execution_mode} · {Array.isArray(step.evidence) ? step.evidence.length : 0} evidence items</p>{step.evidence?.map((evidence, index) => <p key={index} className="mt-1 text-[10px] text-emerald-100/60">{evidence.summary}</p>)}</div><div className="flex items-center gap-2"><span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase text-white/55">{step.status}</span>{isOwner && step.status === "blocked" && <button disabled={busy} onClick={() => void retryMissionStep(mission.id, step.id)} className="rounded-lg border border-amber-200/20 px-2 py-1 text-[10px] text-amber-100 disabled:opacity-40">Retry for approval</button>}</div></div>)}</div>}{Array.isArray(mission.missing_information) && mission.missing_information.length > 0 && <p className="mt-2 text-xs text-amber-100/70">Needs information: {mission.missing_information.join(" · ")}</p>}{isOwner && mission.status === "planned" && (!mission.missing_information || mission.missing_information.length === 0) && <div className="mt-3 flex flex-wrap items-center gap-2"><button disabled={busy} onClick={() => void queueMission(mission.id)} className="rounded-lg border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-xs font-semibold text-emerald-100 disabled:opacity-40">{busy ? "Queueing…" : "Queue safe steps for approval"}</button><a href="/admin/agents" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Review approvals ↗</a><span className="text-[10px] text-white/35">Queues draft-only tasks; each requires separate approval.</span></div>}{mission.status === "needs_approval" && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-xs text-amber-100/70">Waiting for owner approval</span><a href="/admin/agents" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Open approval inbox ↗</a></div>}</article>) : <p className="text-sm text-white/35">{loading ? "Loading missions…" : "No missions created yet."}</p>}</div></section>
  </main>;
}
