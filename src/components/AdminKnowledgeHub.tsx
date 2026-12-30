"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getAdminClientToken } from "@/lib/admin-client";
import AdminAIKnowledge from "@/components/AdminAIKnowledge";
import AdminWorkflowCanvas, { type KnowledgeWorkflowRecord } from "@/components/AdminWorkflowCanvas";
import AdminRepoHandbook from "@/components/AdminRepoHandbook";
import { KNOWLEDGE_FOLDERS, REPO_HANDBOOK_ENTRIES, type RepoGuideEntry } from "@/lib/knowledge-hub-seed";

type KnowledgeDoc = {
  id: string;
  slug: string;
  folder: string;
  title: string;
  summary: string;
  content_md: string;
  checklist_json: string[];
  tags: string[];
  is_pinned: boolean;
  sync_to_ai: boolean;
  status: string;
  sort_order: number;
  updated_by?: string | null;
  updated_at?: string;
};

type LiveStats = {
  active_agents?: number;
  evolved_skills?: number;
  published_blogs?: number;
  draft_blogs?: number;
  active_products?: number;
};

type HubTab = "overview" | "docs" | "workflows" | "repos" | "ai";

const PLAIN_FLOW_CARDS = [
  {
    step: "1. Storefront & Shopping",
    href: "/admin/orders",
    plain: "Visitors explore ladoorganics.in, add A2 Bilona Ghee, Dhoop, Kechua Khad, or Bhunga Stays to cart, and pay via Razorpay, Manual UPI, or COD.",
    youDo: "Confirm Manual UPI/COD orders in Orders and pack with batch code.",
  },
  {
    step: "2. Autonomous Daily AI",
    href: "/admin/agents",
    plain: "Every morning at 5:30 AM IST your 16 agents check orders, stock, support, SEO, and batches, then upgrade their own skills and draft 1 SEO blog + 1 community post + 3 social ideas.",
    youDo: "Read drafts and click Publish only when happy.",
  },
  {
    step: "3. Smart Token-Saving Chat",
    href: "/admin/ai-knowledge",
    plain: "Customer questions check published FAQs first, then learned cached answers (0 tokens), calling Gemini only for brand-new questions.",
    youDo: "Approve repeat answers in AI Q&A & Skills.",
  },
  {
    step: "4. Safe Community Circle",
    href: "/admin/community",
    plain: "Login-protected member space. Outside links are blocked automatically so nobody leaves your site. Official farm posts show Admin Post + your logo.",
    youDo: "Review only flagged/held posts.",
  },
  {
    step: "5. Farm ERP & Batch Trace",
    href: "/admin/erp",
    plain: "Logs Tharparkar cattle, milk yields, Bilona ghee batches, cow-dung dhoop, and biogas-slurry vermicompost. Buyers check real jar codes on /trace.",
    youDo: "Approve finished batches before dispatch.",
  },
  {
    step: "6. B2B Growth (Sellbird)",
    href: "/admin/customers",
    plain: "Local Sellbird finds cafes, organic stores, clinics, nurseries & hotels via TinyFish, checks emails with Reoon, and drafts outreach via Gmail.",
    youDo: "Approve each email in Sellbird before it sends.",
  },
];

function renderSimpleMarkdown(md: string) {
  const lines = String(md || "").split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith("# ")) return <h2 key={i} className="pt-2 text-xl font-semibold">{trimmed.slice(2)}</h2>;
    if (trimmed.startsWith("## ")) return <h3 key={i} className="pt-2 text-base font-semibold text-emerald-300/90">{trimmed.slice(3)}</h3>;
    if (trimmed.startsWith("- ") || /^\d+\.\s/.test(trimmed)) {
      return (
        <p key={i} className="pl-4 text-sm leading-relaxed opacity-90">
          {trimmed.startsWith("- ") ? "• " : ""}
          {trimmed.replace(/^- /, "").replace(/\*\*/g, "")}
        </p>
      );
    }
    return <p key={i} className="text-sm leading-relaxed opacity-90">{trimmed.replace(/\*\*/g, "")}</p>;
  });
}

