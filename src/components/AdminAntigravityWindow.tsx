"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";
import { AdminIcon } from "@/components/AdminIcons";
import AdminAILearningPanel from "@/components/AdminAILearningPanel";
import LadoLinkedText from "@/components/LadoLinkedText";
import {
  LADO_INTERNAL_DESTINATIONS,
  auditSeoAndLinks,
  autoInsertLadoLinks,
  sanitizeKeepLadoLinks,
} from "@/lib/lado-internal-links";

type StepLog = { label: string; detail: string; status: "done" | "note" | "warn" };
type FaqItem = { q: string; a: string };
type ArtifactCard = {
  kind: "blog" | "community" | "social" | "link" | "approval";
  title: string;
  preview: string;
  runId?: string;
  blogId?: string;
  communityPostId?: string;
  slug?: string;
  authorName?: string;
  contentMd?: string;
  seoTitle?: string;
  seoDescription?: string;
  faqs?: FaqItem[];
  href?: string;
  voiceScore?: number;
  status?: "draft" | "published";
  meta?: string;
};

type BlogEditState = {
  title: string;
  slug: string;
  authorName: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  contentMd: string;
  faqs: FaqItem[];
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

function renderMarkdownPreview(md: string): React.ReactNode {
  const blocks = (md || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, idx) => {
    if (block.startsWith("### ")) {
      return <h4 key={idx} className="mt-3 font-serif text-sm font-semibold">{block.slice(4)}</h4>;
    }
    if (block.startsWith("## ") || block.startsWith("# ")) {
      return <h3 key={idx} className="mt-4 font-serif text-base font-semibold">{block.replace(/^#{1,2}\s+/, "")}</h3>;
    }
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      return (
        <ul key={idx} className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
          {lines.map((line, i) => (
            <li key={i}>
              <LadoLinkedText
                text={line.replace(/^[-*]\s+/, "")}
                linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2"
              />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={idx} className="mt-2 text-xs leading-6 opacity-90">
        <LadoLinkedText
          text={block}
          linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2"
        />
      </p>
    );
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

  // Per-card Read & Edit state so EVERY blog/community approval can be read & edited inline.
  const [panelMode, setPanelMode] = useState<Record<string, "closed" | "read" | "edit">>({});
  const [blogDrafts, setBlogDrafts] = useState<Record<string, BlogEditState>>({});
  const [loadingDraftKey, setLoadingDraftKey] = useState("");
  const [dirtyBlogKeys, setDirtyBlogKeys] = useState<Record<string, boolean>>({});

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

  const ensureBlogLoaded = async (key: string, art: ArtifactCard): Promise<BlogEditState | null> => {
    if (blogDrafts[key]) return blogDrafts[key];
    if (art.contentMd && art.contentMd.length > 0) {
      const initial: BlogEditState = {
        title: art.title,
        slug: art.slug || "",
        authorName: art.authorName || "Lado Organics Farm",
        excerpt: art.preview || "",
        seoTitle: art.seoTitle || art.title,
        seoDescription: art.seoDescription || art.preview || "",
        contentMd: art.contentMd,
        faqs: Array.isArray(art.faqs) ? art.faqs : [],
      };
      setBlogDrafts((prev) => ({ ...prev, [key]: initial }));
      return initial;
    }
    if (!art.blogId) return null;
    setLoadingDraftKey(key);
    try {
      const res = await fetch(`/api/admin/blogs?id=${encodeURIComponent(art.blogId)}`, {
        headers: { "x-admin-token": token },
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.post) throw new Error(json.error || "Could not load full blog draft.");
      const p = json.post;
      const loaded: BlogEditState = {
        title: String(p.title || art.title),
        slug: String(p.slug || ""),
        authorName: String(p.author_name || "Lado Organics Farm"),
        excerpt: String(p.excerpt || ""),
        seoTitle: String(p.seo_title || p.title || ""),
        seoDescription: String(p.seo_description || p.excerpt || ""),
        contentMd: String(p.content_md || ""),
        faqs: Array.isArray(p.faq_json) ? (p.faq_json as FaqItem[]) : [],
      };
      setBlogDrafts((prev) => ({ ...prev, [key]: loaded }));
      return loaded;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load full blog draft.");
      return null;
    } finally {
      setLoadingDraftKey("");
    }
  };

  const togglePanel = async (key: string, art: ArtifactCard, target: "read" | "edit") => {
    setError("");
    const current = panelMode[key] || "closed";
    if (current === target) {
      setPanelMode((prev) => ({ ...prev, [key]: "closed" }));
      return;
    }
    if (art.kind === "blog") {
      await ensureBlogLoaded(key, art);
    }
    setPanelMode((prev) => ({ ...prev, [key]: target }));
  };

  const updateBlogDraft = (key: string, patch: Partial<BlogEditState>) => {
    setBlogDrafts((prev) => {
      const base = prev[key];
      if (!base) return prev;
      return { ...prev, [key]: { ...base, ...patch } };
    });
    setDirtyBlogKeys((prev) => ({ ...prev, [key]: true }));
  };

  const saveBlogDraft = async (
    key: string,
    blogId: string,
    publishDirectly = false,
    draftOverride?: BlogEditState
  ): Promise<string | null> => {
    const draft = draftOverride || blogDrafts[key];
    if (!draft) return null;
    setActingKey(key);
    setError("");
    setNotice("");
    try {
      const cleanBody = sanitizeKeepLadoLinks(draft.contentMd);
      const res = await fetch("/api/admin/blogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({
          id: blogId,
          title: draft.title,
          slug: draft.slug,
          author_name: draft.authorName,
          excerpt: draft.excerpt,
          seo_title: draft.seoTitle,
          seo_description: draft.seoDescription,
          content_md: cleanBody,
          faq_json: draft.faqs.filter((f) => f.q.trim() && f.a.trim()),
          ...(publishDirectly ? { status: "published" } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save blog changes.");
      const saved = json.post;
      setBlogDrafts((prev) => ({
        ...prev,
        [key]: {
          ...draft,
          slug: String(saved.slug || draft.slug),
          contentMd: String(saved.content_md || cleanBody),
        },
      }));
      setDirtyBlogKeys((prev) => ({ ...prev, [key]: false }));
      if (publishDirectly) {
        const liveUrl = json.url || `/blog/${saved.slug}`;
        setPublishedMap((prev) => ({ ...prev, [key]: liveUrl }));
        setPanelMode((prev) => ({ ...prev, [key]: "closed" }));
        setNotice(`Blog saved & published live at ${liveUrl}.`);
        return liveUrl;
      }
      setNotice("Blog changes saved (only ladoorganics.in links kept clickable).");
      return json.url || `/blog/${saved.slug}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      return null;
    } finally {
      setActingKey("");
    }
  };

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

  const publishBlog = async (key: string, art: ArtifactCard) => {
    if (!art.blogId) return;
    // Save any unsaved inline edits BEFORE publishing live!
    if (dirtyBlogKeys[key] && blogDrafts[key]) {
      const savedUrl = await saveBlogDraft(key, art.blogId, !art.runId);
      if (!savedUrl) return;
      if (!art.runId) return;
    }
    if (!art.runId) {
      const loaded = await ensureBlogLoaded(key, art);
      if (!loaded) return;
      await saveBlogDraft(key, art.blogId, true, loaded);
      return;
    }
    setActingKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_blog", runId: art.runId, blogId: art.blogId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to publish blog.");
      setPublishedMap((prev) => ({ ...prev, [key]: json.url || "/blog" }));
      setPanelMode((prev) => ({ ...prev, [key]: "closed" }));
      setNotice("Blog published live.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    } finally {
      setActingKey("");
    }
  };

  const saveMemberCommunityEdit = async (key: string, communityPostId: string, content: string, authorName?: string) => {
    setActingKey(key);
    setError("");
    try {
      const cleanContent = sanitizeKeepLadoLinks(content);
      const res = await fetch("/api/admin/community", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "edit_post", id: communityPostId, content: cleanContent, authorName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save community post.");
      setEditedText((prev) => ({ ...prev, [key]: cleanContent }));
      setNotice("Community post saved (only ladoorganics.in links kept clickable).");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setActingKey("");
    }
  };

  const publishCommunity = async (key: string, art: ArtifactCard, content: string) => {
    const safeContent = sanitizeKeepLadoLinks(content);
    setActingKey(key);
    setError("");
    try {
      if (art.communityPostId && !art.runId) {
        // Pending member community post: save edits first, then approve.
        const editRes = await fetch("/api/admin/community", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-token": token },
          body: JSON.stringify({ action: "edit_post", id: art.communityPostId, content: safeContent }),
        });
        if (!editRes.ok) {
          const ej = await editRes.json().catch(() => ({}));
          throw new Error(ej.error || "Failed to save edited post.");
        }
        const appRes = await fetch("/api/admin/community", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-token": token },
          body: JSON.stringify({ action: "approve_post", id: art.communityPostId }),
        });
        const aj = await appRes.json();
        if (!appRes.ok) throw new Error(aj.error || "Failed to approve post.");
        setPublishedMap((prev) => ({ ...prev, [key]: "/community" }));
        setPanelMode((prev) => ({ ...prev, [key]: "closed" }));
        setNotice("Community post approved & published live.");
        return;
      }
      if (!art.runId) return;
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "publish_community", runId: art.runId, content: safeContent }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to publish community post.");
      setPublishedMap((prev) => ({ ...prev, [key]: json.url || "/community" }));
      setPanelMode((prev) => ({ ...prev, [key]: "closed" }));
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

  const humanize = async (key: string, art: ArtifactCard, rawText: string) => {
    setActingKey(key);
    setError("");
    try {
      const kind = art.kind === "blog" ? "blog" : "community";
      let sourceText = rawText;
      if (kind === "blog") {
        const loaded = await ensureBlogLoaded(key, art);
        if (loaded?.contentMd) sourceText = loaded.contentMd;
      }
      const res = await fetch("/api/admin/ai/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ action: "humanize_draft", text: sourceText, kind }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Rewrite failed.");
      const nextText = sanitizeKeepLadoLinks(String(json.text || sourceText));
      if (kind === "blog") {
        updateBlogDraft(key, { contentMd: nextText });
        setPanelMode((prev) => ({ ...prev, [key]: "edit" }));
      } else {
        setEditedText((prev) => ({ ...prev, [key]: nextText }));
        setPanelMode((prev) => ({ ...prev, [key]: "edit" }));
      }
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

      {/* On-demand Learning & Upgrades drawer */}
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
                Ask anything about your farm, orders, or stock — or tell me to research and draft blogs, social captions, or community posts. You can read and edit every approval before publishing.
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
                      const currentPanel = panelMode[key] || "closed";
                      const blogDraft = blogDrafts[key];
                      const isBlogDirty = Boolean(dirtyBlogKeys[key]);

                      if (isDismissed) return null;

                      const commAudit =
                        art.kind === "community" && currentPanel === "edit"
                          ? auditSeoAndLinks({ content: currentPreview, kind: "community" })
                          : null;
                      const blogAudit =
                        art.kind === "blog" && blogDraft && currentPanel === "edit"
                          ? auditSeoAndLinks({
                              title: blogDraft.title,
                              excerpt: blogDraft.excerpt,
                              seoTitle: blogDraft.seoTitle,
                              seoDescription: blogDraft.seoDescription,
                              content: blogDraft.contentMd,
                              kind: "blog",
                            })
                          : null;

                      return (
                        <article
                          key={key}
                          className="rounded-xl border border-[var(--ide-line)] bg-black/20 p-3.5 text-xs space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm">{blogDraft?.title || art.title}</strong>
                              {art.meta && <span className="opacity-55">· {art.meta}</span>}
                              {isBlogDirty && (
                                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                  Unsaved edits
                                </span>
                              )}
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

                          {/* Compact summary when panel closed */}
                          {currentPanel === "closed" && (
                            <p className="whitespace-pre-line opacity-80 leading-relaxed line-clamp-4">
                              {art.kind === "blog" ? (blogDraft?.excerpt || currentPreview) : (
                                <LadoLinkedText
                                  text={currentPreview}
                                  linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2"
                                />
                              )}
                            </p>
                          )}

                          {/* Full Read View */}
                          {currentPanel === "read" && (
                            <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-[var(--ide-line)] bg-black/30 p-4 space-y-2">
                              {loadingDraftKey === key ? (
                                <p className="opacity-65">Loading full draft…</p>
                              ) : art.kind === "blog" && blogDraft ? (
                                <>
                                  <p className="text-[10px] uppercase tracking-wider text-amber-200/80">
                                    SEO Title: {blogDraft.seoTitle || blogDraft.title} · /blog/{blogDraft.slug}
                                  </p>
                                  {blogDraft.seoDescription && (
                                    <p className="text-[11px] opacity-70 italic">{blogDraft.seoDescription}</p>
                                  )}
                                  <div className="border-t border-[var(--ide-line)] pt-2">
                                    {renderMarkdownPreview(blogDraft.contentMd)}
                                  </div>
                                  {blogDraft.faqs.length > 0 && (
                                    <div className="border-t border-[var(--ide-line)] pt-3 space-y-1.5">
                                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">FAQs</p>
                                      {blogDraft.faqs.map((f, fi) => (
                                        <div key={fi} className="rounded-lg bg-white/5 p-2">
                                          <p className="font-semibold">{f.q}</p>
                                          <p className="mt-0.5 opacity-80">{f.a}</p>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <p className="whitespace-pre-line text-xs leading-6">
                                  <LadoLinkedText
                                    text={currentPreview}
                                    linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2"
                                  />
                                </p>
                              )}
                            </div>
                          )}

                          {/* Inline Blog Editor with SEO + Lado-Only Links */}
                          {currentPanel === "edit" && art.kind === "blog" && (
                            <div className="rounded-lg border border-amber-400/30 bg-black/30 p-3.5 space-y-3">
                              {loadingDraftKey === key || !blogDraft ? (
                                <p className="opacity-65">Loading blog editor…</p>
                              ) : (
                                <>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                                      Edit Blog Draft Before Publishing
                                    </span>
                                    {blogAudit && (
                                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                        SEO {blogAudit.score}/100 · {blogAudit.internalLinks.length} Lado link(s)
                                      </span>
                                    )}
                                  </div>

                                  <label className="block text-[11px] opacity-85">
                                    Title
                                    <input
                                      value={blogDraft.title}
                                      onChange={(e) => updateBlogDraft(key, { title: e.target.value })}
                                      className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs"
                                    />
                                  </label>

                                  <div className="grid gap-2 sm:grid-cols-2">
                                    <label className="block text-[11px] opacity-85">
                                      SEO Title ({blogDraft.seoTitle.length}/65)
                                      <input
                                        value={blogDraft.seoTitle}
                                        onChange={(e) => updateBlogDraft(key, { seoTitle: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs"
                                      />
                                    </label>
                                    <label className="block text-[11px] opacity-85">
                                      SEO Description ({blogDraft.seoDescription.length}/160)
                                      <input
                                        value={blogDraft.seoDescription}
                                        onChange={(e) => updateBlogDraft(key, { seoDescription: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs"
                                      />
                                    </label>
                                  </div>

                                  <label className="block text-[11px] opacity-85">
                                    Excerpt
                                    <textarea
                                      rows={2}
                                      value={blogDraft.excerpt}
                                      onChange={(e) => updateBlogDraft(key, { excerpt: e.target.value })}
                                      className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs"
                                    />
                                  </label>

                                  {/* Lado-Only Internal Links */}
                                  <div className="space-y-1.5 rounded-lg border border-[var(--ide-line)] bg-white/5 p-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                                        Insert Lado Links Only (external links stripped)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateBlogDraft(key, {
                                            contentMd: sanitizeKeepLadoLinks(autoInsertLadoLinks(blogDraft.contentMd, 5)),
                                          })
                                        }
                                        className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                                      >
                                        Auto-Link Lado Pages
                                      </button>
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {LADO_INTERNAL_DESTINATIONS.slice(0, 10).map((d) => (
                                        <button
                                          key={d.href}
                                          type="button"
                                          onClick={() =>
                                            updateBlogDraft(key, {
                                              contentMd: `${blogDraft.contentMd.trimEnd()} [${d.label}](${d.href})`,
                                            })
                                          }
                                          className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-amber-300/60"
                                        >
                                          + {d.shortLabel}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <label className="block text-[11px] opacity-85">
                                    Full Article Content (Markdown)
                                    <textarea
                                      rows={12}
                                      value={blogDraft.contentMd}
                                      onChange={(e) => updateBlogDraft(key, { contentMd: e.target.value })}
                                      className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 p-2.5 font-mono text-[11px] leading-5"
                                    />
                                  </label>

                                  {blogAudit && blogAudit.suggestedKeywords.length > 0 && (
                                    <div className="space-y-1">
                                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                                        Click to add SEO words:
                                      </span>
                                      <div className="flex flex-wrap gap-1">
                                        {blogAudit.suggestedKeywords.map((kw) => (
                                          <button
                                            key={kw}
                                            type="button"
                                            onClick={() =>
                                              updateBlogDraft(key, {
                                                contentMd: `${blogDraft.contentMd.trimEnd()} ${kw}`,
                                              })
                                            }
                                            className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-emerald-300/60"
                                          >
                                            + {kw}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {art.blogId && (
                                      <button
                                        type="button"
                                        disabled={actingKey === key}
                                        onClick={() => void saveBlogDraft(key, art.blogId!)}
                                        className="admin-btn-secondary"
                                      >
                                        {actingKey === key ? "Saving…" : "Save Draft"}
                                      </button>
                                    )}
                                    {art.blogId && (
                                      <Link
                                        href={`/admin/blogs?edit=${encodeURIComponent(art.blogId)}`}
                                        className="text-[11px] underline opacity-80 hover:opacity-100"
                                      >
                                        Open Full SEO Studio ↗
                                      </Link>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )}

                          {/* Inline Community Post Editor with SEO + Lado-Only Links */}
                          {currentPanel === "edit" && art.kind === "community" && (
                            <div className="rounded-lg border border-amber-400/30 bg-black/30 p-3.5 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                                  Edit Community Post ({currentPreview.length}/1500)
                                </span>
                                {commAudit && (
                                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                    SEO {commAudit.score}/100 · {commAudit.internalLinks.length} Lado link(s)
                                  </span>
                                )}
                              </div>

                              <div className="space-y-1.5 rounded-lg border border-[var(--ide-line)] bg-white/5 p-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                                    Insert Lado Links Only
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditedText((prev) => ({
                                        ...prev,
                                        [key]: sanitizeKeepLadoLinks(autoInsertLadoLinks(currentPreview, 3)),
                                      }))
                                    }
                                    className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200"
                                  >
                                    Auto-Link Lado Pages
                                  </button>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {LADO_INTERNAL_DESTINATIONS.slice(0, 10).map((d) => (
                                    <button
                                      key={d.href}
                                      type="button"
                                      onClick={() =>
                                        setEditedText((prev) => ({
                                          ...prev,
                                          [key]: `${currentPreview.trimEnd()} [${d.label}](${d.href})`,
                                        }))
                                      }
                                      className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-amber-300/60"
                                    >
                                      + {d.shortLabel}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <textarea
                                rows={6}
                                maxLength={1500}
                                value={currentPreview}
                                onChange={(e) => setEditedText((prev) => ({ ...prev, [key]: e.target.value }))}
                                className="w-full rounded-lg border border-[var(--ide-line)] bg-black/40 p-2.5 text-xs leading-5"
                              />

                              {commAudit && commAudit.suggestedKeywords.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {commAudit.suggestedKeywords.map((kw) => (
                                    <button
                                      key={kw}
                                      type="button"
                                      onClick={() =>
                                        setEditedText((prev) => ({
                                          ...prev,
                                          [key]: `${currentPreview.trimEnd()} ${kw}`,
                                        }))
                                      }
                                      className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-emerald-300/60"
                                    >
                                      + {kw}
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="rounded-lg bg-white/5 p-2 text-[11px]">
                                <span className="opacity-55 block mb-1">Live preview:</span>
                                <LadoLinkedText
                                  text={currentPreview}
                                  linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2"
                                />
                              </div>

                              {art.communityPostId && !art.runId && (
                                <button
                                  type="button"
                                  disabled={actingKey === key}
                                  onClick={() => void saveMemberCommunityEdit(key, art.communityPostId!, currentPreview, art.authorName)}
                                  className="admin-btn-secondary"
                                >
                                  Save Changes
                                </button>
                              )}
                            </div>
                          )}

                          {/* Action Buttons */}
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
                                {(art.kind === "blog" || art.kind === "community") && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void togglePanel(key, art, "read")}
                                      className={currentPanel === "read" ? "admin-btn-primary" : "admin-btn-secondary"}
                                    >
                                      {currentPanel === "read" ? "Hide Reader" : "Read Full"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void togglePanel(key, art, "edit")}
                                      className={currentPanel === "edit" ? "admin-btn-primary" : "admin-btn-secondary"}
                                    >
                                      {currentPanel === "edit" ? "Close Editor" : "Edit & SEO"}
                                    </button>
                                  </>
                                )}
                                {isOwner && art.kind === "blog" && art.blogId && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void publishBlog(key, art)}
                                    className="admin-btn-primary"
                                  >
                                    {actingKey === key ? "Publishing…" : isBlogDirty ? "Save & Publish to /blog" : "Publish to /blog"}
                                  </button>
                                )}
                                {isOwner && art.kind === "community" && (art.runId || art.communityPostId) && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void publishCommunity(key, art, currentPreview)}
                                    className="admin-btn-primary"
                                  >
                                    {actingKey === key ? "Publishing…" : art.communityPostId && !art.runId ? "Approve & Publish" : "Publish to /community"}
                                  </button>
                                )}
                                {isOwner && (art.kind === "community" || art.kind === "blog") && (
                                  <button
                                    type="button"
                                    disabled={actingKey === key}
                                    onClick={() => void humanize(key, art, currentPreview)}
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
                                    void navigator.clipboard?.writeText(art.kind === "blog" && blogDraft ? blogDraft.contentMd : currentPreview);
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
          placeholder="Ask anything or give a task (Enter to send)…"
          className="max-h-36 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:opacity-45"
        />
        <button
          type="submit"
          disabled={sending || input.trim().length < 2 || !token}
          className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:opacity-40"
        >
          {sending ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
