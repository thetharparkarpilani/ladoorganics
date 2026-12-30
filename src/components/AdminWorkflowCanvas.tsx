"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { sanitizeSafeInternalRoute, type WorkflowNode, type WorkflowNodeType } from "@/lib/knowledge-hub-seed";

export type KnowledgeWorkflowRecord = {
  id: string;
  slug: string;
  name: string;
  category: string;
  summary: string;
  enabled: boolean;
  nodes_json: WorkflowNode[];
  updated_by?: string | null;
  updated_at?: string;
};

type ViewMode = "board" | "list";

const NODE_META: Record<
  WorkflowNodeType,
  { label: string; badge: string; bar: string; ring: string; dot: string }
> = {
  trigger: {
    label: "Starts When",
    badge: "bg-sky-500/20 text-sky-200 border-sky-400/40",
    bar: "bg-sky-400",
    ring: "border-sky-400/35",
    dot: "bg-sky-400",
  },
  data: {
    label: "Gets Data",
    badge: "bg-cyan-500/20 text-cyan-200 border-cyan-400/40",
    bar: "bg-cyan-400",
    ring: "border-cyan-400/35",
    dot: "bg-cyan-400",
  },
  check: {
    label: "Check / Gate",
    badge: "bg-amber-500/20 text-amber-200 border-amber-400/40",
    bar: "bg-amber-400",
    ring: "border-amber-400/35",
    dot: "bg-amber-400",
  },
  action: {
    label: "Process / Work",
    badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    bar: "bg-emerald-400",
    ring: "border-emerald-400/35",
    dot: "bg-emerald-400",
  },
  approval: {
    label: "Your Approval",
    badge: "bg-rose-500/20 text-rose-200 border-rose-400/40",
    bar: "bg-rose-400",
    ring: "border-rose-400/40",
    dot: "bg-rose-400",
  },
  output: {
    label: "Result / Output",
    badge: "bg-violet-500/20 text-violet-200 border-violet-400/40",
    bar: "bg-violet-400",
    ring: "border-violet-400/35",
    dot: "bg-violet-400",
  },
  notify: {
    label: "Result / Notify",
    badge: "bg-violet-500/20 text-violet-200 border-violet-400/40",
    bar: "bg-violet-400",
    ring: "border-violet-400/35",
    dot: "bg-violet-400",
  },
};

const NODE_TYPES: WorkflowNodeType[] = ["trigger", "data", "check", "action", "approval", "output"];
const FILTER_PILLS = [
  "All",
  "Website",
  "Admin",
  "AI Autonomy",
  "Farm ERP",
  "Growth",
  "Security",
  "Operations",
  "Content & SEO",
] as const;

