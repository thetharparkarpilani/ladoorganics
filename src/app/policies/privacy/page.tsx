import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy | Lado Organics",
  description: "How Lado Organics handles contact, order, booking and enquiry details, analytics consent and data requests.",
  path: "/policies/privacy",
});

export default function PrivacyPolicyPage() {
  return (
    <>
      <h1 className="text-3xl font-serif font-bold text-[var(--text-charcoal)] mb-6">Privacy Policy</h1>
      <p className="text-sm text-[var(--text-muted)] mb-8">Last Updated: December 2026</p>

      <div className="space-y-6 text-sm leading-relaxed text-[var(--text-charcoal)] font-light">
        <p>At Lado Organics (MSME UDYAM-RJ-21-0104324), operating from Pilani, Jhunjhunu, Rajasthan, India, we respect your privacy and are committed to protecting your personal data in accordance with applicable Indian laws (including the Digital Personal Data Protection Act and IT Rules).</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">1. Data Collection</h2>
        <p>We collect information you provide directly to us when you place an order, create a &quot;My Lado Journey&quot; account (via Google sign-in or email sign-in link), join the Essentials Club repeat-delivery list, book a Bhunga stay, sponsor a calf, or submit a support case. This includes your name, email address, phone number, and delivery address.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">2. Order &amp; Payment Information</h2>
        <p>Orders on ladoorganics.in are fulfilled via Cash on Delivery, Manually Verified UPI, or (when enabled) Razorpay secure online checkout. Lado Organics never collects or stores raw credit card numbers, CVVs, or UPI PINs on our servers. Any UTR verification reference shared with our team is used solely to reconcile bank receipt for your order.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">3. Optional Analytics &amp; Web Push Notifications</h2>
        <p>Optional analytics scripts (such as Google Analytics) remain off unless you explicitly click Accept in our privacy banner. Browser push notifications are strictly opt-in from your customer dashboard and can be revoked at any time from your dashboard or browser settings.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">4. Data Usage &amp; Retention</h2>
        <p>We use your data solely to process orders, provide customer support, publish traceable batch updates, and send requested service updates. We do not sell your personal data to third-party advertisers.</p>

        <h2 className="text-xl font-serif font-bold mt-8 mb-4">5. Grievance &amp; Data Requests</h2>
        <p>To request correction, export, or deletion of your personal data, contact our Grievance Desk in Pilani, Jhunjhunu, Rajasthan at <a href="mailto:contact@ladoorganics.in" className="font-semibold underline text-[#123320]">contact@ladoorganics.in</a> or via our <Link href="/contact" className="font-semibold underline text-[#123320]">Customer Support</Link> page.</p>
      </div>
    </>
  );
}
