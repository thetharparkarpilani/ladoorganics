"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { getAdminClientToken } from "@/lib/admin-client";
import AdminCommandPalette from "@/components/AdminCommandPalette";
import AdminInstallAppButton from "@/components/AdminInstallAppButton";

type QueueCounts = Record<string, number>;
const THEME_KEY = "lado_admin_theme";

const navigation = [
  { href: "/admin", label: "Overview", icon: "⌘", badgeKey: "", group: "HOME" },
  { href: "/admin/3d", label: "3D Command Centre", icon: "◈", badgeKey: "", group: "HOME" },
  { href: "/admin/orders", label: "Orders & Payments", icon: "⇄", badgeKey: "openOrders", group: "COMMERCE" },
  { href: "/admin/inventory", label: "Products & Inventory", icon: "▤", badgeKey: "", group: "COMMERCE" },
  { href: "/admin/erp", label: "Farm ERP & Ledger", icon: "⊞", badgeKey: "", group: "COMMERCE" },
  { href: "/admin/operations", label: "Business Operations", icon: "⚙", badgeKey: "", group: "COMMERCE" },
  { href: "/admin/bookings", label: "Bhunga Stays", icon: "⌂", badgeKey: "pendingBookings", group: "COMMERCE" },
  { href: "/admin/sponsorships", label: "Gau Seva", icon: "♡", badgeKey: "pendingSponsorships", group: "COMMERCE" },
  { href: "/admin/customers", label: "Customers", icon: "♙", badgeKey: "", group: "CUSTOMERS" },
  { href: "/admin/support", label: "Support Centre", icon: "?", badgeKey: "openTickets", group: "CUSTOMERS" },
  { href: "/admin/communications", label: "Communications", icon: "✉", badgeKey: "", group: "CUSTOMERS" },
  { href: "/admin/community", label: "Community Moderation", icon: "❋", badgeKey: "pendingCommunity", group: "CUSTOMERS" },
  { href: "/admin/ai", label: "Central AI Workspace", icon: "✳", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/agents", label: "Agent Control", icon: "◉", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/ai/mission-control", label: "AI Mission Control", icon: "◎", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/ai-knowledge", label: "AI Knowledge", icon: "✧", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/automations", label: "Workflow Studio", icon: "⟐", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/analytics", label: "Analytics", icon: "⌁", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/system", label: "System Health", icon: "✓", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/developer-studio", label: "Developer Studio", icon: "</>", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/staff", label: "Staff Access", icon: "♧", badgeKey: "", group: "AI & SYSTEM" },
  { href: "/admin/content", label: "Website Content", icon: "▧", badgeKey: "", group: "AI & SYSTEM" },
];

