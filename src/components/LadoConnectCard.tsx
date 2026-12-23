"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ShareButton from "@/components/ShareButton";
import { buildConnectCardImageUrl, buildLadoVCard } from "@/lib/connect-card";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import { LADO_CONNECT_SHARE_TITLE, LADO_SOCIAL_LINKS, buildLadoConnectShareUrl, buildLadoShareIntentUrl, getLadoConnectShareMessage, getLadoInstagramCaption, type LadoShareLocale } from "@/lib/lado-social-links";
import { trackConnectCardEvent } from "@/lib/analytics";

type LadoConnectCardProps = { referralCode?: string; compact?: boolean };

const socialLinks = LADO_SOCIAL_LINKS;

const destinations = [
  { number: "01", title: "Shop the Lado Store", detail: "Explore A2 Bilona Ghee, milk, Kesar and our farm range.", href: "/store", glyph: "↗", kind: "internal" },
  { number: "02", title: "Take the 3D Farm Tour", detail: "Step into the Pilani farm and explore our heritage.", href: "/experience-3d", glyph: "✧", kind: "internal" },
  { number: "03", title: "Scan & Trace a Batch", detail: "Open batch QR traceability and product details.", href: "/trace", glyph: "⌁", kind: "internal" },
  { number: "04", title: "Discover Bilona Purity", detail: "Learn about the traditional curd-to-ghee Bilona process.", href: "/knowledge", glyph: "✳", kind: "internal" },
] as const;

