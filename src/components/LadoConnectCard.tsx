"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ShareButton from "@/components/ShareButton";
import { buildConnectCardImageUrl, buildLadoVCard } from "@/lib/connect-card";
import { FARM_MAPS_URL } from "@/lib/farm-location";

type LadoConnectCardProps = { referralCode?: string; compact?: boolean };

const socials = [
  { name: "Instagram", handle: "@ladoorganics", url: "https://www.instagram.com/ladoorganics/", glyph: "◎" },
  { name: "Facebook", handle: "ladoorganics", url: "https://www.facebook.com/ladoorganics", glyph: "f" },
  { name: "YouTube", handle: "@ladoorganics", url: "https://www.youtube.com/@ladoorganics", glyph: "▶" },
  { name: "Pinterest", handle: "ladoorganics", url: "https://www.pinterest.com/ladoorganics/", glyph: "P" },
  { name: "Threads", handle: "@ladoorganics", url: "https://www.threads.com/@ladoorganics", glyph: "@" },
  { name: "X", handle: "@ladoorganics", url: "https://x.com/ladoorganics", glyph: "𝕏" },
];

export default function LadoConnectCard({ referralCode = "", compact = false }: LadoConnectCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const cardImageUrl = buildConnectCardImageUrl({
    title: "Lado Organics",
    subtitle: "Lado Love Pure · Pilani, Rajasthan",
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
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "lado-organics-connect-card.png";
      anchor.click();
      URL.revokeObjectURL(url);
      setFeedback("Your Lado Connect Card is ready.");
    } catch {
      window.open(cardImageUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(false);
      window.setTimeout(() => setFeedback(""), 2600);
    }
  };

  const copyCardImage = async () => {
    setBusy(true);
    try {
      const response = await fetch(cardImageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("image unavailable");
      const blob = await response.blob();
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        setFeedback("Card image copied.");
      } else {
        await navigator.clipboard.writeText(`${window.location.origin}/connect`);
        setFeedback("Connect Card link copied.");
      }
    } catch {
      setFeedback("Use Download Card to save the image.");
    } finally {
      setBusy(false);
      window.setTimeout(() => setFeedback(""), 2600);
    }
  };

  const downloadVCard = () => {
    const siteUrl = typeof window !== "undefined" ? window.location.origin : "https://ladoorganics.in";
    const blob = new Blob([buildLadoVCard({ siteUrl, whatsappNumber })], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "Lado-Organics-Pilani.vcf";
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback("Contact saved.");
    window.setTimeout(() => setFeedback(""), 2400);
  };

  const quickLinks = [
    { number: "01", eyebrow: "DISCOVER", title: "Explore the store", href: "/store", icon: "↗" },
    { number: "02", eyebrow: "EXPERIENCE", title: "Walk the 3D farm", href: "/experience-3d", icon: "✧" },
    { number: "03", eyebrow: "TRACE", title: "Know your batch", href: "/trace", icon: "⌁" },
    { number: "04", eyebrow: "OUR CRAFT", title: "Bilona & purity", href: "/knowledge", icon: "✳" },
  ];

  return (
    <article className="lado-connect-shell">
      <div className="lado-connect-atmosphere" aria-hidden="true">
        <span className="lado-connect-orb lado-connect-orb--one" />
        <span className="lado-connect-orb lado-connect-orb--two" />
        <span className="lado-connect-orb lado-connect-orb--three" />
        <span className="lado-connect-grain" />
      </div>

      <header className="lado-connect-masthead">
        <div className="lado-connect-brand-lockup">
          <div className="lado-connect-logo-frame">
            <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics original logo" width={96} height={96} priority className="lado-connect-logo-image" />
          </div>
          <div>
            <p className="lado-connect-kicker">PILANI · RAJASTHAN · INDIA</p>
            <p className="lado-connect-wordmark">Lado Organics<span>.</span></p>
            <p className="lado-connect-tagline">Lado Love Pure</p>
          </div>
        </div>
        <div className="lado-connect-edition"><i /> OFFICIAL DIGITAL CARD</div>
      </header>

      <div className="lado-connect-layout">
        <section className="lado-connect-intro">
          <p className="lado-connect-overline">A HERITAGE, HELD CLOSE</p>
          <h1>Rooted in the land.<br /><em>Made to be shared.</em></h1>
          <p className="lado-connect-description">A direct connection to the Lado Organics world — our Pilani store, farm experience, traditional craft and the people behind it.</p>

          <div className="lado-connect-actions-grid">
            {quickLinks.map((item) => (
              <Link key={item.number} href={item.href} className="lado-connect-quick-link">
                <span className="lado-connect-link-index">{item.number} / {item.eyebrow}</span>
                <span className="lado-connect-link-title">{item.title}</span>
                <span className="lado-connect-link-arrow">{item.icon}</span>
              </Link>
            ))}
          </div>

          <div className="lado-connect-direct-links">
            <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer">⌖ <span>Find us in Pilani</span></a>
            {whatsappNumber ? <a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics! I found your Connect Card.")}`} target="_blank" rel="noopener noreferrer">◉ <span>WhatsApp the team</span></a> : <Link href="/contact">◉ <span>Contact the team</span></Link>}
          </div>
          <div className="lado-connect-utility-actions">
            <ShareButton title="Lado Organics Connect Card — Pilani, Rajasthan" text="Connect with Lado Organics — explore our store, 3D heritage farm, batch traceability and social channels." path="/connect" referralCode={referralCode || undefined} cardTag="LADO ORGANICS CONNECT CARD" cardSubtitle="Lado Love Pure · Pilani, Rajasthan" label="Share Connect Card" variant="gold" />
            <button type="button" onClick={downloadCardImage} disabled={busy}>↓ Download PNG</button>
            <button type="button" onClick={copyCardImage} disabled={busy}>▣ Copy image</button>
            <button type="button" onClick={downloadVCard}>＋ Save contact</button>
          </div>
          {feedback && <p role="status" className="lado-connect-feedback">{feedback}</p>}
        </section>

        <section className="lado-connect-showcase" aria-label="Interactive Lado Organics digital card">
          <div className="lado-connect-stage-label"><span>THE CONNECT CARD</span><span>01 — 02</span></div>
          <div className={`lado-connect-scene ${flipped ? "is-flipped" : ""}`}>
            <div className="lado-connect-card-rotor">
              <section className="lado-connect-face lado-connect-face--front" aria-label="Card front">
                <div className="lado-connect-card-topline"><span>EST. IN PILANI · RAJASTHAN</span><span>LO / 01</span></div>
                <div className="lado-connect-card-center">
                  <div className="lado-connect-emblem-halo">
                    <div className="lado-connect-emblem-frame">
                      <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics emblem" width={150} height={150} className="lado-connect-emblem-image" />
                    </div>
                  </div>
                  <p className="lado-connect-card-eyebrow">LADO LOVE PURE</p>
                  <h2>Lado Organics</h2>
                  <p className="lado-connect-card-subtitle">A Pilani heritage experience</p>
                  <div className="lado-connect-card-divider"><span /><i>✦</i><span /></div>
                  <p className="lado-connect-card-manifesto">Tradition in every detail.<br />Care in everything we make.</p>
                  {referralCode && <span className="lado-connect-referral">INVITATION · {referralCode}</span>}
                </div>
                <div className="lado-connect-card-bottom"><span>28.3670° N · PILANI</span><span>TURN TO CONNECT <b>↻</b></span></div>
              </section>

              <section className="lado-connect-face lado-connect-face--back" aria-label="Card reverse and social links">
                <div className="lado-connect-card-topline"><span>STAY CLOSE TO THE SOURCE</span><span>LO / 02</span></div>
                <div className="lado-connect-back-content">
                  <p className="lado-connect-card-eyebrow">FOLLOW OUR JOURNEY</p>
                  <h2>Find us <em>everywhere.</em></h2>
                  <p className="lado-connect-back-copy">Farm stories, new creations and little moments from Pilani.</p>
                  <div className="lado-connect-social-orbit">
                    <div className="lado-connect-orbit-ring lado-connect-orbit-ring--outer" />
                    <div className="lado-connect-orbit-ring lado-connect-orbit-ring--inner" />
                    {socials.map((social, index) => (
                      <a key={social.name} href={social.url} target="_blank" rel="noopener noreferrer" className={`lado-connect-social-node lado-connect-social-node--${index + 1}`} aria-label={`Follow Lado Organics on ${social.name}`}>
                        <span className="lado-connect-social-glyph">{social.glyph}</span>
                        <span className="lado-connect-social-name">{social.name}</span>
                        <span className="lado-connect-social-handle">{social.handle}</span>
                      </a>
                    ))}
                    <div className="lado-connect-orbit-core">
                      <span>LO</span><small>CONNECT</small>
                    </div>
                  </div>
                  <p className="lado-connect-back-footer">ONE ROOT · MANY CONNECTIONS</p>
                </div>
                <div className="lado-connect-card-bottom"><span>LADO ORGANICS · PILANI</span><span>BACK TO FRONT <b>↻</b></span></div>
              </section>
            </div>
          </div>
          <div className="lado-connect-flip-control">
            <button type="button" onClick={() => setFlipped((value) => !value)} aria-pressed={flipped}>
              <span className="lado-connect-flip-icon">↻</span>
              {flipped ? "RETURN TO THE FRONT" : "ROTATE TO SOCIAL SIDE"}
            </button>
            <p>INTERACTIVE · DOUBLE-SIDED DIGITAL CARD</p>
          </div>
          <div className="lado-connect-showcase-foot"><span>CRAFTED WITH CARE IN PILANI</span><span>SCROLL TO EXPLORE ↓</span></div>
        </section>
      </div>

      <footer className="lado-connect-footer">
        <span>LADO ORGANICS <b>·</b> LADO LOVE PURE</span>
        <span>ROOTED IN PILANI, RAJASTHAN</span>
        {compact && <Link href="/connect">OPEN FULL CONNECT CARD ↗</Link>}
      </footer>
    </article>
  );
}
