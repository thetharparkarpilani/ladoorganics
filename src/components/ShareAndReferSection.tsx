"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LocaleCode } from "@/types/domain";
import ShareButton, { buildShareTargetUrl } from "@/components/ShareButton";
import LadoConnectCard from "@/components/LadoConnectCard";
import { getSavedReferralCode } from "@/components/ReferralTracker";

const COPY: Record<
  LocaleCode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    shareTitle: string;
    shareDesc: string;
    shareFarmBtn: string;
    share3DBtn: string;
    referTitle: string;
    referDesc: string;
    yourCodeLabel: string;
    copyCode: string;
    copiedCode: string;
    copyLink: string;
    copiedLink: string;
    whatsappInvite: string;
    guestStepsTitle: string;
    guestSteps: string[];
    getCodeBtn: string;
    rewardsBtn: string;
    shopBtn: string;
    appliedPrefix: string;
    appliedSuffix: string;
    pointsNote: string;
    referredCountLabel: string;
  }
> = {
  en: {
    eyebrow: "SHARE THE PILANI HARVEST · REFER FRIENDS",
    title: "Pass Pure Farm Goodness Forward",
    subtitle:
      "Loved Lado Organics? Share our Pilani farm story, Bilona ghee, or 3D homestead with friends and earn Lado Rewards loyalty points when your referred orders are confirmed.",
    shareTitle: "Share Lado Organics",
    shareDesc:
      "Send friends directly to our Pilani organic store, batch traceability, or interactive 3D farm walkthrough.",
    shareFarmBtn: "Share Farm Website",
    share3DBtn: "Share 3D Farm Tour",
    referTitle: "Refer Friends & Earn 100 Lado Points",
    referDesc:
      "Every signed-in member receives a unique Lado referral code. Share your link—when a friend places an order with your code and our team confirms it, 100 points are added to your Lado Rewards ledger.",
    yourCodeLabel: "YOUR REFERRAL CODE",
    copyCode: "Copy Code",
    copiedCode: "Copied!",
    copyLink: "Copy Referral Link",
    copiedLink: "Link Copied!",
    whatsappInvite: "Invite on WhatsApp",
    guestStepsTitle: "How Referrals Work",
    guestSteps: [
      "Sign in to My Account → Lado Rewards to unlock your personal referral code.",
      "Share your link or code with friends on WhatsApp or anywhere.",
      "Your friend's code auto-fills at checkout and credits 100 Lado Points once the order is confirmed.",
    ],
    getCodeBtn: "Get My Referral Code",
    rewardsBtn: "Open Lado Rewards",
    shopBtn: "Browse Store",
    appliedPrefix: "Referral code active:",
    appliedSuffix: "It will auto-fill at checkout.",
    pointsNote: "100 pts credited after order confirmation",
    referredCountLabel: "Referrals tracked",
  },
  hi: {
    eyebrow: "पिलानी की शुद्धता साझा करें · रेफ़रल प्रोग्राम",
    title: "परिवार और मित्रों के साथ लाडो ऑर्गेनिक्स बाँटें",
    subtitle:
      "पिलानी के खेत, बिलोना घी और 3D फ़ार्म टूर को अपनों तक पहुँचाएँ — और आपके रेफ़रल से पक्के होने वाले हर ऑर्डर पर लाडो रिवॉर्ड्स पॉइंट्स पाएँ।",
    shareTitle: "वेबसाइट और फ़ार्म शेयर करें",
    shareDesc:
      "अपने प्रियजनों को सीधे पिलानी ऑर्गेनिक स्टोर, बैच ट्रेस या 3D फ़ार्म टूर का लिंक भेजें।",
    shareFarmBtn: "फ़ार्म वेबसाइट शेयर करें",
    share3DBtn: "3D फ़ार्म टूर शेयर करें",
    referTitle: "रेफ़र करें और 100 लाडो पॉइंट्स पाएँ",
    referDesc:
      "लॉग-इन करने पर आपको आपका अनूठा रेफ़रल कोड मिलता है। जब आपके मित्र आपके कोड से ऑर्डर करते हैं और टीम द्वारा ऑर्डर की पुष्टि होती है, तो आपके लाडो रिवॉर्ड्स खाते में 100 पॉइंट्स जुड़ जाते हैं।",
    yourCodeLabel: "आपका रेफ़रल कोड",
    copyCode: "कोड कॉपी करें",
    copiedCode: "कॉपी हो गया!",
    copyLink: "रेफ़रल लिंक कॉपी करें",
    copiedLink: "लिंक कॉपी हो गया!",
    whatsappInvite: "व्हाट्सऐप पर आमंत्रित करें",
    guestStepsTitle: "रेफ़रल कैसे काम करता है",
    guestSteps: [
      "अपना व्यक्तिगत रेफ़रल कोड पाने के लिए My Account -> Lado Rewards में साइन इन करें।",
      "व्हाट्सऐप या किसी भी माध्यम से अपना लिंक या कोड मित्रों को भेजें।",
      "चेकआउट पर कोड अपने आप जुड़ जाता है और ऑर्डर पक्का होने पर आपको 100 पॉइंट्स मिलते हैं।",
    ],
    getCodeBtn: "मेरा रेफ़रल कोड प्राप्त करें",
    rewardsBtn: "लाडो रिवॉर्ड्स देखें",
    shopBtn: "स्टोर देखें",
    appliedPrefix: "सक्रिय रेफ़रल कोड:",
    appliedSuffix: "यह चेकआउट पर अपने आप लागू हो जाएगा।",
    pointsNote: "ऑर्डर पुष्टि के बाद 100 पॉइंट्स जुड़ते हैं",
    referredCountLabel: "रेफ़रल रिकॉर्ड",
  },
  ma: {
    eyebrow: "पिलानी री साँची बात बांटो · रेफ़रल प्रोग्राम",
    title: "परिवार अर भायां नै लाडो ऑर्गेनिक्स सूँ जोड़ो",
    subtitle:
      "म्हारे पिलानी खेत, बिलोणा घी अर 3D फ़ार्म सैर ने आगै भेजो — अर थारे रेफ़रल सूँ पक्को होवण वाले ऑर्डर माथे लाडो रिवॉर्ड्स पॉइंट्स पावो।",
    shareTitle: "वेबसाइट अर खेत शेयर करो",
    shareDesc: "आपणा दोस्तां नै सीधे पिलानी स्टोर या 3D खेत सैर रो लिंक भेजो।",
    shareFarmBtn: "वेबसाइट शेयर करो",
    share3DBtn: "3D खेत टूर शेयर करो",
    referTitle: "रेफ़र करो अर 100 लाडो पॉइंट्स पावो",
    referDesc:
      "साइन इन करण माथे थारो खास रेफ़रल कोड बणै। जद थारो दोस्त ई कोड सूँ ऑर्डर करै अर टीम पक्को करै, थारे लाडो रिवॉर्ड्स खातै में 100 पॉइंट्स जुड़ जावै।",
    yourCodeLabel: "थारो रेफ़रल कोड",
    copyCode: "कोड कॉपी करो",
    copiedCode: "कॉपी होग्यो!",
    copyLink: "रेफ़रल लिंक कॉपी करो",
    copiedLink: "लिंक कॉपी होग्यो!",
    whatsappInvite: "व्हाट्सऐप सूँ न्यौतो भेजो",
    guestStepsTitle: "रेफ़रल कियां काम करै",
    guestSteps: [
      "आपणो कोड देखण खातर My Account -> Lado Rewards में साइन इन करो।",
      "आपणो लिंक या कोड व्हाट्सऐप सूँ दोस्तां नै भेजो।",
      "चेकआउट माथे कोड आपेई जुड़ जावै अर ऑर्डर पक्को होयाँ 100 पॉइंट्स मिलै।",
    ],
    getCodeBtn: "म्हारो रेफ़रल कोड पावो",
    rewardsBtn: "लाडो रिवॉर्ड्स खोलो",
    shopBtn: "स्टोर देखो",
    appliedPrefix: "रेफ़रल कोड जुड़्यो है:",
    appliedSuffix: "यो चेकआउट में आपेई भर जासी।",
    pointsNote: "ऑर्डर पक्को होयां पछै 100 पॉइंट्स मिलै",
    referredCountLabel: "रेफ़रल",
  },
};

