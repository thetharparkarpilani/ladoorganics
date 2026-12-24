"use client";

import { trackEnquiry } from "@/lib/analytics";
import React, { useState } from "react";

export default function CorporateGiftingSection({ whatsappNumber }: { whatsappNumber: string }) {
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [partnershipType, setPartnershipType] = useState("Corporate Festive Hampers");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/corporate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          contactName,
          phone,
          email,
          partnershipType,
          message,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "The enquiry could not be submitted.");
      setStatus({
        kind: "ok",
        text: data?.message || "Thank you! Your corporate enquiry has been submitted cleanly.",
      });
      setCompanyName("");
      setContactName("");
      setPhone("");
      setEmail("");
      setMessage("");
    } catch (err) {
      if (whatsappNumber) {
        const text = encodeURIComponent(
          `Corporate gifting enquiry\nName: ${contactName}\nCompany: ${companyName}\nPhone: ${phone}\nEmail: ${email}\nType: ${partnershipType}\nDetails: ${message}`
        );
        trackEnquiry("whatsapp");
        window.open(`https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${text}`, "_blank", "noopener,noreferrer");
      }
      setStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Unable to submit right now.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="corporate" className="py-20 px-4 sm:px-6 lg:px-8 border-t border-[var(--border)]">
      <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-10 items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--terracotta)]">For teams &amp; businesses</p>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold mt-3 text-[#123320]">Corporate Gifting &amp; Bulk</h2>
          <p className="mt-4 text-sm text-[#515e52] leading-relaxed">
            Thoughtful Pilani farm hampers—A2 Bilona Ghee, Tharparkar Dhoop &amp; gift assortments—for teams, milestones and festive partners.
          </p>
        </div>
        <form onSubmit={submit} className="bg-[var(--surface)] border border-[#d7ccb0] rounded-3xl p-6 space-y-3 text-[#123320]">
          <input required value={contactName} autoComplete="name" aria-label="Your full name" onChange={(e) => setContactName(e.target.value)} placeholder="Your full name *" className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]" />
          <input required value={companyName} autoComplete="organization" aria-label="Company or organisation" onChange={(e) => setCompanyName(e.target.value)} placeholder="Company / organisation *" className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required type="tel" value={phone} autoComplete="tel" aria-label="Phone or WhatsApp number" onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WhatsApp *" className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]" />
            <input required type="email" value={email} autoComplete="email" aria-label="Work email" onChange={(e) => setEmail(e.target.value)} placeholder="Work email *" className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]" />
          </div>
          <select value={partnershipType} onChange={(e) => setPartnershipType(e.target.value)} aria-label="Partnership type" className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]">
            <option>Corporate Festive Hampers</option>
            <option>Retail / Wellness Wholesale</option>
            <option>Team Pantry &amp; Subscriptions</option>
            <option>Custom Wedding &amp; Event Favors</option>
          </select>
          <textarea required value={message} aria-label="Quantity, occasion and requirements" onChange={(e) => setMessage(e.target.value)} placeholder="Estimated quantity, occasion, and requirements *" rows={3} className="w-full p-3 rounded-xl border border-[#d7ccb0] bg-white text-sm text-[#123320]" />
          <button className="primary-btn w-full rounded-xl px-5 py-3 font-bold text-sm disabled:opacity-50" type="submit" disabled={loading}>
            {loading ? "Sending enquiry…" : "Send Corporate Enquiry"}
          </button>
          {status && (
            <p role="status" className={`rounded-xl p-3 text-xs font-medium ${status.kind === "ok" ? "bg-emerald-50 text-emerald-900 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
              {status.text}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
