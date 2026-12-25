"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getAdminClientToken, STAFF_SESSION_TOKEN } from "@/lib/admin-client";

const AdminNotificationCentre = dynamic(() => import("@/components/AdminNotificationCentre"), { ssr: false, loading: () => <div className="rounded-2xl border border-white/10 bg-white/[.035] p-6 text-sm text-white/50">Loading request centre…</div> });
const AdminProductInventory = dynamic(() => import("@/components/AdminProductInventory"), { ssr: false, loading: () => <div className="rounded-2xl border border-white/10 bg-white/[.035] p-6 text-sm text-white/50">Loading inventory workspace…</div> });
const AdminOperationsPanel = dynamic(() => import("@/components/AdminOperationsPanel"), { ssr: false, loading: () => <div className="rounded-2xl border border-white/10 bg-white/[.035] p-6 text-sm text-white/50">Loading operations workspace…</div> });

interface AdminStats {
  orders: number;
  revenue: number;
  products: number;
  inventory: number;
  bookings: number;
  customers?: number;
  openOrders?: number;
  sponsorships?: number;
  trend?: Array<{ day: string; revenue: number | string; orders: number | string }>;
}

const workspaces = [
  { href: "/admin/3d", eyebrow: "EXPLORE", title: "Living Farm", detail: "Enter the isometric business command centre.", icon: "◈", tone: "from-emerald-400/20 to-teal-950/10" },
  { href: "/admin/orders", eyebrow: "COMMERCE", title: "Orders & Dispatch", detail: "Review incoming orders and fulfilment.", icon: "↗", tone: "from-amber-300/20 to-orange-950/10" },
  { href: "/admin/inventory", eyebrow: "CATALOGUE", title: "Products & Stock", detail: "Manage product availability and quantities.", icon: "▤", tone: "from-lime-300/20 to-green-950/10" },
  { href: "/admin/agents", eyebrow: "INTELLIGENCE", title: "Agent Control", detail: "Inspect your deterministic operations team.", icon: "✳", tone: "from-sky-300/20 to-indigo-950/10" },
  { href: "/admin/automations", eyebrow: "SYSTEM", title: "Workflow Studio", detail: "Build safe, owner-reviewed automations.", icon: "⌘", tone: "from-violet-300/20 to-purple-950/10" },
  { href: "/admin/analytics", eyebrow: "INSIGHTS", title: "Business Analytics", detail: "Explore performance and business trends.", icon: "⌁", tone: "from-rose-300/20 to-red-950/10" },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminToken, setAdminToken] = useState("");
  const [adminRole, setAdminRole] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = async () => {
    const response = await fetch("/api/admin/stats", {
      headers: { Authorization: "Bearer " + STAFF_SESSION_TOKEN },
      cache: "no-store",
      credentials: "same-origin"
    });
    if (!response.ok) throw new Error("Unable to load admin metrics. Check your staff permissions and database.");
    const data = await response.json() as AdminStats;
    setStats(data);
    setLastUpdated(new Date());
  };

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const session = await fetch("/api/admin/session", { cache: "no-store", credentials: "same-origin" });
        const sessionData = await session.json().catch(() => ({}));
        if (!session.ok) {
          if (active) setError(typeof sessionData.error === "string" && sessionData.error ? sessionData.error : "Sign in with an approved staff Google account to access administration.");
          return;
        }
        const role = typeof sessionData.actor?.role === "string" ? sessionData.actor.role : "";
        if (!role) throw new Error("Your staff account does not have an assigned role.");
        const destinations: Record<string, string> = { orders: "/admin/orders", inventory: "/admin/inventory", support: "/admin/support", content: "/admin/content", communications: "/admin/communications", viewer: "/admin/analytics" };
        if (role !== "owner" && role !== "manager") {
          router.replace(destinations[role] || "/login?next=/admin");
          return;
        }
        const token = await getAdminClientToken();
        if (!token) throw new Error("Your staff session could not be verified.");
        if (!active) return;
        setAdminRole(role);
        setAdminToken(token);
        await loadStats();
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load administration.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, []);

  const refreshDashboard = async () => {
    setRefreshing(true);
    try {
      await loadStats();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to refresh dashboard.");
    } finally {
      setRefreshing(false);
    }
  };

  const trend = useMemo(() => {
    const points = stats?.trend || [];
    const max = Math.max(1, ...points.map((point) => Number(point.revenue) || 0));
    return points.map((point) => ({ ...point, height: Math.max(5, ((Number(point.revenue) || 0) / max) * 100) }));
  }, [stats?.trend]);

  const metrics = [
    { label: "Collected revenue", value: stats ? "₹" + stats.revenue.toLocaleString("en-IN") : "—", note: "Paid orders only", icon: "₹", accent: "text-amber-200" },
    { label: "Total orders", value: stats ? stats.orders.toLocaleString("en-IN") : "—", note: stats ? (stats.openOrders || 0) + " currently open" : "Awaiting secure data", icon: "↗", accent: "text-emerald-200" },
    { label: "Active bookings", value: stats ? stats.bookings.toLocaleString("en-IN") : "—", note: "Stay & experience requests", icon: "⌂", accent: "text-sky-200" },
    { label: "Stock units", value: stats ? stats.inventory.toLocaleString("en-IN") : "—", note: stats ? (stats.products || 0) + " catalogue products" : "Awaiting secure data", icon: "▤", accent: "text-lime-200" },
  ];

  return (
    <div className="admin-overview space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.28em] text-emerald-300/75">LADO ORGANICS / OWNER CONSOLE</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#f2eee2] sm:text-4xl">Good to see you.</h1>
          <p className="mt-2 text-sm text-[#9aada4]">Your farm, store and operations — in one calm command space.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void refreshDashboard()} disabled={refreshing || loading} className="rounded-xl border border-white/15 bg-white/[.045] px-4 py-2.5 text-xs font-semibold text-[#d9e8df] transition hover:border-emerald-300/40 hover:bg-white/[.08] disabled:opacity-50">{refreshing ? "Refreshing…" : "↻ Refresh data"}</button>
          <Link href="/" className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-[#d9e8df] transition hover:border-emerald-300/40">↗ View storefront</Link>
        </div>
      </header>

      <section className="relative isolate min-h-[290px] overflow-hidden rounded-[28px] border border-white/10 bg-[#17261e] shadow-[0_28px_80px_rgba(0,0,0,.28)] sm:min-h-[340px]" aria-label="Lado Organics farm overview">
        <Image src="/images/lado-organics/Lado Organics Farm-Fresh Collection.png" alt="Lado Organics farm-fresh collection" fill priority sizes="(max-width: 768px) 100vw, 1400px" className="object-cover object-center opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07130f]/95 via-[#0b1912]/65 to-[#0b1912]/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07130f]/65 via-transparent to-black/10" />
        <div className="relative flex min-h-[290px] flex-col justify-between p-6 sm:min-h-[340px] sm:p-9">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.22em] text-[#d9c18c]"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#86efac]" /> PILANI · RAJASTHAN <span className="text-white/35">/</span> PURE FARM TRADITIONS</div>
          <div className="max-w-xl">
            <p className="mb-3 font-serif text-lg italic text-[#e5d7b4]">Rooted in the land. Guided by care.</p>
            <h2 className="max-w-lg font-serif text-4xl font-semibold leading-[1.05] tracking-tight text-[#fffaf0] sm:text-5xl">A living view of everything Lado.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/75">A single place to care for the business — from farm operations and handcrafted products to every customer order.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/admin/3d" className="inline-flex items-center gap-2 rounded-xl bg-[#d7c18e] px-5 py-3 text-xs font-bold text-[#1d2b20] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#ead8aa]">Enter Living Farm <span>↗</span></Link>
              <Link href="/admin/operations" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-black/15 px-5 py-3 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/10">Open operations</Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] font-semibold uppercase tracking-[.15em] text-white/65"><span>✦ Traditional craft</span><span>✦ Indigenous dairy</span><span>✦ Made with care</span></div>
        </div>
      </section>

      {error && <div role="alert" className="rounded-2xl border border-red-400/25 bg-red-950/40 p-5 text-sm text-red-100"><strong className="block">Admin access / data notice</strong><p className="mt-1 text-red-100/75">{error}</p><Link href="/login?next=/admin" className="mt-3 inline-block font-bold underline">Staff Google sign-in</Link></div>}

      <section aria-label="Business at a glance">
        <div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.22em] text-emerald-300/65">BUSINESS AT A GLANCE</p><h2 className="mt-1 font-serif text-xl font-semibold text-[#e8eee8]">Today at Lado</h2></div><span className="text-[10px] text-[#80958a]">{lastUpdated ? "Updated " + lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Secure live metrics"}</span></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => <article key={metric.label} className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/[.075] to-white/[.025] p-5 shadow-[0_14px_35px_rgba(0,0,0,.12)] transition hover:-translate-y-0.5 hover:border-emerald-200/25"><div className="flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-[.17em] text-[#93a69c]">{metric.label}</span><span className={"grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-black/15 text-base " + metric.accent}>{metric.icon}</span></div><p className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#f5f1e7]">{loading ? "…" : metric.value}</p><p className="mt-1 text-[10px] text-[#82968b]">{metric.note}</p></article>)}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.35fr_.85fr]">
        <article className="rounded-[24px] border border-white/10 bg-white/[.035] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-emerald-300/65">PERFORMANCE</p><h2 className="mt-1 font-serif text-xl font-semibold text-[#e8eee8]">Revenue rhythm</h2><p className="mt-1 text-xs text-[#82968b]">Daily collected revenue from the connected admin report.</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] text-[#a8b9af]">PAID ORDERS</span></div>
          {trend.length > 0 ? <div className="mt-7 flex h-36 items-end gap-2 sm:gap-3">{trend.map((point, index) => <div key={point.day + index} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="relative w-full max-w-12 overflow-hidden rounded-t-lg bg-white/[.06]" style={{ height: "112px" }}><div className="absolute inset-x-0 bottom-0 rounded-t-lg bg-gradient-to-t from-[#527b55] via-[#83b58a] to-[#d5c18d] shadow-[0_0_22px_rgba(131,181,138,.18)]" style={{ height: point.height + "%" }} /></div><span className="max-w-full truncate text-[9px] text-[#8fa297]">{point.day}</span></div>)}</div> : <div className="mt-6 grid min-h-36 place-items-center rounded-xl border border-dashed border-white/10 bg-black/10 px-5 text-center text-xs text-[#83958b]">{loading ? "Loading revenue history…" : "Revenue history will appear here when the report provides daily trend data."}</div>}
        </article>
        <article className="relative overflow-hidden rounded-[24px] border border-[#c4b17d]/20 bg-gradient-to-br from-[#263d2e] via-[#172a20] to-[#111b18] p-5 sm:p-6">
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full border border-[#d5c18d]/15" /><div className="absolute -right-5 -top-5 h-28 w-28 rounded-full border border-[#d5c18d]/10" />
          <p className="relative text-[9px] font-bold uppercase tracking-[.2em] text-[#d6c28f]">LADO OPERATING SYSTEM</p><h2 className="relative mt-2 font-serif text-2xl font-semibold text-[#f4efdf]">Your command team.</h2><p className="relative mt-2 text-xs leading-5 text-[#c0cfc3]/75">A deterministic operations layer built to keep routine checks fast, private and independent of paid AI tokens.</p>
          <div className="relative mt-6 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/10 bg-black/15 p-3"><strong className="block font-serif text-2xl text-[#f3e6bd]">16</strong><span className="mt-1 block text-[9px] uppercase tracking-wider text-[#b0c2b4]">Configured agents</span></div><div className="rounded-xl border border-white/10 bg-black/15 p-3"><strong className="block font-serif text-2xl text-[#f3e6bd]">0</strong><span className="mt-1 block text-[9px] uppercase tracking-wider text-[#b0c2b4]">Routine AI tokens</span></div></div>
          <Link href="/admin/agents" className="relative mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#e4d19d] hover:text-white">Open agent control <span>↗</span></Link>
        </article>
      </section>

      <section>
        <div className="mb-4"><p className="text-[9px] font-bold uppercase tracking-[.22em] text-emerald-300/65">YOUR WORKSPACES</p><h2 className="mt-1 font-serif text-xl font-semibold text-[#e8eee8]">Move through the business</h2></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((item) => <Link key={item.href} href={item.href} className={"group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br " + item.tone + " p-5 transition hover:-translate-y-1 hover:border-white/25 hover:shadow-[0_18px_45px_rgba(0,0,0,.2)]"}><div className="absolute -right-5 -top-7 font-serif text-8xl text-white/[.045] transition group-hover:scale-110">{item.icon}</div><div className="relative flex items-center justify-between"><span className="text-[9px] font-bold tracking-[.2em] text-[#a7b9ae]">{item.eyebrow}</span><span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-black/15 text-lg text-[#d7c18e]">{item.icon}</span></div><h3 className="relative mt-5 font-serif text-xl font-semibold text-[#edf2e9]">{item.title}</h3><p className="relative mt-1 max-w-xs text-xs leading-5 text-[#9eafa5]">{item.detail}</p><span className="relative mt-5 inline-flex items-center gap-2 text-[10px] font-bold text-[#c9d9cc]">Open workspace <span className="transition group-hover:translate-x-1">→</span></span></Link>)}
        </div>
      </section>

      {adminToken && (adminRole === "owner" || adminRole === "manager") && <div className="space-y-6"><AdminNotificationCentre adminToken={adminToken} /><AdminProductInventory adminToken={adminToken} /><AdminOperationsPanel adminToken={adminToken} onRefreshDashboard={refreshDashboard} /></div>}
    </div>
  );
}
