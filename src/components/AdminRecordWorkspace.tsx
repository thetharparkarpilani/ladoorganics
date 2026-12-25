"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getAdminClientToken } from "@/lib/admin-client";

type Kind = "orders" | "bookings" | "sponsorships";
type RecordItem = {
  id: string; status: string; created_at?: string;
  order_number?: string; guest_name?: string; guest_email?: string; guest_phone?: string; payment_method?: string; payment_status?: string; shipping_summary?: string; return_status?: string; return_reason?: string; refunded_inr?: number | string;
  total_inr?: number | string; check_in?: string; check_out?: string; guests_count?: number;
  nights_count?: number; total_amount_inr?: number | string; calf_name?: string;
  sponsor_name?: string; sponsor_email?: string; plan_type?: string; amount_inr?: number | string;
};
const CONFIG: Record<Kind, { title: string; singular: string; statuses: string[]; action: string }> = {
  orders: { title: "Orders & Payments", singular: "order", statuses: ["pending_confirmation", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"], action: "update_order_status" },
  bookings: { title: "Bhunga Stay Requests", singular: "booking", statuses: ["pending", "confirmed", "cancelled", "completed"], action: "update_booking_status" },
  sponsorships: { title: "Gau Seva Sponsorships", singular: "sponsorship", statuses: ["pending", "active", "paused", "cancelled"], action: "update_sponsorship_status" },
};
function money(v: number | string | undefined) { return `₹${Number(v || 0).toLocaleString("en-IN")}`; }
function date(v?: string) { if (!v) return "—"; const d = new Date(v); return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN"); }
function contact(r: RecordItem) { return r.guest_email || r.sponsor_email || ""; }
function phone(r: RecordItem) { return (r.guest_phone || "").replace(/\D/g, ""); }

export default function AdminRecordWorkspace({ kind }: { kind: Kind }) {
  const config = CONFIG[kind];
  const [token, setToken] = useState("");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [printRecord, setPrintRecord] = useState<RecordItem | null>(null);
  const [invoiceRecord, setInvoiceRecord] = useState<RecordItem | null>(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [modal, setModal] = useState<
    | null
    | { type: "cod"; id: string }
    | { type: "upi"; id: string; reference: string; amount: string }
    | { type: "return"; id: string; action: "approve_return" | "reject_return" | "receive_return"; restock: boolean }
    | { type: "refund"; id: string; amount: string; refundMethod: "upi" | "bank_transfer" | "cash"; reference: string }
    | { type: "status"; id: string; status: string }
  >(null);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("search");
    if (initial) {
      setQuery(initial);
      setDebouncedQuery(initial);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(async (adminToken: string, nextPage = page, searchText = debouncedQuery, statusFilter = filter) => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ kind, page: String(nextPage), pageSize: "25", search: searchText, status: statusFilter });
      const res = await fetch("/api/admin/workspace?" + params.toString(), { headers: { "x-admin-token": adminToken }, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load records.");
      setRecords(Array.isArray(data.records) ? data.records : []);
      setTotalPages(data.totalPages || 1);
      setTotalRecords(data.total || 0);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load records."); }
    finally { setLoading(false); }
  }, [kind, page, debouncedQuery, filter]);

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then((saved) => {
      if (!active) return;
      setToken(saved);
      if (saved) void load(saved, page, debouncedQuery, filter); else setLoading(false);
    });
    return () => { active = false; };
  }, [load, page, debouncedQuery, filter]);

  const filtered = useMemo(() => records.filter((r) => {
    const matchesStatus = filter === "all" || r.status === filter;
    const haystack = [r.order_number, r.guest_name, r.guest_email, r.guest_phone, r.calf_name, r.sponsor_name, r.sponsor_email, r.id].join(" ").toLowerCase();
    return matchesStatus && haystack.includes(query.toLowerCase());
  }), [records, filter, query]);

  const submitRecordAction = async (id: string, payload: Record<string, unknown>, okMessage: string) => {
    if (!token) return;
    setBusyId(id); setError(""); setNotice("");
    try {
      const res = await fetch("/api/admin/records", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");
      setNotice(typeof okMessage === "string" ? okMessage : "Updated.");
      setModal(null);
      await load(token, page, debouncedQuery, filter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update record.");
    } finally {
      setBusyId("");
    }
  };

  const confirmCollectedPayment = (id: string) => setModal({ type: "cod", id });
  const confirmManualPayment = (id: string, totalInr?: number | string) => {
    const parsedTotal = Number(totalInr || 0);
    const amount = Number.isFinite(parsedTotal) && parsedTotal > 0 ? String(Math.round(parsedTotal)) : "";
    setModal({ type: "upi", id, reference: "", amount });
  };
  const returnAction = (id: string, action: "approve_return" | "reject_return" | "receive_return") =>
    setModal({ type: "return", id, action, restock: false });
  const recordRefund = (id: string) =>
    setModal({ type: "refund", id, amount: "", refundMethod: "upi", reference: "" });
  const updateStatus = (id: string, status: string) => setModal({ type: "status", id, status });

  const handleModalSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal) return;
    if (modal.type === "cod") {
      await submitRecordAction(modal.id, { action: "confirm_cod_payment", id: modal.id }, "COD payment marked received and logged.");
      return;
    }
    if (modal.type === "upi") {
      const reference = modal.reference.trim().toUpperCase();
      const amountInr = Number(modal.amount.trim());
      if (!/^[A-Z0-9-]{6,80}$/.test(reference)) {
        setError("Enter a valid bank UPI reference / UTR (6 to 80 alphanumeric or hyphen characters).");
        return;
      }
      if (!Number.isSafeInteger(amountInr) || amountInr <= 0) {
        setError("Enter a valid positive whole-rupee received amount.");
        return;
      }
      await submitRecordAction(modal.id, { action: "confirm_manual_upi_payment", id: modal.id, reference, amountInr }, "UPI payment verified and logged.");
      return;
    }
    if (modal.type === "return") {
      const msg = modal.action === "receive_return"
        ? (modal.restock ? "Return received; inspected stock restored." : "Return received without restocking.")
        : "Return request updated.";
      await submitRecordAction(modal.id, { action: modal.action, id: modal.id, restock: modal.restock }, msg);
      return;
    }
    if (modal.type === "refund") {
      const amountInr = Number(modal.amount.trim());
      const reference = modal.reference.trim();
      if (!Number.isSafeInteger(amountInr) || amountInr <= 0 || !reference) {
        setError("Enter a valid whole-rupee refund amount and transaction reference.");
        return;
      }
      await submitRecordAction(modal.id, { action: "record_refund", id: modal.id, amountInr, refundMethod: modal.refundMethod, reference }, "Refund recorded in the audit log.");
      return;
    }
    if (modal.type === "status") {
      await submitRecordAction(modal.id, { action: config.action, id: modal.id, status: modal.status }, "Status updated and recorded in the audit log.");
    }
  };

  const escapeCsvCell = (value: unknown) => {
    const raw = String(value ?? "");
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const rows = [["Record", "Name", "Email", "Status", "Amount", "Created"]];
    for (const r of filtered) rows.push([
      r.order_number || r.id, r.guest_name || r.sponsor_name || r.calf_name || "",
      contact(r), r.status, String(r.total_inr ?? r.total_amount_inr ?? r.amount_inr ?? ""),
      r.created_at || "",
    ]);
    const csv = rows.map(row => row.map(escapeCsvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `lado-${kind}-${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  if (!token) return <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8"><h1 className="font-serif text-3xl font-bold">{config.title}</h1><p className="mt-3 text-sm opacity-70">Sign in with an active staff Google account on the Admin Command Center first.</p><a className="primary-btn mt-5 inline-flex rounded-xl px-5 py-3" href="/admin">Open Admin Login</a></section>;

  return <section className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[.2em] text-[var(--terracotta)]">Lado Command · Operations</p><h1 className="mt-2 font-serif text-3xl font-bold">{config.title}</h1><p className="mt-2 text-sm opacity-70">Review requests, contact customers and update workflow status.</p></div><div className="flex gap-2"><button onClick={() => void load(token)} disabled={loading} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-bold">{loading ? "Refreshing…" : "Refresh"}</button><button onClick={exportCsv} disabled={!filtered.length} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-bold disabled:opacity-40">Export this page</button></div></header>
    <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs opacity-60">Total records</p><p className="mt-1 text-2xl font-bold">{totalRecords}</p></div><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs opacity-60">Pending</p><p className="mt-1 text-2xl font-bold">{records.filter(r => r.status === "pending" || r.status === "pending_confirmation").length}</p></div><div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs opacity-60">On this page</p><p className="mt-1 text-2xl font-bold">{filtered.length}</p></div></div>
    <div className="flex flex-col gap-3 sm:flex-row"><input value={query} onChange={e => { setPage(1); setQuery(e.target.value); }} placeholder="Search name, email, phone, order or record ID…" className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm"/><select value={filter} onChange={e => { setPage(1); setFilter(e.target.value); }} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm"><option value="all">All statuses</option>{config.statuses.map(s => <option key={s} value={s}>{s.replace(/_/g," ")}</option>)}</select></div>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}{notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
    {loading ? <p className="py-12 text-center text-sm opacity-60">Loading records…</p> : filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-[var(--border)] p-12 text-center"><h2 className="font-serif text-xl font-bold">No matching records</h2><p className="mt-2 text-sm opacity-60">Try changing your search or status filter.</p></div> : <div className="space-y-3">{filtered.map(r => {
      const name = r.guest_name || r.sponsor_name || r.calf_name || "Customer";
      const amount = r.total_inr ?? r.total_amount_inr ?? r.amount_inr;
      const phoneDigits = phone(r);
      const statusText = (r.status || "pending").replace(/_/g, " ");
      const msg =
        kind === "orders"
          ? `Hello ${name}, your Lado Organics order ${r.order_number || ""} is currently "${statusText}". Thank you for choosing Pilani farm-fresh products.`
          : kind === "bookings"
            ? `Hello ${name}, your Bhunga stay request (${date(r.check_in)} to ${date(r.check_out)}) status is "${statusText}".`
            : `Hello ${name}, thank you for your Gau Seva contribution (${r.calf_name || "General Gau Seva"}) — current status: "${statusText}".`;
      return <article key={r.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold text-[var(--terracotta)]">{r.order_number || (kind === "sponsorships" ? (r.calf_name || "General Gau Seva") : r.id)}</p><h2 className="mt-1 font-serif text-xl font-bold">{name}</h2><p className="mt-1 break-all text-sm opacity-70">{contact(r) || "No email recorded"}{phoneDigits ? ` · ${r.guest_phone}` : ""}</p></div><span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-bold capitalize">{r.status.replace(/_/g," ")}</span></div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-3"><p><span className="opacity-60">Amount</span><br/><strong>{amount === undefined ? "—" : money(amount)}</strong></p><p><span className="opacity-60">{kind === "bookings" ? "Stay dates" : "Plan / details"}</span><br/><strong>{kind === "bookings" ? `${date(r.check_in)} – ${date(r.check_out)}` : r.plan_type || "—"}</strong></p><p><span className="opacity-60">Received</span><br/><strong>{date(r.created_at)}</strong></p>{kind === "orders" && <p><span className="opacity-60">Payment</span><br/><strong>{(r.payment_status || "—").replace(/_/g," ")} · {(r.payment_method || "—").replace(/_/g," ")}</strong></p>}</div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4"><label className="text-xs font-bold">Update status</label><select aria-label="New status" value={r.status} onChange={e => void updateStatus(r.id,e.target.value)} disabled={busyId === r.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"><option value={r.status}>{r.status.replace(/_/g," ")}</option>{config.statuses.filter(s => s !== r.status && (kind !== "orders" || !["paid", "refunded"].includes(s))).map(s => <option key={s} value={s}>{s.replace(/_/g," ")}</option>)}</select>
                {kind === "orders" && r.payment_method === "cash_on_delivery" && r.payment_status === "pay_on_delivery" && ["processing", "shipped", "delivered"].includes(r.status) && <button onClick={() => void confirmCollectedPayment(r.id)} disabled={busyId === r.id} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Mark COD received</button>}
        {kind === "orders" && r.payment_method === "manual_upi" && r.status !== "cancelled" && r.status !== "refunded" && ["awaiting_manual_payment", "payment_submitted"].includes(r.payment_status || "") && <button onClick={() => void confirmManualPayment(r.id, r.total_inr)} disabled={busyId === r.id} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Verify UPI received</button>}
                {kind === "orders" && r.return_status && <p className="w-full text-xs opacity-70">Return: <strong>{r.return_status}</strong>{r.return_reason ? ` · ${r.return_reason}` : ""} · Refunded: {money(r.refunded_inr)}</p>}
        {kind === "orders" && r.return_status === "requested" && <><button onClick={() => void returnAction(r.id, "approve_return")} disabled={busyId === r.id} className="rounded-lg border px-3 py-2 text-xs font-bold">Approve return</button><button onClick={() => void returnAction(r.id, "reject_return")} disabled={busyId === r.id} className="rounded-lg border px-3 py-2 text-xs font-bold">Reject return</button></>}
        {kind === "orders" && r.return_status === "approved" && <button onClick={() => void returnAction(r.id, "receive_return")} disabled={busyId === r.id} className="rounded-lg border px-3 py-2 text-xs font-bold">Mark return received</button>}
        {kind === "orders" && ["paid", "partially_refunded"].includes(r.payment_status || "") && Number(r.refunded_inr || 0) < Number(r.total_inr || 0) && <button onClick={() => void recordRefund(r.id)} disabled={busyId === r.id} className="rounded-lg border px-3 py-2 text-xs font-bold">Record completed refund</button>}
        {contact(r) && <a href={`mailto:${contact(r)}?subject=${encodeURIComponent("Your Lado Organics request")}&body=${encodeURIComponent(msg)}`} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold">Email</a>}{phoneDigits && <a href={`https://wa.me/${phoneDigits.length===10?"91":""}${phoneDigits}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#143620] px-3 py-2 text-xs font-bold text-[#faf4e6]">WhatsApp Update</a>}{kind === "orders" && <button type="button" onClick={() => setPrintRecord(r)} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold">Packing Slip</button>}{kind === "orders" && <button type="button" onClick={() => setInvoiceRecord(r)} className="rounded-lg border border-[var(--terracotta)]/60 px-3 py-2 text-xs font-bold text-[var(--terracotta)]">GST Invoice</button>}<button onClick={() => { void navigator.clipboard.writeText(r.id); setNotice("Record ID copied."); }} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold">Copy ID</button></div>
      </article>;
    })}</div>}
    <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 no-print"><button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-xs opacity-60">Page {page} of {totalPages} · {totalRecords} records</span><button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages || loading} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:opacity-40">Next</button></div>
    {invoiceRecord && (
      <div className="fixed inset-0 z-[12500] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Order tax invoice" onClick={() => setInvoiceRecord(null)}>
        <div className="lado-print-slip w-full max-w-xl rounded-2xl border border-[var(--border)] bg-white p-6 text-[#102a1b] shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between border-b border-gray-200 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-800">Lado Organics · Pilani, Jhunjhunu, Rajasthan</p>
              <h2 className="mt-1 font-serif text-2xl font-bold">Tax Invoice / Bill of Supply</h2>
              <p className="mt-1 font-mono text-xs text-gray-600">Invoice Ref: INV-{invoiceRecord.order_number || invoiceRecord.id.slice(0, 8).toUpperCase()}</p>
              <p className="mt-0.5 text-[11px] text-gray-500">
                MSME: UDYAM-RJ-21-0104324
                {process.env.NEXT_PUBLIC_GSTIN ? ` · GSTIN: ${process.env.NEXT_PUBLIC_GSTIN}` : ""}
                {process.env.NEXT_PUBLIC_FSSAI_NUMBER ? ` · FSSAI: ${process.env.NEXT_PUBLIC_FSSAI_NUMBER}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => setInvoiceRecord(null)} className="no-print rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-bold text-gray-700">Close</button>
          </div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase text-gray-500">Bill To</p>
              <p className="mt-1 font-semibold">{invoiceRecord.guest_name || "Customer"}</p>
              <p className="text-xs text-gray-600">{invoiceRecord.guest_phone || "—"}</p>
              <p className="text-xs text-gray-600">{invoiceRecord.guest_email || "—"}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-gray-500">Order Details</p>
              <p className="mt-1 text-xs"><strong>Order:</strong> {invoiceRecord.order_number || invoiceRecord.id}</p>
              <p className="text-xs"><strong>Date:</strong> {date(invoiceRecord.created_at)}</p>
              <p className="text-xs"><strong>Payment:</strong> {(invoiceRecord.payment_method || "—").replace(/_/g, " ")} ({(invoiceRecord.payment_status || "—").replace(/_/g, " ")})</p>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-gray-200 p-3 text-xs">
            <p><strong>Ship To:</strong> {invoiceRecord.shipping_summary || "As confirmed with customer"}</p>
          </div>
          <div className="mt-4 border-t border-gray-200 pt-3 text-sm">
            <div className="flex justify-between">
              <span>Order Total (incl. applicable taxes / charges)</span>
              <strong className="font-mono text-base">{money(invoiceRecord.total_inr)}</strong>
            </div>
            <p className="mt-2 text-[11px] text-gray-500">
              {process.env.NEXT_PUBLIC_GSTIN
                ? "Confirm HSN/SAC tax breakup with your CA before filing GSTR-1."
                : "Bill of Supply — add NEXT_PUBLIC_GSTIN in Vercel Environment Variables once GST registration is active."}
            </p>
          </div>
          <div className="no-print mt-6 flex gap-2 border-t border-gray-200 pt-4">
            <button type="button" onClick={() => window.print()} className="flex-1 rounded-xl bg-[#102a1b] px-4 py-2.5 text-sm font-bold text-[#fff3c0]">Print / Save PDF</button>
            <button type="button" onClick={() => setInvoiceRecord(null)} className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700">Done</button>
          </div>
        </div>
      </div>
    )}
    {printRecord && (
      <div className="fixed inset-0 z-[12500] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Order packing slip" onClick={() => setPrintRecord(null)}>
        <div className="lado-print-slip w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white p-6 text-[#102a1b] shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">Lado Organics · Pilani, Rajasthan</p>
              <h2 className="mt-1 font-serif text-2xl font-bold">Packing Slip</h2>
              <p className="mt-1 font-mono text-xs text-gray-600">{printRecord.order_number || printRecord.id}</p>
            </div>
            <button type="button" onClick={() => setPrintRecord(null)} className="no-print rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-bold text-gray-700">Close</button>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <p><strong>Customer:</strong> {printRecord.guest_name || "Customer"}</p>
            <p><strong>Phone:</strong> {printRecord.guest_phone || "—"}</p>
            <p><strong>Email:</strong> {printRecord.guest_email || "—"}</p>
            <p><strong>Shipping Address:</strong> {printRecord.shipping_summary || "Not provided"}</p>
            <p><strong>Payment:</strong> {(printRecord.payment_method || "—").replace(/_/g, " ")} · {(printRecord.payment_status || "—").replace(/_/g, " ")}</p>
            <p><strong>Order Total:</strong> {money(printRecord.total_inr)}</p>
            <p><strong>Order Date:</strong> {date(printRecord.created_at)}</p>
            <p><strong>Status:</strong> {printRecord.status.replace(/_/g, " ")}</p>
          </div>
          <div className="no-print mt-6 flex gap-2 border-t border-gray-200 pt-4">
            <button type="button" onClick={() => window.print()} className="flex-1 rounded-xl bg-[#102a1b] px-4 py-2.5 text-sm font-bold text-[#fff3c0]">Print Packing Slip</button>
            <button type="button" onClick={() => setPrintRecord(null)} className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700">Done</button>
          </div>
        </div>
      </div>
    )}
    {modal && (
      <div className="fixed inset-0 z-[12600] flex items-center justify-center bg-black/75 p-4 no-print" role="dialog" aria-modal="true" aria-label="Confirm admin action" onClick={() => setModal(null)}>
        <form onSubmit={handleModalSubmit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl border border-[#e9c76b]/40 bg-[var(--surface)] p-6 shadow-2xl">
          <h2 className="font-serif text-xl font-bold">
            {modal.type === "cod" ? "Confirm COD Payment" : modal.type === "upi" ? "Verify Manual UPI Payment" : modal.type === "return" ? "Update Return Request" : modal.type === "refund" ? "Record Completed Refund" : "Confirm Status Change"}
          </h2>
          {modal.type === "cod" && <p className="text-sm opacity-80">Confirm that the Cash on Delivery amount has been physically collected.</p>}
          {modal.type === "upi" && (
            <div className="space-y-3">
              <label className="block text-xs font-bold">Bank UPI Reference / UTR
                <input required value={modal.reference} onChange={(e) => setModal({ ...modal, reference: e.target.value })} placeholder="e.g. 435912345678" className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm" />
              </label>
              <label className="block text-xs font-bold">Exact Received Amount (₹)
                <input required type="number" min="1" step="1" value={modal.amount} onChange={(e) => setModal({ ...modal, amount: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm" />
              </label>
            </div>
          )}
          {modal.type === "return" && (
            <div className="space-y-3 text-sm">
              <p className="opacity-80">
                {modal.action === "approve_return" ? "Approve this return request?" : modal.action === "reject_return" ? "Reject this return request?" : "Confirm the returned parcel has physically arrived."}
              </p>
              {modal.action === "receive_return" && (
                <label className="flex items-center gap-2 text-xs font-bold">
                  <input type="checkbox" checked={modal.restock} onChange={(e) => setModal({ ...modal, restock: e.target.checked })} />
                  All items inspected and safe to restock
                </label>
              )}
            </div>
          )}
          {modal.type === "refund" && (
            <div className="space-y-3">
              <label className="block text-xs font-bold">Refund Amount Sent (₹)
                <input required type="number" min="1" step="1" value={modal.amount} onChange={(e) => setModal({ ...modal, amount: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm" />
              </label>
              <label className="block text-xs font-bold">Refund Method
                <select value={modal.refundMethod} onChange={(e) => setModal({ ...modal, refundMethod: e.target.value as "upi" | "bank_transfer" | "cash" })} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm">
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                </select>
              </label>
              <label className="block text-xs font-bold">Transaction / Receipt Reference
                <input required value={modal.reference} onChange={(e) => setModal({ ...modal, reference: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm" />
              </label>
            </div>
          )}
          {modal.type === "status" && <p className="text-sm opacity-80">Update this {config.singular} to <strong>{modal.status.replace(/_/g, " ")}</strong>?</p>}
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={Boolean(busyId)} className="flex-1 rounded-xl bg-[#143620] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#fff3c0] disabled:opacity-50">
              {busyId ? "Saving…" : "Confirm"}
            </button>
            <button type="button" onClick={() => setModal(null)} className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-xs font-bold">
              Cancel
            </button>
          </div>
        </form>
      </div>
    )}
  </section>;
}
