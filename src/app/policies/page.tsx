import React from "react";

export default function PoliciesPage() {
  return (
    <div>
      <header className="lado-heritage-hero p-6 sm:p-9 mb-8">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="lado-pilani-seal">Lado Organics · Pilani Charter</span>
            <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-[#e9c76b]/45 text-[#f8e296]">
              Draft Templates • Legal Review Required
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#fffaf0] mb-2 mt-0">
            Policies &amp; Legal Information
          </h1>
          <p className="text-xs sm:text-sm text-[#faf4e6]/80 m-0">
            Entity: Lado Organics • Pilani, Jhunjhunu, Rajasthan • MSME: UDYAM-RJ-21-0104324. These templates must be reviewed and finalized by legal counsel before live commercial operation.
          </p>
        </div>
      </header>

      <div className="space-y-8">
        <section className="space-y-2">
          <h2 className="text-xl font-serif font-bold text-[#123320]">1. Privacy Policy (Template)</h2>
          <p className="text-sm opacity-85 leading-relaxed">
            Lado Organics collects contact, shipping, booking, and enquiry details to fulfil orders, Bhunga stay reservations, calf sponsorship updates, and requested communications. Messages submitted to Lado AI may be processed by an external AI service to generate replies; customers should not submit passwords, OTPs, UPI PINs, payment credentials, or sensitive personal information in chat. Marketing notifications require explicit consent. This privacy-policy template must be reviewed and finalized before commercial operation.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <h2 className="text-xl font-serif font-bold text-[#123320]">2. Terms of Use (Template)</h2>
          <p className="text-sm opacity-85 leading-relaxed">
            Listed baseline prices (A2 Bilona Ghee ₹5,000/1L, Tharparkar Dhoop ₹1,000/Box, Pure Kechua Khad ₹2,000/5kg, “Deep Work” Bhunga Stay ₹4,000/Night) are subject to batch/date availability and confirmed shipping or tax calculations prior to final settlement.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <h2 className="text-xl font-serif font-bold text-[#123320]">3. Shipping Policy (Template)</h2>
          <p className="text-sm opacity-85 leading-relaxed">
            Dispatch timelines, courier partners, and shipping fees are confirmed per order based on destination PIN code and batch packaging schedule in Pilani, Rajasthan.
          </p>
        </section>

        <section className="space-y-2 border-t border-[#c9a66b]/30 pt-6">
          <h2 className="text-xl font-serif font-bold text-[#123320]">4. Cancellation &amp; Refund Policy (Template)</h2>
          <p className="text-sm opacity-85 leading-relaxed">
            Orders may be cancelled prior to dispatch from Pilani. Bhunga stay rescheduling/cancellation windows and perishable dairy/food return rules must be confirmed by the business administrator prior to payment capture.
          </p>
        </section>
      </div>
    </div>
  );
}
