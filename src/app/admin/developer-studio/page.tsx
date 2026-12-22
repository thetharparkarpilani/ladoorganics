"use client";

import { useCallback, useEffect, useState } from "react";
import { getAdminClientToken } from "@/lib/admin-client";

type StudioData = {
  configured: boolean; repository: string; defaultBranch?: string; checkedAt: string; message?: string; error?: string;
  permissions?: { read: boolean; write: boolean };
  currentPath?: string; fileTree?: Array<{ name: string; path: string; type: string; size: number; sha: string }>;
  filePreview?: { path: string; sha: string; size: number; content: string | null; truncated: boolean } | null;
  permissionsRequired?: string[];
  branches: Array<{ name: string; protected: boolean; sha: string }>;
  pullRequests: Array<{ number: number; title: string; draft: boolean; url: string; updatedAt: string; branch: string; sha: string; base: string }>;
  workflowRuns: Array<{ id: number; name: string; title: string; status: string; conclusion: string | null; url: string; branch: string; sha: string; updatedAt: string }>;
  commits: Array<{ sha: string; message: string; url: string; date: string | null }>;
};

const shortSha = (sha: string) => sha.slice(0, 7);
const tone = (status: string) => status === "success" || status === "completed" ? "text-emerald-300" : status === "failure" || status === "cancelled" ? "text-rose-300" : status === "in_progress" || status === "queued" ? "text-amber-200" : "text-white/55";

