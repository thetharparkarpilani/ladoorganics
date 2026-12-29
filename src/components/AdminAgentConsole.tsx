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

type Dashboard = {
  agents: Agent[];
  tasks: Task[];
  approvals: Approval[];
  activity: Activity[];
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
  const [tab, setTab] = useState<"roster" | "tasks" | "activity">("roster");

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
              <button type="button" disabled={Boolean(busy) || !data.runtime.schedulerConfigured} onClick={() => void act("run_daily_checks")} className="admin-btn-secondary disabled:opacity-45">Queue daily checks &amp; draft approvals</button>
            </>
          )}
          {data?.permissions.isOwner && (
            <button
              type="button"
              disabled={Boolean(busy) || !data.runtime.executionEnabled}
              onClick={() => void act("run_all_now")}
              className="admin-btn-primary disabled:opacity-45"
            >
              {AdminIcon.play({ className: "h-3.5 w-3.5" })}
              <span>{busy === "run_all_now" ? "Launching…" : "Run All 16 Now"}</span>
            </button>
          )}
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm text-red-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">{notice}</div>}

      {data && (
        <>
          <section className="admin-card flex flex-wrap items-center justify-between gap-3 p-4" aria-live="polite">
            <div>
              <p className="text-xs font-semibold">Local AI worker</p>
              <p className="mt-1 text-sm">{data.localAiWorker ? data.localAiWorker.model_name + " · " + data.localAiWorker.status : "Not registered"}</p>
              <p className="mt-1 text-[11px] opacity-55">{data.localAiWorker?.last_heartbeat_at ? "Last heartbeat " + dateLabel(data.localAiWorker.last_heartbeat_at) : "No worker heartbeat available"}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold">{data.localAiWorker?.online ? "Online" : "Offline"}</p>
              <p className="text-xs opacity-60">{data.localAiWorker?.queued_jobs ?? 0} model jobs waiting</p>
            </div>
          </section>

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
            <p className="sr-only">Scheduled read-only checks use zero AI tokens. Blog and community drafts require separate owner approval before Local Gemma runs.</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Assign a task</h2>
                <p className="text-xs opacity-60">Read, audit, ERP recap, and deterministic draft tasks use zero AI tokens. Local Gemma is off by default and requires separate owner approval.</p>
              </div>
              {data.permissions.isOwner && (
                <label className="flex items-center gap-2 text-xs opacity-85">
                  <input type="checkbox" checked={useLocalGemma} onChange={(e) => setUseLocalGemma(e.target.checked)} />
                  <span>Request Local Gemma enrichment (approval required; local worker required)</span>
                </label>
              )}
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
                    {agents.map((ag) => (
                      <article key={ag.agent_key} className="admin-card flex flex-col justify-between p-4">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="truncate text-sm font-semibold">{ag.name}</h4>
                              <p className="mt-0.5 text-[11px] opacity-50">{ag.domain}</p>
                            </div>
                            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${ag.enabled ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-white/10 opacity-55"}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${ag.enabled ? "bg-emerald-400" : "bg-white/40"}`} />
                              {ag.enabled ? "Active" : "Paused"}
                            </span>
                          </div>
                          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed opacity-70">{ag.description}</p>
                        </div>
                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--ide-line)] pt-3 text-[11px]">
                          <span className="tabular-nums opacity-55">
                            {ag.last_heartbeat_at ? `Last run ${dateLabel(ag.last_heartbeat_at)}` : "Ready"}
                          </span>
                          {data.permissions.isOwner && (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => void act(ag.enabled ? "pause_agent" : "enable_agent", ag.agent_key)}
                              aria-label={ag.enabled ? "Pause agent" : "Enable agent"}
                              className="font-semibold opacity-75 transition hover:opacity-100"
                            >
                              {ag.enabled ? "Pause" : "Enable"}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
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
    </div>
  );
}
