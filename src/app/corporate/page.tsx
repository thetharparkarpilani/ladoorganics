"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function CorporateGiftingPage() {
  const [formData, setFormData] = useState({
    companyName: "", contactName: "", email: "", phone: "",
    eventType: "Diwali Gifting", estimatedQuantity: "50 - 100 Units", targetDate: "", requirements: ""
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const details = [
        formData.estimatedQuantity ? `Estimated Qty: ${formData.estimatedQuantity}` : "",
        formData.targetDate ? `Target Date: ${formData.targetDate}` : "",
        formData.requirements,
      ].filter(Boolean).join(" | ");
      const res = await fetch("/api/corporate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: formData.companyName,
          contactName: formData.contactName,
          email: formData.email,
          phone: formData.phone,
          partnershipType: formData.eventType,
          message: details,
        })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      setMessage({ type: "ok", text: data.message });
      setFormData({ companyName: "", contactName: "", email: "", phone: "", eventType: "Diwali Gifting", estimatedQuantity: "50 - 100 Units", targetDate: "", requirements: "" });
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lado-corporate-page min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="lado-corporate-layout max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-start">

        {/* Editorial Value Proposition */}
        <div className="lado-corporate-intro pt-2">
          <Link href="/" className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:text-[var(--accent-terracotta)] transition mb-6 inline-block">← Back to Lado Organics Home</Link>
          <div className="lado-heritage-hero p-7 sm:p-10 mb-8">
            <div className="relative z-10">
              <span className="lado-pilani-seal mb-4">Pilani Artisanal Gifting · B2B &amp; Bulk</span>
              <h1 className="text-3xl md:text-5xl font-serif font-bold text-[#fffaf0] mb-5 leading-tight">
                Corporate Gifting, <em className="text-[#e9c76b] not-italic">Rooted in Heritage.</em>
              </h1>
              <p className="text-[#faf4e6]/85 text-base leading-relaxed font-light">
                Elevate your corporate milestones and festival gifting with authentic, MSME-registered (UDYAM-RJ-21-0104324) Pilani farm products — custom hampers and volume pricing for pure A2 Bilona Ghee and Tharparkar Dhoop.
              </p>
            </div>
          </div>

          <ul className="space-y-5">
            <li className="lado-heritage-card flex items-start gap-4 p-5">
              <span className="w-10 h-10 rounded-full bg-[#123320] text-[#e9c76b] flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-current fill-none" strokeWidth="1.8" aria-hidden="true">
                  <path d="M21 8l-9-4-9 4v8l9 4 9-4V8z" /><path d="M3 8l9 4 9-4" /><path d="M12 12v8" />
                </svg>
              </span>
              <div>
                <h2 className="font-serif text-lg font-bold text-[#123320] mb-1">Custom Heritage Hampers</h2>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">Tailored combinations of our zero-waste Pilani ecosystem products presented in refined, eco-conscious packaging.</p>
              </div>
            </li>
            <li className="lado-heritage-card flex items-start gap-4 p-5">
              <span className="w-10 h-10 rounded-full bg-[#123320] text-[#e9c76b] flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-current fill-none" strokeWidth="1.8" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8" /><path d="M8 17h5" />
                </svg>
              </span>
              <div>
                <h2 className="font-serif text-lg font-bold text-[#123320] mb-1">GST Invoicing &amp; Bulk Pricing</h2>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">Transparent B2B invoicing and volume-tiered pricing proposals prepared directly by our Pilani team.</p>
              </div>
            </li>
          </ul>
        </div>

        {/* B2B Enquiry Form */}
        <div className="lado-corporate-form lado-heritage-card p-8 sm:p-11">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--terracotta)]">PILANI CONCIERGE PROPOSAL</span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#123320] mt-2 mb-6">Request a Corporate Proposal</h2>

          {message && (
            <div className={`p-4 rounded-xl text-sm font-bold mb-6 border ${message.type === "ok" ? "bg-green-50 text-green-900 border-green-200" : "bg-red-50 text-red-900 border-red-200"}`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="company-name">Company Name *</label>
                <input type="text" id="company-name" required value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} className="w-full p-3.5 rounded-xl bg-[#fffdf7] border border-[#c9a66b]/45 focus:outline-none focus:border-[#123320] transition" />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="contact-person">Contact Person *</label>
                <input type="text" id="contact-person" required value={formData.contactName} onChange={e => setFormData({...formData, contactName: e.target.value})} className="w-full p-3.5 rounded-xl bg-[#fffdf7] border border-[#c9a66b]/45 focus:outline-none focus:border-[#123320] transition" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-email">Corporate Email *</label>
                <input type="email" id="corporate-email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-3.5 rounded-xl bg-[#fffdf7] border border-[#c9a66b]/45 focus:outline-none focus:border-[#123320] transition" />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-phone">Phone Number *</label>
                <input type="tel" id="corporate-phone" required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full p-3.5 rounded-xl bg-[#fffdf7] border border-[#c9a66b]/45 focus:outline-none focus:border-[#123320] transition" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-event">Event / Occasion</label>
                <select id="corporate-event" value={formData.eventType} onChange={e => setFormData({...formData, eventType: e.target.value})} className="w-full p-3.5 rounded-xl bg-[var(--bg-sand)] border border-[var(--border-light)] focus:outline-none focus:border-[var(--accent-forest)] transition">
                  <option>Diwali Gifting</option>
                  <option>Corporate Milestone</option>
                  <option>Client Appreciation</option>
                  <option>Employee Wellness</option>
                  <option>Wholesale Resale</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-quantity">Estimated Quantity *</label>
                <select id="corporate-quantity" value={formData.estimatedQuantity} onChange={e => setFormData({...formData, estimatedQuantity: e.target.value})} className="w-full p-3.5 rounded-xl bg-[var(--bg-sand)] border border-[var(--border-light)] focus:outline-none focus:border-[var(--accent-forest)] transition">
                  <option>25 - 50 Units</option>
                  <option>50 - 100 Units</option>
                  <option>100 - 500 Units</option>
                  <option>500+ Units</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-date">Target Delivery Date</label>
              <input type="date" id="corporate-date" value={formData.targetDate} onChange={e => setFormData({...formData, targetDate: e.target.value})} className="w-full p-3.5 rounded-xl bg-[var(--bg-sand)] border border-[var(--border-light)] focus:outline-none focus:border-[var(--accent-forest)] transition" />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block" htmlFor="corporate-requirements">Custom Requirements / Message</label>
              <textarea id="corporate-requirements" rows={3} value={formData.requirements} onChange={e => setFormData({...formData, requirements: e.target.value})} className="w-full p-3.5 rounded-xl bg-[var(--bg-sand)] border border-[var(--border-light)] focus:outline-none focus:border-[var(--accent-forest)] transition"></textarea>
            </div>

            <button type="submit" disabled={loading} className="w-full btn-forest py-4 rounded-xl font-bold text-sm tracking-widest uppercase mt-4 disabled:opacity-50">
              {loading ? "Transmitting..." : "Submit Corporate Enquiry"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
