"use client";

import React, { useEffect, useState } from "react";
import Script from "next/script";
import { ANALYTICS_CONSENT_KEY } from "@/lib/analytics";

export default function AnalyticsProvider({ children, gtmContainerId = "" }: { children: React.ReactNode; gtmContainerId?: string }) {
  const configuredGaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
  const configuredPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || "";
  const rawUmamiId = (process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || "").trim();
  const umamiWebsiteId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawUmamiId) ? rawUmamiId : "";
  const normalizedGtmId = gtmContainerId.trim();
  const gtmId = /^GTM-[A-Z0-9]+$/.test(normalizedGtmId) ? normalizedGtmId : "";
  const gaId = !gtmId && /^G-[A-Z0-9]+$/.test(configuredGaId) ? configuredGaId : "";
  const pixelId = /^\d{5,30}$/.test(configuredPixelId) ? configuredPixelId : "";
  const hasOptionalAnalytics = Boolean(gaId || gtmId || pixelId || umamiWebsiteId);
  const [consent, setConsent] = useState<"unknown" | "granted" | "denied">("unknown");
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
      if (saved === "granted" || saved === "denied") setConsent(saved);
    } catch {
      // If storage is unavailable, do not load optional analytics.
      setConsent("denied");
    }
    const reopen = () => {
      if (hasOptionalAnalytics) setConsent("unknown");
      else setInfoOpen(true);
    };
    window.addEventListener("lado:open-consent", reopen);
    return () => window.removeEventListener("lado:open-consent", reopen);
  }, [gaId, gtmId, pixelId, umamiWebsiteId, hasOptionalAnalytics]);

  const chooseConsent = (value: "granted" | "denied") => {
    try { window.localStorage.setItem(ANALYTICS_CONSENT_KEY, value); } catch { /* Keep this choice for this page only. */ }
    setConsent(value);
  };

  return (
    <>
      {children}
      {consent === "granted" && umamiWebsiteId && (
        <Script
          id="umami-analytics"
          strategy="afterInteractive"
          src="https://cloud.umami.is/script.js"
          data-website-id={umamiWebsiteId}
        />
      )}
      {consent === "granted" && gtmId && (
        <>
          <Script id="google-tag-manager-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
              window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });`}
          </Script>
          <Script
            id="google-tag-manager"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`}
          />
        </>
      )}
      {consent === "granted" && gaId && (
        <>
          <Script strategy="afterInteractive" src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} />
          <Script id="google-analytics" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
              function gtag(){window.dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${gaId}', { anonymize_ip: true });`}
          </Script>
        </>
      )}
      {consent === "granted" && pixelId && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
            n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
            (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
            fbq('init','${pixelId}');fbq('track','PageView');`}
        </Script>
      )}
      {consent === "unknown" && hasOptionalAnalytics && (
        <div role="dialog" aria-label="Analytics preferences" aria-live="polite"
          className="fixed inset-x-3 bottom-20 z-[9996] mx-auto max-w-lg rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4 text-[#123320] shadow-2xl sm:bottom-6">
          <p className="text-sm font-semibold text-[#123320]">Your privacy choices</p>
          <p className="mt-1 text-xs text-[#515e52]">Lado Organics uses optional analytics to understand website usage. These tools stay off unless you allow them. You can update this anytime via Privacy &amp; cookies in the footer.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => chooseConsent("granted")} className="primary-btn rounded-lg px-4 py-2 text-xs font-bold">Accept analytics</button>
            <button type="button" onClick={() => chooseConsent("denied")} className="rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-bold">Decline</button>
          </div>
        </div>
      )}
      {infoOpen && (
        <aside role="dialog" aria-label="Privacy and cookie status" aria-live="polite"
          className="fixed inset-x-3 bottom-20 z-[9996] mx-auto max-w-lg rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4 text-[#123320] shadow-2xl sm:bottom-6">
          <p className="text-sm font-semibold text-[#123320]">Privacy &amp; Cookie Status</p>
          <p className="mt-1 text-xs text-[#515e52]">Only essential session, shopping bag, and language cookies are active. Third-party marketing/analytics trackers are disabled.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setInfoOpen(false)} className="primary-btn rounded-lg px-4 py-2 text-xs font-bold">Close</button>
          </div>
        </aside>
      )}
    </>
  );
}
