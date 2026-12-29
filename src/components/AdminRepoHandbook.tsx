"use client";

import React, { useMemo, useState } from "react";
import { REPO_HANDBOOK_ENTRIES, type RepoGuideEntry, type RepoStatus } from "@/lib/knowledge-hub-seed";

const STATUS_META: Record<RepoStatus, { label: string; style: string }> = {
  used_live: { label: "Used Live", style: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200" },
  installed_skill: { label: "Installed Skill", style: "border-sky-400/40 bg-sky-500/15 text-sky-200" },
  reference: { label: "Reference Only", style: "border-amber-400/35 bg-amber-500/15 text-amber-200" },
  optional_future: { label: "Optional Later", style: "border-white/15 bg-white/5 opacity-75" },
};

const GROUPS: Array<RepoGuideEntry["group"]> = [
  "Agent Workflows & Memory",
  "Web, UI, Design & Video",
  "SEO, AI Search & Audits",
  "Selling, CRM & Support",
];

export default function AdminRepoHandbook({
  onSaveNoteToDoc,
}: {
  onSaveNoteToDoc: (entry: RepoGuideEntry) => void;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  const counts = useMemo(() => {
    const out = { used_live: 0, installed_skill: 0, reference: 0, optional_future: 0 };
    for (const r of REPO_HANDBOOK_ENTRIES) out[r.status] += 1;
    return out;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REPO_HANDBOOK_ENTRIES.filter((entry) => {
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (groupFilter !== "all" && entry.group !== groupFilter) return false;
      if (!q) return true;
      return `${entry.name} ${entry.simpleWhat} ${entry.howLadoUses} ${entry.howToUse} ${entry.group}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, statusFilter, groupFilter]);

  return (
    <div className="space-y-4">
      <section className="admin-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              All {REPO_HANDBOOK_ENTRIES.length} GitHub Repos — Plain-English Guide
            </h2>
            <p className="mt-1 text-xs opacity-70">
              Every tool you saved across all 4 groups, explained simply: what it is, whether Lado Organics uses it right now, and how it helps your business.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className={`rounded-full border px-2.5 py-0.5 ${STATUS_META.used_live.style}`}>
              {counts.used_live} Used Live
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 ${STATUS_META.installed_skill.style}`}>
              {counts.installed_skill} Installed
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 ${STATUS_META.reference.style}`}>
              {counts.reference} Reference
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 ${STATUS_META.optional_future.style}`}>
              {counts.optional_future} Optional Later
            </span>
          </div>
        </div>

        <div className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_200px_220px]">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search repos (e.g. sellbird, remotion, seo, supabase)…"
            aria-label="Search GitHub repos handbook"
            className="admin-input w-full text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by usage status"
            className="admin-input text-xs"
          >
            <option value="all">All statuses ({REPO_HANDBOOK_ENTRIES.length})</option>
            <option value="used_live">Used Live ({counts.used_live})</option>
            <option value="installed_skill">Installed Skill ({counts.installed_skill})</option>
            <option value="reference">Reference Only ({counts.reference})</option>
            <option value="optional_future">Optional Later ({counts.optional_future})</option>
          </select>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter by group"
            className="admin-input text-xs"
          >
            <option value="all">All 4 groups</option>
            {GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="admin-card p-6 text-sm opacity-65 md:col-span-2">
            No repos match your filter. Clear search to see all {REPO_HANDBOOK_ENTRIES.length} repos.
          </div>
        ) : (
          filtered.map((entry) => {
            const st = STATUS_META[entry.status];
            return (
              <article key={entry.name} className="admin-card flex flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider opacity-55">{entry.group}</p>
                      <a
                        href={entry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 block truncate text-sm font-semibold text-emerald-300 hover:underline"
                      >
                        {entry.name} ↗
                      </a>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${st.style}`}>
                      {st.label}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    <strong>What it is:</strong> <span className="opacity-85">{entry.simpleWhat}</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    <strong>For Lado Organics:</strong> <span className="opacity-85">{entry.howLadoUses}</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    <strong>How to use it:</strong> <span className="opacity-80">{entry.howToUse}</span>
                  </p>
                </div>
                <div className="flex justify-end border-t border-[var(--ide-line)] pt-2">
                  <button
                    type="button"
                    onClick={() => onSaveNoteToDoc(entry)}
                    className="admin-btn-secondary !px-2.5 !py-1 !text-[11px]"
                  >
                    + Add Editable Note in Docs
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
