"use client";

import { useEffect } from "react";

const GOOGLE_MERCHANT_ID = 5939838360;

type GoogleApi = {
  load: (api: string, callback: () => void) => void;
  ratingbadge?: { render: (container: HTMLElement, options: { merchant_id: number; position: "BOTTOM_RIGHT" }) => void };
  surveyoptin?: { render: (options: { merchant_id: number; order_id: string; email: string; delivery_country: "IN"; estimated_delivery_date: string; opt_in_style: "BOTTOM_RIGHT_DIALOG" }) => void };
};

declare global {
  interface Window { gapi?: GoogleApi; __ladoGooglePlatformPromise?: Promise<void>; }
}

function loadGooglePlatform(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Reviews is browser-only."));
  if (window.gapi) return Promise.resolve();
  if (window.__ladoGooglePlatformPromise) return window.__ladoGooglePlatformPromise;
  window.__ladoGooglePlatformPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src*="apis.google.com/js/platform.js"]');
    const script = existing || document.createElement("script");
    script.addEventListener("load", () => window.gapi ? resolve() : reject(new Error("Google platform API did not initialize.")), { once: true });
    script.addEventListener("error", () => reject(new Error("Google platform API could not be loaded.")), { once: true });
    if (!existing) {
      script.src = "https://apis.google.com/js/platform.js";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }).catch((error) => { window.__ladoGooglePlatformPromise = undefined; throw error; });
  return window.__ladoGooglePlatformPromise;
}

export function GoogleCustomerReviewsBadge() {
  useEffect(() => {
    let active = true;
    const container = document.createElement("div");
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", "Google Customer Reviews rating badge");
    container.dataset.ladoGoogleReviewsBadge = "true";
    document.body.appendChild(container);
    void loadGooglePlatform().then(() => {
      if (!active || !window.gapi) return;
      window.gapi.load("ratingbadge", () => {
        if (active) window.gapi?.ratingbadge?.render(container, { merchant_id: GOOGLE_MERCHANT_ID, position: "BOTTOM_RIGHT" });
      });
    }).catch(() => undefined);
    return () => { active = false; container.remove(); };
  }, []);
  return null;
}

export function GoogleCustomerReviewsOptIn({ orderId, email, estimatedDeliveryDate }: { orderId: string; email: string; estimatedDeliveryDate: string }) {
  useEffect(() => {
    if (!orderId.trim() || !email.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(estimatedDeliveryDate)) return;
    let active = true;
    void loadGooglePlatform().then(() => {
      if (!active || !window.gapi) return;
      window.gapi.load("surveyoptin", () => {
        if (!active) return;
        window.gapi?.surveyoptin?.render({
          merchant_id: GOOGLE_MERCHANT_ID,
          order_id: orderId,
          email,
          delivery_country: "IN",
          estimated_delivery_date: estimatedDeliveryDate,
          opt_in_style: "BOTTOM_RIGHT_DIALOG",
        });
      });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [orderId, email, estimatedDeliveryDate]);
  return null;
}
