"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAdminClientToken, STAFF_SESSION_TOKEN } from "@/lib/admin-client";
import { AdminIcon } from "@/components/AdminIcons";

const AdminNotificationCentre = dynamic(() => import("@/components/AdminNotificationCentre"), { ssr: false, loading: () => <div className="admin-card p-6 text-sm opacity-60">Loading request centre…</div> });
const AdminProductInventory = dynamic(() => import("@/components/AdminProductInventory"), { ssr: false, loading: () => <div className="admin-card p-6 text-sm opacity-60">Loading inventory…</div> });
const AdminOperationsPanel = dynamic(() => import("@/components/AdminOperationsPanel"), { ssr: false, loading: () => <div className="admin-card p-6 text-sm opacity-60">Loading operations…</div> });

interface AdminStats {
  orders: number;
  revenue: number;
  products: number;
  inventory: number;
  bookings: number;
  customers?: number;
  openOrders?: number;
  pendingBookings?: number;
  pendingSponsorships?: number;
  pendingCommunity?: number;
  openTickets?: number;
  trend?: Array<{ day: string; revenue: number | string; orders: number | string }>;
}

const quickWorkspaces = [
  { href: "/admin/orders", label: "Orders & Dispatch", desc: "Confirm, pack and invoice orders", icon: AdminIcon.orders },
  { href: "/admin/inventory", label: "Products & Stock", desc: "Pricing, variants and availability", icon: AdminIcon.inventory },
  { href: "/admin/erp", label: "Farm ERP & Ledger", desc: "Cattle, milk logs, Bilona & GST", icon: AdminIcon.erp },
  { href: "/admin/ai", label: "Central AI", desc: "Research, blogs, social & chat", icon: AdminIcon.sparkles },
  { href: "/admin/agents", label: "Agent Control", desc: "16 autonomous specialist agents", icon: AdminIcon.bot },
  { href: "/admin/3d", label: "Farm Command 3D", desc: "Interactive estate overview", icon: AdminIcon.cube },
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
  const [dockTab, setDockTab] = useState<"requests" | "inventory" | "ops">("requests");

  const loadStats = async () => {
    const response = await fetch("/api/admin/stats", {
      headers: { Authorization: "Bearer " + STAFF_SESSION_TOKEN },
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("Unable to load admin metrics. Check your permissions and database.");
    const data = (await response.json()) as AdminStats;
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
          if (active) setError(typeof sessionData.error === "string" && sessionData.error ? sessionData.error : "Sign in with an approved staff Google account.");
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
  }, [router]);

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
    const max = Math.max(1, ...points.map((p) => Number(p.revenue) || 0));
    return points.map((p) => ({ ...p, height: Math.max(6, ((Number(p.revenue) || 0) / max) * 100) }));
  }, [stats?.trend]);

  const attentionItems = [
    { label: "Orders awaiting action", count: Number(stats?.openOrders || 0), href: "/admin/orders", icon: AdminIcon.orders },
    { label: "Bhunga stay requests", count: Number(stats?.pendingBookings || 0), href: "/admin/bookings", icon: AdminIcon.home },
    { label: "Gau Seva requests", count: Number(stats?.pendingSponsorships || 0), href: "/admin/sponsorships", icon: AdminIcon.heart },
    { label: "Open support tickets", count: Number(stats?.openTickets || 0), href: "/admin/support", icon: AdminIcon.support },
    { label: "Community items to review", count: Number(stats?.pendingCommunity || 0), href: "/admin/community", icon: AdminIcon.message },
  ];
  const totalAttention = attentionItems.reduce((sum, item) => sum + item.count, 0);

  const metrics = [
    { label: "Collected revenue", value: stats ? "₹" + stats.revenue.toLocaleString("en-IN") : "—", sub: "Paid orders only", href: "/admin/analytics", icon: AdminIcon.rupee },
    { label: "Total orders", value: stats ? stats.orders.toLocaleString("en-IN") : "—", sub: stats ? `${stats.openOrders || 0} open now` : "Loading…", href: "/admin/orders", icon: AdminIcon.orders },
    { label: "Stock units", value: stats ? stats.inventory.toLocaleString("en-IN") : "—", sub: stats ? `${stats.products || 0} active products` : "Loading…", href: "/admin/inventory", icon: AdminIcon.inventory },
    { label: "Customers", value: stats ? Number(stats.customers || 0).toLocaleString("en-IN") : "—", sub: stats ? `${stats.bookings || 0} bookings recorded` : "Loading…", href: "/admin/customers", icon: AdminIcon.users },
  ];

  const todayLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium opacity-60">{todayLabel} · Pilani, Rajasthan</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Overview</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshDashboard()}
            disabled={refreshing || loading}
            className="admin-btn-secondary"
          >
            {AdminIcon.refresh({ className: "h-3.5 w-3.5" })}
            <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
          </button>
          <Link href="/admin/agents" className="admin-btn-secondary">
            {AdminIcon.bot({ className: "h-3.5 w-3.5" })}
            <span>Agents</span>
          </Link>
          <Link href="/admin/ultimate-ai" className="admin-btn-primary">
            {AdminIcon.sparkles({ className: "h-3.5 w-3.5" })}
            <span>Ultimate AI</span>
          </Link>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
          <strong className="font-semibold">Unable to load dashboard</strong>
          <p className="mt-1 opacity-85">{error}</p>
          <Link href="/login?next=/admin" className="mt-2 inline-block text-xs font-semibold underline">Sign in again</Link>
        </div>
      )}

      <section aria-label="Key metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <Link key={m.label} href={m.href} className="admin-card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium opacity-65">{m.label}</span>
              <span className="admin-icon-chip">{m.icon({ className: "h-4 w-4" })}</span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{loading ? "—" : m.value}</p>
            <p className="mt-1 text-xs opacity-55">{m.sub}</p>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <article className="admin-card p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Revenue trend</h2>
              <p className="text-xs opacity-55">Daily collected revenue (paid orders)</p>
            </div>
            <span className="text-xs tabular-nums opacity-50">
              {lastUpdated ? "Updated " + lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : ""}
            </span>
          </div>
          {trend.length > 0 ? (
            <div className="mt-6 flex h-44 items-end gap-2 sm:gap-3">
              {trend.map((point, index) => (
                <div key={point.day + index} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <div className="relative h-32 w-full max-w-12 overflow-hidden rounded-md bg-white/[0.06]">
                    <div
                      className="absolute inset-x-0 bottom-0 rounded-md bg-emerald-400/80 transition-all"
                      style={{ height: point.height + "%" }}
                      title={`${point.day}: ₹${Number(point.revenue).toLocaleString("en-IN")}`}
                    />
                  </div>
                  <span className="max-w-full truncate text-[11px] tabular-nums opacity-55">{point.day}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 grid h-44 place-items-center rounded-lg border border-dashed border-[var(--ide-line)] text-xs opacity-55">
              {loading ? "Loading trend…" : "No daily revenue points recorded yet."}
            </div>
          )}
        </article>

        <article className="admin-card flex flex-col p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Needs attention</h2>
              <p className="text-xs opacity-55">{totalAttention === 0 ? "All queues clear" : `${totalAttention} open item${totalAttention === 1 ? "" : "s"}`}</p>
            </div>
            {totalAttention > 0 && <span className="lado-ide-count tabular-nums">{totalAttention}</span>}
          </div>
          <div className="mt-4 divide-y divide-[var(--ide-line)]">
            {attentionItems.map((item) => (
              <Link key={item.href} href={item.href} className="flex items-center justify-between gap-3 py-2.5 text-sm transition hover:opacity-100">
                <span className="flex items-center gap-2.5 opacity-85">
                  <span className="opacity-60">{item.icon({ className: "h-4 w-4" })}</span>
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${item.count > 0 ? "bg-amber-400/20 text-amber-200" : "opacity-40"}`}>
                    {item.count}
                  </span>
                  {AdminIcon.arrowRight({ className: "h-3.5 w-3.5 opacity-40" })}
                </span>
              </Link>
            ))}
          </div>
        </article>
      </section>

      <section aria-label="Quick workspaces">
        <h2 className="mb-3 text-sm font-semibold opacity-75">Workspaces</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickWorkspaces.map((w) => (
            <Link key={w.href} href={w.href} className="admin-card group flex items-start gap-3.5 p-4 transition hover:-translate-y-0.5">
              <span className="admin-icon-chip mt-0.5 shrink-0">{w.icon({ className: "h-4 w-4" })}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{w.label}</p>
                <p className="mt-0.5 text-xs opacity-60">{w.desc}</p>
              </div>
              {AdminIcon.arrowRight({ className: "mt-1 h-4 w-4 shrink-0 opacity-30 transition group-hover:translate-x-0.5 group-hover:opacity-80" })}
            </Link>
          ))}
        </div>
      </section>

      {adminToken && (adminRole === "owner" || adminRole === "manager") && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ide-line)] pb-3" role="tablist" aria-label="Quick admin tools">
            {([
              ["requests", "Live Requests"],
              ["inventory", "Quick Stock"],
              ["ops", "Operations"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={dockTab === id}
                onClick={() => setDockTab(id)}
                className={dockTab === id ? "admin-btn-primary" : "admin-btn-secondary"}
              >
                {label}
              </button>
            ))}
          </div>
          {dockTab === "requests" && <AdminNotificationCentre adminToken={adminToken} />}
          {dockTab === "inventory" && <AdminProductInventory adminToken={adminToken} />}
          {dockTab === "ops" && <AdminOperationsPanel adminToken={adminToken} onRefreshDashboard={refreshDashboard} />}
        </section>
      )}
    </div>
  );
}
