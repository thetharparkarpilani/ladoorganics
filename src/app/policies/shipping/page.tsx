import React from "react";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Shipping Policy | Lado Organics",
  description: "Dispatch timelines, delivery regions and how courier charges are confirmed for Lado Organics orders sent from Pilani.",
  path: "/policies/shipping",
});

export default function ShippingPolicyPage() {
  return (
    <>
      <h1 className="text-3xl font-serif font-bold text-[var(--text-charcoal)] mb-6">Shipping &amp; Delivery</h1>
      <p className="text-sm text-[var(--text-muted)] mb-8">Last Updated: December 2026</p>

      <div className="space-y-6 text-sm leading-relaxed text-[var(--text-charcoal)] font-light">
        <h2 className="text-xl font-serif font-bold mt-8 mb-4">1. Dispatch Timelines</h2>
        <p>Because our A2 Bilona Ghee is churned fresh in small batches at our Pilani farm, standard orders are typically dispatched within 2–4 business days after team confirmation. You receive your batch traceability reference upon dispatch.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">2. Delivery Partners &amp; Regions</h2>
        <p>We ship Pan-India using verified logistic partners. Delivery to Delhi-NCR generally takes 2–3 days post-dispatch. Remote locations may require 5–7 business days.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">3. Shipping Charges &amp; Order Confirmation</h2>
        <p>Before an order is finalised for dispatch from Pilani, our team verifies stock availability and confirms any applicable courier charges for your PIN code and cart weight directly with you via WhatsApp or email.</p>
      </div>
    </>
  );
}
