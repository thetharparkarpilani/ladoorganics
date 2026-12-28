"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";
import { AdminIcon } from "@/components/AdminIcons";
import AdminAILearningPanel from "@/components/AdminAILearningPanel";

type StepLog = { label: string; detail: string; status: "done" | "note" | "warn" };
type ArtifactCard = {
  kind: "blog" | "community" | "social" | "link" | "approval";
  title: string;
  preview: string;
  runId?: string;
  blogId?: string;
  href?: string;
  voiceScore?: number;
  status?: "draft" | "published";
  meta?: string;
};

type PendingStrip = {
  pendingOrders: number;
  awaitingApprovals: number;
  draftSocial: number;
  queuedTasks: number;
  failedTasks: number;
  openProposals: number;
};

type MessageMetadata = {
  steps?: StepLog[];
  artifacts?: ArtifactCard[];
  engineUsed?: string;
  failoverReason?: string | null;
  tokensUsed?: number;
  durationMs?: number;
};

type ChatMsg = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata?: MessageMetadata;
  created_at: string;
};

type ConvItem = { id: string; title: string; updated_at: string };

const STARTERS = [
  "Give me today's brief — what needs attention?",
  "Check low stock and tell me what to restock",
  "Write a human blog post on winter A2 Bilona ghee",
  "Draft a community post from our Pilani farm",
  "Show AI cache savings & upgrade status",
];

function renderRichText(text: string): React.ReactNode {
  const lines = String(text || "").split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    const isH3 = trimmed.startsWith("### ");
    const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("* ");
    const raw = isH3 ? trimmed.slice(4) : isBullet ? trimmed.slice(2) : line;

    const parts = raw.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, j) => {
      if (seg.startsWith("**") && seg.endsWith("**")) {
        return <strong key={j} className="font-semibold">{seg.slice(2, -2)}</strong>;
      }
      if (seg.startsWith("`") && seg.endsWith("`")) {
        return (
          <code key={j} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[12px]">
            {seg.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={j}>{seg}</React.Fragment>;
    });

    if (isH3) return <h3 key={i} className="mt-2 mb-1 text-sm font-semibold">{parts}</h3>;
    if (isBullet) {
      return (
        <div key={i} className="flex gap-2 pl-1">
          <span className="mt-[2px] opacity-55">•</span>
          <span className="min-w-0 flex-1">{parts}</span>
        </div>
      );
    }
    return <p key={i} className="leading-relaxed">{parts}</p>;
  });
}

