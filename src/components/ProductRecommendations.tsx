"use client";

import React from "react";
import Link from "next/link";

interface RecommendationsProps {
  currentSlug: string;
}

// Hardcoded logic representing the "Cow as a Coconut" circular ecosystem mapping
const ECOSYSTEM_MAPPING: Record<string, { title: string, slug: string, reason: string, price: string }[]> = {
  "a2-bilona-ghee": [
    { title: "Tharparkar Dhoop", slug: "tharparkar-dhoop", reason: "Completes the spiritual cycle using remaining Gaushala dung.", price: "₹1,000" },
    { title: "Pure Kechua Khad", slug: "pure-kechua-khad", reason: "Nourish your home garden with our biogas-powered compost.", price: "₹2,000" }
  ],
  "pure-kechua-khad": [
    { title: "A2 Bilona Ghee", slug: "a2-bilona-ghee", reason: "Experience the pure nutrition that starts our farm's cycle.", price: "₹5,000" }
  ],
  "tharparkar-dhoop": [
    { title: "A2 Bilona Ghee", slug: "a2-bilona-ghee", reason: "The flagship product of our indigenous Tharparkar herd.", price: "₹5,000" }
  ]
};

export default function ProductRecommendations({ currentSlug }: RecommendationsProps) {
  const recommendations = ECOSYSTEM_MAPPING[currentSlug] || ECOSYSTEM_MAPPING["a2-bilona-ghee"];

  if (!recommendations || recommendations.length === 0) return null;

  return (
    <section className="mt-16 pt-12 border-t border-[var(--border)]">
      <h3 className="text-2xl font-serif font-bold text-[var(--mud)] mb-2">Complete the Ecosystem</h3>
      <p className="text-sm text-[var(--muted)] mb-8">Because our farm operates with zero waste, every product connects to another.</p>
      
      <div className="grid sm:grid-cols-2 gap-6">
        {recommendations.map((rec) => (
          <Link href={`/store/${rec.slug}`} key={rec.slug} className="block lado-heritage-card p-6 group transition">
            <div className="flex justify-between items-start mb-4">
              <h4 className="font-serif font-bold text-lg text-[#123320] group-hover:text-[var(--terracotta)] transition">{rec.title}</h4>
              <span className="text-sm font-bold text-[#164028] bg-[#fffdf7] px-3 py-1 rounded-full border border-[#c9a66b]/45">{rec.price}</span>
            </div>
            <p className="text-xs text-[var(--muted)] leading-relaxed flex items-start gap-2">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 mt-0.5 stroke-[#b88937] fill-none" strokeWidth="2" aria-hidden="true">
                <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              <span>{rec.reason}</span>
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
