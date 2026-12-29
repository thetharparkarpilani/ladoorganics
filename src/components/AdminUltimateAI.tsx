"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";
import { AdminIcon } from "@/components/AdminIcons";
import AdminAILearningPanel from "@/components/AdminAILearningPanel";

type Step = {
  id: string;
  step_order: number;
  title: string;
  description: string;
  agent_key: string;
  status: string;
  risk_level: string;
  requires_owner_approval: boolean;
  execution_mode: string;
  evidence: Array<{ summary?: string; task_id?: string; run_id?: string; completed_at?: string }>;
};

type Mission = {
  id: string;
  title: string;
  objective: string;
  status: string;
  risk_level: string;
  plan?: {
    engine?: string;
    executor_run_id?: string | null;
    executor_provider?: string;
    warnings?: string[];
  };
  created_at: string;
  completed_at?: string | null;
  steps: Step[];
};

type ExecutorRun = {
  id: string;
  tool_name: string;
  provider?: string;
  status: string;
  output_json: {
    researchSummary?: string;
    blogDraft?: { id: string; slug: string; title: string; excerpt?: string; status: string } | null;
    socialDrafts?: Array<{ id: string; platform: string; format: string; title: string; caption: string; hashtags: string }>;
    communityDraft?: { content: string } | null;
    communityPostId?: string | null;
  };
  warnings_json?: string[];
  error_message?: string | null;
};

type Snapshot = {
  orders: { total: number; pending: number; revenue_inr: number };
  stock: { variants: number; out_of_stock: number; low_stock: number; total_units: number };
  erp: { cattle: number; milk_7d_litres: number | string; bilona_batches: number };
  content: { blogs_published: number; blogs_draft: number; social_drafts: number };
  pending_bookings: number;
  open_tickets: number;
  pending_community: number;
};

const ENGINES = [
  { id: "auto", label: "Auto (Smart 3-Tier)", desc: "Gemini → Local Gemma fallback" },
  { id: "local_gemma", label: "Local Gemma", desc: "Private · 0 cloud tokens" },
  { id: "hybrid", label: "Hybrid", desc: "Web search + Gemma draft" },
  { id: "cloud_gemini", label: "Gemini API", desc: "Fast cloud + search" },
] as const;

const STARTERS = [
  "Run a full daily business sweep across orders, low stock, ERP milk yield, stays, and support",
  "Research A2 Bilona ghee winter demand in India, write an SEO blog, and draft 3 social posts",
  "Check inventory velocity and build a replenishment & supplier purchase plan",
  "Write a warm Pilani heritage blog post and a matching community update",
  "Audit SEO across products and published blogs and propose top 5 ranking improvements",
  "Review revenue, refunds, expenses, and farm purchase ledger and summarize profit risks",
];

const statusStyle = (status: string) => {
  if (status === "completed" || status === "executed") return "border-emerald-400/30 bg-emerald-400/10 text-emerald-300";
  if (status === "in_progress" || status === "running") return "border-sky-400/30 bg-sky-400/10 text-sky-300";
  if (status === "queued" || status === "needs_approval" || status === "awaiting_approval") return "border-amber-400/30 bg-amber-400/10 text-amber-200";
  if (status === "blocked" || status === "failed") return "border-red-400/30 bg-red-400/10 text-red-300";
  return "border-white/10 bg-white/5 opacity-60";
};

