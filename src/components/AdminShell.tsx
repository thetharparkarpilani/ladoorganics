"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { getAdminClientToken } from "@/lib/admin-client";

type QueueCounts = Record<string, number>;

const navigation = [
  { href: "/admin", label: "Overview", icon: "◫", badgeKey: "" },
  { href: "/admin/3d", label: "3D Command Centre", icon: "✧", badgeKey: "" },
  { href: "/admin/orders", label: "Orders & Payments", icon: "▤", badgeKey: "openOrders" },
  { href: "/admin/inventory", label: "Products & Inventory", icon: "◈", badgeKey: "" },
  { href: "/admin/operations", label: "Business Operations", icon: "▦", badgeKey: "" },
  { href: "/admin/bookings", label: "Bhunga Stays", icon: "⌂", badgeKey: "pendingBookings" },
  { href: "/admin/sponsorships", label: "Gau Seva", icon: "♡", badgeKey: "pendingSponsorships" },
  { href: "/admin/communications", label: "Communications", icon: "✉", badgeKey: "" },
  { href: "/admin/analytics", label: "Analytics", icon: "▥", badgeKey: "" },
  { href: "/admin/staff", label: "Staff Access", icon: "♙", badgeKey: "" },
  { href: "/admin/customers", label: "Customers", icon: "♙", badgeKey: "" },
  { href: "/admin/support", label: "Support Centre", icon: "?", badgeKey: "openTickets" },
  { href: "/admin/content", label: "Website Content", icon: "▧", badgeKey: "" },
  { href: "/admin/community", label: "Community Moderation", icon: "✿", badgeKey: "pendingCommunity" },
  { href: "/admin/ai-knowledge", label: "Lado AI Knowledge", icon: "✦", badgeKey: "" },
  { href: "/admin/agents", label: "Lado Central AI", icon: "◉", badgeKey: "" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [queues, setQueues] = useState<QueueCounts>({});
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then(async (token) => {
      if (!active || !token) return;
      try {
        const res = await fetch("/api/admin/stats", {
          headers: { "x-admin-token": token },
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as Record<string, unknown>;
        if (!active) return;
        setQueues({
          openOrders: Number(data.openOrders || 0),
          pendingBookings: Number(data.pendingBookings || 0),
          pendingSponsorships: Number(data.pendingSponsorships || 0),
          openTickets: Number(data.openTickets || 0),
          pendingCommunity: Number(data.pendingCommunity || 0),
        });
      } catch {
        // Silent queue badge fallback when offline
      }
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  const logout = async () => {
    localStorage.removeItem("lado_admin_token");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = "/login";
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col md:flex-row">
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <Link href="/admin" aria-label="Lado Organics Admin home" className="inline-flex items-center gap-3">
          <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={112} height={58} priority className="h-11 w-auto object-contain" />
          <span className="font-serif text-base font-bold text-[var(--mud)]">Admin</span>
        </Link>
        <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-bold">
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>
      <aside className="hidden md:flex w-64 shrink-0 bg-[var(--surface)] border-r border-[var(--border)] flex-col min-h-screen sticky top-0 h-screen">
        <div className="p-6 border-b border-[var(--border)]">
          <Link href="/admin" aria-label="Lado Organics Admin home" className="inline-flex flex-col items-start gap-2">
            <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={156} height={82} priority className="h-[68px] w-auto object-contain object-left" />
            <span className="text-[10px] uppercase tracking-[.2em] font-bold opacity-60">Admin Workspace</span>
          </Link>
        </div>
        <nav aria-label="Admin navigation" className="lado-admin-sidebar-nav min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-2 text-sm font-medium">
          {navigation.map((item) => {
            const count = item.badgeKey ? queues[item.badgeKey] || 0 : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={"lado-admin-nav-link flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--mud)] transition " + (isActive(item.href) ? "is-active" : "")}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span aria-hidden="true" className="w-5 shrink-0 text-center text-[var(--terracotta)]">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {count > 0 && (
                  <span className="shrink-0 rounded-full bg-[var(--terracotta)] px-2 py-0.5 text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-[var(--border)] space-y-2">
          <Link href="/" className="block px-4 py-2 text-xs font-bold text-[var(--muted)]">View live website ↗</Link>
          <button type="button" onClick={logout} className="w-full text-left px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-lg transition">Secure Logout</button>
        </div>
      </aside>
      {menuOpen && (
        <nav aria-label="Mobile admin navigation" className="md:hidden border-b border-[var(--border)] bg-[var(--surface)] p-3 space-y-1">
          {navigation.map((item) => {
            const count = item.badgeKey ? queues[item.badgeKey] || 0 : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={"lado-admin-nav-link flex items-center justify-between rounded-lg px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)] " + (isActive(item.href) ? "is-active" : "")}
              >
                <span>{item.label}</span>
                {count > 0 && (
                  <span className="rounded-full bg-[var(--terracotta)] px-2 py-0.5 text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
          <button type="button" onClick={logout} className="w-full text-left rounded-lg px-4 py-3 text-sm font-bold text-red-600">Secure Logout</button>
        </nav>
      )}
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="p-4 sm:p-7 lg:p-10 max-w-[1500px] mx-auto">{children}</div>
      </main>
    </div>
  );
}