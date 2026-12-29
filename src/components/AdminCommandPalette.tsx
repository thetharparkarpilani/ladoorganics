"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getAdminClientToken, STAFF_SESSION_TOKEN } from "@/lib/admin-client";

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
  { href: "/admin/ultimate-ai", title: "Ultimate AI Goal Agent", group: "Intelligence", keywords: "ultimate ai goal autonomous complete task agent" },
  { href: "/admin/ai", title: "Central AI Workspace", group: "Intelligence", keywords: "chat assistant central ai workspace" },
  { href: "/admin/agents", title: "Lado Central AI agents", group: "Intelligence", keywords: "agents automation tasks approvals" },
  { href: "/admin/ai/mission-control", title: "AI Mission Control", group: "Intelligence", keywords: "missions planning knowledge policies integrations events" },
  { href: "/admin/developer-studio", title: "Developer Studio", group: "Intelligence", keywords: "github repository branches pull requests CI builds engineering code" },
  { href: "/admin/ai-knowledge", title: "Knowledge Hub (Docs, Flows, Workflows, 46 Repos)", group: "Workspace", keywords: "knowledge notion docs n8n workflow flows repos handbook sop startup" },
  { href: "/admin/operations", title: "Business operations", group: "System", keywords: "operations" },
  { href: "/admin/automations", title: "Workflow automation studio", group: "System", keywords: "workflow rules scheduler automation" },
  { href: "/admin/system", title: "System health and integrations", group: "System", keywords: "health infrastructure diagnostics integrations" },
  { href: "/admin/staff", title: "Staff access control", group: "System", keywords: "staff roles permissions" },
  { href: "/admin/content", title: "Website content studio", group: "System", keywords: "website pages content" },
  { href: "/admin/blogs", title: "Blogs and SEO studio", group: "System", keywords: "blog article edit seo links publish" },
  { href: "/admin/community", title: "Community moderation", group: "System", keywords: "community posts moderation" },
];

const RECENT_KEY = "lado_admin_recent_routes";
const FAVORITES_KEY = "lado_admin_favorite_routes";
type BusinessSearchResult = { id: string; type: "order" | "customer" | "product"; title: string; subtitle: string; href: string };

export default function AdminCommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [businessResults, setBusinessResults] = useState<BusinessSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (Array.isArray(stored)) setRecent(stored.filter((item): item is string => typeof item === "string").slice(0, 6));
      const pinned = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      if (Array.isArray(pinned)) setFavorites(pinned.filter((item): item is string => typeof item === "string" && commands.some((command) => command.href === item)));
    } catch {
      setRecent([]);
      setFavorites([]);
    }
  }, []);

  useEffect(() => {
    if (!pathname?.startsWith("/admin")) return;
    setRecent((prev) => {
      const next = [pathname, ...prev.filter((route) => route !== pathname)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Recent navigation is an optional local convenience.
      }
      return next;
    });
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

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) {
      setBusinessResults([]);
      setSearchLoading(false);
      setSearchError("");
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      try {
        const token = await getAdminClientToken() || STAFF_SESSION_TOKEN;
        const response = await fetch("/api/admin/search?q=" + encodeURIComponent(term), {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Business search is unavailable.");
        if (!cancelled) setBusinessResults(Array.isArray(data.results) ? data.results : []);
      } catch (error) {
        if (!cancelled) {
          setBusinessResults([]);
          setSearchError(error instanceof Error ? error.message : "Business search is unavailable.");
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const items = commands.filter((item) => !term || (item.title + " " + item.group + " " + item.keywords).toLowerCase().includes(term));
    return items.sort((a, b) => (Number(favorites.includes(b.href)) - Number(favorites.includes(a.href))) || (Number(recent.includes(b.href)) - Number(recent.includes(a.href))));
  }, [query, recent, favorites]);

  const toggleFavorite = (href: string) => {
    setFavorites((current) => {
      const next = current.includes(href) ? current.filter((item) => item !== href) : [...current, href];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // Favorites are an optional local convenience.
      }
      return next;
    });
  };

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
          <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onInputKeyDown} placeholder="Search workspaces, orders, customers, products…" aria-label="Search admin commands" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-emerald-100/35" />
          <kbd className="rounded border border-white/15 px-2 py-1 text-[10px] text-white/50">ESC</kbd>
        </div>
        {query.trim().length >= 2 && (
          <div className="border-b border-white/10 px-3 py-3">
            <div className="flex items-center justify-between px-2 pb-2 text-[9px] font-bold uppercase tracking-[.2em] text-emerald-100/40">
              <span>Business records</span><span>{searchLoading ? "Searching…" : businessResults.length + " results"}</span>
            </div>
            {searchError && <p role="status" className="px-2 py-2 text-xs text-amber-200/80">{searchError}</p>}
            {!searchLoading && !searchError && businessResults.length === 0 && <p className="px-2 py-2 text-xs text-white/35">No matching orders, customers or products.</p>}
            {businessResults.map((result) => (
              <button key={result.type + ":" + result.id} type="button" onClick={() => execute(result.href)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-emerald-300/10">
                <span className="grid h-7 w-7 place-items-center rounded-md border border-white/10 text-xs text-emerald-300">{result.type === "order" ? "₹" : result.type === "customer" ? "◎" : "◇"}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{result.title}</span><span className="mt-0.5 block truncate text-[10px] text-white/40">{result.subtitle}</span></span>
                <span className="text-[9px] uppercase text-white/30">{result.type}</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between px-5 py-2 text-[9px] font-bold uppercase tracking-[.2em] text-emerald-100/40"><span>Workspaces</span><span>{filtered.length} commands</span></div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length ? filtered.map((item, index) => (
            <div key={item.href} className={"flex items-center rounded-xl transition " + (active === index ? "bg-emerald-300/15 text-white" : "text-emerald-50/75 hover:bg-white/5")}><button type="button" onMouseEnter={() => setActive(index)} onClick={() => execute(item.href)} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[.04] text-sm text-emerald-300">{item.group === "Commerce" ? "◇" : item.group === "Intelligence" ? "✳" : item.group === "System" ? "⚙" : "⌘"}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-[10px] text-white/35">{item.href}</span></span>
              <span className="text-[9px] uppercase tracking-wider text-white/35">{favorites.includes(item.href) ? "Pinned" : recent.includes(item.href) ? "Recent" : item.group}</span>
              {active === index && <span className="text-xs text-emerald-300">↵</span>}
            </button><button type="button" onClick={() => toggleFavorite(item.href)} aria-label={favorites.includes(item.href) ? "Remove " + item.title + " from favorites" : "Pin " + item.title + " as favorite"} title={favorites.includes(item.href) ? "Remove favorite" : "Pin favorite"} className="px-3 py-3 text-sm text-amber-200/80 hover:text-amber-100">{favorites.includes(item.href) ? "★" : "☆"}</button></div>
          )) : <p className="px-4 py-10 text-center text-sm text-white/45">No matching workspace. Try another search.</p>}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-white/10 px-5 py-3 text-[9px] text-white/35"><span>↑↓ Navigate</span><span>↵ Open workspace</span><span>Ctrl / ⌘ K Toggle</span><span>Favorites and recent routes stay on this device</span></div>
      </section>
    </div>
  );
}
