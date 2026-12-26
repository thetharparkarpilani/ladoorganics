"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";

type Citation = { title: string; url: string };
type BlogDraft = { id: string; slug: string; title: string; excerpt?: string; status: string };
type SocialDraft = { id: string; platform: string; format: string; title: string; caption: string; hashtags: string; media_brief: string; status: string };
type ToolRun = {
  id: string;
  tool_name: string;
  provider?: string;
  tier: string;
  status: string;
  prompt: string;
  output_json: {
    intent?: string;
    researchSummary?: string;
    blogDraft?: BlogDraft | null;
    socialDrafts?: SocialDraft[];
    communityDraft?: { content: string } | null;
    communityPostId?: string | null;
    provider?: string;
    model?: string;
  };
  citations_json: Citation[];
  warnings_json: string[];
  tokens_used: number;
  error_message?: string | null;
  created_at: string;
};

type LocalWorkerStatus = {
  status: "online" | "busy" | "offline";
  modelName: string;
  lastHeartbeatAt: string | null;
  activeJobMode?: string | null;
};

type UsageInfo = { used: number; cap: number; remaining: number };

const ENGINES = [
  { id: "cloud_gemini", label: "Cloud Gemini" },
  { id: "local_gemma", label: "Local Gemma (Offline)" },
  { id: "hybrid", label: "Hybrid (Search + Gemma)" },
] as const;

const MODES = [
  { id: "auto", label: "Auto-Detect" },
  { id: "web_research", label: "Web Research" },
  { id: "blog_post", label: "SEO Blog" },
  { id: "social_pack", label: "Social Pack" },
  { id: "community_post", label: "Community Post" },
  { id: "mixed_campaign", label: "Full Campaign" },
] as const;

const STARTERS = [
  "Research A2 Bilona ghee winter benefits & demand in India and write an SEO blog",
  "Create a 3-post Instagram & WhatsApp campaign for zero-charcoal Tharparkar Dhoop",
  "Write a warm official post on the Community page asking members about winter ghee recipes",
  "Research Pilani rural heritage eco-stays and draft a full campaign (blog + social + community)",
];

