import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "No-Return & Cancellations Policy | Lado Organics",
  description: "Cancel before dispatch, booking cancellation terms and 24-hour support for jars damaged in transit from Lado Organics.",
  path: "/policies/refunds",
});

export default function RefundsPolicyPage() {
  return (
    <>
      <h1 className="text-3xl font-serif font-bold text-[var(--text-charcoal)] mb-6">Cancellations &amp; No-Return Policy</h1>
      <p className="text-sm text-[var(--text-muted)] mb-8">Last Updated: December 2026</p>

      <div className="space-y-6 text-sm leading-relaxed text-[var(--text-charcoal)] font-light">
        <h2 className="text-xl font-serif font-bold mt-8 mb-4">1. Cancellations</h2>
        <p>Product orders can be cancelled before they are dispatched from our Pilani hub. Once handed over to our delivery partners, orders cannot be cancelled. For &quot;Deep Work&quot; Bhunga Stay bookings, cancellations made 7 days prior to check-in remain eligible for full adjustment or refund.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">2. Strictly No Returns (Transit Damage Support)</h2>
        <p>Because our organic farm provisions (A2 Bilona Ghee, Tharparkar Dhoop, Vermicompost) are pure small-batch consumables prepared in Pilani, all orders are final and we maintain a strict no-return policy. If your glass jar arrives cracked, leaking, or damaged in transit, reach us via <Link href="/dashboard/support" className="font-semibold underline text-[#123320]">Customer Support</Link> or WhatsApp within 24 hours of delivery with photos so our team can assist with a replacement.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">3. Gau Seva Contributions</h2>
        <p>General Gau Seva contributions support Gaushala fodder, green pasture, and veterinary care directly and are non-refundable once processed.</p>
      </div>
    </>
  );
}