export default function ShareAndReferSection({
  locale,
}: {
  locale: LocaleCode;
}) {
  const c = COPY[locale] || COPY.en;
  const [referralCode, setReferralCode] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [balance, setBalance] = useState(0);
  const [appliedRef, setAppliedRef] = useState("");
  const [copiedType, setCopiedType] = useState<"" | "code" | "link">("");

  useEffect(() => {
    setAppliedRef(getSavedReferralCode());
    const onRefUpdate = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setAppliedRef(typeof detail === "string" ? detail : getSavedReferralCode());
    };
    window.addEventListener("lado:referral-updated", onRefUpdate);

    let active = true;
    fetch("/api/referrals/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !data.authenticated) return;
        if (typeof data.referralCode === "string") setReferralCode(data.referralCode);
        if (typeof data.referralCount === "number") setReferralCount(data.referralCount);
        if (typeof data.balance === "number") setBalance(data.balance);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      window.removeEventListener("lado:referral-updated", onRefUpdate);
    };
  }, []);

  const referralUrl = referralCode
    ? buildShareTargetUrl({ path: "/", referralCode })
    : "";

  const copyValue = async (value: string, type: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(""), 2200);
    } catch {
      window.prompt("Copy:", value);
    }
  };

  const whatsappInviteText =
    locale === "hi"
      ? `नमस्ते! पिलानी से शुद्ध देसी A2 बिलोना घी, धूप और 3D फ़ार्म अनुभव देखें। मेरे रेफ़रल कोड ${referralCode} से जुड़ें: ${referralUrl}`
      : locale === "ma"
        ? `राम-राम! पिलानी रो देसी A2 बिलोणा घी अर खेत देखण खातर म्हारे रेफ़रल कोड ${referralCode} सूँ जुड़ो: ${referralUrl}`
        : `Namaste! Explore pure Bilona ghee, Tharparkar dhoop, and organic Pilani farm products from Lado Organics. Order with my referral code ${referralCode}: ${referralUrl}`;

  const whatsappInviteHref = referralUrl
    ? `https://wa.me/?text=${encodeURIComponent(whatsappInviteText)}`
    : "";

  return (
    <section
      id="share-and-refer"
      className="lado-cine-share-refer"
      aria-labelledby="share-and-refer-heading"
    >
      <div className="lado-cine-share-inner">
        <div className="lado-cine-share-head">
          <span className="lado-cine-eyebrow">{c.eyebrow}</span>
          <h2 id="share-and-refer-heading" className="lado-cine-ornamental-title mt-2">
            {c.title}
          </h2>
          <p className="lado-cine-share-sub">{c.subtitle}</p>
          {appliedRef && (
            <p className="lado-cine-applied-ref" role="status">
              {c.appliedPrefix} <strong>{appliedRef}</strong> &mdash; {c.appliedSuffix}
            </p>
          )}
        </div>

        <div className="lado-cine-share-grid">
          <article className="lado-cine-share-card">
            <p className="lado-cine-eyebrow">01 &middot; PILANI COMMUNITY</p>
            <h3>{c.shareTitle}</h3>
            <p>{c.shareDesc}</p>
            <div className="lado-cine-share-actions">
              <ShareButton
                title="Lado Organics — Pure Organic Heritage from Pilani"
                text="Discover pure A2 Bilona Ghee, Tharparkar Dhoop, and interactive 3D farm heritage at Lado Organics:"
                path="/"
                referralCode={referralCode || undefined}
                label={c.shareFarmBtn}
                variant="gold"
              />
              <ShareButton
                title="Explore Lado Organics 3D Heritage Farm"
                text="Walk through Lado Organics' Pilani homestead in interactive 3D:"
                path="/experience-3d"
                referralCode={referralCode || undefined}
                label={c.share3DBtn}
                variant="dark"
              />
            </div>
          </article>

          <article className="lado-cine-share-card lado-cine-refer-card">
            <p className="lado-cine-eyebrow">02 &middot; LADO REWARDS</p>
            <h3>{c.referTitle}</h3>
            <p>{c.referDesc}</p>

            {referralCode ? (
              <div className="lado-cine-ref-box">
                <div className="lado-cine-ref-top">
                  <div>
                    <span className="lado-cine-ref-label">{c.yourCodeLabel}</span>
                    <strong className="lado-cine-ref-code">{referralCode}</strong>
                  </div>
                  <div className="lado-cine-ref-stats">
                    <span>{referralCount} {c.referredCountLabel}</span>
                    <span>{balance.toLocaleString("en-IN")} pts</span>
                  </div>
                </div>
                <p className="lado-cine-ref-url">{referralUrl}</p>
                <div className="lado-cine-share-actions">
                  <button
                    type="button"
                    className="lado-cine-btn-gold"
                    onClick={() => copyValue(referralCode, "code")}
                  >
                    {copiedType === "code" ? c.copiedCode : c.copyCode}
                  </button>
                  <button
                    type="button"
                    className="lado-cine-btn-glass"
                    onClick={() => copyValue(referralUrl, "link")}
                  >
                    {copiedType === "link" ? c.copiedLink : c.copyLink}
                  </button>
                  <a
                    href={whatsappInviteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lado-cine-btn-glass"
                  >
                    {c.whatsappInvite} &#8599;
                  </a>
                  <Link href="/dashboard/rewards" className="lado-cine-btn-glass">
                    {c.rewardsBtn} &rarr;
                  </Link>
                </div>
              </div>
            ) : (
              <div className="lado-cine-ref-box">
                <p className="lado-cine-ref-label">{c.guestStepsTitle}</p>
                <ul className="lado-cine-ref-steps">
                  {c.guestSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
                <div className="lado-cine-share-actions">
                  <Link
                    href="/dashboard/rewards"
                    className="lado-cine-btn-gold"
                  >
                    {c.getCodeBtn} &rarr;
                  </Link>
                  <a
                    href="#store"
                    className="lado-cine-btn-glass"
                  >
                    {c.shopBtn}
                  </a>
                </div>
              </div>
            )}
            <p className="lado-cine-ref-footnote">{c.pointsNote}</p>
          </article>
        </div>

        <div className="mt-8">
          <LadoConnectCard referralCode={referralCode} compact />
        </div>
      </div>
    </section>
  );
}
