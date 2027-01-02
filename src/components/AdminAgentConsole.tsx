"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { getAdminClientToken } from "@/lib/admin-client";
import { AdminIcon } from "@/components/AdminIcons";

type Agent = {
  agent_key: string;
  name: string;
  description: string;
  agent_type: string;
  domain: string;
  risk_level: string;
  enabled: boolean;
  runtime_ready: boolean;
  last_heartbeat_at: string | null;
};

type Task = {
  id: string;
  title: string;
  instruction: string;
  status: string;
  assigned_agent_key: string;
  created_at: string;
  requires_approval: boolean;
  result?: {
    summary?: string;
    analysis?: string;
    draft?: string;
    recommendations?: string[];
    missing_information?: string[];
    delegated_tasks?: Array<{ id: string; agent_key: string; title: string }>;
    execution_mode?: string;
    external_actions_taken?: boolean;
    ai_provider_called?: boolean;
    ai_provider?: string;
    ai_model?: string;
  } | null;
  last_error?: string | null;
};

type Approval = {
  id: string;
  task_id: string;
  requested_action: string;
  risk_level: string;
  status: string;
  requested_by: string;
  created_at: string;
  title: string;
  instruction: string;
  assigned_agent_key: string;
};

type Activity = {
  id: number;
  agent_key: string | null;
  event_type: string;
  summary: string;
  actor: string;
  created_at: string;
};

type LatestRun = {
  id: string;
  assigned_agent_key: string;
  title: string;
  instruction?: string;
  status: string;
  result?: Task["result"];
  last_error?: string | null;
  completed_at?: string | null;
  created_at: string;
};

type Dashboard = {
  agents: Agent[];
  tasks: Task[];
  approvals: Approval[];
  activity: Activity[];
  latestRunsByAgent?: Record<string, LatestRun>;
  runStatsByAgent?: Record<string, { completed: number; failed: number; open: number }>;
  skillCountByAgent?: Record<string, number>;
  summary: { total: number; enabled: number; runtimeReady: number; pendingApprovals: number; queuedTasks: number };
  runtime: { schedulerConfigured: boolean; executionEnabled: boolean; note: string };
  localAiWorker: { worker_id: string; model_name: string; status: string; last_heartbeat_at: string | null; online: boolean; queued_jobs: number } | null;
  permissions: { isOwner: boolean };
};

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const DOMAIN_ORDER: Record<string, string> = {
  orchestration: "Command",
  commerce: "Commerce & Ops",
  operations: "Commerce & Ops",
  fulfilment: "Commerce & Ops",
  procurement: "Commerce & Ops",
  "customer-care": "Customers",
  sales: "Growth & Brand",
  growth: "Growth & Brand",
  catalogue: "Growth & Brand",
  finance: "Finance & Compliance",
  quality: "Finance & Compliance",
  engineering: "Finance & Compliance",
};

const providerLabel = (provider?: string, model?: string) => {
  if (!provider || provider === "none" || provider === "self_mind") return "Self-Mind (deterministic)";
  if (provider === "local_gemma") return `Local Gemma (${model || "gemma4:e4b"})`;
  if (provider === "gemini") return `Google Gemini (${model || "model not recorded"})`;
  return `${provider} (${model || "model not recorded"})`;
};

const statusBadge = (status: string) => {
  if (status === "completed") return "bg-emerald-400/15 text-emerald-300 border-emerald-400/30";
  if (status === "running") return "bg-sky-400/15 text-sky-300 border-sky-400/30";
  if (status === "queued" || status === "needs_approval") return "bg-amber-400/15 text-amber-200 border-amber-400/30";
  if (status === "failed") return "bg-red-400/15 text-red-300 border-red-400/30";
  return "bg-white/5 opacity-60 border-white/10";
};