export default function DeveloperStudioPage() {
  const [data, setData] = useState<StudioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filePath, setFilePath] = useState("");

  const load = useCallback(async (refresh = false, path = "") => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Sign in again.");
      const query = path ? "?path=" + encodeURIComponent(path) : "";
      const response = await fetch("/api/admin/developer-studio" + query, { headers: { "x-admin-token": token }, cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Developer Studio is unavailable.");
      setData(payload);
      setFilePath(path);
    } catch (e) { setError(e instanceof Error ? e.message : "Developer Studio is unavailable."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <div className="space-y-6 text-emerald-50">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-[10px] font-bold tracking-[.25em] text-emerald-300/60">ENGINEERING / REPOSITORY CONTROL</p><h1 className="mt-2 text-3xl font-semibold">Developer Studio</h1><p className="mt-2 max-w-3xl text-sm text-emerald-50/55">A source-backed engineering cockpit for repository health, branches, pull requests and CI. Inspection is read-only; code edits, merges and deployments stay behind explicit owner approval.</p></div>
      <button type="button" onClick={() => void load(true)} disabled={loading || refreshing} className="rounded-lg border border-emerald-200/20 bg-emerald-300/10 px-4 py-2 text-sm text-emerald-100 disabled:opacity-50">{refreshing ? "Refreshing…" : "↻ Refresh evidence"}</button>
    </header>
    {error && <p role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/10 p-3 text-sm text-rose-200">{error}</p>}
    {loading && <div className="rounded-xl border border-white/10 bg-[#0d1914] p-6 text-sm text-white/55">Loading repository evidence…</div>}
    {!loading && data && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[{label:"Repository",value:data.repository},{label:"Default branch",value:data.defaultBranch || "—"},{label:"Open pull requests",value:String(data.pullRequests.length)},{label:"Recent CI runs",value:String(data.workflowRuns.length)}].map(item=><div key={item.label} className="min-w-0 rounded-xl border border-emerald-200/10 bg-[#0d1914] p-4"><p className="text-[10px] uppercase tracking-widest text-emerald-100/40">{item.label}</p><p className="mt-2 truncate text-lg font-semibold">{item.value}</p></div>)}
      </section>
      {!data.configured ? <section className="rounded-2xl border border-amber-200/20 bg-amber-200/5 p-5"><p className="text-xs font-bold tracking-widest text-amber-200">GITHUB APP NOT CONFIGURED</p><h2 className="mt-2 text-xl font-semibold">Connect repository access</h2><p className="mt-2 text-sm text-white/65">{data.message}</p><p className="mt-4 text-xs text-white/50">Required secure environment variables: GITHUB_APP_ID, GITHUB_APP_INSTALLATION_ID, GITHUB_APP_PRIVATE_KEY, and optionally GITHUB_REPOSITORY.</p><p className="mt-2 text-xs text-white/50">Minimum read permissions: Contents, Pull requests and Actions. Write permission is not used by this page.</p></section> : <>
        <section className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-white/10 bg-[#0d1914] p-4"><p className="text-xs text-white/45">Repository access</p><p className="mt-2 text-lg font-semibold">{data.permissions?.read ? "Read verified" : "Read permission missing"}</p><p className="mt-1 text-xs text-white/45">Write access: {data.permissions?.write ? "available to the installation, not used here" : "not granted"}</p></div><div className="rounded-xl border border-white/10 bg-[#0d1914] p-4"><p className="text-xs text-white/45">Evidence timestamp</p><p className="mt-2 text-sm">{new Date(data.checkedAt).toLocaleString()}</p><p className="mt-1 text-xs text-white/45">All records fetched live from GitHub.</p></div></section>
        <section className="rounded-2xl border border-emerald-200/10 bg-[#0d1914] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Repository explorer</h2><p className="mt-1 text-xs text-white/45">Read-only view of the default branch. Source preview is capped at 60 KB.</p></div><div className="flex items-center gap-2 text-xs text-white/45"><span>/{filePath}</span>{filePath&&<button type="button" onClick={()=>void load(true,filePath.split("/").slice(0,-1).join("/"))} className="rounded border border-white/15 px-2 py-1 text-emerald-200">Up one level</button>}<button type="button" onClick={()=>void load(true,"")} className="rounded border border-white/15 px-2 py-1">Root</button></div></div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(240px,.65fr)_minmax(0,1.35fr)]">
            <div className="max-h-[480px] space-y-1 overflow-auto rounded-lg border border-white/10 bg-black/20 p-2">
              {(data.fileTree||[]).map(item=><button key={item.path} type="button" onClick={()=>void load(true,item.path)} className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs text-white/75 hover:bg-emerald-200/10"><span className="text-emerald-300">{item.type==="dir"?"▸":"⌑"}</span><span className="min-w-0 flex-1 truncate">{item.name}</span>{item.type!=="dir"&&<span className="text-[10px] text-white/30">{item.size} B</span>}</button>)}
              {!data.fileTree?.length&&<p className="p-3 text-xs text-white/40">No files or folders in this directory.</p>}
            </div>
            <div className="min-h-[240px] overflow-hidden rounded-lg border border-white/10 bg-[#080e0b]">
              {data.filePreview ? <><div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-xs"><span className="truncate text-emerald-200">{data.filePreview.path}</span><code className="text-white/35">{shortSha(data.filePreview.sha)}</code></div>{data.filePreview.content!==null?<pre className="max-h-[440px] overflow-auto p-4 text-[11px] leading-5 text-emerald-50/80">{data.filePreview.content}</pre>:<p className="p-4 text-xs text-amber-200">{data.filePreview.truncated?"Preview exceeds 60 KB and was withheld from this view.":"This file is binary or cannot be decoded as UTF-8 text."}</p>}</> : <div className="flex h-full min-h-[240px] items-center justify-center p-6 text-center text-xs text-white/35">Select a file to inspect its source. No edit or write controls are enabled.</div>}
            </div>
          </div>
        </section>
        <section className="grid gap-5 xl:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0d1914] p-5"><h2 className="font-semibold">Pull requests</h2><div className="mt-3 space-y-3">{data.pullRequests.length ? data.pullRequests.map(pr=><a key={pr.number} href={pr.url} target="_blank" rel="noreferrer" className="block rounded-lg border border-white/10 p-3 hover:border-emerald-200/30"><div className="flex justify-between gap-3 text-xs text-emerald-200"><span>#{pr.number} · {pr.branch} → {pr.base}</span><span>{pr.draft ? "DRAFT" : "OPEN"}</span></div><p className="mt-2 text-sm font-medium text-white">{pr.title}</p><p className="mt-1 text-[11px] text-white/40">{shortSha(pr.sha)} · {new Date(pr.updatedAt).toLocaleString()}</p></a>) : <p className="text-sm text-white/45">No open pull requests.</p>}</div></div>
          <div className="rounded-2xl border border-white/10 bg-[#0d1914] p-5"><h2 className="font-semibold">Continuous integration</h2><div className="mt-3 space-y-3">{data.workflowRuns.length ? data.workflowRuns.map(run=><a key={run.id} href={run.url} target="_blank" rel="noreferrer" className="block rounded-lg border border-white/10 p-3 hover:border-emerald-200/30"><div className="flex justify-between gap-3"><span className="text-sm font-medium text-white">{run.name}</span><span className={"text-xs font-semibold uppercase "+tone(run.conclusion || run.status)}>{run.conclusion || run.status}</span></div><p className="mt-1 text-xs text-white/50">{run.title}</p><p className="mt-1 text-[11px] text-white/40">{run.branch} · {shortSha(run.sha)} · {new Date(run.updatedAt).toLocaleString()}</p></a>) : <p className="text-sm text-white/45">No recent workflow runs.</p>}</div></div>
        </section>
        <section className="grid gap-5 xl:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-[#0d1914] p-5"><h2 className="font-semibold">Branches</h2><div className="mt-3 space-y-2">{data.branches.map(item=><div key={item.name} className="flex items-center justify-between gap-3 rounded-lg bg-white/[.03] p-3"><span className="truncate text-sm">{item.name}{item.protected&&<span className="ml-2 text-[10px] text-emerald-300">PROTECTED</span>}</span><code className="text-xs text-white/40">{shortSha(item.sha)}</code></div>)}</div></div><div className="rounded-2xl border border-white/10 bg-[#0d1914] p-5"><h2 className="font-semibold">Recent commits</h2><div className="mt-3 space-y-2">{data.commits.map(item=><a key={item.sha} href={item.url} target="_blank" rel="noreferrer" className="block rounded-lg bg-white/[.03] p-3 hover:bg-white/[.06]"><p className="text-sm text-white">{item.message}</p><p className="mt-1 text-xs text-white/40">{shortSha(item.sha)} · {item.date ? new Date(item.date).toLocaleString() : "Date unavailable"}</p></a>)}</div></div></section>
      </>}
      <p className="text-[11px] text-white/35">{data.message || "Read-only inspection. No source files, branches, pull requests or deployments were changed."}</p>
    </>}
  </div>;
}