const isSafeUrl = (raw: string) => {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

export default function AdminAIExecutorPanel() {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<string>("auto");
  const [engine, setEngine] = useState<(typeof ENGINES)[number]["id"]>("local_gemma");
  const [localWorker, setLocalWorker] = useState<LocalWorkerStatus>({
    status: "offline",
    modelName: "gemma4:e4b",
    lastHeartbeatAt: null,
  });
  const [localQueuedCount, setLocalQueuedCount] = useState(0);
  const [runs, setRuns] = useState<ToolRun[]>([]);
  const [usage, setUsage] = useState<UsageInfo>({ used: 0, cap: 100000, remaining: 100000 });
  const [geminiConfigured, setGeminiConfigured] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [communityEdits, setCommunityEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const [res, localRes] = await Promise.all([
        fetch("/api/admin/ai/execute", {
          headers: { "x-admin-token": token },
          cache: "no-store",
        }),
        fetch("/api/admin/ai/local", {
          headers: { "x-admin-token": token },
          cache: "no-store",
        }).catch(() => null),
      ]);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Unable to load executor.");
      setGeminiConfigured(Boolean(data?.geminiConfigured));
      setMigrationPending(Boolean(data?.migrationPending));
      setIsOwner(Boolean(data?.isOwner));
      if (data?.usage) setUsage(data.usage);
      setRuns(Array.isArray(data?.runs) ? data.runs : []);
      if (localRes && localRes.ok) {
        const localData = await localRes.json().catch(() => null);
        if (localData?.worker) {
          setLocalWorker({
            status: localData.worker.status || "offline",
            modelName: localData.worker.modelName || "gemma4:e4b",
            lastHeartbeatAt: localData.worker.lastHeartbeatAt || null,
            activeJobMode: localData.worker.activeJobMode || null,
          });
        }
        setLocalQueuedCount(Number(localData?.counts?.queued || 0));
      }
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load executor.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActiveLocalJob = runs.some((r) => r.status === "queued" || r.status === "running");
  useEffect(() => {
    if (!hasActiveLocalJob) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [hasActiveLocalJob, load]);

  const runTask = async (event?: FormEvent, preset?: string, engineOverride?: (typeof ENGINES)[number]["id"]) => {
    event?.preventDefault();
    const text = (preset ?? prompt).trim();
    if (text.length < 6 || busy) return;
    const chosenEngine = engineOverride ?? engine;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired.");
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({
          action: "run_task",
          prompt: text,
          mode: mode === "auto" ? undefined : mode,
          engine: chosenEngine,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Executor request failed.");
      setPrompt("");
      setNotice(
        data?.queued
          ? localWorker.status === "offline"
            ? "Queued for Local Gemma! Ask your assistant to start Gemma whenever you're ready."
            : "Queued for Local Gemma! Your laptop worker is processing it now (auto-refreshing every 5s)."
          : "Task completed! Review the generated research & drafts below before publishing live."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Executor failed.");
    } finally {
      setBusy(false);
    }
  };

  const cancelLocalJob = async (runId: string) => {
    setActingId(runId);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Session expired.");
      const res = await fetch("/api/admin/ai/local", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "cancel_job", runId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not cancel queued job.");
      setNotice("Queued Local Gemma job cancelled.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancel failed.");
    } finally {
      setActingId("");
    }
  };

  const runWithGeminiInstead = async (run: ToolRun) => {
    if (!geminiConfigured) return;
    await cancelLocalJob(run.id);
    await runTask(undefined, run.prompt, "cloud_gemini");
  };

  const publishBlog = async (runId: string, blogId: string) => {
    setActingId(runId);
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
      if (!res.ok) throw new Error(data?.error || "Blog publish failed.");
      setNotice(`Blog published live at ${data?.url || "/blog"}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Blog publish failed.");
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
      if (!res.ok) throw new Error(data?.error || "Community publish failed.");
      setNotice("Official post published live on /community!");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Community publish failed.");
    } finally {
      setActingId("");
    }
  };

  const rejectRun = async (runId: string) => {
    setActingId(runId);
    setError("");
    setNotice("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Session expired.");
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "reject_run", runId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not dismiss run.");
      setNotice("Run dismissed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not dismiss run.");
    } finally {
      setActingId("");
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${label} copied to clipboard.`);
    } catch {
      setError(`Could not copy ${label}. Please select and copy manually.`);
    }
  };

  const usagePct = usage.cap > 0 ? Math.min(100, Math.round((usage.used / usage.cap) * 100)) : 0;
  const needsGeminiKey = engine === "cloud_gemini" && !geminiConfigured;
  const runDisabled = busy || !isOwner || needsGeminiKey || migrationPending;
  const workerTone =
    localWorker.status === "online"
      ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-200"
      : localWorker.status === "busy"
        ? "border-amber-300/40 bg-amber-500/15 text-amber-100"
        : "border-white/15 bg-white/5 text-white/65";
  const workerLabel =
    localWorker.status === "online"
      ? `Laptop Gemma: Online (${localWorker.modelName})`
      : localWorker.status === "busy"
        ? `Laptop Gemma: Busy${localWorker.activeJobMode ? ` (${localWorker.activeJobMode.replaceAll("_", " ")})` : ""}`
        : `Laptop Gemma: Offline${localQueuedCount ? ` · ${localQueuedCount} queued` : ""}`;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#e9c76b]/35 bg-[#101a19] p-5 text-[#eaf1ec] shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#e9c76b]">
              3-TIER AI · SELF-MIND · LOCAL GEMMA · GEMINI API
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              Autonomous Research, Blog, Social &amp; Community Executor
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold ${workerTone}`}>
              <span
                className={`h-2 w-2 rounded-full ${
                  localWorker.status === "online"
                    ? "bg-emerald-300"
                    : localWorker.status === "busy"
                      ? "animate-pulse bg-amber-300"
                      : "bg-white/40"
                }`}
              />
              {workerLabel}
            </span>
            <div className="min-w-[200px] rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11px]">
              <div className="flex justify-between gap-3 text-white/70">
                <span>Daily Cloud Tokens</span>
                <span className="font-mono text-[#e9c76b]">
                  {usage.used.toLocaleString("en-IN")} / {usage.cap.toLocaleString("en-IN")}
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label="Daily Gemini token usage"
                aria-valuemin={0}
                aria-valuemax={usage.cap}
                aria-valuenow={usage.used}
              >
                <div className="h-full bg-[#e9c76b]" style={{ width: `${usagePct}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/50">Engine:</span>
          {ENGINES.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={engine === e.id}
              onClick={() => setEngine(e.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                engine === e.id
                  ? "bg-emerald-300 text-[#0f2e1c]"
                  : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              {e.label}
            </button>
          ))}
        </div>

        {engine !== "cloud_gemini" && localWorker.status === "offline" && (
          <p className="mt-3 rounded-xl border border-white/15 bg-white/[0.04] p-3 text-xs text-white/80">
            Your laptop Gemma worker is currently <strong>offline</strong>. Tasks will stay safely queued until you start Gemma (or switch engine to <strong>Cloud Gemini</strong>).
          </p>
        )}

        {needsGeminiKey && (
          <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-xs text-amber-100">
            <code>GEMINI_API_KEY</code> is not configured yet on this environment. Switch engine to <strong>Local Gemma (Offline)</strong> or add the key in Vercel.
          </p>
        )}
        {migrationPending && (
          <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-xs text-amber-100">
            Apply database migration <code>047_central_ai_executor.sql</code> in Supabase SQL Editor before running tasks.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                mode === m.id
                  ? "bg-[#e9c76b] text-[#0f2e1c]"
                  : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void runTask(e)} className="mt-4 space-y-3">
          <label htmlFor="executor-prompt-input" className="sr-only">Task instruction for Central AI Executor</label>
          <textarea
            id="executor-prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Example: Research A2 Bilona ghee winter recipes in India, write an SEO blog post, draft 3 Instagram/WhatsApp posts, and write a warm Community page post…"
            className="w-full resize-y rounded-xl border border-white/15 bg-[#0a1312] p-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#e9c76b]/60"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void runTask(undefined, s)}
                  disabled={runDisabled}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/65 hover:border-[#e9c76b]/40 disabled:opacity-40"
                >
                  {s.slice(0, 42)}…
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={runDisabled || prompt.trim().length < 6}
              className="rounded-xl bg-[#e9c76b] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0f2e1c] disabled:opacity-40"
            >
              {busy
                ? engine === "cloud_gemini"
                  ? "Researching & Drafting…"
                  : "Queueing…"
                : engine === "local_gemma"
                  ? "Queue for Local Gemma ↗"
                  : engine === "hybrid"
                    ? "Search + Queue Gemma ↗"
                    : "Run Executor ↗"}
            </button>
          </div>
          {!isOwner && <p className="text-[11px] text-white/50">Only the account owner can execute API tasks and publish live.</p>}
        </form>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-300/30 bg-red-500/15 p-3 text-xs text-red-200">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-300/30 bg-emerald-500/15 p-3 text-xs text-emerald-200">{notice}</p>}
      </section>

      <div className="space-y-4">
        {runs.map((run) => {
          const out = run.output_json || {};
          const commText = communityEdits[run.id] ?? out.communityDraft?.content ?? "";
          const canApprove = run.status === "awaiting_approval" && isOwner;
          const blogPublished = out.blogDraft?.status === "published";
          const communityPublished = Boolean(out.communityPostId);
          const isLocalQueuedOrRunning = run.status === "queued" || run.status === "running";
          const providerLabel =
            run.provider === "local_gemma"
              ? "Local Gemma · 0 cloud tokens"
              : run.provider === "hybrid_gemini_gemma"
                ? `Hybrid (Search + Gemma) · ${run.tokens_used.toLocaleString("en-IN")} search tokens`
                : `${run.tokens_used.toLocaleString("en-IN")} cloud tokens`;
          return (
            <article key={run.id} className="rounded-2xl border border-white/12 bg-[#101a19] p-5 text-[#eaf1ec] shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e9c76b]">
                    {run.tool_name.replaceAll("_", " ")} · {run.status.replaceAll("_", " ")} · {providerLabel}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-white">{run.prompt}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {isLocalQueuedOrRunning && isOwner && (
                    <>
                      {run.status === "queued" && geminiConfigured && (
                        <button
                          type="button"
                          disabled={actingId === run.id || busy}
                          onClick={() => void runWithGeminiInstead(run)}
                          className="rounded-lg border border-[#e9c76b]/40 px-3 py-1.5 text-[11px] font-semibold text-[#e9c76b]"
                        >
                          Run with Gemini
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actingId === run.id}
                        onClick={() => void cancelLocalJob(run.id)}
                        className="rounded-lg border border-red-300/30 px-3 py-1.5 text-[11px] text-red-200"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {canApprove && (
                    <button
                      type="button"
                      disabled={actingId === run.id}
                      onClick={() => void rejectRun(run.id)}
                      className="rounded-lg border border-red-300/30 px-3 py-1.5 text-[11px] text-red-200"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>

              {isLocalQueuedOrRunning && (
                <p className="mt-3 rounded-xl border border-emerald-300/25 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                  {run.status === "running"
                    ? "Laptop Gemma is drafting this now (usually 1–7 min on CPU depending on task length)…"
                    : localWorker.status === "offline"
                      ? "Waiting in queue — start your laptop Gemma worker to process this draft, or click “Run with Gemini”."
                      : "Waiting in queue — your laptop Gemma worker will pick this up next."}
                </p>
              )}

              {Array.isArray(run.warnings_json) && run.warnings_json.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-300/35 bg-amber-500/15 p-3 text-xs text-amber-100">
                  <strong>Brand Safety Check:</strong> {run.warnings_json.join(" · ")}
                </div>
              )}

              {run.status === "failed" && run.error_message && (
                <div className="mt-3 rounded-xl border border-red-300/35 bg-red-500/15 p-3 text-xs text-red-100">
                  <strong>Error:</strong> {run.error_message}
                </div>
              )}

              {out.researchSummary && (
                <div className="mt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">Web Research Brief</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-6 text-white/85">{out.researchSummary}</p>
                  {Array.isArray(run.citations_json) && run.citations_json.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {run.citations_json.filter((c) => isSafeUrl(c.url)).map((c, idx) => (
                        <a
                          key={idx}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-emerald-300/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-200 hover:underline"
                        >
                          {c.title} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {out.blogDraft && (
                <div className="mt-4 rounded-xl border border-[#e9c76b]/30 bg-black/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#e9c76b]">SEO Blog Draft: {out.blogDraft.title}</p>
                    <span className="text-[10px] uppercase text-white/55">
                      {blogPublished ? "Published" : "Draft"} · /blog/{out.blogDraft.slug}
                    </span>
                  </div>
                  {out.blogDraft.excerpt && <p className="mt-1.5 text-xs text-white/75">{out.blogDraft.excerpt}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {blogPublished ? (
                      <Link href={`/blog/${out.blogDraft.slug}`} target="_blank" className="rounded-lg border border-emerald-300/35 px-3 py-1.5 text-xs text-emerald-200">
                        View Live Blog ↗
                      </Link>
                    ) : canApprove ? (
                      <button
                        type="button"
                        disabled={actingId === run.id}
                        onClick={() => void publishBlog(run.id, out.blogDraft!.id)}
                        className="rounded-lg bg-emerald-300 px-3.5 py-2 text-xs font-bold text-[#0f2e1c] disabled:opacity-40"
                      >
                        {actingId === run.id ? "Publishing…" : "Approve & Publish to /blog ↗"}
                      </button>
                    ) : (
                      <span className="text-[11px] text-white/45">Draft not published.</span>
                    )}
                  </div>
                </div>
              )}

              {Array.isArray(out.socialDrafts) && out.socialDrafts.length > 0 && (
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {out.socialDrafts.map((s) => (
                    <div key={s.id} className="rounded-xl border border-white/10 bg-black/25 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#e9c76b]">
                        {s.platform} · {s.format}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-white">{s.title}</p>
                      <p className="mt-1.5 whitespace-pre-wrap text-[11px] leading-5 text-white/75">{s.caption}</p>
                      <p className="mt-1.5 text-[10px] text-emerald-300">{s.hashtags}</p>
                      <button
                        type="button"
                        onClick={() => void copyText(`${s.caption}\n\n${s.hashtags}`, `${s.platform} draft`)}
                        className="mt-2 rounded-lg border border-white/15 px-2.5 py-1 text-[10px] font-bold text-white/80 hover:bg-white/10"
                      >
                        Copy Caption
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {out.communityDraft && (
                <div className="mt-4 rounded-xl border border-emerald-300/30 bg-black/25 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-emerald-300">Official Community Post Preview (as &ldquo;Lado Organics Farm&rdquo;)</p>
                    <span className="text-[10px] text-white/50">{commText.length}/1500</span>
                  </div>
                  <label htmlFor={`community-draft-${run.id}`} className="sr-only">Community post content</label>
                  <textarea
                    id={`community-draft-${run.id}`}
                    rows={4}
                    maxLength={1500}
                    disabled={!canApprove || communityPublished}
                    value={commText}
                    onChange={(e) => setCommunityEdits((prev) => ({ ...prev, [run.id]: e.target.value }))}
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#08120e] p-2.5 text-xs text-white disabled:opacity-65"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {communityPublished ? (
                      <Link href="/community" target="_blank" className="rounded-lg border border-emerald-300/35 px-3 py-1.5 text-xs text-emerald-200">
                        View /community ↗
                      </Link>
                    ) : canApprove ? (
                      <button
                        type="button"
                        disabled={actingId === run.id || commText.trim().length < 10}
                        onClick={() => void publishCommunity(run.id, commText)}
                        className="rounded-lg bg-emerald-300 px-3.5 py-2 text-xs font-bold text-[#0f2e1c] disabled:opacity-40"
                      >
                        {actingId === run.id ? "Publishing…" : "Approve & Post to /community ↗"}
                      </button>
                    ) : (
                      <span className="text-[11px] text-white/45">Draft not published.</span>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