const routeName = (pathname: string) => {
  const match = [...navigation].sort((a, b) => b.href.length - a.href.length).find((item) =>
    item.href === "/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
  );
  return match?.label || "Admin workspace";
};

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [queues, setQueues] = useState<QueueCounts>({});
  const [gemmaStatus, setGemmaStatus] = useState<"online" | "busy" | "offline">("offline");
  const [search, setSearch] = useState("");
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

  const filteredNavigation = useMemo(() => navigation.filter((item) =>
    (item.label + " " + item.group).toLowerCase().includes(search.trim().toLowerCase())
  ), [search]);

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then(async (token) => {
      if (!active || !token) return;
      try {
        const [res, localRes] = await Promise.all([
          fetch("/api/admin/stats", {
            headers: { "x-admin-token": token },
            cache: "no-store",
          }),
          fetch("/api/admin/ai/local", {
            headers: { "x-admin-token": token },
            cache: "no-store",
          }).catch(() => null),
        ]);
        if (res.ok) {
          const data = (await res.json()) as Record<string, unknown>;
          if (active) {
            setQueues({
              openOrders: Number(data.openOrders || 0),
              pendingBookings: Number(data.pendingBookings || 0),
              pendingSponsorships: Number(data.pendingSponsorships || 0),
              openTickets: Number(data.openTickets || 0),
              pendingCommunity: Number(data.pendingCommunity || 0),
            });
          }
        }
        if (localRes && localRes.ok) {
          const localData = (await localRes.json()) as { worker?: { status?: string } };
          const s = localData?.worker?.status;
          if (active && (s === "online" || s === "busy" || s === "offline")) {
            setGemmaStatus(s);
          }
        }
      } catch {
        // Queue indicators remain neutral when the network is unavailable.
      }
    });
    return () => { active = false; };
  }, [pathname]);

  const logout = async () => {
    localStorage.removeItem("lado_admin_token");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  };

  const navigationContent = (mobile = false) => {
    let lastGroup = "";
    return filteredNavigation.map((item) => {
      const count = item.badgeKey ? queues[item.badgeKey] || 0 : 0;
      const showGroup = item.group !== lastGroup;
      lastGroup = item.group;
      return (
        <React.Fragment key={item.href}>
          {showGroup && <p className={"lado-ide-group " + (mobile ? "mobile" : "")}>{item.group}</p>}
          <Link
            href={item.href}
            onClick={() => mobile && setMenuOpen(false)}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={"lado-ide-link " + (isActive(item.href) ? "is-active" : "")}
          >
            <span className="lado-ide-link-icon" aria-hidden="true">{item.icon}</span>
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {count > 0 && <span className="lado-ide-count">{count}</span>}
            {isActive(item.href) && <span className="lado-ide-active-dot" />}
          </Link>
        </React.Fragment>
      );
    });
  };

  return (
    <div className={`lado-coder-admin min-h-screen ${theme === "light" ? "is-light" : ""}`}>
      <div className="lado-ide-ambient" aria-hidden="true"><span /><span /><span /></div>
      <header className="lado-ide-mobilebar md:hidden">
        <Link href="/admin" aria-label="Lado Organics Admin home" className="flex items-center gap-2">
          <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics" width={104} height={54} priority className="h-9 w-auto object-contain" />
          <span className="lado-ide-mobile-title">CONTROL ROOM</span>
        </Link>
        <div className="flex items-center gap-2">
          <AdminInstallAppButton compact />
          <button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} className="lado-ide-theme-btn">
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close admin menu" : "Open admin menu"}
            className="lado-ide-mobile-toggle"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </header>

      <aside className="lado-ide-sidebar hidden md:flex">
        <div className="lado-ide-brand">
          <Link href="/admin" aria-label="Lado Organics Admin home">
            <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={142} height={76} priority className="h-[54px] w-auto object-contain object-left" />
          </Link>
          <div className="lado-ide-brand-meta"><span className="lado-ide-brand-led" /> PRIVATE BUSINESS OS <span>v2.7</span></div>
        </div>
        <div className="lado-ide-sidebar-caption"><span>WORKSPACES</span><span aria-hidden="true">⌘</span></div>
        <div className="lado-ide-search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Filter admin workspaces" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter workspaces…" />
        </div>
        <nav aria-label="Admin navigation" className="lado-ide-navigation">{navigationContent()}</nav>
        <div className="lado-ide-sidebar-bottom">
          <div className="lado-ide-secure-card"><span className="lado-ide-secure-icon" aria-hidden="true">⌑</span><div><strong>Secure session</strong><small>Staff access protected</small></div><span className="lado-ide-secure-led" /></div>
          <AdminInstallAppButton />
          <Link href="/" className="lado-ide-bottom-link">↗ <span>Open storefront</span></Link>
          <button type="button" onClick={logout} className="lado-ide-logout">⇥ <span>Sign out securely</span></button>
        </div>
      </aside>

      {menuOpen && <nav aria-label="Mobile admin navigation" className="lado-ide-mobile-menu md:hidden">
        <div className="lado-ide-search"><span aria-hidden="true">⌕</span><input aria-label="Filter admin workspaces" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter workspaces…" /></div>
        {navigationContent(true)}
        <button type="button" onClick={logout} className="lado-ide-logout">⇥ Sign out securely</button>
      </nav>}

      <div className="lado-ide-main">
        <div className="lado-ide-topbar">
          <div className="lado-ide-breadcrumb"><span>lado-organics</span><span className="separator">/</span><strong>{routeName(pathname)}</strong><span className="lado-ide-branch">⌁ main</span></div>
          <div className="lado-ide-topbar-right">
            <button type="button" onClick={() => window.dispatchEvent(new Event("lado:open-admin-command-palette"))} className="lado-ide-command-trigger" aria-label="Open command palette">⌕ <span>COMMANDS</span> <kbd>⌘ K</kbd></button>
            <button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch admin to light mode" : "Switch admin to dark mode"} className="lado-ide-theme-btn">
              {theme === "dark" ? "☀ Light" : "☾ Dark"}
            </button>
            <span className="lado-ide-runtime" title="Local Gemma worker status">
              <i style={{ background: gemmaStatus === "online" ? "#34d399" : gemmaStatus === "busy" ? "#fbbf24" : "#94a3b8" }} />
              {gemmaStatus === "online" ? "GEMMA ONLINE" : gemmaStatus === "busy" ? "GEMMA BUSY" : "GEMMA OFFLINE"}
            </span>
            <span className="lado-ide-topbar-divider" />
            <Link href="/admin/agents" className="lado-ide-ai-link"><span aria-hidden="true">✳</span> AGENTS</Link>
            <Link href="/" className="lado-ide-open-site">↗ Storefront</Link>
          </div>
        </div>
        <main className="lado-ide-content"><div className="lado-ide-content-inner">{children}</div></main>
        <footer className="lado-ide-statusbar"><span><i /> LADO CORE <b>●</b> SECURE</span><span>OWNER WORKSPACE</span><span>AI: SELF-MIND · LOCAL GEMMA ({gemmaStatus.toUpperCase()}) · GEMINI API</span><span>INDIA / IST</span></footer>
      </div>
      <AdminCommandPalette />
    </div>
  );
}
