"use client";

import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { getAdminClientToken } from "@/lib/admin-client";
import { computeBilonaBatchMetrics } from "@/lib/erp-calc";

type Cattle = {
  id: string;
  tag_code: string;
  name: string;
  breed: string;
  status: string;
  birth_date: string | null;
  health_notes: string | null;
};

type MilkLog = {
  id: string;
  cattle_id: string | null;
  cattle_name: string | null;
  tag_code: string | null;
  log_date: string;
  session: "morning" | "evening";
  yield_litres: number | string;
  fat_percent: number | string | null;
  notes: string | null;
};

type BilonaBatch = {
  id: string;
  batch_code: string;
  batch_date: string;
  milk_litres: number | string;
  ghee_litres: number | string;
  jar_count: number;
  milk_cost_inr: number | string;
  packaging_cost_inr: number | string;
  labour_fuel_cost_inr: number | string;
  shipping_avg_inr: number | string;
  selling_price_per_jar_inr: number | string;
  notes: string | null;
  metrics: ReturnType<typeof computeBilonaBatchMetrics>;
};

type Purchase = {
  id: string;
  item_name: string;
  category: string;
  supplier_name: string;
  quantity: number | string;
  unit: string;
  unit_cost_inr: number | string;
  total_cost_inr: number | string;
  reorder_level: number | string | null;
  payment_status: "pending" | "paid";
  invoice_ref: string | null;
  purchased_at: string;
  needsReorder: boolean;
};

type ErpPayload = {
  migrationPending: boolean;
  cattle: Cattle[];
  milkLogs: MilkLog[];
  batches: BilonaBatch[];
  purchases: Purchase[];
  summary: {
    herdCount: number;
    milk30dLitres: number;
    avgBilonaRatio: number;
    avgMarginPercent: number;
    pendingPayablesInr: number;
    reorderAlerts: number;
  };
};

const money = (v: number | string) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm";

