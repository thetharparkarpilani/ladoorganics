"use client";

import React, { useCallback, useEffect, useState } from "react";
import { getAdminClientToken } from "@/lib/admin-client";

type LearnedAnswer = {
  id: string;
  locale: string;
  raw_question: string;
  answer_text: string;
  answer_class: string;
  confidence_score: number;
  hit_count: number;
  positive_feedback: number;
  negative_feedback: number;
  verified_by_owner: boolean;
  is_active: boolean;
};

type MemoryItem = {
  id: string;
  scope: string;
  agent_key: string | null;
  domain: string;
  title: string;
  content: string;
  confidence: number;
  owner_verified: boolean;
  usage_count: number;
};

type UpgradeProposal = {
  id: string;
  agent_key: string;
  category: string;
  title: string;
  proposed_change: string;
  expected_impact: string;
  status: string;
};

type AgentSkill = {
  id: string;
  agent_key: string;
  skill_key: string;
  title: string;
  content_md: string;
  checklist_json: string[];
  seo_keywords_json: string[];
  version: number;
  source_provider: string;
  usage_count: number;
  last_evolved_at: string;
};

type LearningPayload = {
  localWorker?: { online: boolean; status: string; queueDepth: number };
  metrics30d?: {
    totalEvents: number;
    cacheHits: number;
    cacheHitRate: number;
    failovers: number;
    tokensUsed: number;
    tokensSavedEst: number;
    avgVoiceScore: number | null;
  };
  learnedAnswers?: LearnedAnswer[];
  memories?: MemoryItem[];
  skills?: AgentSkill[];
  upgradeProposals?: UpgradeProposal[];
};

const DOMAINS = [
  "brand_voice",
  "farm_fact",
  "seo_insight",
  "owner_preference",
  "agent_lesson",
  "workflow_sop",
] as const;