function truncateLine(text: string | undefined, max = 58): string {
  if (!text) return "Click to inspect or edit details";
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function matchesFilter(wf: KnowledgeWorkflowRecord, pill: string, query: string): boolean {
  const hay = `${wf.name} ${wf.category} ${wf.summary} ${(wf.nodes_json || [])
    .map((n) => `${n.title} ${n.detail} ${n.dataSource || ""} ${n.process || ""} ${n.output || ""}`)
    .join(" ")}`.toLowerCase();
  if (pill !== "All" && !`${wf.category} ${wf.name}`.toLowerCase().includes(pill.toLowerCase())) {
    return false;
  }
  return !query || hay.includes(query);
}

function NodeInspector({ node, index, total }: { node: WorkflowNode; index: number; total: number }) {
  const meta = NODE_META[node.type] || NODE_META.action;
  const safeScreen = sanitizeSafeInternalRoute(node.ownerScreen);
  return (
    <div className={`rounded-2xl border ${meta.ring} bg-black/25 p-4 space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ide-line)] pb-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-60">
            Step {index + 1} of {total} · Node Inspector
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{node.title}</h3>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badge}`}>
              {meta.label}
            </span>
          </div>
          {node.detail && <p className="mt-1 text-xs opacity-75">{node.detail}</p>}
        </div>
        {safeScreen && (
          <Link href={safeScreen} className="admin-btn-secondary !px-3 !py-1.5 !text-xs shrink-0">
            Open Live Screen →
          </Link>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
            1. Where Data Comes From
          </p>
          <p className="mt-1.5 text-xs leading-relaxed opacity-90">
            {node.dataSource || "Not specified yet — click Edit Steps to add the exact source page, table, or API."}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
            2. What Happens Inside
          </p>
          <p className="mt-1.5 text-xs leading-relaxed opacity-90">
            {node.process || node.detail || "Not specified yet — click Edit Steps to describe the exact rule or check."}
          </p>
        </div>
        <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-200">
            3. What Comes Out
          </p>
          <p className="mt-1.5 text-xs leading-relaxed opacity-90">
            {node.output || "Not specified yet — click Edit Steps to explain what gets saved or shown next."}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminWorkflowCanvas({
  workflows,
  onSave,
  onCreate,
  onToggle,
  onUpgradeStarters,
  isOwner = false,
  busy,
}: {
  workflows: KnowledgeWorkflowRecord[];
  onSave: (wf: KnowledgeWorkflowRecord) => Promise<boolean>;
  onCreate: (name: string, category: string, summary: string) => Promise<string | null>;
  onToggle: (id: string, enabled: boolean) => Promise<boolean>;
  onUpgradeStarters?: () => Promise<boolean>;
  isOwner?: boolean;
  busy: boolean;
}) {
  const [selectedId, setSelectedId] = useState(workflows[0]?.id || "");
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [filterPill, setFilterPill] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<KnowledgeWorkflowRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Admin · Operations");
  const [newSummary, setNewSummary] = useState("");

  const filteredWorkflows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workflows.filter((wf) => matchesFilter(wf, filterPill, q));
  }, [workflows, filterPill, searchQuery]);

  const active =
    filteredWorkflows.find((w) => w.id === selectedId) ||
    (editing && draft ? workflows.find((w) => w.id === draft.id) || null : null) ||
    filteredWorkflows[0] ||
    null;

  const isDirty = editing && draft && active ? JSON.stringify(draft) !== JSON.stringify(active) : false;

  const confirmDiscardIfDirty = () => {
    if (!isDirty) return true;
    return window.confirm("Discard unsaved changes to this workflow?");
  };

  const missingMetaCount = useMemo(
    () =>
      workflows.filter(
        (w) => !Array.isArray(w.nodes_json) || !w.nodes_json.some((n) => Boolean(n?.dataSource?.trim()))
      ).length,
    [workflows]
  );

  const startEdit = (wf: KnowledgeWorkflowRecord) => {
    setDraft({
      ...wf,
      nodes_json: Array.isArray(wf.nodes_json) ? wf.nodes_json.map((n) => ({ ...n })) : [],
    });
    setEditing(true);
  };

  const updateNode = (index: number, patch: Partial<WorkflowNode>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      nodes_json: draft.nodes_json.map((n, i) => (i === index ? { ...n, ...patch } : n)),
    });
  };

  const moveNode = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = index + dir;
    if (target < 0 || target >= draft.nodes_json.length) return;
    const next = [...draft.nodes_json];
    [next[index], next[target]] = [next[target], next[index]];
    setDraft({ ...draft, nodes_json: next });
    setSelectedNodeIdx(target);
  };

  const removeNode = (index: number) => {
    if (!draft || draft.nodes_json.length <= 1) return;
    const next = draft.nodes_json.filter((_, i) => i !== index);
    setDraft({ ...draft, nodes_json: next });
    setSelectedNodeIdx((prev) => Math.min(prev, Math.max(0, next.length - 1)));
  };

  const addNode = () => {
    if (!draft || draft.nodes_json.length >= 20) return;
    const next = [
      ...draft.nodes_json,
      {
        id: `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        type: "action" as WorkflowNodeType,
        title: "New step",
        detail: "Explain what happens in simple words.",
        dataSource: "",
        process: "",
        output: "",
        ownerScreen: "",
      },
    ];
    setDraft({ ...draft, nodes_json: next });
    setSelectedNodeIdx(next.length - 1);
  };

  const shown = editing && draft ? draft : active;
  const shownNodes = shown?.nodes_json || [];
  const safeNodeIdx = Math.min(selectedNodeIdx, Math.max(0, shownNodes.length - 1));
  const selectedNode = shownNodes[safeNodeIdx] || null;

  return (
    <div className="space-y-4">
      <div className="admin-card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workflows, tables, APIs, pages (e.g. razorpay, blog, stock, sellbird)…"
            aria-label="Search visual workflows"
            className="admin-input min-w-[220px] flex-1 text-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-[var(--ide-line)] bg-black/20 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={`rounded-md px-2.5 py-1 transition ${
                  viewMode === "board" ? "bg-emerald-500/25 font-semibold text-emerald-100" : "opacity-65 hover:opacity-100"
                }`}
              >
                n8n Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-md px-2.5 py-1 transition ${
                  viewMode === "list" ? "bg-emerald-500/25 font-semibold text-emerald-100" : "opacity-65 hover:opacity-100"
                }`}
              >
                Step List
              </button>
            </div>
            {isOwner && onUpgradeStarters && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpgradeStarters()}
                className="admin-btn-secondary !px-2.5 !py-1.5 !text-[11px]"
                title="Adds missing starter docs/flows and upgrades unmodified basic v1 starter flows (never touches edited flows)"
              >
                {missingMetaCount > 0 ? `Upgrade Starter Flows (${missingMetaCount})` : "Refresh Starter Blueprints"}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => setFilterPill(pill)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                filterPill === pill
                  ? "border-emerald-400/50 bg-emerald-500/20 font-semibold text-emerald-100"
                  : "border-[var(--ide-line)] bg-black/15 opacity-70 hover:opacity-100"
              }`}
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        <aside className="admin-card space-y-2 p-3.5">
          <div className="flex items-center justify-between gap-2 pb-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider opacity-70">
              Visual Flows ({filteredWorkflows.length})
            </h3>
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="admin-btn-secondary !px-2.5 !py-1 !text-[11px]"
            >
              {creating ? "Close" : "+ New"}
            </button>
          </div>

          {creating && (
            <form
              className="space-y-2 rounded-xl border border-[var(--ide-line)] bg-black/15 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void onCreate(newName, newCategory, newSummary).then((createdId) => {
                  if (!createdId) return;
                  setSelectedId(createdId);
                  setSelectedNodeIdx(0);
                  setNewName("");
                  setNewSummary("");
                  setCreating(false);
                });
              }}
            >
              <input
                required
                minLength={2}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Workflow name (e.g. Festival Hamper Flow)"
                className="admin-input w-full text-xs"
              />
              <input
                minLength={2}
                maxLength={50}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Group (e.g. Website · Offers)"
                className="admin-input w-full text-xs"
              />
              <textarea
                rows={2}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="1-line summary in plain English…"
                className="admin-input w-full text-xs"
              />
              <button type="submit" disabled={busy} className="admin-btn-primary w-full justify-center">
                Create Workflow
              </button>
            </form>
          )}

          <div className="max-h-[65vh] space-y-1.5 overflow-y-auto pr-1">
            {filteredWorkflows.length === 0 ? (
              <p className="p-2 text-xs opacity-60">No flows match this filter.</p>
            ) : (
              filteredWorkflows.map((wf) => {
                const isActive = active?.id === wf.id;
                const detailedCount = (wf.nodes_json || []).filter((n) => Boolean(n.dataSource?.trim())).length;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => {
                      if (active?.id !== wf.id && !confirmDiscardIfDirty()) return;
                      setSelectedId(wf.id);
                      setSelectedNodeIdx(0);
                      setEditing(false);
                      setDraft(null);
                    }}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                      isActive
                        ? "border-emerald-400/50 bg-emerald-500/10"
                        : "border-[var(--ide-line)] bg-black/10 hover:bg-black/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold">{wf.name}</span>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${wf.enabled ? "bg-emerald-400" : "bg-slate-500"}`}
                        title={wf.enabled ? "Active" : "Paused"}
                      />
                    </div>
                    <p className="mt-0.5 text-[10px] opacity-60">
                      {wf.category} · {(wf.nodes_json || []).length} steps
                      {detailedCount > 0 ? ` · ${detailedCount} mapped` : " · basic"}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="admin-card space-y-4 p-4 sm:p-5">
          {!shown ? (
            <p className="text-sm opacity-65">Pick a workflow on the left or create your first one.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ide-line)] pb-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  {editing && draft ? (
                    <>
                      <input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="admin-input w-full text-base font-semibold"
                        aria-label="Workflow name"
                      />
                      <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
                        <input
                          minLength={2}
                          maxLength={50}
                          value={draft.category}
                          onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                          className="admin-input text-xs"
                          aria-label="Workflow category"
                        />
                        <input
                          value={draft.summary}
                          onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                          className="admin-input text-xs"
                          placeholder="Short plain-English summary…"
                          aria-label="Workflow summary"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300/80">
                        {shown.category} · {shown.enabled ? "Active" : "Paused"} · {shownNodes.length} steps
                      </p>
                      <h2 className="text-lg font-semibold">{shown.name}</h2>
                      <p className="text-xs opacity-75 sm:text-sm">{shown.summary}</p>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {editing && draft ? (
                    <>
                      <button
                        type="button"
                        disabled={busy || draft.name.trim().length < 2 || draft.category.trim().length < 2 || draft.nodes_json.length === 0}
                        onClick={() => {
                          void onSave(draft).then((ok) => {
                            if (!ok) return;
                            setEditing(false);
                            setDraft(null);
                          });
                        }}
                        className="admin-btn-primary disabled:opacity-40"
                      >
                        {busy ? "Saving…" : "Save Flow"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false);
                          setDraft(null);
                        }}
                        className="admin-btn-secondary"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onToggle(shown.id, !shown.enabled)}
                        className="admin-btn-secondary"
                      >
                        {shown.enabled ? "Pause" : "Turn On"}
                      </button>
                      <button type="button" onClick={() => startEdit(shown)} className="admin-btn-primary">
                        Edit Steps
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {NODE_TYPES.map((t) => (
                  <span key={t} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium ${NODE_META[t].badge}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${NODE_META[t].dot}`} />
                    {NODE_META[t].label}
                  </span>
                ))}
              </div>

              {editing && draft ? (
                <div className="space-y-3">
                  {draft.nodes_json.map((node, index) => {
                    const meta = NODE_META[node.type] || NODE_META.action;
                    return (
                      <article key={node.id || index} className={`rounded-2xl border ${meta.ring} bg-black/20 p-4 space-y-2.5`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs font-bold tabular-nums">
                              {index + 1}
                            </span>
                            <select
                              value={node.type}
                              onChange={(e) => updateNode(index, { type: e.target.value as WorkflowNodeType })}
                              aria-label={`Step ${index + 1} type`}
                              className="admin-input !py-1 text-xs"
                            >
                              {NODE_TYPES.map((t) => (
                                <option key={t} value={t}>{NODE_META[t].label}</option>
                              ))}
                              {node.type === "notify" && <option value="notify">Result / Notify</option>}
                            </select>
                          </div>
                          <div className="flex gap-1">
                            <button type="button" onClick={() => moveNode(index, -1)} disabled={index === 0} className="admin-btn-secondary !px-2 !py-1 text-xs disabled:opacity-30" aria-label="Move step up">↑</button>
                            <button type="button" onClick={() => moveNode(index, 1)} disabled={index === draft.nodes_json.length - 1} className="admin-btn-secondary !px-2 !py-1 text-xs disabled:opacity-30" aria-label="Move step down">↓</button>
                            <button type="button" onClick={() => removeNode(index)} disabled={draft.nodes_json.length <= 1} className="admin-btn-secondary !px-2 !py-1 text-xs text-red-200 disabled:opacity-30" aria-label="Remove step">Remove</button>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                          <input
                            value={node.title}
                            onChange={(e) => updateNode(index, { title: e.target.value })}
                            placeholder="Step title…"
                            className="admin-input text-sm font-semibold"
                          />
                          <input
                            value={node.ownerScreen || ""}
                            onChange={(e) => updateNode(index, { ownerScreen: e.target.value })}
                            placeholder="Live screen (e.g. /admin/orders)"
                            className="admin-input text-xs"
                          />
                        </div>
                        <input
                          value={node.detail}
                          onChange={(e) => updateNode(index, { detail: e.target.value })}
                          placeholder="Short 1-line summary…"
                          className="admin-input w-full text-xs"
                        />
                        <div className="grid gap-2 md:grid-cols-3">
                          <textarea
                            rows={2}
                            value={node.dataSource || ""}
                            onChange={(e) => updateNode(index, { dataSource: e.target.value })}
                            placeholder="1. Where data comes from (page, table, API)…"
                            className="admin-input text-xs"
                          />
                          <textarea
                            rows={2}
                            value={node.process || ""}
                            onChange={(e) => updateNode(index, { process: e.target.value })}
                            placeholder="2. What happens inside (rules, checks)…"
                            className="admin-input text-xs"
                          />
                          <textarea
                            rows={2}
                            value={node.output || ""}
                            onChange={(e) => updateNode(index, { output: e.target.value })}
                            placeholder="3. What comes out (saved row, email, screen)…"
                            className="admin-input text-xs"
                          />
                        </div>
                      </article>
                    );
                  })}
                  <button
                    type="button"
                    disabled={draft.nodes_json.length >= 20}
                    onClick={addNode}
                    className="admin-btn-secondary w-full justify-center border-dashed disabled:opacity-40"
                  >
                    {draft.nodes_json.length >= 20 ? "Max 20 steps reached" : "+ Add Next Step"}
                  </button>
                </div>
              ) : viewMode === "board" ? (
                <div className="space-y-4">
                  {/* n8n-style dotted horizontal canvas */}
                  <div
                    className="overflow-x-auto rounded-2xl border border-[var(--ide-line)] p-4 sm:p-5"
                    style={{
                      backgroundImage: "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)",
                      backgroundSize: "18px 18px",
                      backgroundColor: "rgba(0,0,0,0.28)",
                    }}
                  >
                    <div className="flex min-w-max items-center gap-2 py-2">
                      {shownNodes.map((node, index) => {
                        const meta = NODE_META[node.type] || NODE_META.action;
                        const isSelected = index === safeNodeIdx;
                        return (
                          <React.Fragment key={node.id || index}>
                            <button
                              type="button"
                              onClick={() => setSelectedNodeIdx(index)}
                              className={`relative w-[228px] shrink-0 overflow-hidden rounded-2xl border bg-[#0f1f18]/95 text-left shadow-lg transition hover:-translate-y-0.5 ${
                                isSelected ? "border-emerald-300 ring-2 ring-emerald-400/35" : meta.ring
                              }`}
                            >
                              <div className={`h-1.5 w-full ${meta.bar}`} />
                              {index > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border border-emerald-200/60 bg-[#0b1812]"
                                />
                              )}
                              {index < shownNodes.length - 1 && (
                                <span
                                  aria-hidden="true"
                                  className={`absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border border-white/50 ${meta.dot}`}
                                />
                              )}
                              <div className="space-y-2 p-3.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                                    Step {index + 1}
                                  </span>
                                  <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${meta.badge}`}>
                                    {meta.label}
                                  </span>
                                </div>
                                <h3 className="line-clamp-2 text-xs font-semibold leading-snug">{node.title}</h3>
                                <div className="space-y-1 border-t border-white/10 pt-2 text-[10px]">
                                  <p className="truncate opacity-75">
                                    <span className="font-semibold text-cyan-300">IN:</span> {truncateLine(node.dataSource, 42)}
                                  </p>
                                  <p className="truncate opacity-75">
                                    <span className="font-semibold text-violet-300">OUT:</span> {truncateLine(node.output, 42)}
                                  </p>
                                </div>
                              </div>
                            </button>

                            {index < shownNodes.length - 1 && (
                              <div className="flex shrink-0 items-center px-0.5 opacity-60" aria-hidden="true">
                                <span className="h-0.5 w-4 bg-emerald-300/60" />
                                <span className="-ml-1 text-xs text-emerald-200">▸</span>
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  {selectedNode && (
                    <NodeInspector node={selectedNode} index={safeNodeIdx} total={shownNodes.length} />
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {shownNodes.map((node, index) => (
                    <div key={node.id || index} className="space-y-1">
                      <NodeInspector node={node} index={index} total={shownNodes.length} />
                      {index < shownNodes.length - 1 && (
                        <div className="flex justify-center py-0.5 text-xs opacity-50" aria-hidden="true">↓</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
