"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { getAdminClientToken } from "@/lib/admin-client";
import AdminCommandPalette from "@/components/AdminCommandPalette";
import AdminInstallAppButton from "@/components/AdminInstallAppButton";
import { AdminIcon } from "@/components/AdminIcons";

type QueueCounts = Record<string, number>;
const THEME_KEY = "lado_admin_theme";
const SIDEBAR_CACHE_TTL_MS = 60_000;
let sidebarCache: { at: number; queues: QueueCounts; gemma: "online" | "busy" | "offline" } | null = null;

type NavItem = {
  href: string;
  label: string;
  icon: (p?: { className?: string }) => React.ReactNode;
  badgeKey: string;
  group: string;
  secondary?: boolean;
};

const navigation: NavItem[] = [
  { href: "/admin/ultimate-ai", label: "Lado AI", icon: AdminIcon.sparkles, badgeKey: "", group: "Workspace" },
  { href: "/admin", label: "Overview", icon: AdminIcon.overview, badgeKey: "", group: "Workspace" },
  { href: "/admin/orders", label: "Orders", icon: AdminIcon.orders, badgeKey: "openOrders", group: "Workspace" },
  { href: "/admin/inventory", label: "Products", icon: AdminIcon.inventory, badgeKey: "", group: "Workspace" },
  { href: "/admin/customers", label: "Customers", icon: AdminIcon.users, badgeKey: "", group: "Workspace" },
  { href: "/admin/blogs", label: "Blogs & SEO", icon: AdminIcon.book, badgeKey: "", group: "Workspace" },
  { href: "/admin/community", label: "Community", icon: AdminIcon.message, badgeKey: "pendingCommunity", group: "Workspace" },
  { href: "/admin/support", label: "Support", icon: AdminIcon.support, badgeKey: "openTickets", group: "Workspace" },
  { href: "/admin/erp", label: "Farm ERP & Ledger", icon: AdminIcon.erp, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/operations", label: "Operations", icon: AdminIcon.ops, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/bookings", label: "Bhunga Stays", icon: AdminIcon.home, badgeKey: "pendingBookings", group: "More tools", secondary: true },
  { href: "/admin/sponsorships", label: "Gau Seva", icon: AdminIcon.heart, badgeKey: "pendingSponsorships", group: "More tools", secondary: true },
  { href: "/admin/communications", label: "Communications", icon: AdminIcon.mail, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/3d", label: "Farm Command 3D", icon: AdminIcon.cube, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/ai", label: "Classic AI Chat", icon: AdminIcon.target, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/agents", label: "Agents (16)", icon: AdminIcon.bot, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/ai/mission-control", label: "Mission Control", icon: AdminIcon.activity, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/ai-knowledge", label: "AI Knowledge", icon: AdminIcon.book, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/automations", label: "Automations", icon: AdminIcon.workflow, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/analytics", label: "Analytics", icon: AdminIcon.activity, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/system", label: "System Health", icon: AdminIcon.shield, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/content", label: "Site Content", icon: AdminIcon.file, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/staff", label: "Staff & Access", icon: AdminIcon.key, badgeKey: "", group: "More tools", secondary: true },
  { href: "/admin/developer-studio", label: "Developer Studio", icon: AdminIcon.code, badgeKey: "", group: "More tools", secondary: true },
];

