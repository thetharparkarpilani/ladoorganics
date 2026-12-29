"use client";

import React, { useState } from "react";
import type { WorkflowNode, WorkflowNodeType } from "@/lib/knowledge-hub-seed";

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

const NODE_META: Record<WorkflowNodeType, { label: string; badge: string; ring: string }> = {
  trigger: { label: "Starts When", badge: "bg-sky-500/20 text-sky-200 border-sky-400/40", ring: "border-sky-400/35" },
  check: { label: "Check / Filter", badge: "bg-amber-500/20 text-amber-200 border-amber-400/40", ring: "border-amber-400/35" },
  action: { label: "Automatic Step", badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40", ring: "border-emerald-400/35" },
  approval: { label: "Your Approval", badge: "bg-rose-500/20 text-rose-200 border-rose-400/40", ring: "border-rose-400/40" },
  notify: { label: "Result / Notify", badge: "bg-violet-500/20 text-violet-200 border-violet-400/40", ring: "border-violet-400/35" },
};

const NODE_TYPES: WorkflowNodeType[] = ["trigger", "check", "action", "approval", "notify"];

export default function AdminWorkflowCanvas({
  workflows,
  onSave,
  onCreate,
  onToggle,
  busy,
}: {
  workflows: KnowledgeWorkflowRecord[];
  onSave: (wf: KnowledgeWorkflowRecord) => Promise<boolean>;
  onCreate: (name: string, category: string, summary: string) => Promise<boolean>;
  onToggle: (id: string, enabled: boolean) => Promise<boolean>;
  busy: boolean;
}) {
  const [selectedId, setSelectedId] = useState(workflows[0]?.id || "");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<KnowledgeWorkflowRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Operations");
  const [newSummary, setNewSummary] = useState("");

  const active =
    workflows.find((w) => w.id === selectedId) ||
    workflows[0] ||
    null;

  const startEdit = (wf: KnowledgeWorkflowRecord) => {
    setDraft({
      ...wf,
      nodes_json: Array.isArray(wf.nodes_json) ? wf.nodes_json.map((n) => ({ ...n })) : [],
    });
    setEditing(true);
  };

  const updateNode = (index: number, patch: Partial<WorkflowNode>) => {
    if (!draft) return;
    const next = draft.nodes_json.map((n, i) => (i === index ? { ...n, ...patch } : n));
    setDraft({ ...draft, nodes_json: next });
  };

  const moveNode = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = index + dir;
    if (target < 0 || target >= draft.nodes_json.length) return;
    const next = [...draft.nodes_json];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    setDraft({ ...draft, nodes_json: next });
  };

  const removeNode = (index: number) => {
    if (!draft) return;
    setDraft({ ...draft, nodes_json: draft.nodes_json.filter((_, i) => i !== index) });
  };

  const addNode = () => {
    if (!draft || draft.nodes_json.length >= 20) return;
    setDraft({
      ...draft,
      nodes_json: [
        ...draft.nodes_json,
        {
          id: `step-${Date.now().toString(36)}`,
          type: "action",
          title: "New step",
          detail: "Describe what happens in simple words.",
        },
      ],
    });
  };

  const shown = editing && draft ? draft : active;

  return (
    <div className="grid gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="admin-card space-y-2 p-3.5">
        <div className="flex items-center justify-between gap-2 pb-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider opacity-70">
            Visual Flows ({workflows.length})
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
              void onCreate(newName, newCategory, newSummary).then((ok) => {
                if (!ok) return;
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
              placeholder="Group (e.g. Sales, Farm ERP)"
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

        <div className="space-y-1.5">
          {workflows.map((wf) => {
            const isActive = active?.id === wf.id;
            return (
              <button
                key={wf.id}
                type="button"
                onClick={() => {
                  setSelectedId(wf.id);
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
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="admin-card space-y-5 p-5">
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
                    <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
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
                      {shown.category} · {shown.enabled ? "Active" : "Paused"}
                    </p>
                    <h2 className="text-lg font-semibold">{shown.name}</h2>
                    <p className="text-sm opacity-75">{shown.summary}</p>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {editing && draft ? (
                  <>
                    <button
                      type="button"
                      disabled={busy || draft.name.trim().length < 2 || draft.nodes_json.length === 0}
                      onClick={() => {
                        void onSave(draft).then((ok) => {
                          if (!ok) return;
                          setEditing(false);
                          setDraft(null);
                        });
                      }}
                      className="admin-btn-primary disabled:opacity-40"
                    >
                      Save Flow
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

            <div className="flex flex-wrap gap-2 text-[10px]">
              {NODE_TYPES.map((t) => (
                <span key={t} className={`rounded-full border px-2.5 py-0.5 font-medium ${NODE_META[t].badge}`}>
                  {NODE_META[t].label}
                </span>
              ))}
            </div>

            {/* n8n-style connected vertical/step canvas */}
            <div className="space-y-1">
              {(shown.nodes_json || []).map((node, index) => {
                const meta = NODE_META[node.type] || NODE_META.action;
                return (
                  <div key={node.id || index} className="flex flex-col items-stretch">
                    <article className={`rounded-2xl border ${meta.ring} bg-black/20 p-4 shadow-sm`}>
                      {editing && draft ? (
                        <div className="space-y-2">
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
                              </select>
                            </div>
                            <div className="flex gap-1">
                              <button type="button" onClick={() => moveNode(index, -1)} disabled={index === 0} className="admin-btn-secondary !px-2 !py-1 text-xs disabled:opacity-30" aria-label="Move step up">↑</button>
                              <button type="button" onClick={() => moveNode(index, 1)} disabled={index === draft.nodes_json.length - 1} className="admin-btn-secondary !px-2 !py-1 text-xs disabled:opacity-30" aria-label="Move step down">↓</button>
                              <button type="button" onClick={() => removeNode(index)} className="admin-btn-secondary !px-2 !py-1 text-xs text-red-200" aria-label="Remove step">Remove</button>
                            </div>
                          </div>
                          <input
                            value={node.title}
                            onChange={(e) => updateNode(index, { title: e.target.value })}
                            placeholder="Step title…"
                            className="admin-input w-full text-sm font-semibold"
                          />
                          <textarea
                            rows={2}
                            value={node.detail}
                            onChange={(e) => updateNode(index, { detail: e.target.value })}
                            placeholder="Explain clearly what happens at this step…"
                            className="admin-input w-full text-xs"
                          />
                        </div>
                      ) : (
                        <div className="flex items-start gap-3">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold tabular-nums">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold">{node.title}</h3>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badge}`}>
                                {meta.label}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed opacity-80">{node.detail}</p>
                          </div>
                        </div>
                      )}
                    </article>

                    {index < shown.nodes_json.length - 1 && (
                      <div className="flex justify-center py-1" aria-hidden="true">
                        <span className="text-xs opacity-50">↓</span>
                      </div>
                    )}
                  </div>
                );
              })}

              {editing && (
                <button
                  type="button"
                  disabled={draft ? draft.nodes_json.length >= 20 : false}
                  onClick={addNode}
                  className="admin-btn-secondary mt-3 w-full justify-center border-dashed disabled:opacity-40"
                >
                  {draft && draft.nodes_json.length >= 20 ? "Max 20 steps reached" : "+ Add Next Step"}
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