export default function AdminAILearningPanel({
  defaultTab = "skills",
  isOwner = true,
}: {
  defaultTab?: "answers" | "memory" | "skills" | "upgrades";
  isOwner?: boolean;
}) {
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<"answers" | "memory" | "skills" | "upgrades">(defaultTab);
  const [data, setData] = useState<LearningPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [memDomain, setMemDomain] = useState<string>("brand_voice");
  const [memTitle, setMemTitle] = useState("");
  const [memContent, setMemContent] = useState("");

  const load = useCallback(async (t: string) => {
    const res = await fetch("/api/admin/ai/learning", {
      headers: { "x-admin-token": t },
      cache: "no-store",
    });
    const json = (await res.json()) as LearningPayload & { error?: string };
    if (!res.ok) throw new Error(json.error || "Unable to load AI learning panel.");
    setData(json);
  }, []);

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then(async (t) => {
      if (!active) return;
      setToken(t);
      try {
        await load(t);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load AI learning data.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [load]);

  const postAction = async (key: string, payload: Record<string, unknown>, okMsg: string) => {
    setBusyId(key);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/ai/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Action failed.");
      setNotice(okMsg);
      await load(token);
      if (payload.action === "add_memory") {
        setMemTitle("");
        setMemContent("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  const metrics = data?.metrics30d;
  const worker = data?.localWorker;
  const answers = data?.learnedAnswers || [];
  const memories = data?.memories || [];
  const skills = data?.skills || [];
  const proposals = data?.upgradeProposals || [];
  const pendingProposals = proposals.filter((p) => p.status === "proposed").length;

  return (
    <section className="admin-card p-5 sm:p-6 space-y-5" aria-label="Self-Learning AI Intelligence">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Self-Learning AI, Skills &amp; Token Savings</h2>
          <p className="mt-0.5 text-xs opacity-65">
            {worker?.online
              ? `Local Gemma online (queue: ${worker.queueDepth}) · Gemini + built-in fallback ready.`
              : "Local Gemma offline · Instant Gemini + built-in intelligence fallback active (never waits)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Learning sections">
          {(
            [
              ["skills", `Skills (${skills.length})`],
              ["answers", `Learned Answers (${answers.length})`],
              ["memory", `Memory (${memories.length})`],
              ["upgrades", `Self-Upgrades (${pendingProposals})`],
            ] as const
          ).map(([id, label]) => (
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
          {isOwner && (
            <button
              type="button"
              disabled={busyId === "run_daily_cycle"}
              onClick={() =>
                void postAction(
                  "run_daily_cycle",
                  { action: "run_daily_cycle" },
                  "Daily skill evolution + High-SEO blog/community drafts prepared for your publish approval."
                )
              }
              className="admin-btn-primary disabled:opacity-50"
            >
              {busyId === "run_daily_cycle" ? "Running…" : "Run Daily Cycle"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--ide-line)] bg-black/15 px-3.5 py-2.5">
          <p className="text-[11px] opacity-55">Cache Hit Rate (30d)</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{metrics?.cacheHitRate ?? 0}%</p>
        </div>
        <div className="rounded-xl border border-[var(--ide-line)] bg-black/15 px-3.5 py-2.5">
          <p className="text-[11px] opacity-55">Est. Tokens Saved</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {Number(metrics?.tokensSavedEst || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--ide-line)] bg-black/15 px-3.5 py-2.5">
          <p className="text-[11px] opacity-55">Avg Human Voice</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {metrics?.avgVoiceScore !== null && metrics?.avgVoiceScore !== undefined
              ? `${metrics.avgVoiceScore}/100`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--ide-line)] bg-black/15 px-3.5 py-2.5">
          <p className="text-[11px] opacity-55">Auto-Failovers (30d)</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{metrics?.failovers ?? 0}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {notice}
        </p>
      )}

      {loading && <p className="text-xs opacity-60">Loading learning telemetry…</p>}

      {!loading && tab === "answers" && (
        <div className="space-y-2.5">
          {answers.length === 0 ? (
            <p className="text-xs opacity-60">
              No learned Gemini answers cached yet. Once Web Lado AI answers customer questions via Gemini, safe evergreen replies automatically appear here to save future tokens.
            </p>
          ) : (
            answers.map((item) => (
              <div key={item.id} className="rounded-xl border border-[var(--ide-line)] bg-black/15 p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{item.raw_question}</strong>
                  <span className="opacity-65">
                    {item.locale.toUpperCase()} · {item.answer_class} · {item.hit_count} hits · 👍{item.positive_feedback} 👎{item.negative_feedback}
                    {item.verified_by_owner ? " · Verified" : ""}
                  </span>
                </div>
                <p className="line-clamp-3 opacity-80">{item.answer_text}</p>
                {isOwner && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!item.verified_by_owner && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void postAction(
                            item.id,
                            { action: "promote_cache_to_knowledge", cacheId: item.id },
                            "Promoted into permanent verified AI Knowledge."
                          )
                        }
                        className="admin-btn-primary"
                      >
                        Promote to Knowledge
                      </button>
                    )}
                    {item.is_active && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void postAction(
                            item.id,
                            { action: "delete_cache", cacheId: item.id },
                            "Cached answer hidden."
                          )
                        }
                        className="admin-btn-secondary"
                      >
                        Hide
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === "memory" && (
        <div className="space-y-4">
          {isOwner && (
            <form
              className="grid gap-2 sm:grid-cols-[180px_1fr]"
              onSubmit={(e) => {
                e.preventDefault();
                void postAction(
                  "add_memory",
                  { action: "add_memory", domain: memDomain, title: memTitle, content: memContent },
                  "Verified memory instinct saved."
                );
              }}
            >
              <select
                value={memDomain}
                onChange={(e) => setMemDomain(e.target.value)}
                aria-label="Memory domain"
                className="admin-input p-2 text-xs"
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>{d.replaceAll("_", " ")}</option>
                ))}
              </select>
              <input
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                placeholder="Short rule or farm fact title…"
                required
                className="admin-input p-2 text-xs"
              />
              <textarea
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Example: Open community posts with real morning farm work, never 'Namaste dear family!'."
                rows={2}
                required
                className="admin-input p-2 text-xs sm:col-span-2"
              />
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" disabled={busyId === "add_memory"} className="admin-btn-primary">
                  + Save Verified Memory
                </button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {memories.length === 0 ? (
              <p className="text-xs opacity-60">No active memory instincts yet. Add your voice preferences or edit drafts to train automatically.</p>
            ) : (
              memories.map((m) => (
                <div key={m.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--ide-line)] bg-black/15 p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {m.title}{" "}
                      <span className="font-normal opacity-60">
                        · {m.domain} · conf {Math.round(Number(m.confidence) * 100)}%
                        {m.owner_verified ? " · owner" : ""}
                      </span>
                    </p>
                    <p className="mt-0.5 opacity-80">{m.content}</p>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() =>
                        void postAction(
                          m.id,
                          { action: "supersede_memory", memoryId: m.id },
                          "Memory marked superseded."
                        )
                      }
                      className="admin-btn-secondary"
                    >
                      Supersede
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && tab === "skills" && (
        <div className="space-y-2.5">
          {skills.length === 0 ? (
            <p className="text-xs opacity-60">
              No evolved skills saved yet. Click &ldquo;Run Daily Cycle&rdquo; (or wait for the daily cron) so Central AI builds reusable specialist skills automatically.
            </p>
          ) : (
            skills.map((s) => (
              <div key={s.id} className="rounded-xl border border-[var(--ide-line)] bg-black/15 p-3.5 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">
                    {s.title} <span className="font-normal opacity-65">v{s.version}</span>
                  </strong>
                  <span className="opacity-65 uppercase tracking-wider text-[10px]">
                    {s.agent_key} · {s.source_provider} · used {s.usage_count}x
                  </span>
                </div>
                <p className="whitespace-pre-line opacity-85">{s.content_md}</p>
                {Array.isArray(s.seo_keywords_json) && s.seo_keywords_json.length > 0 && (
                  <p className="text-emerald-200/80">SEO: {s.seo_keywords_json.slice(0, 6).join(" · ")}</p>
                )}
                {isOwner && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() =>
                        void postAction(
                          s.id,
                          { action: "archive_skill", skillId: s.id },
                          "Skill archived."
                        )
                      }
                      className="admin-btn-secondary"
                    >
                      Archive
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === "upgrades" && (
        <div className="space-y-2.5">
          {proposals.length === 0 ? (
            <p className="text-xs opacity-60">
              No self-upgrade proposals yet. The daily learning job checks cache hits, SEO gaps, voice scores, and agent exceptions every day.
            </p>
          ) : (
            proposals.map((p) => (
              <div key={p.id} className="rounded-xl border border-[var(--ide-line)] bg-black/15 p-3.5 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{p.title}</strong>
                  <span className="opacity-65 uppercase tracking-wider text-[10px]">
                    {p.agent_key} · {p.category} · {p.status}
                  </span>
                </div>
                <p className="opacity-85">{p.proposed_change}</p>
                {p.expected_impact && <p className="text-emerald-200/80">{p.expected_impact}</p>}
                {isOwner && p.status === "proposed" && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() =>
                        void postAction(
                          p.id,
                          { action: "review_proposal", proposalId: p.id, decision: "approved" },
                          "Proposal approved."
                        )
                      }
                      className="admin-btn-primary"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() =>
                        void postAction(
                          p.id,
                          { action: "review_proposal", proposalId: p.id, decision: "dismissed" },
                          "Proposal dismissed."
                        )
                      }
                      className="admin-btn-secondary"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