export default function AdminAgentConsole() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [title, setTitle] = useState("");
  const [instruction, setInstruction] = useState("");
  const [agentKey, setAgentKey] = useState("central-manager");
  const [useLocalGemma, setUseLocalGemma] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tab, setTab] = useState<"roster" | "outputs" | "tasks" | "activity">("roster");
  const [outputSearch, setOutputSearch] = useState("");
  const [selectedAgentKey, setSelectedAgentKey] = useState<string | null>(null);

  const request = useCallback(async (method: "GET" | "POST", body?: Record<string, string | boolean>) => {
    const token = await getAdminClientToken();
    if (!token) throw new Error("Your admin session has expired. Sign in again.");
    const response = await fetch("/api/admin/agents", {
      method,
      headers: { "Content-Type": "application/json", "x-admin-token": token },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Agent console request failed.");
    return payload;
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      setData((await request("GET")) as Dashboard);
      setLastUpdated(new Date());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load agent console.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void refresh();
    const tick = () => { if (document.visibilityState === "visible") void refresh(true); };
    const timer = window.setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", tick); };
  }, [refresh]);

  useEffect(() => {
    if (!selectedAgentKey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedAgentKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedAgentKey]);

  const act = async (action: string, key = "") => {
    setBusy(key || action);
    setError("");
    setNotice("");
    try {
      const result = await request("POST", { action, ...(key ? { agentKey: key } : {}) });
      setNotice(result.message || "Updated.");
      await refresh(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy("");
    }
  };

  const review = async (approvalId: string, decision: "approve" | "reject") => {
    setBusy(approvalId);
    setError("");
    setNotice("");
    try {
      const result = await request("POST", { action: "review_task", approvalId, decision });
      setNotice(result.message || (decision === "approve" ? "Approved and dispatched." : "Rejected."));
      await refresh(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approval failed.");
    } finally {
      setBusy("");
    }
  };

  const createTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy("task");
    setError("");
    setNotice("");
    try {
      const result = await request("POST", { action: "create_task", agentKey, title, instruction, useLocalGemma });
      setNotice(result.message);
      setTitle("");
      setInstruction("");
      setTab("tasks");
      await refresh(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not run task.");
    } finally {
      setBusy("");
    }
  };

  const groupedAgents = useMemo(() => {
    const groups = new Map<string, Agent[]>();
    for (const ag of data?.agents || []) {
      const groupName = DOMAIN_ORDER[ag.domain] || "Specialists";
      const list = groups.get(groupName) || [];
      list.push(ag);
      groups.set(groupName, list);
    }
    return [...groups.entries()];
  }, [data?.agents]);

  const filteredOutputAgents = useMemo(() => {
    const q = outputSearch.trim().toLowerCase();
    return (data?.agents || []).filter((ag) => {
      if (!q) return true;
      const latest = data?.latestRunsByAgent?.[ag.agent_key];
      const hay = `${ag.name} ${ag.agent_key} ${ag.domain} ${latest?.result?.summary || ""} ${latest?.last_error || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data?.agents, data?.latestRunsByAgent, outputSearch]);

  const activeCount = data?.summary.enabled ?? 0;

  const selectedAgent = selectedAgentKey
    ? data?.agents.find((ag) => ag.agent_key === selectedAgentKey) || null
    : null;
  const selectedRun = selectedAgentKey
    ? data?.latestRunsByAgent?.[selectedAgentKey] || null
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium opacity-60">Autonomous Operations Team</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Agents</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs tabular-nums opacity-50">
            {lastUpdated ? "Synced " + lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : ""}
          </span>
          <button type="button" onClick={() => void refresh()} disabled={loading} className="admin-btn-secondary">
            {AdminIcon.refresh({ className: "h-3.5 w-3.5" })}
            <span>Refresh</span>
          </button>
          {data?.permissions.isOwner && (
            <>
              <button type="button" disabled={Boolean(busy) || !data.runtime.executionEnabled} onClick={() => void act("verify_draft_runtime")} className="admin-btn-secondary disabled:opacity-45">Verify code-first runtime</button>
              <button type="button" disabled={Boolean(busy) || !data.runtime.schedulerConfigured} onClick={() => void act("run_daily_checks")} className="admin-btn-secondary disabled:opacity-45">Run daily skills &amp; SEO drafts</button>
            </>
          )}
          {data?.permissions.isOwner && (
            <button
              type="button"
              disabled={Boolean(busy) || !data.runtime.executionEnabled || activeCount === 0}
              onClick={() => void act("run_all_now")}
              className="admin-btn-primary disabled:opacity-45"
            >
              {AdminIcon.play({ className: "h-3.5 w-3.5" })}
              <span>{busy === "run_all_now" ? "Launching…" : activeCount > 0 ? `Run All ${activeCount} Now` : "Enable agents to run"}</span>
            </button>
          )}
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm text-red-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">{notice}</div>}

      {data && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ["Total agents", data.summary.total],
              ["Active", data.summary.enabled],
              ["Ready", data.summary.runtimeReady],
              ["Queued", data.summary.queuedTasks],
              ["Needs sign-off", data.summary.pendingApprovals],
            ].map(([label, val]) => (
              <div key={String(label)} className="admin-card p-4">
                <p className="text-xs opacity-60">{label}</p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums">{val}</p>
              </div>
            ))}
          </section>

          <section aria-labelledby="agent-approval-inbox" className="admin-card border-amber-400/35 p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="agent-approval-inbox" className="text-base font-semibold">Approval inbox ({data.approvals.length})</h2>
                <p className="text-xs opacity-65">Review task execution and AI-model permissions separately. High-risk actions remain blocked until approved.</p>
              </div>
            </div>
            {data.approvals.length > 0 ? (
              <div className="mt-4 divide-y divide-[var(--ide-line)]">
                {data.approvals.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-xs opacity-60">{item.assigned_agent_key} · {item.requested_action === "use_ai_tokens" ? "AI model permission" : "Task execution"} · {item.risk_level} risk · {dateLabel(item.created_at)}</p>
                      <p className="mt-1.5 line-clamp-2 text-xs opacity-75">{item.instruction}</p>
                    </div>
                    {data.permissions.isOwner && (
                      <div className="flex shrink-0 gap-2">
                        <button disabled={Boolean(busy)} onClick={() => void review(item.id, "approve")} className="admin-btn-primary">{item.requested_action === "use_ai_tokens" ? "Approve AI use" : "Approve & Run"}</button>
                        <button disabled={Boolean(busy)} onClick={() => void review(item.id, "reject")} className="admin-btn-secondary">Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-lg border border-[var(--ide-line)] p-4 text-sm opacity-65">No pending approvals.</p>
            )}
          </section>

          <form onSubmit={createTask} className="admin-card space-y-3 p-5">
            <p className="sr-only">Scheduled read-only checks run automatically with zero AI tokens; publishing always requires owner approval.</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Assign a task</h2>
                <p className="text-xs opacity-60">Read, audit, ERP recap, and deterministic draft tasks run automatically with zero AI tokens.</p>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
              <select aria-label="Select agent" value={agentKey} onChange={(e) => setAgentKey(e.target.value)} className="admin-input">
                {data.agents.map((a) => <option key={a.agent_key} value={a.agent_key}>{a.name}</option>)}
              </select>
              <input
                aria-label="Task title"
                required
                minLength={3}
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Check low-stock items and 7-day Bilona milk yield"
                className="admin-input"
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                aria-label="Task instructions"
                required
                minLength={5}
                maxLength={5000}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Describe what you want checked, summarized, or drafted…"
                className="admin-input flex-1"
              />
              <button type="submit" aria-label="Run task or queue task for review" disabled={busy === "task"} className="admin-btn-primary shrink-0 px-5">
                {AdminIcon.play({ className: "h-3.5 w-3.5" })}
                <span>{busy === "task" ? "Running…" : "Run Task"}</span>
                <span className="sr-only">Queue task for review when approval is required</span>
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ide-line)] pb-3" role="tablist">
            {([
              ["roster", `Agents (${data.agents.length})`],
              ["outputs", `All Outputs (${Object.keys(data.latestRunsByAgent || {}).length}/${data.agents.length})`],
              ["tasks", `Recent Runs (${data.tasks.length})`],
              ["activity", `Audit Log (${data.activity.length})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={tab === id ? "admin-btn-primary" : "admin-btn-secondary"}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "roster" && (
            <div className="space-y-6">
              {groupedAgents.map(([groupName, agents]) => (
                <section key={groupName}>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-55">{groupName}</h3>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {agents.map((ag) => {
                      const latest = data.latestRunsByAgent?.[ag.agent_key] || null;
                      const stats = data.runStatsByAgent?.[ag.agent_key] || { completed: 0, failed: 0, open: 0 };
                      const skills = data.skillCountByAgent?.[ag.agent_key] || 0;
                      const isRunningThis = busy === ag.agent_key || busy === `run:${ag.agent_key}`;
                      return (
                        <article key={ag.agent_key} className="admin-card flex flex-col justify-between p-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="truncate text-sm font-semibold">{ag.name}</h4>
                                <p className="mt-0.5 text-[11px] opacity-50">{ag.domain} · {stats.completed} done{stats.failed ? ` · ${stats.failed} failed` : ""}{skills ? ` · ${skills} skill${skills === 1 ? "" : "s"}` : ""}</p>
                              </div>
                              <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${ag.enabled ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-white/10 opacity-55"}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${ag.enabled ? "bg-emerald-400" : "bg-white/40"}`} />
                                {ag.enabled ? "Active" : "Paused"}
                              </span>
                            </div>
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed opacity-65">{ag.description}</p>
                            <div className="mt-3 rounded-lg border border-[var(--ide-line)] bg-black/20 p-2.5 text-[11px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold uppercase tracking-wider opacity-60">Latest output</span>
                                {latest && (
                                  <span className={`rounded-full border px-1.5 py-0.5 text-[10px] capitalize ${statusBadge(latest.status)}`}>
                                    {latest.status.replaceAll("_", " ")}
                                  </span>
                                )}
                              </div>
                              {latest?.result?.summary ? (
                                <p className="mt-1.5 line-clamp-2 leading-relaxed opacity-90">{latest.result.summary}</p>
                              ) : latest?.last_error ? (
                                <p className="mt-1.5 line-clamp-2 text-red-300">{latest.last_error}</p>
                              ) : (
                                <p className="mt-1.5 opacity-50">No completed run yet — click Run Now to generate a live report.</p>
                              )}
                            </div>
                          </div>
                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ide-line)] pt-3 text-[11px]">
                            <span className="tabular-nums opacity-55">
                              {ag.last_heartbeat_at ? `Last run ${dateLabel(ag.last_heartbeat_at)}` : "Not run yet"}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedAgentKey(ag.agent_key)}
                                className="rounded-md border border-[var(--ide-line)] px-2 py-1 font-medium opacity-85 transition hover:border-emerald-400/50 hover:opacity-100"
                              >
                                View Output
                              </button>
                              {data.permissions.isOwner && ag.enabled && ag.runtime_ready && (
                                <button
                                  type="button"
                                  disabled={Boolean(busy)}
                                  onClick={() => void act("run_agent_now", ag.agent_key)}
                                  className="rounded-md bg-emerald-500/20 px-2 py-1 font-semibold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-45"
                                >
                                  {isRunningThis ? "Running…" : "Run Now"}
                                </button>
                              )}
                              {data.permissions.isOwner && (
                                <button
                                  type="button"
                                  disabled={Boolean(busy)}
                                  onClick={() => void act(ag.enabled ? "pause_agent" : "enable_agent", ag.agent_key)}
                                  aria-label={ag.enabled ? "Pause agent" : "Enable agent"}
                                  className="font-semibold opacity-70 transition hover:opacity-100"
                                >
                                  {ag.enabled ? "Pause" : "Enable"}
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {tab === "outputs" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs opacity-65">Showing the latest verified output from every registered agent ({filteredOutputAgents.length} of {data.agents.length}).</p>
                <input
                  type="search"
                  aria-label="Filter agent outputs"
                  value={outputSearch}
                  onChange={(e) => setOutputSearch(e.target.value)}
                  placeholder="Search agent name, domain, or output…"
                  className="admin-input w-full sm:w-72"
                />
              </div>
              <div className="overflow-x-auto admin-card">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-[var(--ide-line)] bg-black/20 text-[11px] uppercase tracking-wider opacity-65">
                    <tr>
                      <th className="px-4 py-3">Agent</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Latest Output Summary</th>
                      <th className="px-4 py-3">Last Run</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ide-line)]">
                    {filteredOutputAgents.map((ag) => {
                      const latest = data.latestRunsByAgent?.[ag.agent_key] || null;
                      return (
                        <tr key={ag.agent_key} className="align-top hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <p className="font-semibold">{ag.name}</p>
                            <p className="mt-0.5 text-[11px] opacity-50">{ag.domain}</p>
                          </td>
                          <td className="px-4 py-3">
                            {latest ? (
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] capitalize ${statusBadge(latest.status)}`}>
                                {latest.status.replaceAll("_", " ")}
                              </span>
                            ) : (
                              <span className="opacity-45">Never run</span>
                            )}
                          </td>
                          <td className="max-w-md px-4 py-3">
                            <p className="line-clamp-2 leading-relaxed opacity-90">
                              {latest?.result?.summary || latest?.last_error || "No report recorded yet."}
                            </p>
                          </td>
                          <td className="px-4 py-3 tabular-nums opacity-60">
                            {latest?.completed_at ? dateLabel(latest.completed_at) : ag.last_heartbeat_at ? dateLabel(ag.last_heartbeat_at) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedAgentKey(ag.agent_key)}
                                className="rounded-md border border-[var(--ide-line)] px-2.5 py-1 font-medium hover:border-emerald-400/50"
                              >
                                Full Output
                              </button>
                              {data.permissions.isOwner && ag.enabled && ag.runtime_ready && (
                                <button
                                  type="button"
                                  disabled={Boolean(busy)}
                                  onClick={() => void act("run_agent_now", ag.agent_key)}
                                  className="rounded-md bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-45"
                                >
                                  {busy === ag.agent_key ? "Running…" : "Run"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "tasks" && (
            <div className="space-y-3">
              {data.tasks.map((task) => (
                <article key={task.id} className="admin-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold">{task.title}</h3>
                      <p className="mt-0.5 text-xs opacity-55">{task.assigned_agent_key} · {dateLabel(task.created_at)}</p>
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer font-medium opacity-65 hover:opacity-100">View original instruction</summary>
                        <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed opacity-75">{task.instruction}</p>
                      </details>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${statusBadge(task.status)}`}>
                      {task.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  {task.result && (
                    <div className="mt-3 space-y-2 rounded-lg border border-[var(--ide-line)] bg-black/15 p-3 text-xs">
                      {task.result.summary && <p className="font-medium">{task.result.summary}</p>}
                      {task.result.analysis && (
                        <details>
                          <summary className="cursor-pointer opacity-70 hover:opacity-100">View Evidence &amp; analysis</summary>
                          <p className="mt-2 whitespace-pre-wrap leading-relaxed opacity-80">{task.result.analysis}</p>
                        </details>
                      )}
                      {Boolean(task.result.recommendations?.length) && (
                        <div>
                          <p className="mb-1 font-semibold">Recommendations</p>
                          <ul className="list-disc space-y-1 pl-4 opacity-80">
                            {task.result.recommendations?.map((r) => <li key={r}>{r}</li>)}
                          </ul>
                        </div>
                      )}
                      {task.result.draft && <p className="whitespace-pre-wrap opacity-85">{task.result.draft}</p>}
                      <p className="pt-1 text-[11px] opacity-50">
                        AI provider: {providerLabel(task.result.ai_provider, task.result.ai_model)} · External actions: {task.result.external_actions_taken ? "yes" : "none"}
                      </p>
                    </div>
                  )}
                  {task.last_error && <p className="mt-2 text-xs text-red-300">{task.last_error}</p>}
                </article>
              ))}
              {!data.tasks.length && <p className="admin-card p-6 text-center text-sm opacity-55">No task runs recorded yet.</p>}
            </div>
          )}

          {tab === "activity" && (
            <div className="admin-card divide-y divide-[var(--ide-line)]">
              {data.activity.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="opacity-90">{item.summary}</p>
                    <p className="mt-0.5 opacity-50">{item.agent_key || "central"} · {item.actor}</p>
                  </div>
                  <span className="tabular-nums opacity-45">{dateLabel(item.created_at)}</span>
                </div>
              ))}
              {!data.activity.length && <p className="p-6 text-center text-sm opacity-55">No activity recorded yet.</p>}
            </div>
          )}
        </>
      )}

      {loading && !data && <div className="admin-card p-8 text-center text-sm opacity-60">Loading agents…</div>}

      {selectedAgent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedAgent.name} latest output`}
          className="fixed inset-0 z-50 flex justify-end bg-black/65"
          onClick={() => setSelectedAgentKey(null)}
        >
          <div
            className="h-full w-full max-w-2xl overflow-y-auto border-l border-[var(--ide-line)] bg-[#0f1c16] p-6 text-[#f5efe2] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--ide-line)] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider opacity-60">{selectedAgent.domain} · {selectedAgent.agent_key}</p>
                <h2 className="mt-1 text-xl font-semibold">{selectedAgent.name}</h2>
                <p className="mt-1 text-xs opacity-70">{selectedAgent.description}</p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedAgentKey(null)}
                className="admin-btn-secondary shrink-0"
              >
                Close
              </button>
            </div>
            <div className="mt-5 space-y-5 text-xs">
              {selectedRun ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${statusBadge(selectedRun.status)}`}>
                      {selectedRun.status.replaceAll("_", " ")}
                    </span>
                    <span className="tabular-nums opacity-60">
                      {dateLabel(selectedRun.completed_at || selectedRun.created_at)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[var(--ide-line)] bg-black/25 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">Summary</p>
                    <p className="mt-2 text-sm leading-relaxed">
                      {selectedRun.result?.summary || selectedRun.last_error || "No summary recorded."}
                    </p>
                  </div>
                  {selectedRun.result?.analysis && (
                    <div className="rounded-xl border border-[var(--ide-line)] bg-black/25 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">Evidence &amp; analysis</p>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans leading-relaxed opacity-90">{selectedRun.result.analysis}</pre>
                    </div>
                  )}
                  {Boolean(selectedRun.result?.recommendations?.length) && (
                    <div className="rounded-xl border border-[var(--ide-line)] bg-black/25 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">Recommendations</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed opacity-90">
                        {selectedRun.result?.recommendations?.map((rec, idx) => <li key={`${idx}-${rec}`}>{rec}</li>)}
                      </ul>
                    </div>
                  )}
                  {selectedRun.result?.draft && (
                    <div className="rounded-xl border border-[var(--ide-line)] bg-black/25 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">Draft / Report</p>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans leading-relaxed opacity-90">{selectedRun.result.draft}</pre>
                    </div>
                  )}
                  {Boolean(selectedRun.result?.missing_information?.length) && (
                    <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">Missing information</p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-100/90">
                        {selectedRun.result?.missing_information?.map((m, idx) => <li key={`${idx}-${m}`}>{m}</li>)}
                      </ul>
                    </div>
                  )}
                  <p className="text-[11px] opacity-55">
                    AI provider: {providerLabel(selectedRun.result?.ai_provider, selectedRun.result?.ai_model)} · External actions: {selectedRun.result?.external_actions_taken ? "yes" : "none"}
                  </p>
                </>
              ) : (
                <div className="rounded-xl border border-[var(--ide-line)] bg-black/25 p-6 text-center opacity-70">
                  No run output recorded for this agent yet.
                </div>
              )}
              {data?.permissions.isOwner && selectedAgent.enabled && selectedAgent.runtime_ready && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => void act("run_agent_now", selectedAgent.agent_key)}
                    className="admin-btn-primary w-full justify-center"
                  >
                    {AdminIcon.play({ className: "h-3.5 w-3.5" })}
                    <span>{busy === selectedAgent.agent_key ? "Running…" : `Run ${selectedAgent.name} Now`}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
