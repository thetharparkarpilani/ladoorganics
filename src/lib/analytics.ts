export const ANALYTICS_CONSENT_KEY = "lado_analytics_consent_v1";

type EcommerceItem = {
  item_id: string;
  item_name: string;
  price?: number;
  quantity?: number;
  item_variant?: string;
};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    umami?: { track: (eventName?: string, data?: Record<string, unknown>) => void };
  }
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

function trackAnalyticsEvent(eventName: string, params: Record<string, unknown>) {
  if (window.gtag) {
    window.gtag("event", eventName, params);
    return;
  }
  if (window.dataLayer) window.dataLayer.push({ event: eventName, ...params });
}

export function trackViewItem(item: EcommerceItem, valueInr?: number) {
  if (!hasAnalyticsConsent()) return;
  try {
    trackAnalyticsEvent("view_item", {
      currency: "INR",
      value: Number.isFinite(valueInr) ? valueInr : item.price,
      items: [item],
    });
    window.fbq?.("track", "ViewContent", {
      content_ids: [item.item_id],
      content_name: item.item_name,
      content_type: "product",
      currency: "INR",
      value: Number.isFinite(valueInr) ? valueInr : item.price,
    });
  } catch {
    // Analytics is strictly optional
  }
}

export function trackAddToCart(item: EcommerceItem) {
  if (!hasAnalyticsConsent()) return;
  const qty = Math.max(1, Number(item.quantity || 1));
  const value = Number(item.price || 0) * qty;
  try {
    trackAnalyticsEvent("add_to_cart", {
      currency: "INR",
      value,
      items: [{ ...item, quantity: qty }],
    });
    window.fbq?.("track", "AddToCart", {
      content_ids: [item.item_id],
      content_name: item.item_name,
      content_type: "product",
      currency: "INR",
      value,
    });
  } catch {
    // Analytics is strictly optional
  }
}

export function trackBeginCheckout(items: EcommerceItem[], valueInr: number) {
  if (!hasAnalyticsConsent() || items.length === 0) return;
  try {
    trackAnalyticsEvent("begin_checkout", {
      currency: "INR",
      value: valueInr,
      items,
    });
    window.fbq?.("track", "InitiateCheckout", {
      num_items: items.reduce((sum, i) => sum + Math.max(1, Number(i.quantity || 1)), 0),
      currency: "INR",
      value: valueInr,
    });
  } catch {
    // Analytics is strictly optional
  }
}

export function trackPurchaseConfirmed(params: {
  transactionId: string;
  valueInr: number;
  coupon?: string | null;
  items?: EcommerceItem[];
}) {
  if (!hasAnalyticsConsent()) return;
  try {
    trackAnalyticsEvent("purchase", {
      transaction_id: params.transactionId,
      currency: "INR",
      value: params.valueInr,
      coupon: params.coupon || undefined,
      items: params.items || [],
    });
    window.fbq?.("track", "Purchase", {
      currency: "INR",
      value: params.valueInr,
      order_id: params.transactionId,
    });
  } catch {
    // Analytics is strictly optional
  }
}


export type ConnectCardEventName =
  | "share_intent_open"
  | "social_profile_open"
  | "whatsapp_contact_open"
  | "email_contact_open"
  | "farm_location_open"
  | "farm_tour_open"
  | "contact_page_open"
  | "product_share_open";

export function trackConnectCardEvent(
  eventName: ConnectCardEventName,
  attributes: { platform?: string; productSlug?: string } = {}
) {
  if (!hasAnalyticsConsent()) return;
  const allowedPlatforms = new Set([
    "whatsapp", "facebook", "telegram", "x", "threads", "pinterest",
    "instagram", "youtube", "email", "native", "copy_link", "map", "3d_farm", "contact", "product",
  ]);
  const platform = attributes.platform && allowedPlatforms.has(attributes.platform) ? attributes.platform : undefined;
  const productSlug = attributes.productSlug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(attributes.productSlug)
    ? attributes.productSlug.slice(0, 120)
    : undefined;
  const params = { ...(platform ? { platform } : {}), ...(productSlug ? { product_slug: productSlug } : {}) };

  try {
    window.umami?.track(eventName, params);
    if (window.gtag) window.gtag("event", eventName, params);
    else if (window.dataLayer) window.dataLayer.push({ event: `connect_${eventName}`, ...params });
    void fetch("/api/connect-card-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName, platform, productSlug }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics is optional and must never block a visitor action.
  }
}

export type EnquiryChannel = "whatsapp" | "email" | "phone";

/** A visitor started a conversation. Sends the channel and page path only, never the message. */
export function trackEnquiry(channel: EnquiryChannel) {
  if (!hasAnalyticsConsent()) return;
  try {
    const params = { channel, page_path: window.location.pathname };
    trackAnalyticsEvent("generate_lead", params);
    window.umami?.track("enquiry", params);
    window.fbq?.("track", "Contact");
  } catch {
    // Analytics is strictly optional
  }
}
