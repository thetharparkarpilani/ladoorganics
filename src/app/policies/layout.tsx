import React from "react";
import Link from "next/link";

export default function PoliciesLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="lado-policy-layout lado-policies-page min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="lado-policy-inner max-w-4xl mx-auto">
        <div className="mb-8 flex flex-wrap items-center gap-4 text-xs font-bold uppercase tracking-widest text-[#123320] border-b border-[#c9a66b]/35 pb-5">
          <Link href="/" className="hover:text-[var(--accent-terracotta)] transition">← Back to Store</Link>
          <span className="opacity-40">|</span>
          <Link href="/policies" className="hover:text-[var(--accent-terracotta)] transition">Overview</Link>
          <Link href="/policies/privacy" className="hover:text-[var(--accent-terracotta)] transition">Privacy</Link>
          <Link href="/policies/terms" className="hover:text-[var(--accent-terracotta)] transition">Terms</Link>
          <Link href="/policies/shipping" className="hover:text-[var(--accent-terracotta)] transition">Shipping</Link>
          <Link href="/policies/refunds" className="hover:text-[var(--accent-terracotta)] transition">Refunds</Link>
        </div>
        <div className="lado-policy-card lado-heritage-card p-6 sm:p-11 prose prose-stone max-w-none">
          {children}
        </div>
        <p className="text-center text-xs text-[var(--text-muted)] mt-8">
          Disclaimer: These documents serve as foundational templates for Lado Organics (Pilani, Rajasthan) and must undergo formal legal review.
        </p>
      </div>
    </main>
  );
}