const routeName = (pathname: string) => {
  const match = [...navigation].sort((a, b) => b.href.length - a.href.length).find((item) =>
    item.href === "/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
  );
  return match?.label || "Overview";
};

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [queues, setQueues] = useState<QueueCounts>(() => sidebarCache?.queues || {});
  const [gemmaStatus, setGemmaStatus] = useState<"online" | "busy" | "offline">(() => sidebarCache?.gemma || "offline");
  const [search, setSearch] = useState("");
  const [showMore, setShowMore] = useState(false);
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // Ignore storage write errors.
      }
      return next;
    });
  };

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const filteredNavigation = useMemo(
    () =>
      navigation.filter((item) =>
        (item.label + " " + item.group).toLowerCase().includes(search.trim().toLowerCase())
      ),
    [search]
  );

  useEffect(() => {
    // 60s in-memory cache so switching tabs is instant (0 redundant DB queries per click).
    if (sidebarCache && Date.now() - sidebarCache.at < SIDEBAR_CACHE_TTL_MS) {
      return;
    }
    let active = true;
    void getAdminClientToken().then(async (token) => {
      if (!active || !token) return;
      try {
        const [res, localRes] = await Promise.all([
          fetch("/api/admin/stats", { headers: { "x-admin-token": token } }),
          fetch("/api/admin/ai/local", { headers: { "x-admin-token": token } }).catch(() => null),
        ]);
        let nextQueues: QueueCounts = sidebarCache?.queues || {};
        let nextGemma: "online" | "busy" | "offline" = sidebarCache?.gemma || "offline";
        if (res.ok) {
          const data = (await res.json()) as Record<string, unknown>;
          nextQueues = {
            openOrders: Number(data.openOrders || 0),
            pendingBookings: Number(data.pendingBookings || 0),
            pendingSponsorships: Number(data.pendingSponsorships || 0),
            openTickets: Number(data.openTickets || 0),
            pendingCommunity: Number(data.pendingCommunity || 0),
          };
          if (active) setQueues(nextQueues);
        }
        if (localRes && localRes.ok) {
          const localData = (await localRes.json()) as { worker?: { status?: string } };
          const s = localData?.worker?.status;
          if (s === "online" || s === "busy" || s === "offline") {
            nextGemma = s;
            if (active) setGemmaStatus(s);
          }
        }
        sidebarCache = { at: Date.now(), queues: nextQueues, gemma: nextGemma };
      } catch {
        // Keep neutral indicators if offline.
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const logout = async () => {
    localStorage.removeItem("lado_admin_token");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  };

  const renderNav = (mobile = false) => {
    const filtering = search.trim().length > 0;
    const onSecondaryRoute = navigation.some((i) => i.secondary && isActive(i.href));
    const expanded = filtering || showMore || onSecondaryRoute;
    const primary = filteredNavigation.filter((i) => !i.secondary);
    const secondary = filteredNavigation.filter((i) => i.secondary);

    const renderLink = (item: NavItem) => {
      const count = item.badgeKey ? queues[item.badgeKey] || 0 : 0;
      const active = isActive(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => mobile && setMenuOpen(false)}
          aria-current={active ? "page" : undefined}
          className={"lado-ide-link " + (active ? "is-active" : "")}
        >
          <span className="lado-ide-link-icon">{item.icon({ className: "h-4 w-4" })}</span>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {count > 0 && <span className="lado-ide-count tabular-nums">{count}</span>}
        </Link>
      );
    };

    return (
      <>
        {primary.map(renderLink)}
        {secondary.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              aria-expanded={expanded}
              className={"lado-ide-link mt-2 opacity-75 hover:opacity-100 " + (mobile ? "w-full" : "")}
            >
              <span className="lado-ide-link-icon">{AdminIcon.workflow({ className: "h-4 w-4" })}</span>
              <span className="min-w-0 flex-1 text-left">More tools ({secondary.length})</span>
              <span aria-hidden="true" className="text-[10px]">{expanded ? "▴" : "▾"}</span>
            </button>
            {expanded && <div className="space-y-0.5 pl-2">{secondary.map(renderLink)}</div>}
          </>
        )}
      </>
    );
  };

  const gemmaDotColor =
    gemmaStatus === "online" ? "#34d399" : gemmaStatus === "busy" ? "#f59e0b" : "#64748b";
  const gemmaLabel =
    gemmaStatus === "online" ? "Gemma Online" : gemmaStatus === "busy" ? "Gemma Busy" : "Gemma Offline";

  return (
    <div className={`lado-coder-admin min-h-screen ${theme === "light" ? "is-light" : ""}`}>
      <header className="lado-ide-mobilebar md:hidden">
        <Link href="/admin" aria-label="Lado Organics Admin home" className="flex items-center gap-2.5">
          <Image
            src="/images/lado-organics/Ladologo.png"
            alt="Lado Organics"
            width={92}
            height={48}
            priority
            className="h-8 w-auto object-contain"
          />
          <span className="text-xs font-semibold tracking-tight opacity-80">Admin</span>
        </Link>
        <div className="flex items-center gap-2">
          <AdminInstallAppButton compact />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="lado-ide-theme-btn"
          >
            {theme === "dark" ? AdminIcon.sun({ className: "h-4 w-4" }) : AdminIcon.moon({ className: "h-4 w-4" })}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="lado-ide-mobile-toggle"
          >
            {menuOpen ? AdminIcon.close({ className: "h-4 w-4" }) : AdminIcon.menu({ className: "h-4 w-4" })}
          </button>
        </div>
      </header>

      <aside className="lado-ide-sidebar hidden md:flex">
        <div className="lado-ide-brand">
          <Link href="/admin" aria-label="Lado Organics Admin home" className="flex items-center gap-2.5">
            <Image
              src="/images/lado-organics/Ladologo.png"
              alt="Lado Organics"
              width={116}
              height={62}
              priority
              className="h-11 w-auto object-contain object-left"
            />
          </Link>
          <div className="lado-ide-brand-meta">
            <span className="lado-ide-brand-led" />
            <span>Business OS</span>
          </div>
        </div>

        <div className="lado-ide-search mt-3">
          {AdminIcon.search({ className: "h-3.5 w-3.5 shrink-0 opacity-60" })}
          <input
            aria-label="Filter admin pages"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a workspace..."
          />
        </div>

        <nav aria-label="Admin navigation" className="lado-ide-navigation">
          {renderNav()}
        </nav>

        <div className="lado-ide-sidebar-bottom space-y-1">
          <AdminInstallAppButton />
          <Link href="/" className="lado-ide-bottom-link">
            {AdminIcon.external({ className: "h-3.5 w-3.5" })}
            <span>View storefront</span>
          </Link>
          <button type="button" onClick={logout} className="lado-ide-logout">
            {AdminIcon.logout({ className: "h-3.5 w-3.5" })}
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {menuOpen && (
        <nav aria-label="Mobile admin navigation" className="lado-ide-mobile-menu md:hidden">
          <div className="lado-ide-search">
            {AdminIcon.search({ className: "h-3.5 w-3.5 shrink-0 opacity-60" })}
            <input
              aria-label="Filter admin pages"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a workspace..."
            />
          </div>
          {renderNav(true)}
          <button type="button" onClick={logout} className="lado-ide-logout mt-3">
            {AdminIcon.logout({ className: "h-3.5 w-3.5" })}
            <span>Sign out</span>
          </button>
        </nav>
      )}

      <div className="lado-ide-main">
        <div className="lado-ide-topbar">
          <div className="lado-ide-breadcrumb">
            <span>Lado Admin</span>
            <span className="separator">/</span>
            <strong>{routeName(pathname)}</strong>
          </div>
          <div className="lado-ide-topbar-right">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("lado:open-admin-command-palette"))}
              className="lado-ide-command-trigger"
              aria-label="Open command palette"
            >
              {AdminIcon.search({ className: "h-3.5 w-3.5" })}
              <span>Search</span>
              <kbd>Ctrl K</kbd>
            </button>
            <Link
              href="/admin/ai"
              className="lado-ide-runtime"
              title="3-Tier AI status: Self-Mind, Local Gemma, Gemini API"
            >
              <i style={{ background: gemmaDotColor }} />
              <span>{gemmaLabel}</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="lado-ide-theme-btn"
            >
              {theme === "dark" ? AdminIcon.sun({ className: "h-3.5 w-3.5" }) : AdminIcon.moon({ className: "h-3.5 w-3.5" })}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>
        </div>
        <main className="lado-ide-content">
          <div className="lado-ide-content-inner">{children}</div>
        </main>
        <footer className="lado-ide-statusbar">
          <span>Lado Organics Business OS</span>
          <span>3-Tier AI: Self-Mind · Local Gemma ({gemmaStatus}) · Gemini API</span>
          <span>IST</span>
        </footer>
      </div>
      <AdminCommandPalette />
    </div>
  );
}
