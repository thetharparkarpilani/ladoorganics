"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/admin", label: "Overview", icon: "◫", group: "WORKSPACE" },
  { href: "/admin/orders", label: "Orders & Payments", icon: "▤", group: "WORKSPACE" },
  { href: "/admin/inventory", label: "Products & Inventory", icon: "◈", group: "WORKSPACE" },
  { href: "/admin/operations", label: "Business Operations", icon: "▦", group: "WORKSPACE" },
  { href: "/admin/bookings", label: "Bhunga Stays", icon: "⌂", group: "COMMUNITY" },
  { href: "/admin/sponsorships", label: "Gau Seva", icon: "♡", group: "COMMUNITY" },
  { href: "/admin/customers", label: "Customers", icon: "♙", group: "COMMUNITY" },
  { href: "/admin/communications", label: "Communications", icon: "✉", group: "GROWTH" },
  { href: "/admin/analytics", label: "Analytics", icon: "▥", group: "GROWTH" },
  { href: "/admin/content", label: "Website Content", icon: "▧", group: "GROWTH" },
  { href: "/admin/staff", label: "Staff Access", icon: "♙", group: "SETTINGS" },
  { href: "/admin/support", label: "Support Centre", icon: "?", group: "SETTINGS" },
  { href: "/admin/ai-knowledge", label: "Lado AI Knowledge", icon: "✦", group: "SETTINGS" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const isActive = (href: string) => href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  const logout = async () => {
    localStorage.removeItem("lado_admin_token");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = "/login";
  };

  const links = (mobile = false) => {
    let lastGroup = "";
    return navigation.map((item) => {
      const heading = item.group !== lastGroup ? <p className="lado-admin-group-label" key={item.group + "-label"}>{item.group}</p> : null;
      lastGroup = item.group;
      return (
        <React.Fragment key={item.href}>
          {heading}
          <Link href={item.href} onClick={() => mobile && setMenuOpen(false)} aria-current={isActive(item.href) ? "page" : undefined} className={"lado-admin-nav-link" + (isActive(item.href) ? " is-active" : "")}>
            <span className="lado-admin-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span><span className="lado-admin-nav-arrow" aria-hidden="true">↗</span>
          </Link>
        </React.Fragment>
      );
    });
  };

  return (
    <div className="lado-admin-shell">
      <header className="lado-admin-mobilebar">
        <Link href="/admin" aria-label="Lado Organics Admin home"><Image src="/lado-organics-logo.svg" alt="Lado Organics" width={120} height={80} priority /></Link>
        <button type="button" onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen}>{menuOpen ? "Close" : "Menu"} <span aria-hidden="true">{menuOpen ? "−" : "+"}</span></button>
      </header>
      <aside className="lado-admin-sidebar">
        <div className="lado-admin-brand">
          <Link href="/admin" aria-label="Lado Organics Admin home"><Image src="/lado-organics-logo.svg" alt="Lado Organics — Lado Love Pure" width={145} height={96} priority /></Link>
          <span>ADMIN WORKSPACE</span>
        </div>
        <nav aria-label="Admin navigation" className="lado-admin-navigation">{links()}</nav>
        <div className="lado-admin-sidebar-bottom">
          <Link href="/" className="lado-admin-site-link"><span>↗</span> View live website</Link>
          <button type="button" onClick={logout} className="lado-admin-logout"><span>⇥</span> Secure logout</button>
        </div>
      </aside>
      {menuOpen && <nav aria-label="Mobile admin navigation" className="lado-admin-mobile-nav">{links(true)}<button type="button" onClick={logout} className="lado-admin-logout">Secure logout</button></nav>}
      <main className="lado-admin-main">
        <div className="lado-admin-main-inner">{children}</div>
      </main>
    </div>
  );
}