export default function LadoConnectCard({ referralCode = "", compact = false }: LadoConnectCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [shareLocale, setShareLocale] = useState<LadoShareLocale>("en");
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const cardImageUrl = buildConnectCardImageUrl({
    title: "Lado Organics",
    subtitle: "Lado Love Pure · Pilani, Jhunjhunu, Rajasthan",
    tag: "LADO ORGANICS CONNECT CARD",
    referralCode: referralCode || undefined,
    path: "/connect",
  });

  const flashFeedback = (message: string) => {
    setFeedback(message);
    window.setTimeout(() => setFeedback(""), 2800);
  };

  const downloadCardImage = async (format: "landscape" | "square" | "story" = "landscape") => {
    setBusy(true);
    const imageUrl = buildConnectCardImageUrl({ title: "Lado Organics", subtitle: "Lado Love Pure · Pilani, Jhunjhunu, Rajasthan", tag: "LADO ORGANICS CONNECT CARD", referralCode: referralCode || undefined, path: "/connect", format });
    try {
      const response = await fetch(imageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("The card image could not be downloaded.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `lado-organics-connect-card-${format}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
      flashFeedback(`${format === "story" ? "Story" : format === "square" ? "Square" : "Landscape"} card artwork downloaded.`);
    } catch {
      window.open(imageUrl, "_blank", "noopener,noreferrer");
      flashFeedback("The card image has been opened in a new tab.");
    } finally {
      setBusy(false);
    }
  };

  const copyCardImage = async () => {
    setBusy(true);
    try {
      const response = await fetch(cardImageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Image unavailable.");
      const blob = await response.blob();
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        flashFeedback("Connect Card photo copied. Paste it into WhatsApp or another chat.");
      } else {
        await navigator.clipboard.writeText(`${window.location.origin}/connect`);
        flashFeedback("Connect Card link copied.");
      }
    } catch {
      flashFeedback("Use Download Card PNG to save and share the photo.");
    } finally {
      setBusy(false);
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
    flashFeedback("Lado Organics contact card saved.");
  };

  const shareTitle = LADO_CONNECT_SHARE_TITLE;
  const shareText = getLadoConnectShareMessage(shareLocale);
  const shareOrigin = typeof window !== "undefined" ? window.location.origin : "https://ladoorganics.in";
  const connectShareUrl = buildLadoConnectShareUrl({ origin: shareOrigin, referralCode });
  const instagramShareUrl = buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "instagram" });
  const copiedShareUrl = buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "copy_link" });
  const whatsappShareUrl = buildLadoShareIntentUrl("whatsapp", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "whatsapp" }), shareText);
  const facebookShareUrl = buildLadoShareIntentUrl("facebook", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "facebook" }), shareText);
  const telegramShareUrl = buildLadoShareIntentUrl("telegram", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "telegram" }), shareText);
  const xShareUrl = buildLadoShareIntentUrl("x", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "x" }), shareText);
  const threadsShareUrl = buildLadoShareIntentUrl("threads", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "threads" }), shareText);
  const pinterestShareUrl = buildLadoShareIntentUrl("pinterest", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "pinterest" }), shareText);
  const emailShareUrl = buildLadoShareIntentUrl("email", buildLadoConnectShareUrl({ origin: shareOrigin, referralCode, source: "email" }), shareText);
  const whatsappContactUrl = whatsappNumber ? "https://wa.me/" + whatsappNumber + "?text=" + encodeURIComponent("Namaste Lado Organics! I found your Connect Card and would like to get in touch.") : "/contact";

  const copyInstagramCaption = async () => {
    const caption = getLadoInstagramCaption(shareLocale) + "\n\n" + instagramShareUrl;
    try {
      await navigator.clipboard.writeText(caption);
      trackConnectCardEvent("share_intent_open", { platform: "instagram" });
      flashFeedback("Instagram caption copied. Add the downloaded card photo to your post or story.");
    } catch {
      window.prompt("Copy this Instagram caption:", caption);
    }
  };

  const copyConnectLink = async () => {
    try {
      await navigator.clipboard.writeText(copiedShareUrl);
      trackConnectCardEvent("share_intent_open", { platform: "copy_link" });
      flashFeedback("Lado Connect Card link copied. Share it with anyone.");
    } catch {
      window.prompt("Copy the Lado Connect Card link:", copiedShareUrl);
    }
  };

  return (
    <article className={`lado-connect-shell ${compact ? "lado-connect-shell--compact" : ""}`}>
      <div className="lado-connect-atmosphere" aria-hidden="true">
        <span className="lado-connect-orb lado-connect-orb--one" />
        <span className="lado-connect-orb lado-connect-orb--two" />
        <span className="lado-connect-orb lado-connect-orb--three" />
        <span className="lado-connect-grid-glow" />
      </div>

      <header className="lado-connect-masthead">
        <div className="lado-connect-brand-lockup">
          <div className="lado-connect-logo-frame">
            <Image src="/images/lado-organics/Ladologo.png" alt="Original Lado Organics logo" width={1536} height={1024} priority className="lado-connect-logo-image" />
          </div>
          <div className="lado-connect-brand-copy">
            <p className="lado-connect-kicker">LADO ORGANICS · OFFICIAL CONNECT CARD</p>
            <p className="lado-connect-wordmark">Lado Organics<span>.</span></p>
            <p className="lado-connect-tagline">Lado Love Pure · Pilani, Rajasthan</p>
          </div>
        </div>
        <div className="lado-connect-edition"><i /> OFFICIAL DIGITAL CARD</div>
      </header>

      <div className="lado-connect-layout">
        <section className="lado-connect-intro">
          <p className="lado-connect-overline">A DIRECT CONNECTION TO OUR FARM</p>
          <h1>Tradition, goodness<br /><em>and the Lado story.</em></h1>
          <p className="lado-connect-description">Send the Lado card to a friend in one tap. They can open it to message our team, find our Pilani farm, explore the 3D tour, discover our products and follow our journey.</p>

          <section className="lado-connect-share-panel" aria-label="Share Lado Organics">
            <div className="lado-connect-share-heading">
              <div>
                <p className="lado-connect-share-kicker">01 / PASS THE LADO STORY ON</p>
                <h2>Share Lado with someone.</h2>
                <p>Send this card as a link or a ready-made photo. It opens the same easy-to-use contact card.</p>
              </div>
              <span className="lado-connect-share-mark" aria-hidden="true">↗</span>
            </div>
            <div className="lado-connect-share-primary">
              <ShareButton title={shareTitle} text={shareText} path="/connect" referralCode={referralCode || undefined} cardTag="LADO ORGANICS CONNECT CARD" cardSubtitle="Lado Love Pure · Pilani, Rajasthan · WhatsApp, farm location & 3D tour" label="Share Lado" variant="gold" />
              <a href={whatsappShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "whatsapp" })} className="lado-connect-share-pill lado-connect-share-pill--whatsapp">
                <span aria-hidden="true">◉</span> Share on WhatsApp
              </a>
              <button type="button" onClick={copyConnectLink} className="lado-connect-share-pill lado-connect-share-pill--copy">
                <span aria-hidden="true">⧉</span> Copy card link
              </button>
            </div>
            <div className="lado-connect-share-networks" aria-label="More ways to share">
              <a href={facebookShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "facebook" })}>Facebook <span aria-hidden="true">↗</span></a>
              <a href={telegramShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "telegram" })}>Telegram <span aria-hidden="true">↗</span></a>
              <a href={xShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "x" })}>X <span aria-hidden="true">↗</span></a>
              <a href={threadsShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "threads" })}>Threads <span aria-hidden="true">↗</span></a>
              <a href={pinterestShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("share_intent_open", { platform: "pinterest" })}>Pinterest <span aria-hidden="true">↗</span></a>
              <a href={emailShareUrl} onClick={() => trackConnectCardEvent("share_intent_open", { platform: "email" })}>Email <span aria-hidden="true">↗</span></a>
              <button type="button" onClick={copyInstagramCaption}>Instagram caption <span aria-hidden="true">⧉</span></button>
            </div>
            <div className="lado-connect-share-language" aria-label="Choose a share message language">
              <span>SHARE COPY</span>
              {(["en", "hi", "ma"] as const).map((locale) => (
                <button key={locale} type="button" aria-pressed={shareLocale === locale} onClick={() => setShareLocale(locale)}>
                  {locale === "en" ? "English" : locale === "hi" ? "हिन्दी" : "मारवाड़ी"}
                </button>
              ))}
            </div>
            {feedback && <p role="status" className="lado-connect-share-status">{feedback}</p>}
            <p className="lado-connect-share-note">On phones, use <strong>Share Lado</strong> to open your device’s share sheet and choose from the apps available on your phone. You can also send the card photo from the share menu.</p>
          </section>

          <section className="lado-connect-primary-actions" aria-label="Quick ways to connect with Lado">
            <div className="lado-connect-section-heading">
              <span>02 / OPEN DOORS TO LADO</span>
              <span>CONTACT · LOCATION · 3D FARM</span>
            </div>
            <div className="lado-connect-primary-action-grid">
              {whatsappNumber ? (
                <a href={whatsappContactUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("whatsapp_contact_open", { platform: "whatsapp" })} className="lado-connect-primary-action lado-connect-primary-action--whatsapp">
                  <span className="lado-connect-primary-action-icon" aria-hidden="true">◉</span>
                  <span><strong>Chat with Lado</strong><small>WhatsApp our team directly</small></span>
                  <b aria-hidden="true">↗</b>
                </a>
              ) : (
                <Link href="/contact" className="lado-connect-primary-action lado-connect-primary-action--whatsapp">
                  <span className="lado-connect-primary-action-icon" aria-hidden="true">◉</span>
                  <span><strong>Contact Lado</strong><small>Open our contact options</small></span>
                  <b aria-hidden="true">↗</b>
                </Link>
              )}
              <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("farm_location_open", { platform: "map" })} className="lado-connect-primary-action">
                <span className="lado-connect-primary-action-icon" aria-hidden="true">⌖</span>
                <span><strong>Find our farm</strong><small>Directions to Pilani, Rajasthan</small></span>
                <b aria-hidden="true">↗</b>
              </a>
              <Link href="/experience-3d" onClick={() => trackConnectCardEvent("farm_tour_open", { platform: "3d_farm" })} className="lado-connect-primary-action">
                <span className="lado-connect-primary-action-icon" aria-hidden="true">✧</span>
                <span><strong>Explore the 3D farm</strong><small>Take an interactive farm tour</small></span>
                <b aria-hidden="true">↗</b>
              </Link>
              {whatsappNumber ? (
                <a href={"tel:+" + whatsappNumber} onClick={() => trackConnectCardEvent("whatsapp_contact_open", { platform: "whatsapp" })} className="lado-connect-primary-action">
                  <span className="lado-connect-primary-action-icon" aria-hidden="true">☎</span>
                  <span><strong>Call Lado</strong><small>Speak with our team directly</small></span>
                  <b aria-hidden="true">↗</b>
                </a>
              ) : (
                <Link href="/contact" className="lado-connect-primary-action">
                  <span className="lado-connect-primary-action-icon" aria-hidden="true">☎</span>
                  <span><strong>Call Lado</strong><small>Open contact options</small></span>
                  <b aria-hidden="true">↗</b>
                </Link>
              )}
              <a href="mailto:contact@ladoorganics.in" onClick={() => trackConnectCardEvent("email_contact_open", { platform: "email" })} className="lado-connect-primary-action">
                <span className="lado-connect-primary-action-icon" aria-hidden="true">✉</span>
                <span><strong>Email Lado</strong><small>contact@ladoorganics.in</small></span>
                <b aria-hidden="true">↗</b>
              </a>
              <button type="button" onClick={downloadVCard} className="lado-connect-primary-action lado-connect-primary-action--save">
                <span className="lado-connect-primary-action-icon" aria-hidden="true">＋</span>
                <span><strong>Save Lado contact</strong><small>Add our farm details to your contacts</small></span>
                <b aria-hidden="true">↓</b>
              </button>
            </div>
            <Link href="/contact" onClick={() => trackConnectCardEvent("contact_page_open", { platform: "contact" })} className="lado-connect-support-link">More contact options and customer support ↗</Link>
          </section>

          <section className="lado-connect-follow-panel" aria-labelledby="lado-connect-follow-title">
            <div className="lado-connect-follow-heading">
              <div>
                <p className="lado-connect-overline">FOLLOW THE LADO JOURNEY</p>
                <h2 id="lado-connect-follow-title">Come closer. <em>Stay connected.</em></h2>
                <p>Tap any official platform below to open the Lado Organics profile. Follow for farm moments, product stories, videos and updates from Pilani.</p>
              </div>
              <span aria-hidden="true">♥</span>
            </div>
            <nav className="lado-connect-follow-grid" aria-label="Official Lado Organics social media profiles">
              {socialLinks.map((social) => (
                <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer" data-social-platform={social.name.toLowerCase()} onClick={() => trackConnectCardEvent("social_profile_open", { platform: social.name.toLowerCase() })} aria-label={`Follow Lado Organics on ${social.name} (opens in a new tab)`}>
                  <span className="lado-connect-follow-icon"><img src={`https://cdn.simpleicons.org/${social.icon}`} alt="" aria-hidden="true" loading="lazy" /></span>
                  <span className="lado-connect-follow-copy"><strong>{social.name}</strong><small>{social.handle}</small></span>
                  <b aria-hidden="true">↗</b>
                </a>
              ))}
            </nav>
          </section>

          <div className="lado-connect-range-panel">
            <div className="lado-connect-section-heading">
              <span>03 / THE LADO RANGE</span>
              <span>ROOTED IN PILANI</span>
            </div>
            <div className="lado-connect-range-chips">
              <span>A2 Bilona Ghee</span>
              <span>A2 Milk</span>
              <span>Tharparkar Dhoop</span>
              <span>Kesar</span>
              <span>Farm Essentials</span>
            </div>
            <p className="lado-connect-range-note">Indigenous Tharparkar dairy · Traditional Bilona craft · Farm-led products</p>
          </div>

          <div className="lado-connect-destinations">
            <div className="lado-connect-section-heading">
              <span>04 / EXPLORE LADO</span>
              <span>YOUR SHORTCUTS</span>
            </div>
            <div className="lado-connect-actions-grid">
              {destinations.map((item) => (
                <Link key={item.number} href={item.href} className="lado-connect-quick-link">
                  <span className="lado-connect-link-index">{item.number} / {item.title}</span>
                  <span className="lado-connect-link-title">{item.detail}</span>
                  <span className="lado-connect-link-arrow" aria-hidden="true">{item.glyph}</span>
                </Link>
              ))}
              <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className="lado-connect-quick-link">
                <span className="lado-connect-link-index">05 / FIND THE FARM</span>
                <span className="lado-connect-link-title">Open Pilani Maps and get directions to Lado Organics.</span>
                <span className="lado-connect-link-arrow" aria-hidden="true">⌖</span>
              </a>
              {whatsappNumber ? (
                <a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics! I am reaching out through your Connect Card.")}`} target="_blank" rel="noopener noreferrer" className="lado-connect-quick-link lado-connect-quick-link--whatsapp">
                  <span className="lado-connect-link-index">06 / TALK TO OUR TEAM</span>
                  <span className="lado-connect-link-title">Start a direct WhatsApp conversation with the Lado team.</span>
                  <span className="lado-connect-link-arrow" aria-hidden="true">↗</span>
                </a>
              ) : (
                <Link href="/contact" className="lado-connect-quick-link">
                  <span className="lado-connect-link-index">06 / TALK TO OUR TEAM</span>
                  <span className="lado-connect-link-title">Get in touch with the Lado Organics team.</span>
                  <span className="lado-connect-link-arrow" aria-hidden="true">↗</span>
                </Link>
              )}
            </div>
          </div>

          <div className="lado-connect-utility-panel">
            <div className="lado-connect-section-heading">
              <span>05 / KEEP LADO CLOSE</span>
              <span>SHARE · SAVE · CONNECT</span>
            </div>
            <div className="lado-connect-utility-actions">
              <button type="button" onClick={() => downloadCardImage("landscape")} disabled={busy}>↓ Download Card PNG</button>
              <button type="button" onClick={copyCardImage} disabled={busy}>▣ Copy Card Photo</button>
              <button type="button" onClick={downloadVCard}>＋ Save Contact (.vcf)</button>
            </div>
            {feedback && <p role="status" className="lado-connect-feedback">{feedback}</p>}
          </div>
        </section>

        <section className="lado-connect-showcase" aria-label="Interactive Lado Organics digital card">
          <div className="lado-connect-stage-label"><span>THE TWO-SIDED LADO CARD</span><span>FRONT / BACK</span></div>
          <div className={`lado-connect-scene ${flipped ? "is-flipped" : ""}`}>
            <div className="lado-connect-card-rotor">
              <section className="lado-connect-face lado-connect-face--front" aria-label="Front of the Lado Organics Connect Card">
                <div className="lado-connect-card-topline"><span>THE PILANI HERITAGE COLLECTION</span><span>LO / 01</span></div>
                <div className="lado-connect-card-front-main">
                  <div className="lado-connect-card-emblem">
                    <div className="lado-connect-card-emblem-halo">
                      <div className="lado-connect-card-emblem-frame">
                        <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics original emblem" width={1536} height={1024} className="lado-connect-card-emblem-image" />
                      </div>
                    </div>
                  </div>
                  <div className="lado-connect-card-brand">
                    <p className="lado-connect-card-eyebrow">LADO LOVE PURE</p>
                    <h2>Lado Organics</h2>
                    <p className="lado-connect-card-place">Pilani · Jhunjhunu · Rajasthan, India</p>
                    <p className="lado-connect-card-story">Traditional goodness from our Pilani farm. Discover indigenous Tharparkar dairy, the Bilona way of making ghee, farm essentials and the people behind every story.</p>
                    {referralCode && <span className="lado-connect-referral">INVITATION CODE · {referralCode}</span>}
                  </div>
                </div>
                <div className="lado-connect-card-product-list">
                  <span>A2 BILONA GHEE</span><i /> <span>THARPARKAR DHOOP</span><i /> <span>3D FARM TOUR</span><i /> <span>BATCH QR</span>
                </div>
                <div className="lado-connect-card-bottom"><span>28.3670° N · PILANI</span><span>ROTATE & TAP TO FOLLOW <b>↻</b></span></div>
              </section>

              <section className="lado-connect-face lado-connect-face--back" aria-label="Back of the Lado Organics Connect Card with social media">
                <div className="lado-connect-card-topline"><span>FOLLOW THE LADO JOURNEY</span><span>LO / 02</span></div>
                <div className="lado-connect-back-content">
                  <p className="lado-connect-card-eyebrow">SIX WAYS TO STAY CONNECTED</p>
                  <h2>Follow Lado Organics <em>❤️</em></h2>
                  <p className="lado-connect-back-copy">Farm stories, product discoveries, videos and everyday moments from Pilani.</p>
                  <div className="lado-connect-social-orbit">
                    <div className="lado-connect-orbit-ring lado-connect-orbit-ring--outer" />
                    <div className="lado-connect-orbit-ring lado-connect-orbit-ring--inner" />
                    {socialLinks.map((social, index) => (
                      <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer" data-social-platform={social.name.toLowerCase()} onClick={() => trackConnectCardEvent("social_profile_open", { platform: social.name.toLowerCase() })} className={`lado-connect-social-node lado-connect-social-node--${index + 1}`} aria-label={`Follow Lado Organics on ${social.name} (opens in a new tab)`}>
                        <span className="lado-connect-social-brand-icon"><img src={`https://cdn.simpleicons.org/${social.icon}`} alt="" aria-hidden="true" loading="lazy" /></span>
                        <span className="lado-connect-social-name">{social.name}</span>
                        <span className="lado-connect-social-detail">{social.detail}</span>
                      </a>
                    ))}
                    <div className="lado-connect-orbit-core"><span>LO</span><small>CONNECT</small></div>
                  </div>
                  <p className="lado-connect-back-footer">INSTAGRAM · FACEBOOK · YOUTUBE · PINTEREST · THREADS · X</p>
                </div>
                <div className="lado-connect-card-bottom"><span>LADO ORGANICS · PILANI</span><span>RETURN TO FRONT <b>↻</b></span></div>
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

          <div className="lado-connect-specimen">
            <p className="lado-connect-specimen-kicker">THE LADO PROMISE</p>
            <div><strong>Heritage</strong><span>Rooted in Pilani, Rajasthan</span></div>
            <div><strong>Tradition</strong><span>Inspired by the Bilona craft</span></div>
            <div><strong>Transparency</strong><span>Batch QR traceability</span></div>
            <div><strong>Connection</strong><span>Direct access to the Lado team</span></div>
          </div>
          <div className="lado-connect-showcase-foot"><span>CRAFTED WITH CARE IN PILANI</span><span>LADO LOVE PURE</span></div>
        </section>
      </div>

      <section className="lado-connect-preview-section">
        <div className="lado-connect-preview-copy">
          <p className="lado-connect-overline">YOUR SHAREABLE BRAND CARD</p>
          <h2>Take a little Lado<br /><em>wherever you go.</em></h2>
          <p>Share the Lado Organics Connect Card as a link or a photo. The preview below is the downloadable card artwork attached to supported shares and link previews.</p>
          <div className="lado-connect-preview-meta"><span>1200 × 630 PX</span><span>HIGH-RESOLUTION PNG</span><span>READY TO SHARE</span></div>
        </div>
        <div className="lado-connect-preview-art">
          <div className="lado-connect-preview-image-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cardImageUrl} alt="Lado Organics shareable Connect Card preview image" />
          </div>
          <div className="lado-connect-preview-caption"><span>SHARE PREVIEW PHOTO</span><span>AUTO-ATTACHED TO CARD SHARES & LINK PREVIEWS</span></div>
          <div className="lado-connect-artwork-downloads">
            <button type="button" disabled={busy} onClick={() => downloadCardImage("landscape")}>Landscape · 1200×630</button>
            <button type="button" disabled={busy} onClick={() => downloadCardImage("square")}>Square · 1080×1080</button>
            <button type="button" disabled={busy} onClick={() => downloadCardImage("story")}>Story · 1080×1920</button>
          </div>
        </div>
      </section>

      <section className="lado-connect-qr-section" aria-label="Printable Lado Organics Connect Card QR code">
        <div className="lado-connect-qr-art">
          <Image src="/connect-qr?format=svg&size=300" alt="Scan to open the Lado Organics Connect Card" width={170} height={170} unoptimized />
        </div>
        <div className="lado-connect-qr-copy">
          <p className="lado-connect-overline">ONE SCAN TO OPEN LADO</p>
          <h2>Take Lado <em>offline, too.</em></h2>
          <p>Print this QR code for your counter, visiting card, product insert or event display. It opens the interactive Connect Card with directions, contact details, the 3D farm and every official social profile.</p>
          <div className="lado-connect-qr-downloads">
            <a href="/connect-qr?format=png&size=1200&download=1">Download print PNG ↗</a>
            <a href="/connect-qr?format=svg&size=900&download=1">Download vector SVG ↗</a>
          </div>
        </div>
      </section>

      <section className="lado-connect-details">
        <div className="lado-connect-section-heading"><span>04 / MORE ABOUT LADO</span><span>OUR PILANI ROOTS</span></div>
        <div className="lado-connect-detail-grid">
          <div><span className="lado-connect-detail-icon">✦</span><strong>Indigenous Tharparkar Dairy</strong><p>Our dairy story is rooted in indigenous Tharparkar cows and the traditions of Rajasthan.</p></div>
          <div><span className="lado-connect-detail-icon">◒</span><strong>Traditional Bilona Craft</strong><p>Whole A2 milk is cultured into curd and hand-churned using the traditional wooden Bilona method.</p></div>
          <div><span className="lado-connect-detail-icon">⌁</span><strong>Know Your Batch</strong><p>Use the batch QR destination to access product traceability and available batch information.</p></div>
          <div><span className="lado-connect-detail-icon">⌖</span><strong>Visit Our Pilani Roots</strong><p>Lado Organics · Pilani, Jhunjhunu, Rajasthan, India.</p><a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackConnectCardEvent("farm_location_open", { platform: "map" })}>Open directions ↗</a></div>
        </div>
      </section>

      <footer className="lado-connect-footer">
        <div><strong>LADO ORGANICS</strong><span>LADO LOVE PURE · PILANI, RAJASTHAN</span></div>
        <span>HERITAGE · TRADITION · TRANSPARENCY · CONNECTION</span>
        {compact && <Link href="/connect">OPEN FULL CONNECT CARD ↗</Link>}
      </footer>
    </article>
  );
}
