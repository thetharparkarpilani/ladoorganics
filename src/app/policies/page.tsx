import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Policies & Store Charter | Lado Organics",
  description: "Privacy, terms of use, shipping, cancellation and no-return policies for Lado Organics, Pilani, Jhunjhunu, Rajasthan.",
  path: "/policies",
});

export default function PoliciesPage() {
  const fssai = process.env.NEXT_PUBLIC_FSSAI_NUMBER?.trim() || "";
  return (
    <div>
      <header className="lado-heritage-hero p-6 sm:p-9 mb-8">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="lado-pilani-seal">Lado Organics · Pilani Charter</span>
            <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-[#e9c76b]/45 text-[#f8e296]">
              MSME · UDYAM-RJ-21-0104324{fssai ? ` · FSSAI ${fssai}` : ""}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#fffaf0] mb-2 mt-0">
            Policies &amp; Store Charter
          </h1>
          <p className="text-xs sm:text-sm text-[#faf4e6]/90 m-0">
            Entity: Lado Organics · Pilani, Jhunjhunu, Rajasthan, India · Support:{" "}
            <a href="mailto:contact@ladoorganics.in" className="underline text-[#f8e296]">contact@ladoorganics.in</a>
          </p>
        </div>
      </header>

      <div className="space-y-8">
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-serif font-bold text-[#123320]">1. Privacy Policy</h2>
            <Link href="/policies/privacy" className="text-xs font-bold text-[#164028] hover:underline">Read full policy →</Link>
          </div>
          <p className="text-sm opacity-85 leading-relaxed">
            Lado Organics collects contact, shipping, booking, and enquiry details strictly to fulfil orders, Bhunga stay reservations, calf sponsorship updates, and requested communications. Messages sent through Ask Lado should never include passwords, OTPs, or payment credentials.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-serif font-bold text-[#123320]">2. Terms of Use</h2>
            <Link href="/policies/terms" className="text-xs font-bold text-[#164028] hover:underline">Read full terms →</Link>
          </div>
          <p className="text-sm opacity-85 leading-relaxed">
            Listed baseline prices (A2 Bilona Ghee ₹5,000/1L, Tharparkar Dhoop ₹1,000/Box, Pure Kechua Khad ₹2,000/5kg, &ldquo;Deep Work&rdquo; Bhunga Stay ₹4,000/Night) are verified against active Pilani inventory and batch availability at checkout.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-serif font-bold text-[#123320]">3. Shipping Policy</h2>
            <Link href="/policies/shipping" className="text-xs font-bold text-[#164028] hover:underline">Read shipping guide →</Link>
          </div>
          <p className="text-sm opacity-85 leading-relaxed">
            Dispatch timelines, courier partners, and shipping fees are confirmed per order based on destination PIN code and fresh-batch packaging schedules from Pilani, Rajasthan.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-serif font-bold text-[#123320]">4. Cancellation &amp; Refund Policy</h2>
            <Link href="/policies/refunds" className="text-xs font-bold text-[#164028] hover:underline">Read refund terms →</Link>
          </div>
          <p className="text-sm opacity-85 leading-relaxed">
            Orders may be cancelled prior to dispatch from Pilani. Damaged or leaking jars reported within 24 hours with photo evidence are eligible for prompt replacement.
          </p>
        </section>
      </div>
    </div>
  );
}