export default function AdminKnowledgeHub() {
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<HubTab>("overview");
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [workflows, setWorkflows] = useState<KnowledgeWorkflowRecord[]>([]);
  const [liveStats, setLiveStats] = useState<LiveStats>({});
  const [selectedDocId, setSelectedDocId] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [editingDoc, setEditingDoc] = useState(false);
  const [creatingDoc, setCreatingDoc] = useState(false);
  const [docDraft, setDocDraft] = useState({
    id: "",
    folder: "Startup & Business",
    title: "",
    summary: "",
    contentMd: "",
    checklistText: "",
    tagsText: "",
    isPinned: false,
    syncToAi: false,
  });
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadHub = useCallback(async (t: string) => {
    const res = await fetch("/api/admin/knowledge-hub", {
      headers: { "x-admin-token": t },
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Unable to load Knowledge Hub.");
    const nextDocs = Array.isArray(data?.docs) ? (data.docs as KnowledgeDoc[]) : [];
    setDocs(nextDocs);
    setWorkflows(Array.isArray(data?.workflows) ? (data.workflows as KnowledgeWorkflowRecord[]) : []);
    setLiveStats((data?.liveStats || {}) as LiveStats);
    setIsOwner(Boolean(data?.isOwner));
    setSelectedDocId((prev) => prev || nextDocs[0]?.id || "");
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
        await loadHub(t);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load Knowledge Hub.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [loadHub]);

  const callHub = async (payload: Record<string, unknown>, okMsg: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/knowledge-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not save change.");
      if (okMsg) setNotice(okMsg);
      await loadHub(token);
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save change.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return docs.filter((d) =>
      !q || `${d.title} ${d.folder} ${d.summary} ${d.content_md} ${(d.tags || []).join(" ")}`.toLowerCase().includes(q)
    );
  }, [docs, docSearch]);

  const activeDoc = filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0] || null;

  const openEditDoc = (doc: KnowledgeDoc) => {
    setCreatingDoc(false);
    setDocDraft({
      id: doc.id,
      folder: doc.folder,
      title: doc.title,
      summary: doc.summary || "",
      contentMd: doc.content_md || "",
      checklistText: (doc.checklist_json || []).join("\n"),
      tagsText: (doc.tags || []).join(", "),
      isPinned: doc.is_pinned,
      syncToAi: doc.sync_to_ai,
    });
    setEditingDoc(true);
  };

  const openNewDoc = (prefill?: Partial<typeof docDraft>) => {
    setEditingDoc(false);
    setCreatingDoc(true);
    setDocDraft({
      id: "",
      folder: prefill?.folder || "Notes & Ideas",
      title: prefill?.title || "",
      summary: prefill?.summary || "",
      contentMd: prefill?.contentMd || "",
      checklistText: prefill?.checklistText || "",
      tagsText: prefill?.tagsText || "",
      isPinned: Boolean(prefill?.isPinned),
      syncToAi: isOwner ? (prefill?.syncToAi ?? true) : false,
    });
    setTab("docs");
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      action: creatingDoc ? "create_doc" : "update_doc",
      ...(creatingDoc ? {} : { id: docDraft.id }),
      folder: docDraft.folder,
      title: docDraft.title,
      summary: docDraft.summary,
      contentMd: docDraft.contentMd,
      checklist: docDraft.checklistText.split("\n").map((s) => s.trim()).filter(Boolean),
      tags: docDraft.tagsText.split(",").map((s) => s.trim()).filter(Boolean),
      isPinned: docDraft.isPinned,
      syncToAi: isOwner ? docDraft.syncToAi : false,
    };
    const res = await callHub(payload, creatingDoc ? "New doc saved!" : "Doc updated!");
    if (res?.doc?.id) {
      setSelectedDocId(String(res.doc.id));
      setEditingDoc(false);
      setCreatingDoc(false);
    }
  };

  const exportDocMarkdown = (doc: KnowledgeDoc) => {
    const body = `# ${doc.title}\n\n${doc.summary ? `> ${doc.summary}\n\n` : ""}${doc.content_md}\n${
      (doc.checklist_json || []).length
        ? `\n## Checklist\n${doc.checklist_json.map((c) => `- [ ] ${c}`).join("\n")}\n`
        : ""
    }`;
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${doc.slug || "lado-doc"}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRepoNote = (entry: RepoGuideEntry) => {
    openNewDoc({
      folder: "Tools & Repos",
      title: `Notes: ${entry.name}`,
      summary: entry.simpleWhat,
      contentMd: `# ${entry.name}\n\nLink: ${entry.url}\n\n## What It Does\n${entry.simpleWhat}\n\n## How It Helps Lado Organics\n${entry.howLadoUses}\n\n## How To Use It\n${entry.howToUse}\n\n## My Notes\n- `,
      tagsText: "repo, tool",
      syncToAi: false,
    });
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300/80">
            Founder Handbook · Notion + n8n Visual Flows
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Knowledge Hub</h1>
          <p className="mt-1 text-sm opacity-70">
            Your entire startup ({docs.length} docs), {workflows.length} deep n8n-style workflows (source → process → output), and all {REPO_HANDBOOK_ENTRIES.length} GitHub repos — written in plain everyday English.
          </p>
        </div>
        <button type="button" onClick={() => openNewDoc()} className="admin-btn-primary">
          + New Doc
        </button>
      </header>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Knowledge Hub sections">
        {(
          [
            ["overview", "How It Works"],
            ["docs", `Docs (${docs.length})`],
            ["workflows", `Workflows (${workflows.length})`],
            ["repos", `${REPO_HANDBOOK_ENTRIES.length} Repos Guide`],
            ["ai", "AI Q&A & Skills"],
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
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{notice}</p>}
      {loading && tab !== "ai" && <p className="text-xs opacity-60">Loading Knowledge Hub…</p>}
      {!loading && !token && tab !== "ai" && tab !== "repos" && (
        <div className="admin-card p-6 text-sm">
          Your admin session is missing or expired. Please sign in again to view and edit Knowledge Hub docs and workflows.
        </div>
      )}

      {!loading && tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Knowledge Docs", docs.length],
              ["Visual Workflows", workflows.length],
              ["GitHub Repos", REPO_HANDBOOK_ENTRIES.length],
              ["Active Products", liveStats.active_products ?? "—"],
              ["Drafts Awaiting You", liveStats.draft_blogs ?? "—"],
              ["Active Agents", liveStats.active_agents ?? "—"],
            ].map(([label, val]) => (
              <div key={String(label)} className="admin-card px-3.5 py-3">
                <p className="text-[11px] opacity-60">{label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{val}</p>
              </div>
            ))}
          </div>

          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {PLAIN_FLOW_CARDS.map((card) => (
              <article key={card.step} className="admin-card flex flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-emerald-200">{card.step}</h2>
                  <p className="text-xs leading-relaxed opacity-85">{card.plain}</p>
                  <p className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1.5 text-[11px]">
                    <strong>Your job:</strong> {card.youDo}
                  </p>
                </div>
                {card.step.startsWith("3.") ? (
                  <button type="button" onClick={() => setTab("ai")} className="text-left text-xs font-semibold text-emerald-300 hover:underline">
                    Open AI Q&amp;A &amp; Skills →
                  </button>
                ) : (
                  <Link href={card.href} className="text-xs font-semibold text-emerald-300 hover:underline">
                    Open this area →
                  </Link>
                )}
              </article>
            ))}
          </section>

          <section className="admin-card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <h2 className="text-sm font-semibold">Want to jump straight in?</h2>
              <p className="mt-0.5 text-xs opacity-70">Read your editable startup handbook, tweak a visual n8n-style workflow, or browse every single repo in simple words.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setTab("docs")} className="admin-btn-primary">Open Startup Docs</button>
              <button type="button" onClick={() => setTab("workflows")} className="admin-btn-secondary">Open Visual Workflows</button>
              <button type="button" onClick={() => setTab("repos")} className="admin-btn-secondary">Read {REPO_HANDBOOK_ENTRIES.length} Repos Guide</button>
            </div>
          </section>
        </div>
      )}

      {!loading && tab === "docs" && (
        <div className="grid gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="admin-card space-y-3 p-3.5">
            <input
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Search docs & SOPs…"
              aria-label="Search knowledge documents"
              className="admin-input w-full text-xs"
            />
            <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {KNOWLEDGE_FOLDERS.map((folder) => {
                const folderDocs = filteredDocs.filter((d) => d.folder === folder);
                if (!folderDocs.length) return null;
                return (
                  <div key={folder} className="space-y-1">
                    <p className="px-1 text-[10px] font-bold uppercase tracking-wider opacity-50">{folder}</p>
                    {folderDocs.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDocId(d.id);
                          setEditingDoc(false);
                          setCreatingDoc(false);
                        }}
                        className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                          activeDoc?.id === d.id && !creatingDoc
                            ? "border-emerald-400/50 bg-emerald-500/10 font-semibold"
                            : "border-transparent hover:bg-black/15"
                        }`}
                      >
                        {d.is_pinned ? "📌 " : ""}{d.title}
                        {d.sync_to_ai && <span className="ml-1 text-[9px] text-emerald-300">· AI</span>}
                      </button>
                    ))}
                  </div>
                );
              })}
              {filteredDocs.filter((d) => !KNOWLEDGE_FOLDERS.includes(d.folder as (typeof KNOWLEDGE_FOLDERS)[number])).length > 0 && (
                <div className="space-y-1">
                  <p className="px-1 text-[10px] font-bold uppercase tracking-wider opacity-50">Other</p>
                  {filteredDocs
                    .filter((d) => !KNOWLEDGE_FOLDERS.includes(d.folder as (typeof KNOWLEDGE_FOLDERS)[number]))
                    .map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDocId(d.id);
                          setEditingDoc(false);
                          setCreatingDoc(false);
                        }}
                        className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                          activeDoc?.id === d.id && !creatingDoc
                            ? "border-emerald-400/50 bg-emerald-500/10 font-semibold"
                            : "border-transparent hover:bg-black/15"
                        }`}
                      >
                        {d.is_pinned ? "📌 " : ""}{d.title}
                        {d.sync_to_ai && <span className="ml-1 text-[9px] text-emerald-300">· AI</span>}
                      </button>
                    ))}
                </div>
              )}
            </div>
          </aside>

          <section className="admin-card p-5 sm:p-6">
            {(editingDoc || creatingDoc) ? (
              <form onSubmit={(e) => void handleSaveDoc(e)} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">{creatingDoc ? "Create New Document" : "Edit Document"}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDoc(false);
                      setCreatingDoc(false);
                    }}
                    className="admin-btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-[200px_1fr]">
                  <select
                    value={docDraft.folder}
                    onChange={(e) => setDocDraft({ ...docDraft, folder: e.target.value })}
                    aria-label="Document folder"
                    className="admin-input text-xs"
                  >
                    {KNOWLEDGE_FOLDERS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                    {!KNOWLEDGE_FOLDERS.includes(docDraft.folder as (typeof KNOWLEDGE_FOLDERS)[number]) && docDraft.folder && (
                      <option value={docDraft.folder}>{docDraft.folder}</option>
                    )}
                  </select>
                  <input
                    required
                    minLength={2}
                    value={docDraft.title}
                    onChange={(e) => setDocDraft({ ...docDraft, title: e.target.value })}
                    placeholder="Clear document title…"
                    className="admin-input text-sm font-semibold"
                  />
                </div>
                <input
                  value={docDraft.summary}
                  onChange={(e) => setDocDraft({ ...docDraft, summary: e.target.value })}
                  placeholder="Short 1-line summary in plain English…"
                  className="admin-input w-full text-xs"
                />
                <textarea
                  rows={12}
                  value={docDraft.contentMd}
                  onChange={(e) => setDocDraft({ ...docDraft, contentMd: e.target.value })}
                  placeholder="Write your notes cleanly (# Heading, ## Subheading, - Bullet point)…"
                  className="admin-input w-full font-mono text-xs leading-relaxed"
                />
                <textarea
                  rows={3}
                  value={docDraft.checklistText}
                  onChange={(e) => setDocDraft({ ...docDraft, checklistText: e.target.value })}
                  placeholder="Optional checklist (one item per line)…"
                  className="admin-input w-full text-xs"
                />
                <input
                  value={docDraft.tagsText}
                  onChange={(e) => setDocDraft({ ...docDraft, tagsText: e.target.value })}
                  placeholder="Tags separated by commas (e.g. startup, ghee, sop)"
                  className="admin-input w-full text-xs"
                />
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={docDraft.isPinned}
                      onChange={(e) => setDocDraft({ ...docDraft, isPinned: e.target.checked })}
                    />
                    Pin to top
                  </label>
                  {isOwner && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={docDraft.syncToAi}
                        onChange={(e) => setDocDraft({ ...docDraft, syncToAi: e.target.checked })}
                      />
                      Share with AI agents (owner-verified fact for Lado AI)
                    </label>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="submit" disabled={busy} className="admin-btn-primary">
                    {busy ? "Saving…" : creatingDoc ? "Save New Doc" : "Save Changes"}
                  </button>
                </div>
              </form>
            ) : !activeDoc ? (
              <p className="text-sm opacity-65">Select a doc on the left or click &ldquo;+ New Doc&rdquo;.</p>
            ) : (
              <article className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ide-line)] pb-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300/80">
                      {activeDoc.folder}
                      {activeDoc.sync_to_ai ? " · Shared with AI agents" : ""}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold">{activeDoc.title}</h2>
                    {activeDoc.summary && <p className="mt-1 text-sm opacity-75">{activeDoc.summary}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(!activeDoc.sync_to_ai || isOwner) && (
                      <>
                        <button type="button" onClick={() => openEditDoc(activeDoc)} className="admin-btn-primary">
                          Edit Doc
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => exportDocMarkdown(activeDoc)} className="admin-btn-secondary">
                      Download .md
                    </button>
                    {(!activeDoc.sync_to_ai || isOwner) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Archive "${activeDoc.title}"? You can ask support to restore it later.`)) return;
                          void callHub({ action: "archive_doc", id: activeDoc.id }, "Document archived.").then((res) => {
                            if (res) setSelectedDocId("");
                          });
                        }}
                        className="admin-btn-secondary text-red-200"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">{renderSimpleMarkdown(activeDoc.content_md)}</div>

                {(activeDoc.checklist_json || []).length > 0 && (
                  <div className="rounded-xl border border-[var(--ide-line)] bg-black/15 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300/80">Simple Checklist</h3>
                    {activeDoc.checklist_json.map((item, idx) => (
                      <p key={idx} className="text-xs opacity-85">☐ {item}</p>
                    ))}
                  </div>
                )}

                <p className="border-t border-[var(--ide-line)] pt-3 text-[11px] opacity-55">
                  Last updated {activeDoc.updated_at ? new Date(activeDoc.updated_at).toLocaleString("en-IN") : "recently"}
                  {activeDoc.updated_by ? ` by ${activeDoc.updated_by}` : ""}
                </p>
              </article>
            )}
          </section>
        </div>
      )}

      {!loading && tab === "workflows" && (
        <AdminWorkflowCanvas
          workflows={workflows}
          isOwner={isOwner}
          busy={busy}
          onUpgradeStarters={async () => {
            const res = await callHub({ action: "upgrade_starter_blueprints" }, "");
            if (res) {
              setNotice(
                `Refreshed: ${Number(res.addedDocs || 0)} new doc(s), ${Number(res.addedWorkflows || 0)} new flow(s), ${Number(res.upgradedWorkflows || 0)} basic flow(s) upgraded.`
              );
            }
            return Boolean(res);
          }}
          onSave={async (wf) => {
            const res = await callHub(
              {
                action: "save_workflow",
                id: wf.id,
                name: wf.name,
                category: wf.category,
                summary: wf.summary,
                enabled: wf.enabled,
                nodes: wf.nodes_json,
              },
              "Workflow saved!"
            );
            return Boolean(res);
          }}
          onCreate={async (name, category, summary) => {
            const res = await callHub({ action: "create_workflow", name, category, summary }, "New workflow created!");
            return res?.workflow?.id ? String(res.workflow.id) : null;
          }}
          onToggle={async (id, enabled) => {
            const res = await callHub({ action: "toggle_workflow", id, enabled }, enabled ? "Workflow turned on." : "Workflow paused.");
            return Boolean(res);
          }}
        />
      )}

      {tab === "repos" && <AdminRepoHandbook onSaveNoteToDoc={handleRepoNote} />}

      {tab === "ai" && <AdminAIKnowledge />}
    </div>
  );
}
