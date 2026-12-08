"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

type ShareButtonProps = {
  title: string;
  text?: string;
  path?: string;
  url?: string;
  referralCode?: string;
  label?: string;
  variant?: "dark" | "light" | "gold" | "ghost";
  compact?: boolean;
  align?: "left" | "right";
  className?: string;
  onShare?: () => void;
};

export function buildShareTargetUrl({
  path,
  url,
  referralCode,
}: {
  path?: string;
  url?: string;
  referralCode?: string;
}): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://ladoorganics.in";

  let resolved = url || (path ? `${origin}${path.startsWith("/") ? path : `/${path}`}` : "");
  if (!resolved && typeof window !== "undefined") {
    resolved = window.location.href;
  }
  if (!resolved) {
    resolved = origin;
  }

  if (referralCode) {
    try {
      const parsed = new URL(resolved);
      if (!parsed.searchParams.has("ref")) {
        parsed.searchParams.set("ref", referralCode);
      }
      return parsed.toString();
    } catch {
      return resolved;
    }
  }
  return resolved;
}

export default function ShareButton({
  title,
  text,
  path,
  url,
  referralCode,
  label = "Share",
  variant = "dark",
  compact = false,
  align = "left",
  className = "",
  onShare,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 16 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 256;
    const estHeight = canNativeShare ? 248 : 206;
    const margin = 12;

    const preferredLeft = align === "right" ? rect.right - menuWidth : rect.left;
    const clampedLeft = Math.max(
      margin,
      Math.min(window.innerWidth - menuWidth - margin, preferredLeft)
    );

    const fitsBelow = rect.bottom + 8 + estHeight <= window.innerHeight - margin;
    const top = fitsBelow
      ? rect.bottom + 8
      : Math.max(margin, rect.top - estHeight - 8);

    setCoords({ top, left: clampedLeft });
  }, [align, canNativeShare]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handleReposition = () => updateMenuPosition();

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updateMenuPosition]);

  const targetUrl = buildShareTargetUrl({ path, url, referralCode });
  const shareBody = text
    ? `${text} ${targetUrl}`
    : `${title} — Rooted in Pilani, Rajasthan. ${targetUrl}`;

  const variantClasses =
    variant === "gold"
      ? "border-[#e7c56b]/70 bg-gradient-to-r from-[#d4af37] to-[#f4dfa2] text-[#072217] hover:brightness-105"
      : variant === "light"
        ? "border-[#1d422c]/25 bg-white/90 text-[#102a1b] hover:border-[#8a5e19] hover:bg-white"
        : variant === "ghost"
          ? "border-transparent bg-white/10 text-[#f4dfa2] hover:bg-white/20"
          : "border-[#d4af37]/45 bg-[#0a261c]/90 text-[#f4dfa2] hover:border-[#f4dfa2] hover:bg-[#103528]";

  const copyLink = async () => {
    onShare?.();
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy link to share:", targetUrl);
    }
  };

  const triggerNativeShare = async () => {
    onShare?.();
    try {
      await navigator.share({
        title,
        text: text || title,
        url: targetUrl,
      });
      setOpen(false);
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          onShare?.();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-2 rounded-full border font-semibold transition cursor-pointer ${
          compact ? "px-3.5 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
        } ${variantClasses}`}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="M8.6 13.5l6.8 3.9M15.4 6.6l-6.8 3.9" />
        </svg>
        <span>{copied ? "Link Copied ✓" : label}</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="dialog"
            aria-label={`Share ${title}`}
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[10060] w-64 rounded-2xl border border-[#d4af37]/55 bg-[#072017] p-2.5 text-[#f6efe2] shadow-[0_22px_50px_rgba(0,0,0,0.58)]"
          >
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e7c56b]">
              Share with friends
            </p>
            <div className="mt-1 grid gap-1">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareBody)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
              >
                <span>Share on WhatsApp</span>
                <span aria-hidden="true">↗</span>
              </a>

              <button
                type="button"
                onClick={copyLink}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
              >
                <span>{copied ? "Link copied!" : "Copy share link"}</span>
                <span aria-hidden="true">{copied ? "✓" : "⧉"}</span>
              </button>

              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text || title)}&url=${encodeURIComponent(targetUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
              >
                <span>Share on X</span>
                <span aria-hidden="true">↗</span>
              </a>

              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(targetUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
              >
                <span>Share on Facebook</span>
                <span aria-hidden="true">↗</span>
              </a>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={triggerNativeShare}
                  className="flex items-center justify-between rounded-xl border-t border-[#d4af37]/20 px-3 pt-2.5 pb-2 text-left text-xs font-semibold text-[#f4dfa2] transition hover:bg-white/10"
                >
                  <span>More sharing options</span>
                  <span aria-hidden="true">↗</span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
