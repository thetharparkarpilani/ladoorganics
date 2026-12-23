"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildConnectCardImageUrl } from "@/lib/connect-card";
import { trackConnectCardEvent } from "@/lib/analytics";

type ShareButtonProps = {
  title: string;
  text?: string;
  path?: string;
  url?: string;
  referralCode?: string;
  cardSubtitle?: string;
  cardTag?: string;
  label?: string;
  variant?: "dark" | "light" | "gold" | "ghost";
  compact?: boolean;
  align?: "left" | "right";
  className?: string;
  onShare?: () => void;
  productSlug?: string;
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
  cardSubtitle,
  cardTag,
  label = "Share",
  variant = "dark",
  compact = false,
  align = "left",
  className = "",
  onShare,
  productSlug,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<"" | "link" | "photo" | "error">("");
  const [sharingPhoto, setSharingPhoto] = useState(false);
  const [preparedShareAsset, setPreparedShareAsset] = useState<{ url: string; file: File | null } | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 16 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 288;
    const estHeight = 520;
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
  }, [align]);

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

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "";

  const targetUrl = buildShareTargetUrl({ path, url, referralCode });
  const cardImageUrl = buildConnectCardImageUrl({
    title,
    subtitle: cardSubtitle,
    tag: cardTag,
    referralCode,
    path: path || "/connect",
    origin,
  });
  const shareBody = text || `${title} — Rooted in Pilani, Rajasthan.`;
  const addShareTracking = (rawUrl: string, source: string) => {
    try {
      const tracked = new URL(rawUrl);
      tracked.searchParams.set("utm_source", source);
      tracked.searchParams.set("utm_medium", "social");
      tracked.searchParams.set("utm_campaign", "connect_card");
      tracked.searchParams.set("utm_content", "share_menu");
      return tracked.toString();
    } catch {
      return rawUrl;
    }
  };
  const connectPageUrl = buildShareTargetUrl({ path: "/connect", referralCode });
  const trackedTargetUrl = addShareTracking(targetUrl, "native_share");
  const shareDestinationUrl = productSlug ? targetUrl : connectPageUrl;
  const trackedConnectUrl = (source: string) => addShareTracking(shareDestinationUrl, source);
  const whatsappText = `${shareBody}\n\nOpen the Lado Connect Card: ${trackedConnectUrl("whatsapp")}`;
  const trackShareClick = (platform: string) => trackConnectCardEvent(productSlug ? "product_share_open" : "share_intent_open", { platform, productSlug });
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(trackedConnectUrl("telegram"))}&text=${encodeURIComponent(shareBody)}`;
  const threadsShareUrl = `https://www.threads.com/intent/post?text=${encodeURIComponent(shareBody)}&url=${encodeURIComponent(trackedConnectUrl("threads"))}`;
  const pinterestMediaUrl = buildConnectCardImageUrl({ title, subtitle: cardSubtitle, tag: cardTag, referralCode, path: path || "/connect", origin });
  const pinterestShareUrl = `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(trackedConnectUrl("pinterest"))}&media=${encodeURIComponent(pinterestMediaUrl)}&description=${encodeURIComponent(shareBody)}`;
  const emailShareUrl = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareBody + "\n\nOpen the Lado Connect Card: " + trackedConnectUrl("email"))}`;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const shareAssetReady = preparedShareAsset?.url === cardImageUrl;
  const preparedShareFile = shareAssetReady ? preparedShareAsset.file : null;
  const preparingShareFile = open && !shareAssetReady;

  useEffect(() => {
    if (!open || shareAssetReady) return;
    let active = true;
    fetch(cardImageUrl, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Connect Card image could not be prepared.");
        return response.blob();
      })
      .then((blob) => {
        if (!active) return;
        const file = typeof File === "undefined" ? null : new File([blob], "lado-organics-connect-card.png", { type: blob.type || "image/png" });
        setPreparedShareAsset({ url: cardImageUrl, file });
      })
      .catch(() => {
        if (active) setPreparedShareAsset({ url: cardImageUrl, file: null });
      });
    return () => { active = false; };
  }, [open, cardImageUrl, shareAssetReady]);

  const variantClasses =
    variant === "gold"
      ? "border-[#e7c56b]/70 bg-gradient-to-r from-[#d4af37] to-[#f4dfa2] text-[#072217] hover:brightness-105"
      : variant === "light"
        ? "border-[#1d422c]/25 bg-white/90 text-[#102a1b] hover:border-[#8a5e19] hover:bg-white"
        : variant === "ghost"
          ? "border-transparent bg-white/10 text-[#f4dfa2] hover:bg-white/20"
          : "border-[#d4af37]/45 bg-[#0a261c]/90 text-[#f4dfa2] hover:border-[#f4dfa2] hover:bg-[#103528]";

  const fetchCardBlob = async (): Promise<Blob | null> => {
    try {
      const response = await fetch(cardImageUrl, { cache: "no-store" });
      if (!response.ok) return null;
      return await response.blob();
    } catch {
      return null;
    }
  };

  const triggerBriefFeedback = (kind: "link" | "photo" | "error") => {
    setStatusFeedback(kind);
    window.setTimeout(() => setStatusFeedback(""), 2400);
  };

  const copyLink = async () => {
    onShare?.();
    trackShareClick("copy_link");
    try {
      await navigator.clipboard.writeText(addShareTracking(targetUrl, "copy_link"));
      triggerBriefFeedback("link");
    } catch {
      window.prompt("Copy link to share:", targetUrl);
    }
  };

  const copyCardPhoto = async () => {
    onShare?.();
    trackShareClick("copy_link");
    setSharingPhoto(true);
    try {
      const blob = await fetchCardBlob();
      if (blob && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        triggerBriefFeedback("photo");
        return;
      }
      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = "lado-organics-connect-card.png";
        a.click();
        URL.revokeObjectURL(blobUrl);
        triggerBriefFeedback("photo");
        return;
      }
      triggerBriefFeedback("error");
    } catch {
      triggerBriefFeedback("error");
    } finally {
      setSharingPhoto(false);
    }
  };

  const downloadCardPhoto = async () => {
    onShare?.();
    trackShareClick("copy_link");
    setSharingPhoto(true);
    try {
      const blob = await fetchCardBlob();
      if (!blob) {
        window.open(cardImageUrl, "_blank", "noopener,noreferrer");
        return;
      }
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "lado-organics-connect-card.png";
      a.click();
      URL.revokeObjectURL(blobUrl);
      triggerBriefFeedback("photo");
    } finally {
      setSharingPhoto(false);
    }
  };

  const triggerNativeShare = () => {
    onShare?.();
    trackShareClick("native");
    try {
      // Invoke the native share UI synchronously during this click. The PNG was
      // prepared when the menu opened so an async fetch cannot consume activation.
      const shareData: ShareData = { title, text: shareBody, url: trackedTargetUrl };
      if (preparedShareFile && typeof navigator.canShare === "function" && navigator.canShare({ files: [preparedShareFile] })) {
        shareData.files = [preparedShareFile];
      }
      const shareResult = navigator.share(shareData);
      setSharingPhoto(true);
      void shareResult
        .then(() => setOpen(false))
        .catch(() => {
          // The user may cancel the share sheet; leave the menu available.
        })
        .finally(() => setSharingPhoto(false));
    } catch {
      setSharingPhoto(false);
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
        <span>
          {statusFeedback === "link"
            ? "Link Copied ✓"
            : statusFeedback === "photo"
              ? "Card Photo Ready ✓"
              : label}
        </span>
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
            className="fixed z-[10060] max-h-[calc(100vh-24px)] w-72 overflow-y-auto rounded-2xl border border-[#d4af37]/55 bg-[#072017] p-3 text-[#f6efe2] shadow-[0_22px_50px_rgba(0,0,0,0.58)]"
          >
            <div className="mb-2.5 overflow-hidden rounded-xl border border-[#d4af37]/40 bg-[#0b2416]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cardImageUrl}
                alt="Lado Organics Connect Card photo"
                className="block w-full aspect-[1200/630] object-cover"
              />
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#e7c56b]">
                <span>Connect Card Photo</span>
                <span>PNG · 1200×630</span>
              </div>
            </div>

            <div className="grid gap-1">
              {canNativeShare && (
                <button
                  type="button"
                  disabled={sharingPhoto || preparingShareFile}
                  onClick={triggerNativeShare}
                  className="flex items-center justify-between rounded-xl bg-[#e9c76b] px-3 py-2 text-left text-xs font-extrabold text-[#0b2416] transition hover:brightness-105 disabled:opacity-60"
                >
                  <span>{sharingPhoto ? "Opening Share Sheet…" : preparingShareFile ? "Preparing Card Photo…" : preparedShareFile ? "Share Card Photo + Message" : "Share Link + Message"}</span>
                  <span aria-hidden="true">↗</span>
                </button>
              )}

              <button
                type="button"
                disabled={sharingPhoto}
                onClick={copyCardPhoto}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#f4dfa2] transition hover:bg-white/10 disabled:opacity-60"
              >
                <span>{statusFeedback === "photo" ? "Card photo copied ✓" : "Copy Card Photo (for Paste)"}</span>
                <span aria-hidden="true">{statusFeedback === "photo" ? "✓" : "🖼"}</span>
              </button>

              <button
                type="button"
                disabled={sharingPhoto}
                onClick={downloadCardPhoto}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10 disabled:opacity-60"
              >
                <span>Download Card Photo (PNG)</span>
                <span aria-hidden="true">↓</span>
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                onClick={() => { trackShareClick("whatsapp"); setOpen(false); }}
                target="_blank"
                rel="noopener noreferrer"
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
                <span>{statusFeedback === "link" ? "Link copied!" : "Copy share link"}</span>
                <span aria-hidden="true">{statusFeedback === "link" ? "✓" : "⧉"}</span>
              </button>

              <div className="mt-0.5 grid grid-cols-2 gap-1 border-t border-[#d4af37]/20 pt-1.5">
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareBody)}&url=${encodeURIComponent(trackedConnectUrl("x"))}`}
                  onClick={() => { trackShareClick("x"); setOpen(false); }}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
                >
                  Share on X ↗
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(trackedConnectUrl("facebook"))}`}
                  onClick={() => { trackShareClick("facebook"); setOpen(false); }}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10"
                >
                  Facebook ↗
                </a>
                <a href={telegramShareUrl} onClick={() => { trackShareClick("telegram"); setOpen(false); }} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10">Telegram ↗</a>
                <a href={threadsShareUrl} onClick={() => { trackShareClick("threads"); setOpen(false); }} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10">Threads ↗</a>
                <a href={pinterestShareUrl} onClick={() => { trackShareClick("pinterest"); setOpen(false); }} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10">Pinterest ↗</a>
                <a href={emailShareUrl} onClick={() => { trackShareClick("email"); setOpen(false); }} className="flex items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold text-[#f6efe2] transition hover:bg-white/10">Email ↗</a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
