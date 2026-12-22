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
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\\D/g, "");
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
    const siteUrl = typeof window !== "undefined" ? window.location.origin : "https://ladoorganics.in";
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

  const linkClass = "group flex min-h-[58px] items-center justify-between rounded-xl border border-[#d9bd78]/15 bg-white/[0.035] px-4 py-3 text-sm text-[#f8f0dc] transition duration-300 hover:-translate-y-0.5 hover:border-[#d9bd78]/55 hover:bg-white/[0.075]";
  const actionClass = "inline-flex min-h-11 items-center justify-center rounded-full border border-[#d9bd78]/30 bg-white/[0.055] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#f7efd9] transition hover:border-[#e8cc87]/70 hover:bg-white/10 disabled:cursor-wait disabled:opacity-50";

  return (
    <article className="relative isolate overflow-hidden rounded-[28px] border border-[#d9bd78]/30 bg-[#071b13] text-[#f8f1df] shadow-[0_35px_100px_rgba(2,12,7,.48)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_0%,rgba(194,151,74,.17),transparent_34%),radial-gradient(ellipse_at_92%_78%,rgba(36,111,72,.24),transparent_38%),linear-gradient(135deg,#071b13_0%,#0c2a1d_48%,#07180f_100%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-[10px] -z-10 rounded-[21px] border border-[#e8cc87]/[0.09]" />

      <div className="relative border-b border-[#d9bd78]/20 px-5 py-6 sm:px-8 sm:py-7 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[9px] font-bold uppercase tracking-[.32em] text-[#d9bd78] sm:text-[10px]">A Pilani heritage experience</p>
          <span className="rounded-full border border-[#d9bd78]/30 bg-[#d9bd78]/[0.08] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.2em] text-[#f0d99e]">Official digital card</span>
        </div>
        <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="relative grid h-[88px] w-[88px] shrink-0 place-items-center rounded-[24px] border border-[#e7cc88]/65 bg-[#f5e9ca] p-2 shadow-[0_0_0_6px_rgba(217,189,120,.07),0_14px_38px_rgba(0,0,0,.32)] sm:h-[104px] sm:w-[104px] sm:rounded-[28px] sm:p-2.5">
            <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics original emblem" width={88} height={88} priority className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-[#d9bd78]">Lado Love Pure</p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,5vw,3.65rem)] leading-[.98] tracking-[-.045em] text-[#fff8e9]">Lado Organics<span className="text-[#d9bd78]">.</span></h2>
            <p className="mt-3 text-xs tracking-[.09em] text-[#e7ddc7]/75 sm:text-sm">Pilani · Jhunjhunu · Rajasthan</p>
          </div>
          {referralCode && <span className="sm:ml-auto rounded-full border border-[#d9bd78]/40 px-3 py-2 font-mono text-[10px] text-[#f2dda7]">INVITE · {referralCode}</span>}
        </div>
      </div>

      <div className={`grid gap-8 px-5 py-6 sm:px-8 sm:py-8 lg:gap-10 lg:px-10 lg:py-10 ${compact ? "lg:grid-cols-[1fr_.9fr]" : "lg:grid-cols-[.92fr_1.08fr]"}`}>
        <section className="flex flex-col justify-center">
          <p className="text-[9px] font-bold uppercase tracking-[.3em] text-[#d9bd78]">Rooted in tradition · Made with care</p>
          <h3 className="mt-4 max-w-xl font-serif text-3xl leading-[1.08] tracking-[-.025em] text-[#fff8e9] sm:text-[2.65rem]">A little piece of our farm, <span className="italic text-[#d9bd78]">wherever you are.</span></h3>
          <p className="mt-4 max-w-lg text-sm leading-7 text-[#e8e0d0]/75">Discover the Lado Organics story, explore our Pilani store, walk through our heritage farm and connect directly with our team — all in one place.</p>

          <div className="mt-7 grid gap-2 sm:grid-cols-2">
            <Link href="/store" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">01 · Discover</span><span className="mt-1 block font-semibold">Explore the store</span></span><span className="text-lg text-[#d9bd78] transition group-hover:translate-x-1">↗</span></Link>
            <Link href="/experience-3d" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">02 · Experience</span><span className="mt-1 block font-semibold">Walk the 3D farm</span></span><span className="text-lg text-[#d9bd78] transition group-hover:translate-x-1">✦</span></Link>
            <Link href="/trace" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">03 · Know more</span><span className="mt-1 block font-semibold">Trace your batch</span></span><span className="text-lg text-[#d9bd78] transition group-hover:translate-x-1">↗</span></Link>
            <Link href="/knowledge" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">04 · Our craft</span><span className="mt-1 block font-semibold">Bilona purity</span></span><span className="text-lg text-[#d9bd78] transition group-hover:translate-x-1">↗</span></Link>
            <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">05 · Find us</span><span className="mt-1 block font-semibold">Visit Pilani</span></span><span className="text-lg text-[#d9bd78]">⌖</span></a>
            {whatsappNumber ? <a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics! Reaching out via your Connect Card.")}`} target="_blank" rel="noopener noreferrer" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">06 · Say hello</span><span className="mt-1 block font-semibold">WhatsApp the farm</span></span><span className="text-lg text-[#d9bd78]">↗</span></a> : <Link href="/contact" className={linkClass}><span><span className="block text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">06 · Say hello</span><span className="mt-1 block font-semibold">Contact our team</span></span><span className="text-lg text-[#d9bd78]">↗</span></Link>}
          </div>

          <div className="mt-7 flex flex-wrap gap-2.5">
            <ShareButton title="Lado Organics Connect Card — Pilani, Rajasthan" text="Connect with Lado Organics — explore A2 Bilona Ghee, Tharparkar Dhoop, 3D Heritage Farm & Batch QR:" path="/connect" referralCode={referralCode || undefined} cardTag="LADO ORGANICS CONNECT CARD" cardSubtitle="Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour & Batch QR" label="Share the card" variant="gold" />
            <button type="button" disabled={busy} onClick={downloadCardImage} className={actionClass}>Download card ↓</button>
            <button type="button" disabled={busy} onClick={copyCardImage} className={actionClass}>Copy image</button>
            <button type="button" onClick={downloadVCard} className={actionClass}>Save contact</button>
            {compact && <Link href="/connect" className={actionClass}>Open full card ↗</Link>}
          </div>
          {feedback && <p role="status" className="mt-3 text-xs font-medium text-[#f0d99e]">{feedback}</p>}
        </section>

        <section className="relative self-center">
          <div className="absolute -inset-3 rounded-[26px] bg-[#d9bd78]/[0.07] blur-2xl" />
          <div className="relative overflow-hidden rounded-[22px] border border-[#d9bd78]/35 bg-[#06150e] p-2 shadow-[0_28px_70px_rgba(0,0,0,.45)]">
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[8px] font-bold uppercase tracking-[.25em] text-[#d9bd78]">Your Lado keepsake</span>
              <span className="text-[8px] uppercase tracking-[.18em] text-[#e8e0d0]/55">Pilani · Rajasthan</span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cardImageUrl} alt="Premium Lado Organics shareable digital card" className="block h-auto w-full rounded-xl" />
            <div className="flex items-center justify-between gap-3 px-3 py-3">
              <span className="text-[8px] font-semibold uppercase tracking-[.2em] text-[#d9bd78]">Lado Love Pure</span>
              <span className="text-[8px] uppercase tracking-[.14em] text-[#e8e0d0]/55">A story from our farm</span>
            </div>
          </div>
          <p className="mt-3 text-center text-[9px] uppercase tracking-[.2em] text-[#e8e0d0]/45">A shareable card · A direct connection</p>
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d9bd78]/20 bg-black/10 px-5 py-4 sm:px-8 lg:px-10">
        <span className="text-[9px] uppercase tracking-[.2em] text-[#d9bd78]">Lado Organics · Lado Love Pure</span>
        <span className="text-[9px] tracking-[.12em] text-[#e8e0d0]/50">Proudly rooted in Pilani, Rajasthan</span>
      </footer>
    </article>
  );
}