export default function AdminUltimateAI() {
  const [goal, setGoal] = useState("");
  const [engine, setEngine] = useState<(typeof ENGINES)[number]["id"]>("local_gemma");
  const [allowModelUse, setAllowModelUse] = useState(false);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [runs, setRuns] = useState<ExecutorRun[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [gemmaStatus, setGemmaStatus] = useState<"online" | "busy" | "offline">("offline");
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const res = await fetch("/api/admin/ultimate-ai", {
        headers: { "x-admin-token": token },
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Unable to load Ultimate AI.");
      setIsOwner(Boolean(data?.isOwner));
      setGeminiConfigured(Boolean(data?.geminiConfigured));
      if (data?.localGemma?.status) setGemmaStatus(data.localGemma.status);
      if (data?.snapshot) setSnapshot(data.snapshot as Snapshot);
      setMissions(Array.isArray(data?.missions) ? data.missions : []);
      setRuns(Array.isArray(data?.runs) ? data.runs : []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load Ultimate AI.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActiveGoal = missions.some(
    (m) => m.status === "in_progress" || m.steps.some((s) => s.status === "queued" || s.status === "running")
  );

  useEffect(() => {
    if (!hasActiveGoal) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [hasActiveGoal, load]);

  const executeGoal = async (event?: FormEvent, preset?: string) => {
    event?.preventDefault();
    const text = (preset ?? goal).trim();
    if (text.length < 6 || busy) return;
    if (preset && !allowModelUse) {
      if (!goal.trim()) setGoal(text);
      setError("");
      setNotice("Starter loaded. No AI model/API call was made. Enable explicit AI permission above before launching content-generation work, or press Execute Goal for deterministic-only tasks.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Session expired.");
      const res = await fetch("/api/admin/ultimate-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "execute_goal", goal: text, engine, allowModelUse }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not launch goal.");
      setGoal("");
      setAllowModelUse(false);
      setNotice(data?.message || "Goal launched!");
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Goal failed to start.");
    } finally {
      setBusy(false);
    }
  };

  const cancelGoal = async (missionId: string) => {
    setActingId(missionId);
    try {
      const token = await getAdminClientToken();
      if (!token) return;
      await fetch("/api/admin/ultimate-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "cancel_goal", missionId }),
      });
      await load(true);
    } finally {
      setActingId("");
    }
  };

  const publishBlog = async (runId: string, blogId: string) => {
    setActingId(blogId);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Session expired.");
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_blog", runId, blogId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Publish failed.");
      setNotice(`Blog published live at ${data?.url || "/blog"}`);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    } finally {
      setActingId("");
    }
  };

  const publishCommunity = async (runId: string, content: string) => {
    setActingId(runId);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Session expired.");
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_community", runId, content }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Community post failed.");
      setNotice("Published live on /community!");
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Community post failed.");
    } finally {
      setActingId("");
    }
  };

  const runWorkerNow = async () => {
    setActingId("worker");
    try {
      const token = await getAdminClientToken();
      if (!token) return;
      const res = await fetch("/api/admin/ultimate-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "run_worker_now" }),
      });
      const data = await res.json().catch(() => null);
      setNotice(data?.message || "Worker kicked.");
      await load(true);
    } finally {
      setActingId("");
    }
  };

  const runsById = new Map(runs.map((r) => [r.id, r]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium opacity-60">Autonomous Goal Engine · 3-Tier Brain</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Ultimate AI</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--ide-line)] px-3 py-1.5 text-xs font-medium">
            <span className={`h-2 w-2 rounded-full ${gemmaStatus === "online" ? "bg-emerald-400" : gemmaStatus === "busy" ? "animate-pulse bg-amber-400" : "bg-slate-400"}`} />
            Gemma {gemmaStatus}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--ide-line)] px-3 py-1.5 text-xs font-medium">
            <span className={`h-2 w-2 rounded-full ${geminiConfigured ? "bg-emerald-400" : "bg-slate-400"}`} />
            Gemini {geminiConfigured ? "ready" : "off"}
          </span>
          {isOwner && (
            <button type="button" onClick={() => void runWorkerNow()} disabled={actingId === "worker"} className="admin-btn-secondary">
              {AdminIcon.play({ className: "h-3.5 w-3.5" })}
              <span>Kick Agents</span>
            </button>
          )}
          <button type="button" onClick={() => void load()} disabled={loading} className="admin-btn-secondary">
            {AdminIcon.refresh({ className: "h-3.5 w-3.5" })}
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {snapshot && (
        <section aria-label="Live business pulse" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Revenue", `₹${Number(snapshot.orders.revenue_inr || 0).toLocaleString("en-IN")}`],
            ["Open orders", snapshot.orders.pending],
            ["Low / OOS", `${snapshot.stock.low_stock} / ${snapshot.stock.out_of_stock}`],
            ["Cattle / Milk 7d", `${snapshot.erp.cattle} / ${snapshot.erp.milk_7d_litres}L`],
            ["Blogs live / draft", `${snapshot.content.blogs_published} / ${snapshot.content.blogs_draft}`],
            ["Social drafts", snapshot.content.social_drafts],
          ].map(([label, val]) => (
            <div key={String(label)} className="admin-card px-4 py-3">
              <p className="text-[11px] opacity-55">{label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{val}</p>
            </div>
          ))}
        </section>
      )}

      <section className="admin-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Give Ultimate AI a goal</h2>
            <p className="mt-0.5 text-xs opacity-65">
              It pulls live farm &amp; store data, deploys your 16 agents, researches, writes drafts, and tracks every step to completion.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="AI Engine">
            {ENGINES.map((e) => (
              <button
                key={e.id}
                type="button"
                title={e.desc}
                aria-pressed={engine === e.id}
                onClick={() => setEngine(e.id)}
                className={engine === e.id ? "admin-btn-primary" : "admin-btn-secondary"}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => void executeGoal(e)} className="mt-4 space-y-3">
          <label className="flex items-start gap-2 rounded-xl border border-amber-300/20 bg-amber-300/[.04] p-3 text-xs text-white/75">
            <input type="checkbox" checked={allowModelUse} onChange={(e) => setAllowModelUse(e.target.checked)} className="mt-0.5" />
            <span><strong className="text-amber-100">Explicit AI permission for this goal.</strong> Allow the selected engine to generate research, blog, social, or community drafts. If unchecked, only deterministic zero-token work runs; no model/API is called.</span>
          </label>
          <label htmlFor="ultimate-goal-input" className="sr-only">Describe your goal</label>
          <textarea
            id="ultimate-goal-input"
            rows={3}
            maxLength={4000}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Example: Research winter A2 Bilona ghee demand in India, audit our stock, write an SEO blog post, draft 3 Instagram & WhatsApp captions, and prepare a community update…"
            className="admin-input resize-y p-3.5 text-sm leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {STARTERS.slice(0, 4).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy || !isOwner}
                  onClick={() => void executeGoal(undefined, s)}
                  className="rounded-lg border border-[var(--ide-line)] px-2.5 py-1.5 text-[11px] opacity-75 transition hover:opacity-100 disabled:opacity-40"
                >
                  {s.slice(0, 44)}…
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={busy || !isOwner || goal.trim().length < 6}
              className="admin-btn-primary px-6 py-2.5 text-sm disabled:opacity-40"
            >
              {AdminIcon.sparkles({ className: "h-4 w-4" })}
              <span>{busy ? "Launching Goal…" : "Execute Goal"}</span>
            </button>
          </div>
          {!isOwner && <p className="text-xs opacity-60">Only the account owner can launch Ultimate AI goals.</p>}
        </form>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{notice}</p>}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold opacity-75">Active &amp; Completed Goals ({missions.length})</h2>
          {hasActiveGoal && <span className="text-xs text-sky-300">Auto-updating every 5s…</span>}
        </div>

        {missions.length === 0 && !loading && (
          <div className="admin-card p-10 text-center text-sm opacity-60">
            No goals launched yet. Enter any business goal above or click a quick starter to watch Ultimate AI execute it end to end.
          </div>
        )}

        {missions.map((mission) => {
          const totalSteps = mission.steps.length || 1;
          const doneSteps = mission.steps.filter((s) => s.status === "completed" || s.status === "skipped").length;
          const pct = Math.round((doneSteps / totalSteps) * 100);
          const linkedRun = mission.plan?.executor_run_id ? runsById.get(mission.plan.executor_run_id) : undefined;
          const out = linkedRun?.output_json || {};

          return (
            <article key={mission.id} className="admin-card space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${statusStyle(mission.status)}`}>
                      {mission.status.replaceAll("_", " ")}
                    </span>
                    <span className="text-xs opacity-50">
                      {new Date(mission.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    <span className="text-xs opacity-50">· {doneSteps}/{totalSteps} steps</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold">{mission.title}</h3>
                </div>
                {isOwner && (mission.status === "in_progress" || mission.status === "needs_approval") && (
                  <button
                    type="button"
                    disabled={actingId === mission.id}
                    onClick={() => void cancelGoal(mission.id)}
                    className="admin-btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
              </div>

              <ol className="space-y-2">
                {mission.steps.map((step) => (
                  <li key={step.id} className="rounded-lg border border-[var(--ide-line)] bg-black/15 px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {step.step_order}. {step.title}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${statusStyle(step.status)}`}>
                        {step.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    {step.evidence?.length > 0 && step.evidence[0]?.summary && (
                      <p className="mt-1.5 leading-relaxed opacity-75">{step.evidence[0].summary}</p>
                    )}
                  </li>
                ))}
              </ol>

              {linkedRun && (out.blogDraft || out.socialDrafts?.length || out.communityDraft) && (
                <div className="space-y-3 border-t border-[var(--ide-line)] pt-4">
                  <p className="text-xs font-semibold opacity-75">Generated Deliverables (Ready for 1-Click Publish)</p>

                  {out.blogDraft && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ide-line)] bg-black/15 p-3.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold">Blog: {out.blogDraft.title}</p>
                        <p className="mt-0.5 opacity-60">/blog/{out.blogDraft.slug} · {out.blogDraft.status}</p>
                      </div>
                      {out.blogDraft.status === "published" ? (
                        <Link href={`/blog/${out.blogDraft.slug}`} target="_blank" className="admin-btn-secondary">
                          View Live ↗
                        </Link>
                      ) : isOwner ? (
                        <button
                          type="button"
                          disabled={actingId === out.blogDraft.id}
                          onClick={() => void publishBlog(linkedRun.id, out.blogDraft!.id)}
                          className="admin-btn-primary"
                        >
                          Publish to /blog
                        </button>
                      ) : null}
                    </div>
                  )}

                  {Array.isArray(out.socialDrafts) && out.socialDrafts.length > 0 && (
                    <div className="grid gap-2 md:grid-cols-3">
                      {out.socialDrafts.map((s) => (
                        <div key={s.id} className="rounded-xl border border-[var(--ide-line)] bg-black/15 p-3 text-xs">
                          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">{s.platform} · {s.format}</p>
                          <p className="mt-1 font-medium">{s.title}</p>
                          <p className="mt-1 line-clamp-3 opacity-70">{s.caption}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {out.communityDraft && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ide-line)] bg-black/15 p-3.5 text-xs">
                      <p className="min-w-0 flex-1 line-clamp-2 opacity-80">{out.communityDraft.content}</p>
                      {out.communityPostId ? (
                        <Link href="/community" target="_blank" className="admin-btn-secondary">View /community ↗</Link>
                      ) : isOwner ? (
                        <button
                          type="button"
                          disabled={actingId === linkedRun.id}
                          onClick={() => void publishCommunity(linkedRun.id, out.communityDraft!.content)}
                          className="admin-btn-primary"
                        >
                          Publish to /community
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              )}

              {Array.isArray(mission.plan?.warnings) && mission.plan.warnings.length > 0 && (
                <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                  {mission.plan.warnings.join(" · ")}
                </p>
              )}
            </article>
          );
        })}
      </section>

      <AdminAILearningPanel defaultTab="upgrades" isOwner={isOwner} />
    </div>
  );
}
