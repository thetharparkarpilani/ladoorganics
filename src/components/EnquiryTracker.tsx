"use client";

import { useEffect } from "react";
import { trackEnquiry, type EnquiryChannel } from "@/lib/analytics";

/** Which kind of enquiry a link starts, or null. "wa.me/?text=" has no number: that is sharing, not enquiring. */
function channelFor(href: string): EnquiryChannel | null {
  if (/^https:\/\/wa\.me\/\d/.test(href)) return "whatsapp";
  if (href.startsWith("mailto:")) return "email";
  if (href.startsWith("tel:")) return "phone";
  return null;
}

export default function EnquiryTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const channel = link && channelFor(link.getAttribute("href") || "");
      if (channel && !window.location.pathname.startsWith("/admin")) trackEnquiry(channel);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