export default function AdminERPWorkspace() {
  const [tab, setTab] = useState<"herd" | "bilona" | "purchases">("herd");
  const [data, setData] = useState<ErpPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Herd & Milk form states
  const [cowTag, setCowTag] = useState("");
  const [cowName, setCowName] = useState("");
  const [cowStatus, setCowStatus] = useState("lactating");
  const [cowHealth, setCowHealth] = useState("");
  const [milkCattleId, setMilkCattleId] = useState("");
  const [milkSession, setMilkSession] = useState<"morning" | "evening">("morning");
  const [milkYield, setMilkYield] = useState("");
  const [milkFat, setMilkFat] = useState("");

  // Bilona BOM state
  const [batchCode, setBatchCode] = useState("");
  const [milkLitres, setMilkLitres] = useState("30");
  const [gheeLitres, setGheeLitres] = useState("1");
  const [jarCount, setJarCount] = useState("1");
  const [milkCost, setMilkCost] = useState("1800");
  const [packCost, setPackCost] = useState("180");
  const [labourCost, setLabourCost] = useState("350");
  const [shipAvg, setShipAvg] = useState("160");
  const [sellPrice, setSellPrice] = useState("5000");

  // Purchase state
  const [pItem, setPItem] = useState("");
  const [pCategory, setPCategory] = useState("jars");
  const [pSupplier, setPSupplier] = useState("");
  const [pQty, setPQty] = useState("");
  const [pUnit, setPUnit] = useState("units");
  const [pCost, setPCost] = useState("");
  const [pReorder, setPReorder] = useState("");
  const [pStatus, setPStatus] = useState<"pending" | "paid">("pending");
  const [pInvoice, setPInvoice] = useState("");

  const fetchErp = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");
      const res = await fetch("/api/admin/erp", {
        headers: { "x-admin-token": token },
        cache: "no-store",
      });
      const json = (await res.json()) as ErpPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not load Farm ERP data.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Farm ERP data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void fetchErp(), 0);
    return () => window.clearTimeout(id);
  }, [fetchErp]);

  const submitRecord = async (payload: Record<string, unknown>, onDone: () => void, successMsg: string) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");
      const res = await fetch("/api/admin/erp", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not save record.");
      onDone();
      setNotice(successMsg);
      await fetchErp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save record.");
    } finally {
      setBusy(false);
    }
  };

  const togglePurchasePaid = async (item: Purchase) => {
    setBusy(true);
    setError("");
    try {
      const token = await getAdminClientToken();
      if (!token) throw new Error("Your admin session has expired.");
      const nextStatus = item.payment_status === "paid" ? "pending" : "paid";
      const res = await fetch("/api/admin/erp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-token": token },
        body: JSON.stringify({ id: item.id, paymentStatus: nextStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Update failed.");
      await fetchErp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  };

  const livePreview = computeBilonaBatchMetrics({
    milkLitres: Number(milkLitres) || 0,
    gheeLitres: Number(gheeLitres) || 0,
    jarCount: Number(jarCount) || 1,
    milkCostInr: Number(milkCost) || 0,
    packagingCostInr: Number(packCost) || 0,
    labourFuelCostInr: Number(labourCost) || 0,
    shippingAvgInr: Number(shipAvg) || 0,
    sellingPricePerJarInr: Number(sellPrice) || 0,
  });

  const handleAddCow = (e: FormEvent) => {
    e.preventDefault();
    void submitRecord(
      { kind: "cattle", tagCode: cowTag, name: cowName, status: cowStatus, healthNotes: cowHealth },
      () => {
        setCowTag("");
        setCowName("");
        setCowHealth("");
      },
      "Cow added to Tharparkar herd registry."
    );
  };

  const handleLogMilk = (e: FormEvent) => {
    e.preventDefault();
    void submitRecord(
      { kind: "milk", cattleId: milkCattleId || null, session: milkSession, yieldLitres: milkYield, fatPercent: milkFat },
      () => {
        setMilkYield("");
        setMilkFat("");
      },
      "Daily milk yield logged."
    );
  };

  const handleAddBatch = (e: FormEvent) => {
    e.preventDefault();
    void submitRecord(
      {
        kind: "batch",
        batchCode,
        milkLitres,
        gheeLitres,
        jarCount,
        milkCostInr: milkCost,
        packagingCostInr: packCost,
        labourFuelCostInr: labourCost,
        shippingAvgInr: shipAvg,
        sellingPricePerJarInr: sellPrice,
      },
      () => setBatchCode(""),
      "Bilona batch costing saved."
    );
  };

  const handleAddPurchase = (e: FormEvent) => {
    e.preventDefault();
    void submitRecord(
      {
        kind: "purchase",
        itemName: pItem,
        category: pCategory,
        supplierName: pSupplier,
        quantity: pQty,
        unit: pUnit,
        unitCostInr: pCost,
        reorderLevel: pReorder || null,
        paymentStatus: pStatus,
        invoiceRef: pInvoice,
      },
      () => {
        setPItem("");
        setPSupplier("");
        setPQty("");
        setPCost("");
        setPReorder("");
        setPInvoice("");
      },
      "Purchase recorded in supplier ledger."
    );
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--terracotta)]">
            Lado Farm ERP · Native Operations
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold">Herd, Bilona BOM &amp; Supplier Ledger</h1>
          <p className="mt-1 text-sm opacity-75">
            Track Tharparkar milk yield, true jar margins, and raw-material purchases right inside your admin workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchErp()}
          disabled={loading}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {data?.migrationPending && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Setup Required:</strong> Run{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            db/migrations/048_erp_herd_bom_purchases.sql
          </code>{" "}
          in Supabase SQL Editor to enable saving live herd, Bilona batch, and supplier ledger entries.
        </div>
      )}

      {notice && <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-950/20 px-4 py-2.5 text-sm">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-red-400/50 bg-red-950/20 px-4 py-2.5 text-sm text-red-300">{error}</p>}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider opacity-60">Tharparkar Herd</p>
          <p className="mt-2 font-serif text-2xl font-bold">{summary?.herdCount ?? "—"}</p>
          <p className="mt-1 text-xs opacity-65">30d milk: {summary?.milk30dLitres ?? 0} L</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider opacity-60">Avg Bilona Ratio</p>
          <p className="mt-2 font-serif text-2xl font-bold">{summary?.avgBilonaRatio ? `${summary.avgBilonaRatio} : 1` : "—"}</p>
          <p className="mt-1 text-xs opacity-65">Milk L per 1 L Ghee</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider opacity-60">Avg Net Margin</p>
          <p className="mt-2 font-serif text-2xl font-bold">{summary?.avgMarginPercent ? `${summary.avgMarginPercent}%` : "—"}</p>
          <p className="mt-1 text-xs opacity-65">After packaging &amp; shipping</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider opacity-60">Pending Supplier Bills</p>
          <p className="mt-2 font-serif text-2xl font-bold">{money(summary?.pendingPayablesInr ?? 0)}</p>
          <p className="mt-1 text-xs opacity-65">{summary?.reorderAlerts ?? 0} reorder alerts</p>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {(
          [
            ["herd", "Herd & Milk Yield"],
            ["bilona", "Bilona Batch Costing (BOM)"],
            ["purchases", "Purchases & Suppliers"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-2 text-xs font-bold border transition ${
              tab === id
                ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-[#102a1b]"
                : "border-[var(--border)] bg-[var(--surface)] opacity-80 hover:opacity-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "herd" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleAddCow} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-serif text-xl font-bold">Add Tharparkar Cattle</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={inputCls} required placeholder="Tag code (e.g. TH-01)" value={cowTag} onChange={(e) => setCowTag(e.target.value)} />
              <input className={inputCls} required placeholder="Cow name" value={cowName} onChange={(e) => setCowName(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select className={inputCls} value={cowStatus} onChange={(e) => setCowStatus(e.target.value)}>
                <option value="lactating">Lactating</option>
                <option value="dry">Dry</option>
                <option value="calf">Calf</option>
                <option value="retired">Retired</option>
              </select>
              <input className={inputCls} placeholder="Health / vaccination note" value={cowHealth} onChange={(e) => setCowHealth(e.target.value)} />
            </div>
            <button disabled={busy} className="rounded-xl bg-[#163a24] px-4 py-2 text-xs font-bold text-[#faf4e6] disabled:opacity-50">
              Save Cattle Record
            </button>
            <div className="pt-3 border-t border-[var(--border)] space-y-2 max-h-64 overflow-y-auto">
              {(data?.cattle || []).length === 0 ? (
                <p className="text-xs opacity-60">No cattle logged yet.</p>
              ) : (
                data?.cattle.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs">
                    <div>
                      <strong>{c.name}</strong> <span className="font-mono opacity-60">({c.tag_code})</span>
                      {c.health_notes && <p className="opacity-65">{c.health_notes}</p>}
                    </div>
                    <span className="rounded-full border border-[var(--border)] px-2 py-0.5 capitalize">{c.status}</span>
                  </div>
                ))
              )}
            </div>
          </form>

          <form onSubmit={handleLogMilk} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-serif text-xl font-bold">Log Daily Milk Yield</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <select className={inputCls} value={milkCattleId} onChange={(e) => setMilkCattleId(e.target.value)}>
                <option value="">Whole herd total</option>
                {(data?.cattle || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.tag_code})</option>
                ))}
              </select>
              <select className={inputCls} value={milkSession} onChange={(e) => setMilkSession(e.target.value as "morning" | "evening")}>
                <option value="morning">Morning</option>
                <option value="evening">Evening</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={inputCls} required type="number" step="0.1" min="0" placeholder="Yield (Litres)" value={milkYield} onChange={(e) => setMilkYield(e.target.value)} />
              <input className={inputCls} type="number" step="0.1" min="0" max="20" placeholder="Fat % (optional)" value={milkFat} onChange={(e) => setMilkFat(e.target.value)} />
            </div>
            <button disabled={busy} className="rounded-xl bg-[#163a24] px-4 py-2 text-xs font-bold text-[#faf4e6] disabled:opacity-50">
              Log Yield
            </button>
            <div className="pt-3 border-t border-[var(--border)] space-y-2 max-h-64 overflow-y-auto">
              {(data?.milkLogs || []).length === 0 ? (
                <p className="text-xs opacity-60">No milk logs recorded yet.</p>
              ) : (
                data?.milkLogs.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs">
                    <span>
                      <strong>{m.cattle_name || "Whole Herd"}</strong> · {m.log_date} · <span className="capitalize">{m.session}</span>
                    </span>
                    <span className="font-mono font-bold">{Number(m.yield_litres)} L{m.fat_percent ? ` · ${m.fat_percent}%` : ""}</span>
                  </div>
                ))
              )}
            </div>
          </form>
        </div>
      )}

      {tab === "bilona" && (
        <div className="space-y-6">
          <form onSubmit={handleAddBatch} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-serif text-xl font-bold">New Bilona Batch Costing (BOM)</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold">Batch Code<input className={`${inputCls} mt-1`} required placeholder="BIL-2026-01" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} /></label>
              <label className="text-xs font-semibold">Milk Used (L)<input className={`${inputCls} mt-1`} required type="number" step="0.1" min="0.1" value={milkLitres} onChange={(e) => setMilkLitres(e.target.value)} /></label>
              <label className="text-xs font-semibold">Ghee Produced (L)<input className={`${inputCls} mt-1`} required type="number" step="0.05" min="0.05" value={gheeLitres} onChange={(e) => setGheeLitres(e.target.value)} /></label>
              <label className="text-xs font-semibold">Jars Packed<input className={`${inputCls} mt-1`} required type="number" min="1" value={jarCount} onChange={(e) => setJarCount(e.target.value)} /></label>
              <label className="text-xs font-semibold">Milk Cost (₹)<input className={`${inputCls} mt-1`} type="number" min="0" value={milkCost} onChange={(e) => setMilkCost(e.target.value)} /></label>
              <label className="text-xs font-semibold">Jars/Labels/Box (₹)<input className={`${inputCls} mt-1`} type="number" min="0" value={packCost} onChange={(e) => setPackCost(e.target.value)} /></label>
              <label className="text-xs font-semibold">Labour &amp; Fuel (₹)<input className={`${inputCls} mt-1`} type="number" min="0" value={labourCost} onChange={(e) => setLabourCost(e.target.value)} /></label>
              <label className="text-xs font-semibold">Avg Shipping / Jar (₹)<input className={`${inputCls} mt-1`} type="number" min="0" value={shipAvg} onChange={(e) => setShipAvg(e.target.value)} /></label>
              <label className="text-xs font-semibold">Selling Price / Jar (₹)<input className={`${inputCls} mt-1`} type="number" min="0" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} /></label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
              <span>Ratio: <strong>{livePreview.milkToGheeRatio} L : 1 L</strong></span>
              <span>Cost / Jar: <strong>{money(livePreview.landedCostPerJarInr)}</strong></span>
              <span>Profit / Jar: <strong>{money(livePreview.profitPerJarInr)}</strong></span>
              <span>Margin: <strong>{livePreview.marginPercent}%</strong></span>
              <button disabled={busy} className="rounded-xl bg-[#163a24] px-4 py-2 font-bold text-[#faf4e6] disabled:opacity-50">
                Save Batch Costing
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {(data?.batches || []).length === 0 ? (
              <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm opacity-65">No Bilona batches recorded yet.</p>
            ) : (
              data?.batches.map((b) => (
                <article key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[var(--terracotta)]">{b.batch_code}</p>
                    <p className="mt-1 opacity-75">{b.batch_date} · {Number(b.milk_litres)}L milk → {Number(b.ghee_litres)}L ghee ({b.jar_count} jars)</p>
                  </div>
                  <div className="flex flex-wrap gap-4 font-mono">
                    <span>Ratio {b.metrics.milkToGheeRatio}:1</span>
                    <span>Cost {money(b.metrics.landedCostPerJarInr)}/jar</span>
                    <span>Profit {money(b.metrics.profitPerJarInr)}/jar ({b.metrics.marginPercent}%)</span>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "purchases" && (
        <div className="space-y-6">
          <form onSubmit={handleAddPurchase} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-serif text-xl font-bold">Record Supplier Purchase</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input className={inputCls} required placeholder="Item (e.g. 1L Glass Jars)" value={pItem} onChange={(e) => setPItem(e.target.value)} />
              <select className={inputCls} value={pCategory} onChange={(e) => setPCategory(e.target.value)}>
                <option value="jars">Jars</option>
                <option value="labels">Labels</option>
                <option value="fodder">Cow Fodder</option>
                <option value="packaging">Boxes / Packaging</option>
                <option value="botanicals">Botanicals / Dhoop</option>
                <option value="other">Other</option>
              </select>
              <input className={inputCls} required placeholder="Supplier name" value={pSupplier} onChange={(e) => setPSupplier(e.target.value)} />
              <input className={inputCls} placeholder="Invoice ref (optional)" value={pInvoice} onChange={(e) => setPInvoice(e.target.value)} />
              <input className={inputCls} required type="number" step="0.01" min="0.01" placeholder="Quantity" value={pQty} onChange={(e) => setPQty(e.target.value)} />
              <input className={inputCls} placeholder="Unit (pcs/kg/bags)" value={pUnit} onChange={(e) => setPUnit(e.target.value)} />
              <input className={inputCls} required type="number" step="0.01" min="0" placeholder="Unit cost (₹)" value={pCost} onChange={(e) => setPCost(e.target.value)} />
              <input className={inputCls} type="number" step="0.01" min="0" placeholder="Reorder alert qty" value={pReorder} onChange={(e) => setPReorder(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select className={`${inputCls} max-w-[160px]`} value={pStatus} onChange={(e) => setPStatus(e.target.value as "pending" | "paid")}>
                <option value="pending">Pending Bill</option>
                <option value="paid">Paid</option>
              </select>
              <button disabled={busy} className="rounded-xl bg-[#163a24] px-4 py-2 text-xs font-bold text-[#faf4e6] disabled:opacity-50">
                Save Purchase
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {(data?.purchases || []).length === 0 ? (
              <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm opacity-65">No supplier purchases logged yet.</p>
            ) : (
              data?.purchases.map((p) => (
                <article key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs">
                  <div>
                    <p className="font-bold">
                      {p.item_name} <span className="capitalize opacity-60">({p.category})</span>
                      {p.needsReorder && <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-300">Reorder</span>}
                    </p>
                    <p className="mt-1 opacity-70">{p.supplier_name} · {Number(p.quantity)} {p.unit} × {money(p.unit_cost_inr)} · {p.purchased_at}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold">{money(p.total_cost_inr)}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void togglePurchasePaid(p)}
                      className={`rounded-full border px-3 py-1 font-bold capitalize ${
                        p.payment_status === "paid"
                          ? "border-emerald-400/50 text-emerald-300"
                          : "border-amber-400/60 text-amber-300"
                      }`}
                    >
                      {p.payment_status}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
