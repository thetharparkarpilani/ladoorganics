"use client";

import React, { useCallback, useEffect, useState } from "react";
import { getAdminClientToken } from "@/lib/admin-client";
import AdminAILearningPanel from "@/components/AdminAILearningPanel";

type Entry = {
  id: string;
  category: string;
  title: string;
  question_patterns: string;
  answer: string;
  is_published: boolean;
  sort_order: number;
};

type TestResponse = {
  reply?: string;
  answerSource?: string;
  actions?: Array<{ label: string; href: string }>;
  cartSuggestion?: { productName: string; variants: Array<{ sku: string; label: string; priceInr: number }> };
  error?: string;
};

const blank = (): Omit<Entry, "id"> => ({
  category: "general",
  title: "",
  question_patterns: "",
  answer: "",
  is_published: true,
  sort_order: 100,
});

export default function AdminAIKnowledge() {
  const [token, setToken] = useState("");
  const [items, setItems] = useState<Entry[]>([]);
  const [siteContentCount, setSiteContentCount] = useState(0);
  const [builtInKnowledgeCount, setBuiltInKnowledgeCount] = useState(0);
  const [generativeEnabled, setGenerativeEnabled] = useState(false);
  const [engineLabel, setEngineLabel] = useState("Curated Retrieval");
  const [draft, setDraft] = useState(blank());
  const [editing, setEditing] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [testPrompt, setTestPrompt] = useState("Which A2 Bilona Ghee packs are available right now?");
  const [testLocale, setTestLocale] = useState<"en" | "hi" | "ma">("en");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResponse | null>(null);

  const load = useCallback(async (t: string) => {
    const r = await fetch("/api/admin/ai-knowledge", {
      headers: { "x-admin-token": t },
      cache: "no-store",
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Unable to load knowledge.");
    setItems(d.items || []);
    setSiteContentCount(Number(d.publishedSiteContentCount || 0));
    setBuiltInKnowledgeCount(Number(d.builtInKnowledgeCount || 0));
    setGenerativeEnabled(Boolean(d.generativeEnabled));
    setEngineLabel(typeof d.engineLabel === "string" ? d.engineLabel : "Curated Retrieval");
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
        await load(t);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load knowledge.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [load]);

  function edit(item: Entry) {
    setEditing(item.id);
    setDraft({ ...item });
    setNotice("");
    setError("");
  }

  function reset() {
    setEditing("");
    setDraft(blank());
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await fetch("/api/admin/ai-knowledge", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ ...draft, ...(editing ? { id: editing } : {}) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Unable to save.");
      if (editing) setItems((old) => old.map((x) => (x.id === editing ? d.item : x)));
      else setItems((old) => [d.item, ...old]);
      setNotice("Knowledge saved. Published entries are available to Lado AI immediately.");
      reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this knowledge entry?")) return;
    setError("");
    try {
      const r = await fetch("/api/admin/ai-knowledge?id=" + encodeURIComponent(id), {
        method: "DELETE",
        headers: { "x-admin-token": token },
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Unable to delete.");
      setItems((old) => old.filter((x) => x.id !== id));
      if (editing === id) reset();
      setNotice("Knowledge entry deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete.");
    }
  }

  async function runLiveTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testPrompt.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: testPrompt.trim(),
          locale: testLocale,
          pathname: "/store",
          history: [],
        }),
      });
      const data = (await res.json()) as TestResponse;
      setTestResult(data);
    } catch {
      setTestResult({ error: "Unable to reach /api/concierge for test preview." });
    } finally {
      setTesting(false);
    }
  }

  if (!token) {
    return (
      <p>
        Sign in with an account that has Website Content permission, or unlock owner access from{" "}
        <a className="underline" href="/admin">
          Admin Overview
        </a>
        .
      </p>
    );
  }

  return (
    <section className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-[var(--terracotta)]">Lado Command · Intelligence</p>
        <h1 className="mt-2 font-serif text-3xl font-bold">Lado AI Knowledge Library</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-70">
          Manage verified answers and example questions. Lado AI reads published website content, the live product catalogue and the current page context, and replies in English, Hindi, or Marwari.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs uppercase tracking-wider opacity-60">Published website sections</p>
            <p className="mt-1 text-2xl font-semibold">{siteContentCount}</p>
            <p className="mt-1 text-xs opacity-60">Published records available as supporting AI context</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs uppercase tracking-wider opacity-60">Verified knowledge entries</p>
            <p className="mt-1 text-2xl font-semibold">{items.filter((item) => item.is_published).length}</p>
            <p className="mt-1 text-xs opacity-60">Custom answers published by your team</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs uppercase tracking-wider opacity-60">Built-in verified topics</p>
            <p className="mt-1 text-2xl font-semibold">{builtInKnowledgeCount}</p>
            <p className="mt-1 text-xs opacity-60">Built-in answers and multilingual patterns</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs uppercase tracking-wider opacity-60">Generative answer engine</p>
            <p className="mt-1 text-2xl font-semibold">{generativeEnabled ? "Enabled" : "Not configured"}</p>
            <p className="mt-1 text-xs opacity-60">
              {generativeEnabled ? `${engineLabel} responses active` : "Verified & catalog retrieval active"}
            </p>
          </div>
        </div>
        {!generativeEnabled && (
          <p role="status" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            Generative AI is not configured in this deployment. Add <code>GEMINI_API_KEY</code> (recommended, Gemini 4 Hydrogen) or <code>OPENAI_API_KEY</code> in Vercel Environment Variables for unmatched generative &amp; companion answers.
          </p>
        )}
      </header>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">{notice}</p>}

      <form onSubmit={runLiveTest} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-bold">Live Lado AI Reply Tester</h2>
            <p className="text-xs opacity-70">Preview exact responses, matched source badges, and quick action links before publishing edits.</p>
          </div>
          <select
            value={testLocale}
            onChange={(e) => setTestLocale(e.target.value as "en" | "hi" | "ma")}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-bold"
          >
            <option value="en">English (en)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="ma">Marwari (ma)</option>
          </select>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={testPrompt}
            onChange={(e) => setTestPrompt(e.target.value)}
            placeholder="Ask a sample customer question…"
            className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
          />
          <button type="submit" disabled={testing} className="primary-btn rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50">
            {testing ? "Testing…" : "Run AI Test"}
          </button>
        </div>
        {testResult && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2 text-sm">
            {testResult.error ? (
              <p className="text-red-700">{testResult.error}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#143620] px-2.5 py-0.5 font-bold text-[#faf4e6]">
                    Source: {testResult.answerSource || "openai"}
                  </span>
                  {testResult.cartSuggestion && (
                    <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 font-semibold">
                      Cart suggestion: {testResult.cartSuggestion.productName}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{testResult.reply}</p>
                {testResult.actions && testResult.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {testResult.actions.map((a) => (
                      <span key={a.href} className="rounded-full border border-[var(--border)] px-2.5 py-1 text-xs">
                        {a.label} ({a.href})
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </form>

      <form onSubmit={save} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold">{editing ? "Edit knowledge" : "Add knowledge"}</h2>
          {editing && <button type="button" onClick={reset} className="text-sm underline">Cancel edit</button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Category
            <input required maxLength={40} value={draft.category} onChange={(e) => setDraft((x) => ({ ...x, category: e.target.value }))} className="mt-1 w-full rounded-lg border bg-[var(--bg)] p-3 font-normal" />
          </label>
          <label className="text-sm font-semibold">
            Title
            <input required minLength={2} maxLength={160} value={draft.title} onChange={(e) => setDraft((x) => ({ ...x, title: e.target.value }))} className="mt-1 w-full rounded-lg border bg-[var(--bg)] p-3 font-normal" />
          </label>
        </div>
        <label className="block text-sm font-semibold">
          Example questions (separate with |)
          <textarea required rows={3} maxLength={1200} value={draft.question_patterns} onChange={(e) => setDraft((x) => ({ ...x, question_patterns: e.target.value }))} placeholder="How is your ghee made? | Tell me about Bilona ghee" className="mt-1 w-full rounded-lg border bg-[var(--bg)] p-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">
          Verified answer
          <textarea required rows={5} minLength={10} maxLength={4000} value={draft.answer} onChange={(e) => setDraft((x) => ({ ...x, answer: e.target.value }))} placeholder="Write an accurate answer approved by Lado Organics." className="mt-1 w-full rounded-lg border bg-[var(--bg)] p-3 font-normal" />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.is_published} onChange={(e) => setDraft((x) => ({ ...x, is_published: e.target.checked }))} /> Published
          </label>
          <label className="text-sm">
            Priority <input type="number" min={0} max={9999} value={draft.sort_order} onChange={(e) => setDraft((x) => ({ ...x, sort_order: Number(e.target.value) }))} className="ml-2 w-24 rounded-lg border bg-[var(--bg)] p-2" />
          </label>
          <button disabled={busy} className="primary-btn rounded-full px-5 py-2 text-sm font-bold disabled:opacity-50">
            {busy ? "Saving…" : editing ? "Update answer" : "Add to knowledge"}
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-bold">Saved knowledge ({items.length})</h2>
        <button type="button" onClick={() => void load(token).catch((e) => setError(e.message))} className="text-sm underline">Refresh</button>
      </div>
      {loading ? (
        <p>Loading library…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border p-5 text-sm opacity-70">No custom entries yet. Built-in Lado knowledge remains active.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider text-[var(--terracotta)]">{item.category} · {item.is_published ? "Published" : "Draft"}</p>
                  <h3 className="mt-1 font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm opacity-70">{item.question_patterns}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{item.answer}</p>
                </div>
                <div className="flex shrink-0 gap-3">
                  <button type="button" onClick={() => edit(item)} className="text-sm font-semibold underline">Edit</button>
                  <button type="button" onClick={() => void remove(item.id)} className="text-sm font-semibold text-red-700 underline">Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="pt-4">
        <AdminAILearningPanel defaultTab="answers" isOwner />
      </div>
    </section>
  );
}