export default function AdminAntigravityWindow() {
  const [token, setToken] = useState("");
  const [isOwner, setIsOwner] = useState(true);
  const [conversations, setConversations] = useState<ConvItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [actingKey, setActingKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [showLearning, setShowLearning] = useState(false);
  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>({});
  const [publishedMap, setPublishedMap] = useState<Record<string, string>>({});
  const [dismissedMap, setDismissedMap] = useState<Record<string, boolean>>({});
  const [editedText, setEditedText] = useState<Record<string, string>>({});
  const [pendingStrip, setPendingStrip] = useState<PendingStrip | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgSeqRef = useRef(0);

  const loadThread = useCallback(async (t: string, conversationId?: string | null) => {
    const qs = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : "";
    const res = await fetch(`/api/admin/antigravity${qs}`, {
      headers: { "x-admin-token": t },
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Unable to load Lado AI.");
    setIsOwner(Boolean(json.isOwner));
    setConversations(json.conversations || []);
    setActiveId(json.activeConversationId || null);
    setMessages(json.messages || []);
    if (json.pendingStrip) setPendingStrip(json.pendingStrip as PendingStrip);
  }, []);

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then(async (t) => {
      if (!active) return;
      setToken(t);
      if (!t) {
        setLoading(false);
        return;
      }
      try {
        await loadThread(t);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load Lado AI.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending || !token) return;
    setError("");
    setNotice("");
    setInput("");
    setSending(true);
    msgSeqRef.current += 1;
    const tempId = `tmp-${msgSeqRef.current}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: "user", content: text, created_at: new Date().toISOString() },
    ]);
    try {
      const res = await fetch("/api/admin/antigravity", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ message: text, conversationId: activeId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not process request.");
      if (json.conversationId && json.conversationId !== activeId) {
        setActiveId(json.conversationId);
        setConversations((prev) => [
          { id: json.conversationId, title: text.slice(0, 72), updated_at: new Date().toISOString() },
          ...prev.filter((c) => c.id !== json.conversationId),
        ]);
      }
      if (json.message) {
        setMessages((prev) => [...prev, json.message as ChatMsg]);
      }
      if (json.pendingStrip) setPendingStrip(json.pendingStrip as PendingStrip);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const publishBlog = async (key: string, runId: string, blogId: string) => {
    setActingKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_blog", runId, blogId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to publish blog.");
      setPublishedMap((prev) => ({ ...prev, [key]: json.url || "/blog" }));
      setNotice("Blog published live.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    } finally {
      setActingKey("");
    }
  };

  const publishCommunity = async (key: string, runId: string, content: string) => {
    setActingKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_community", runId, content }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to publish community post.");
      setPublishedMap((prev) => ({ ...prev, [key]: json.url || "/community" }));
      setNotice("Community post published live as Admin Post.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    } finally {
      setActingKey("");
    }
  };

  const rejectRun = async (key: string, runId: string) => {
    setActingKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "reject_run", runId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not dismiss run.");
      setDismissedMap((prev) => ({ ...prev, [key]: true }));
      setNotice("Draft/run dismissed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dismiss failed.");
    } finally {
      setActingKey("");
    }
  };

  const humanize = async (key: string, rawText: string, kind: "blog" | "community") => {
    setActingKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "humanize_draft", text: rawText, kind }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Rewrite failed.");
      setEditedText((prev) => ({ ...prev, [key]: String(json.text || rawText) }));
      setNotice(`Rewritten — human voice score ${json.voiceAudit?.score ?? 0}/100.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rewrite failed.");
    } finally {
      setActingKey("");
    }
  };

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setError("");
    setNotice("");
    inputRef.current?.focus();
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-4xl flex-col">
      {/* Compact quiet header */}
      <header className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ide-line)]">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
            {AdminIcon.sparkles({ className: "h-4 w-4" })}
          </span>
          <div>
            <h1 className="text-sm font-semibold leading-tight">Lado AI</h1>
            <p className="text-[11px] opacity-60">Autonomous workspace · auto-routes Local Gemma → Gemini</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={startNewChat} className="admin-btn-secondary">
            + New chat
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            className="admin-btn-secondary"
          >
            History ({conversations.length})
          </button>
          <button
            type="button"
            onClick={() => setShowLearning((v) => !v)}
            aria-expanded={showLearning}
            className={showLearning ? "admin-btn-primary" : "admin-btn-secondary"}
          >
            Learning &amp; Upgrades
          </button>
        </div>
      </header>

      {/* Live Pending Approvals & Attention Bar */}
      {pendingStrip && (pendingStrip.awaitingApprovals > 0 || pendingStrip.pendingOrders > 0 || pendingStrip.failedTasks > 0 || pendingStrip.queuedTasks > 0) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {pendingStrip.awaitingApprovals > 0 && <strong>{pendingStrip.awaitingApprovals} approval(s) waiting</strong>}
            {pendingStrip.pendingOrders > 0 && <span>{pendingStrip.pendingOrders} pending order(s)</span>}
            {pendingStrip.queuedTasks > 0 && <span>{pendingStrip.queuedTasks} queued task(s)</span>}
            {pendingStrip.failedTasks > 0 && <span className="text-red-200">{pendingStrip.failedTasks} failed task(s)</span>}
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={() => void sendMessage("Show all pending approvals and what needs my attention")}
            className="rounded-lg border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-amber-400/25"
          >
            Review now
          </button>
        </div>
      )}

      {/* Collapsible History Drawer */}
      {showHistory && (
        <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-[var(--ide-line)] bg-black/20 p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="px-2 py-1 text-xs opacity-60">No past conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setShowHistory(false);
                  void loadThread(token, c.id).catch((e) => setError(e.message));
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  c.id === activeId ? "bg-emerald-500/15 font-medium" : "hover:bg-white/5 opacity-80"
                }`}
              >
                <span className="truncate">{c.title}</span>
                <span className="ml-2 shrink-0 text-[10px] opacity-50">
                  {new Date(c.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {/* On-demand Learning & Upgrades drawer (0 extra SQL queries until clicked!) */}
      {showLearning && (
        <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-xl">
          <AdminAILearningPanel defaultTab="upgrades" isOwner={isOwner} />
        </div>
      )}

      {/* Main quiet conversation stream */}
      <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
        {loading ? (
          <p className="text-center text-xs opacity-60 pt-10">Loading workspace…</p>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-10 text-center space-y-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">What should we get done today?</h2>
              <p className="mt-1.5 text-xs opacity-60 max-w-md">
                Ask anything about your farm, orders, or stock — or tell me to research and draft blogs, social captions, or community posts. I decide the tools and engine automatically.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(s)}
                  className="rounded-full border border-[var(--ide-line)] bg-white/5 px-3.5 py-2 text-xs transition hover:border-emerald-400/50 hover:bg-emerald-500/10"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const meta = msg.metadata || {};
            const steps = Array.isArray(meta.steps) ? meta.steps : [];
            const artifacts = Array.isArray(meta.artifacts) ? meta.artifacts : [];
            const stepsOpen = Boolean(openSteps[msg.id]);

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl border border-emerald-400/20 bg-emerald-500/12 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-2.5">
                {steps.length > 0 && (
                  <div className="text-[11px]">
                    <button
                      type="button"
                      onClick={() => setOpenSteps((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 opacity-65 transition hover:bg-white/5 hover:opacity-100"
                    >
                      <span>
                        Worked for {meta.durationMs ? `${Math.max(0.1, meta.durationMs / 1000).toFixed(1)}s` : "a moment"} · {steps.length} step{steps.length === 1 ? "" : "s"}
                        {meta.engineUsed ? ` · ${meta.engineUsed === "gemini" ? "Gemini" : meta.engineUsed === "local_gemma" ? "Local Gemma" : "Live DB"}` : ""}
                      </span>
                      <span aria-hidden="true">{stepsOpen ? "▴" : "▾"}</span>
                    </button>
                    {stepsOpen && (
                      <div className="mt-1.5 ml-2 border-l border-[var(--ide-line)] pl-3 space-y-1">
                        {steps.map((st, idx) => (
                          <p key={idx} className="opacity-75">
                            <span className={st.status === "warn" ? "text-amber-300" : "text-emerald-300"}>
                              {st.status === "warn" ? "!" : "✓"}
                            </span>{" "}
                            <strong>{st.label}</strong> — <span className="opacity-80">{st.detail}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="text-sm space-y-1 px-1">{renderRichText(msg.content)}</div>

                {artifacts.length > 0 && (
                  <div className="grid gap-2.5 pt-1">
                    {artifacts.map((art, idx) => {
                      const key = `${msg.id}-${idx}`;
                      const liveUrl = publishedMap[key];
                      const isDismissed = Boolean(dismissedMap[key]);
                      const currentPreview = editedText[key] ?? art.preview;
                      if (isDismissed) return null;
                      return (
                        <article
                          key={key}
                          className="rounded-xl border border-[var(--ide-line)] bg-black/20 p-3.5 text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <strong className="text-sm">{art.title}</strong>
                              {art.meta && <span className="opacity-55">· {art.meta}</span>}
                            </div>
                            {art.voiceScore !== undefined && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  art.voiceScore >= 85
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-amber-500/15 text-amber-200"
                                }`}
                              >
                                Human voice {art.voiceScore}/100
                              </span>
                            )}
                          </div>
                          <p className="whitespace-pre-line opacity-80 leading-relaxed line-clamp-5">
                            {currentPreview}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {liveUrl ? (
                              <Link href={liveUrl} target="_blank" className="admin-btn-primary">
                                View Live ↗
                              </Link>
                            ) : art.kind === "link" && art.href ? (
                              <Link href={art.href} className="admin-btn-secondary">
                                Open →
                              </Link>
                            ) : (
                              <>
                                {isOwner && art.kind === "blog" && art.runId && art.blogId && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void publishBlog(key, art.runId!, art.blogId!)}
                                    className="admin-btn-primary"
                                  >
                                    {actingKey === key ? "Publishing…" : "Publish to /blog"}
                                  </button>
                                )}
                                {isOwner && art.kind === "community" && art.runId && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void publishCommunity(key, art.runId!, currentPreview)}
                                    className="admin-btn-primary"
                                  >
                                    {actingKey === key ? "Publishing…" : "Publish to /community"}
                                  </button>
                                )}
                                {isOwner && (art.kind === "community" || art.kind === "blog") && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void humanize(key, currentPreview, art.kind === "blog" ? "blog" : "community")}
                                    className="admin-btn-secondary"
                                  >
                                    Make more human
                                  </button>
                                )}
                                {isOwner && art.runId && (art.kind === "blog" || art.kind === "community" || art.kind === "approval") && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void rejectRun(key, art.runId!)}
                                    className="admin-btn-secondary"
                                  >
                                    Dismiss
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(currentPreview);
                                    setNotice("Copied to clipboard.");
                                  }}
                                  className="admin-btn-secondary"
                                >
                                  Copy
                                </button>
                              </>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="inline-flex items-center gap-2 px-1 text-xs opacity-65">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <span>Thinking &amp; running tools…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p role="alert" className="mb-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </p>
      )}

      {/* Clean Antigravity-style bottom composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="rounded-2xl border border-[var(--ide-line)] bg-black/25 p-2.5 flex items-end gap-2 focus-within:border-emerald-400/50 transition"
      >
        <label htmlFor="antigravity-composer" className="sr-only">Message Lado AI</label>
        <textarea
          ref={inputRef}
          id="antigravity-composer"
          rows={1}
          maxLength={4000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="Ask anything or assign any task… (Enter to send, Shift+Enter for new line)"
          className="min-h-[38px] max-h-36 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:opacity-45"
        />
        <button
          type="submit"
          disabled={sending || input.trim().length < 2}
          aria-label="Send message"
          className="admin-btn-primary h-9 shrink-0 rounded-xl px-4 disabled:opacity-35"
        >
          {sending ? "…" : "Send ↑"}
        </button>
      </form>
    </div>
  );
}
