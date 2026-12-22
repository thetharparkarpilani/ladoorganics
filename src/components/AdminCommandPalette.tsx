"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const commands = [
  { href: "/admin", title: "Command centre overview", group: "Workspace", keywords: "home dashboard metrics" },
  { href: "/admin/3d", title: "3D live command centre", group: "Workspace", keywords: "visual live operations" },
  { href: "/admin/orders", title: "Orders and payments", group: "Commerce", keywords: "orders payment sales" },
  { href: "/admin/inventory", title: "Products and inventory", group: "Commerce", keywords: "products stock sku" },
  { href: "/admin/bookings", title: "Bhunga stays", group: "Commerce", keywords: "booking reservation stay" },
  { href: "/admin/sponsorships", title: "Gau Seva", group: "Commerce", keywords: "sponsorship cow seva" },
  { href: "/admin/customers", title: "Customer directory", group: "Relationships", keywords: "customers users" },
  { href: "/admin/communications", title: "Communications", group: "Relationships", keywords: "email messages templates" },
  { href: "/admin/support", title: "Support centre", group: "Relationships", keywords: "tickets help complaints" },
  { href: "/admin/analytics", title: "Business analytics", group: "Intelligence", keywords: "reports revenue trends" },
  { href: "/admin/agents", title: "Lado Central AI agents", group: "Intelligence", keywords: "agents automation tasks approvals" },
  { href: "/admin/ai-knowledge", title: "AI knowledge library", group: "Intelligence", keywords: "knowledge sources" },
  { href: "/admin/operations", title: "Business operations", group: "System", keywords: "operations" },
  { href: "/admin/automations", title: "Workflow automation studio", group: "System", keywords: "workflow rules scheduler automation" },
  { href: "/admin/system", title: "System health and integrations", group: "System", keywords: "health infrastructure diagnostics integrations" },
  { href: "/admin/staff", title: "Staff access control", group: "System", keywords: "staff roles permissions" },
  { href: "/admin/content", title: "Website content studio", group: "System", keywords: "website pages content" },
  { href: "/admin/community", title: "Community moderation", group: "System", keywords: "community posts moderation" },
];

const RECENT_KEY = "lado_admin_recent_routes";

export default function AdminCommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (Array.isArray(stored)) setRecent(stored.filter((item): item is string => typeof item === "string").slice(0, 6));
    } catch {
      setRecent([]);
    }
  }, []);

  useEffect(() => {
    if (!pathname?.startsWith("/admin")) return;
    try {
      const next = [pathname, ...recent.filter((route) => route !== pathname)].slice(0, 6);
      setRecent(next);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Recent navigation is an optional local convenience.
    }
  // The route is the only trigger; recent is read from the current state to preserve order.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("lado:open-admin-command-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("lado:open-admin-command-palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const items = commands.filter((item) => !term || (item.title + " " + item.group + " " + item.keywords).toLowerCase().includes(term));
    return items.sort((a, b) => Number(recent.includes(b.href)) - Number(recent.includes(a.href)));
  }, [query, recent]);

  const execute = (href: string) => {
    setOpen(false);
    if (href === pathname) {
      router.refresh();
      return;
    }
    router.push(href);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => Math.min(value + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter" && filtered[active]) {
      event.preventDefault();
      execute(filtered[active].href);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[12000] flex items-start justify-center bg-black/70 px-3 pt-[12vh] backdrop-blur-md" onMouseDown={() => setOpen(false)}>
      <section role="dialog" aria-modal="true" aria-label="Admin command palette" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-2xl overflow-hidden rounded-2xl border border-emerald-300/20 bg-[#101815] text-emerald-50 shadow-[0_30px_120px_rgba(0,0,0,.65)]">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <span className="text-xl text-emerald-300" aria-hidden="true">⌘</span>
          <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onInputKeyDown} placeholder="Search workspaces, orders, analytics, agents…" aria-label="Search admin commands" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-emerald-100/35" />
          <kbd className="rounded border border-white/15 px-2 py-1 text-[10px] text-white/50">ESC</kbd>
        </div>
        <div className="flex items-center justify-between px-5 py-2 text-[9px] font-bold uppercase tracking-[.2em] text-emerald-100/40"><span>Navigate to workspace</span><span>{filtered.length} commands</span></div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length ? filtered.map((item, index) => (
            <button key={item.href} type="button" onMouseEnter={() => setActive(index)} onClick={() => execute(item.href)} className={"flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition " + (active === index ? "bg-emerald-300/15 text-white" : "text-emerald-50/75 hover:bg-white/5")}>
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[.04] text-sm text-emerald-300">{item.group === "Commerce" ? "◇" : item.group === "Intelligence" ? "✳" : item.group === "System" ? "⚙" : "⌘"}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-[10px] text-white/35">{item.href}</span></span>
              <span className="text-[9px] uppercase tracking-wider text-white/35">{recent.includes(item.href) ? "Recent" : item.group}</span>
              {active === index && <span className="text-xs text-emerald-300">↵</span>}
            </button>
          )) : <p className="px-4 py-10 text-center text-sm text-white/45">No matching workspace. Try another search.</p>}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-white/10 px-5 py-3 text-[9px] text-white/35"><span>↑↓ Navigate</span><span>↵ Open workspace</span><span>Ctrl / ⌘ K Toggle</span><span>Recent routes stay on this device</span></div>
      </section>
    </div>
  );
}
