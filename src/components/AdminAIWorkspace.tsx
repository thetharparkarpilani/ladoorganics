"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { getAdminClientToken } from "@/lib/admin-client";

type Message = { role: "user" | "assistant"; content: string; metadata?: Record<string, unknown> };
type Conversation = { id: string; title: string; updated_at: string };
type Task = { id: string; title: string; status: string; assigned_agent_key: string; created_at: string; completed_at?: string | null; last_error?: string | null };

const starters = ["How many orders and how much revenue have we collected?", "Show me low-stock inventory", "How many agents are active?", "Assign the Central Agent to audit the website"];

export default function AdminAIWorkspace() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const token = useCallback(async () => {
    const value = await getAdminClientToken();
    if (!value) throw new Error("Your admin session has expired. Sign in again.");
    return value;
  }, []);

  const load = useCallback(async () => {
    try {
      const auth = await token();
      const response = await fetch("/api/admin/ai", { headers: { "x-admin-token": auth }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load AI workspace.");
      setConversations(data.conversations || []);
      setTasks(data.recentTasks || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load AI workspace."); }
  }, [token]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy]);

  const openConversation = async (id: string) => {
    setConversationId(id); setMessages([]); setError(""); setNotice("");
    try {
      const auth = await token();
      const response = await fetch("/api/admin/ai?conversationId=" + encodeURIComponent(id), { headers: { "x-admin-token": auth }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load conversation history.");
      setMessages((data.messages || []).filter((item: Message) => item.role === "user" || item.role === "assistant"));
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load conversation history."); }
  };

  const send = async (event?: FormEvent, preset?: string) => {
    event?.preventDefault();
    const message = (preset ?? input).trim();
    if (!message || busy) return;
    setBusy(true); setError(""); setNotice("");
    setMessages((old) => [...old, { role: "user", content: message }]);
    setInput("");
    try {
      const auth = await token();
      const response = await fetch("/api/admin/ai", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": auth }, body: JSON.stringify({ message, conversationId: conversationId || undefined }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Central AI could not complete this request.");
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((old) => [...old, { role: "assistant", content: data.response.content, metadata: data.response.metadata }]);
      if (data.task) setNotice("Task recorded. Review it in Agent Control → Approval inbox.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
      setMessages((old) => [...old, { role: "assistant", content: "I couldn't complete that request. Please check the connection and try again." }]);
    } finally { setBusy(false); }
  };

  const fresh = () => { setConversationId(""); setMessages([]); setNotice("New conversation ready."); setError(""); };
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-emerald-400">LADO INTELLIGENCE / CODE-FIRST</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Central AI Workspace</h1><p className="mt-2 max-w-2xl text-sm text-white/55">Ask live business questions or delegate a task to the Central Agent. Deterministic TypeScript workflows; no external AI API key or model tokens for supported requests.</p></div>
      <button onClick={fresh} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10">＋ New conversation</button>
    </header>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#101a19] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><p className="text-sm font-semibold text-white">Lado Central</p><p className="mt-1 text-[11px] text-emerald-300">● Deterministic runtime · AI provider calls: disabled</p></div><span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[10px] text-emerald-200">LOCAL RULE ENGINE</span></div>
        <div className="min-h-[420px] max-h-[62vh] space-y-4 overflow-y-auto p-5">
          {!messages.length && <div className="mx-auto max-w-xl py-12 text-center"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-emerald-300/20 bg-emerald-300/10 text-2xl text-emerald-200">✳</div><h2 className="text-xl font-semibold text-white">What should Lado work on?</h2><p className="mt-2 text-sm text-white/50">Ask about live business data or give the Central Agent a clear instruction.</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{starters.map((item) => <button key={item} onClick={() => void send(undefined, item)} className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-left text-xs text-white/70 transition hover:border-emerald-300/40 hover:bg-emerald-300/5">{item}</button>)}</div></div>}
          {messages.map((item, index) => <div key={index} className={item.role === "user" ? "ml-auto max-w-[88%]" : "mr-auto max-w-[94%]"}><p className="mb-1 text-[10px] uppercase tracking-wider text-white/35">{item.role === "user" ? "YOU" : "LADO CENTRAL · CODE-FIRST"}</p><div className={item.role === "user" ? "rounded-2xl rounded-tr-sm bg-emerald-300 px-4 py-3 text-sm text-[#10201b]" : "rounded-2xl rounded-tl-sm border border-white/10 bg-white/[.045] px-4 py-3 text-sm leading-6 text-white/85"}><p className="whitespace-pre-wrap">{item.content}</p></div></div>)}
          {busy && <div className="text-xs text-emerald-200/70">Central Agent is processing your request…</div>}
          <div ref={bottom} />
        </div>
        {error && <p role="alert" className="border-t border-red-400/20 bg-red-400/10 px-5 py-3 text-xs text-red-200">{error}</p>}
        {notice && <p role="status" className="border-t border-emerald-400/20 bg-emerald-400/10 px-5 py-3 text-xs text-emerald-200">{notice}</p>}
        <form onSubmit={(e) => void send(e)} className="border-t border-white/10 bg-black/20 p-4"><label htmlFor="central-ai-message" className="sr-only">Ask Lado Central AI</label><div className="flex items-end gap-2"><textarea id="central-ai-message" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} rows={2} maxLength={5000} placeholder="Ask a question or assign work to the Central Agent…" className="min-h-12 flex-1 resize-y rounded-xl border border-white/10 bg-[#0b1211] px-4 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-emerald-300/50" /><button type="submit" disabled={busy || input.trim().length < 2} className="rounded-xl bg-emerald-300 px-5 py-3 text-sm font-bold text-[#10201b] transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-40">{busy ? "…" : "Send ↗"}</button></div><p className="mt-2 text-[10px] text-white/30">Enter to send · Shift+Enter for a new line · Max 5,000 characters</p></form>
      </section>
      <aside className="space-y-4">
        <section className="rounded-2xl border border-white/10 bg-[#101a19] p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Recent conversations</h2><button onClick={() => void load()} className="text-[10px] text-emerald-300">Refresh</button></div><div className="mt-3 space-y-1">{conversations.length ? conversations.map((item) => <button key={item.id} onClick={() => void openConversation(item.id)} className={"block w-full truncate rounded-lg px-3 py-2 text-left text-xs " + (conversationId === item.id ? "bg-emerald-300/10 text-emerald-200" : "text-white/55 hover:bg-white/5")}>{item.title}</button>) : <p className="text-xs text-white/35">No saved conversations yet.</p>}</div></section>
        <section className="rounded-2xl border border-white/10 bg-[#101a19] p-4"><h2 className="text-sm font-semibold text-white">Agent task queue</h2><div className="mt-3 space-y-3">{tasks.length ? tasks.map((task) => <div key={task.id} className="border-b border-white/5 pb-3 last:border-0"><p className="line-clamp-2 text-xs text-white/75">{task.title}</p><p className="mt-1 text-[10px] text-white/35">{task.assigned_agent_key} · {task.status.replaceAll("_", " ")}</p></div>) : <p className="text-xs text-white/35">No tasks recorded.</p>}</div><a href="/admin/agents" className="mt-3 inline-block text-xs text-emerald-300 hover:text-emerald-200">Open Agent Control ↗</a></section>
        <section className="rounded-2xl border border-amber-300/15 bg-amber-300/[.045] p-4"><h2 className="text-xs font-semibold text-amber-100">Execution boundaries</h2><ul className="mt-2 space-y-2 text-[11px] leading-5 text-white/50"><li>• Live data answers are read-only.</li><li>• Delegated tasks wait for owner approval.</li><li>• Existing agents produce deterministic reports and drafts.</li><li>• Code editing, external messages, publishing, payments and production deploys are not executed by this chat runtime.</li></ul></section>
      </aside>
    </div>
  </div>;
}
