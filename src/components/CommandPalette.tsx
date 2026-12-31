"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";

interface CommandPaletteProps {
  whatsappNumber?: string;
}

interface PaletteAction {
  id: string;
  label: string;
  category: string;
  run: () => void;
}

export default function CommandPalette({ whatsappNumber = "" }: CommandPaletteProps) {
  const router = useRouter();
  const { setDrawerOpen } = useCart();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onExternalOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("lado:open-command-palette", onExternalOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("lado:open-command-palette", onExternalOpen);
    };
  }, []);

  const actions: PaletteAction[] = useMemo(() => {
    const list: PaletteAction[] = [
      {
        id: "store",
        category: "Shop",
        label: "Browse Pilani Organic Store (A2 Ghee, Dhoop, Kechua Khad)",
        run: () => router.push("/store"),
      },
      {
        id: "ghee-pdp",
        category: "Product",
        label: "Open A2 Bilona Ghee Product Detail Page",
        run: () => router.push("/store/a2-bilona-ghee"),
      },
      {
        id: "bag",
        category: "Shop",
        label: "Open Shopping Bag & Order Request Drawer",
        run: () => setDrawerOpen(true),
      },
      {
        id: "essentials",
        category: "Club",
        label: "Explore Lado Essentials Club & Repeat Refill Cadences",
        run: () => router.push("/essentials-club"),
      },
      {
        id: "experience-3d",
        category: "3D Tour",
        label: "Enter Interactive 3D Pilani Farm Sanctuary",
        run: () => router.push("/experience-3d"),
      },
      {
        id: "bhunga",
        category: "Stays",
        label: "Bhunga Farm Stay & Custom Pilani Experience (₹4,000/Night)",
        run: () => router.push("/store/deep-work-bhunga-stay"),
      },
      {
        id: "knowledge",
        category: "Knowledge",
        label: "Read Bilona Method, Purity Checklist & Farm Calculators",
        run: () => router.push("/knowledge"),
      },
      {
        id: "trace",
        category: "Traceability",
        label: "Verify a Jar Batch Code",
        run: () => router.push("/trace"),
      },
      {
        id: "connect",
        category: "Connect",
        label: "Open Lado Organics Connect Card & Photo Share",
        run: () => router.push("/connect"),
      },
      {
        id: "community",
        category: "Members",
        label: "Visit Lado Member Community Journal",
        run: () => router.push("/community"),
      },
      {
        id: "journey",
        category: "Account",
        label: "Open My Lado Journey & Orders",
        run: () => router.push("/dashboard"),
      },
      {
        id: "corporate",
        category: "B2B",
        label: "Corporate Gifting & Wholesale Enquiries",
        run: () => router.push("/corporate"),
      },
    ];

    const digits = whatsappNumber.replace(/\D/g, "");
    if (digits) {
      list.push({
        id: "whatsapp",
        category: "Support",
        label: "Chat with Farm Team on WhatsApp",
        run: () => window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer"),
      });
    }
    return list;
  }, [router, setDrawerOpen, whatsappNumber]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  }, [actions, query]);

  const safeActiveIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;

  if (!open) return null;

  const runAction = (item: PaletteAction) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    item.run();
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filtered.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      runAction(filtered[safeActiveIndex]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[10060] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#fffdf7] text-[#123320] border border-[#c9a66b]/55 rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="p-4 border-b border-[#d7ccb0] flex items-center gap-3">
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="lado-cmd-listbox"
            aria-activedescendant={filtered.length ? `lado-cmd-opt-${filtered[safeActiveIndex].id}` : undefined}
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search products, Bilona knowledge, stays, or your account..."
            className="flex-1 bg-transparent text-sm text-[#123320] placeholder:text-[#515e52]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs font-mono px-2.5 py-1 rounded border border-[#d7ccb0] text-[#123320] cursor-pointer"
          >
            ESC
          </button>
        </div>

        <ul id="lado-cmd-listbox" role="listbox" className="max-h-80 overflow-y-auto divide-y divide-[#eee5d0] text-xs">
          {filtered.length === 0 ? (
            <li className="p-6 text-center text-[#515e52]">No matching commands or pages.</li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.id} role="presentation">
                <button
                  id={`lado-cmd-opt-${item.id}`}
                  role="option"
                  aria-selected={idx === safeActiveIndex}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runAction(item)}
                  className={`w-full text-left px-5 py-3.5 hover:bg-[#f6efe0] flex items-center justify-between gap-3 cursor-pointer ${idx === safeActiveIndex ? "bg-[#f6efe0]" : ""}`}
                >
                  <span className="font-semibold text-[#123320]">{item.label}</span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded border border-[#d7ccb0] text-[#515e52]">
                    {item.category}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
