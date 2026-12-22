"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ShareButton from "@/components/ShareButton";
import { buildConnectCardImageUrl, buildLadoVCard } from "@/lib/connect-card";
import { FARM_MAPS_URL } from "@/lib/farm-location";

type LadoConnectCardProps = {
  referralCode?: string;
  compact?: boolean;
};

export default function LadoConnectCard({
  referralCode = "",
  compact = false,
}: LadoConnectCardProps) {
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const cardImageUrl = buildConnectCardImageUrl({
    title: "Lado Organics",
    subtitle: "Lado Love Pure · Pilani Heritage Farm, Store, 3D Tour & Batch QR",
    tag: "LADO ORGANICS CONNECT CARD",
    referralCode: referralCode || undefined,
    path: "/connect",
  });

  const downloadCardImage = async () => {
    setBusy(true);
    try {
      const response = await fetch(cardImageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("download failed");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lado-organics-connect-card.png";
      a.click();
      URL.revokeObjectURL(url);
      setFeedback("Connect Card PNG downloaded!");
    } catch {
      window.open(cardImageUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(false);
      window.setTimeout(() => setFeedback(""), 2400);
    }
  };

  const copyCardImage = async () => {
    setBusy(true);
    try {
      const response = await fetch(cardImageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("fetch failed");
      const blob = await response.blob();
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        setFeedback("Connect Card photo copied! Paste directly into WhatsApp or chat.");
      } else {
        await navigator.clipboard.writeText(`${window.location.origin}/connect`);
        setFeedback("Connect Card link copied!");
      }
    } catch {
      setFeedback("Tap Download Card PNG to save & share.");
    } finally {
      setBusy(false);
      window.setTimeout(() => setFeedback(""), 2800);
    }
  };

  const downloadVCard = () => {
    const siteUrl =
      typeof window !== "undefined" ? window.location.origin : "https://ladoorganics.in";
    const vcf = buildLadoVCard({ siteUrl, whatsappNumber });
    const blob = new Blob([vcf], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Lado-Organics-Pilani.vcf";
    a.click();
    URL.revokeObjectURL(url);
    setFeedback("Contact card (.vcf) saved!");
    window.setTimeout(() => setFeedback(""), 2400);
  };

  return (
    <article className="relative overflow-hidden rounded-3xl border border-[#e9c76b]/55 bg-gradient-to-br from-[#071e12] via-[#0f2d1b] to-[#174027] p-6 sm:p-8 text-[#faf4e6] shadow-[0_24px_65px_rgba(4,14,8,0.52)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e9c76b]/25 pb-5">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#ffe885] bg-[#f8ecd0] p-1.5 shadow-[0_0_24px_rgba(68,245,148,0.45)]">
            <Image
              src="/images/lado-organics/Ladologo.png"
              alt="Lado Organics emblem"
              width={56}
              height={56}
              className="h-full w-full scale-[1.45] object-contain"
            />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#e9c76b]">
              LADO ORGANICS CONNECT CARD
            </p>
            <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#fffaf0]">
              Lado Organics · Pilani
            </h3>
            <p className="mt-0.5 text-xs text-[#faf4e6]/80">
              Lado Love Pure · Jhunjhunu, Rajasthan · 28.3670° N
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {referralCode && (
            <span className="rounded-full border border-[#e9c76b]/60 bg-[#e9c76b]/15 px-3 py-1 font-mono text-xs font-bold text-[#fff3c0]">
              Invite Code: {referralCode}
            </span>
          )}
          <span className="rounded-full border border-[#e9c76b]/35 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#f4dfa2]">
            Official Digital Card
          </span>
        </div>
      </div>

      <div className={`mt-5 grid gap-5 ${compact ? "lg:grid-cols-[1.2fr_1fr]" : "md:grid-cols-[1.15fr_1fr]"} items-center`}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[#faf4e6]/90">
            Save or share Lado Organics in one tap — direct links to our pure Pilani store, interactive 3D farm walkthrough, QR batch traceability, and direct farm WhatsApp support, complete with a shareable Connect Card photo.
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs font-bold">
            <Link
              href="/store"
              className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
            >
              Shop Store ↗
            </Link>
            <Link
              href="/experience-3d"
              className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
            >
              3D Farm Tour ✦
            </Link>
            <Link
              href="/trace"
              className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
            >
              Batch QR ↗
            </Link>
            <Link
              href="/knowledge"
              className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
            >
              Bilona Purity ↗
            </Link>
            <a
              href={FARM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
            >
              Pilani Maps 📍
            </a>
            {whatsappNumber ? (
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics! Reaching out via your Connect Card.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#6be9a5]/50 bg-[#185a37] px-3 py-2.5 text-center text-white transition hover:brightness-110"
              >
                WhatsApp Chat ↗
              </a>
            ) : (
              <Link
                href="/contact"
                className="rounded-xl border border-[#e9c76b]/35 bg-white/5 px-3 py-2.5 text-center text-[#fff3c0] transition hover:bg-white/10"
              >
                Contact Team ↗
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <ShareButton
              title="Lado Organics Connect Card — Pilani, Rajasthan"
              text="Connect with Lado Organics — explore A2 Bilona Ghee, Tharparkar Dhoop, 3D Heritage Farm & Batch QR:"
              path="/connect"
              referralCode={referralCode || undefined}
              cardTag="LADO ORGANICS CONNECT CARD"
              cardSubtitle="Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour & Batch QR"
              label="Share Connect Card"
              variant="gold"
            />
            <button
              type="button"
              disabled={busy}
              onClick={downloadCardImage}
              className="rounded-full border border-[#e9c76b]/45 bg-white/10 px-4 py-2 text-xs font-bold text-[#faf4e6] transition hover:bg-white/15 disabled:opacity-60"
            >
              Download Card PNG ↓
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={copyCardImage}
              className="rounded-full border border-[#e9c76b]/45 bg-white/10 px-4 py-2 text-xs font-bold text-[#faf4e6] transition hover:bg-white/15 disabled:opacity-60"
            >
              Copy Card Photo
            </button>
            <button
              type="button"
              onClick={downloadVCard}
              className="rounded-full border border-[#e9c76b]/45 bg-white/10 px-4 py-2 text-xs font-bold text-[#faf4e6] transition hover:bg-white/15"
            >
              Save Contact (.vcf)
            </button>
            {compact && (
              <Link
                href="/connect"
                className="inline-flex min-h-[32px] items-center px-1 text-xs font-bold text-[#e9c76b] underline underline-offset-4 hover:text-[#fff3c0]"
              >
                Open Full Connect Card ↗
              </Link>
            )}
          </div>

          {feedback && (
            <p role="status" className="text-xs font-semibold text-[#fff3c0]">
              {feedback}
            </p>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#e9c76b]/45 bg-[#06180e] shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cardImageUrl}
            alt="Lado Organics shareable Connect Card graphic"
            className="block w-full aspect-[1200/630] object-cover"
          />
          <div className="flex items-center justify-between px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#e9c76b]">
            <span>Share Preview Photo</span>
            <span>Auto-attached on Share &amp; Link Previews</span>
          </div>
        </div>
      </div>
    </article>
  );
}
