"use client";

import React, { useState, useEffect } from "react";

interface Review {
  id: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: boolean;
  created_at: string;
  full_name: string;
}

export default function CommunityPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [pointsBalance] = useState<number | null>(null);

  useEffect(() => {
    // Fetch approved community reviews
    fetch("/api/community/reviews")
      .then(res => res.ok ? res.json() : { reviews: [] })
      .then(data => {
        setReviews(data.reviews || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
      
    // In production, fetch specific loyalty balance from /api/community/loyalty using secure session
  }, []);

  return (
    <main className="lado-community-page min-h-screen">
      {/* Hero Section */}
      <section className="pt-12 pb-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="lado-heritage-hero px-6 py-12 sm:px-12 sm:py-16 text-center">
          <div className="relative z-10 max-w-3xl mx-auto">
            <span className="lado-pilani-seal mb-5">Pilani Sangha · Lado Community</span>
            <h1 className="text-4xl md:text-6xl font-serif font-bold text-[#fffaf0] mb-6">
              Cultivating a Conscious <span className="text-[#e9c76b] italic">Ecosystem.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#faf4e6]/85 leading-relaxed font-light">
              Join a growing collective of families dedicated to zero-waste living, unadulterated A2 nutrition, and preserving the indigenous Tharparkar heritage of Pilani.
            </p>
          </div>
        </div>
      </section>

      {/* Loyalty & Rewards Section */}
      <section className="py-8 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="lado-heritage-hero p-8 md:p-14 relative overflow-hidden">
          <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e9c76b] block mb-3">GAU SEVA LOYALTY</span>
              <h2 className="text-3xl font-serif font-bold text-[#fffaf0] mb-4">Lado Membership &amp; Rewards</h2>
              <p className="text-[#faf4e6]/80 leading-relaxed mb-8 font-light">
                Earn &quot;Gau Seva&quot; points on every verified purchase of A2 Bilona Ghee or Bhunga farm stays. Redeem your points for exclusive farm experiences, wellness boxes, or direct calf sponsorships.
              </p>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full border border-[#e9c76b]/55 bg-[#e9c76b]/15 text-[#f8e296] flex items-center justify-center font-bold">1</div>
                  <span className="font-medium text-[#faf4e6]">Earn 1 point for every ₹100 spent.</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full border border-[#e9c76b]/55 bg-[#e9c76b]/15 text-[#f8e296] flex items-center justify-center font-bold">2</div>
                  <span className="font-medium text-[#faf4e6]">Refer a friend for a 500 point bonus.</span>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-[#e9c76b]/35 rounded-3xl p-8 text-center">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#e9c76b] mb-3">Your Points Balance</h3>
              {pointsBalance !== null ? (
                <div className="text-5xl font-serif font-bold text-[#f8e296] mb-4">{pointsBalance}</div>
              ) : (
                <div className="py-6">
                  <svg viewBox="0 0 24 24" className="mx-auto mb-4 h-8 w-8 stroke-[#e9c76b] fill-none" strokeWidth="1.8" aria-hidden="true">
                    <rect x="4" y="11" width="16" height="9" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                  <p className="text-sm text-[#faf4e6]/85">Sign in to view your verified loyalty balance and active rewards.</p>
                </div>
              )}
              <a href="/dashboard" className="lado-gold-btn w-full mt-4">
                Access Dashboard
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Reviews Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--terracotta)] mb-2">AUTHENTIC VOICES</p>
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-[#123320] mb-4">Verified Ecosystem Experiences</h2>
          <p className="text-[var(--text-muted)]">Read authentic experiences from our community. We do not invent or manipulate reviews.</p>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[var(--text-muted)] animate-pulse">Loading verified community reviews...</div>
        ) : reviews.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((review) => (
              <div key={review.id} className="lado-heritage-card p-8 flex flex-col">
                <div className="flex items-center gap-1.5 mb-4" aria-label={`${review.rating} out of 5 stars`}>
                  {[...Array(5)].map((_, i) => (
                    <svg key={i} viewBox="0 0 20 20" className={`h-4 w-4 ${i < review.rating ? "fill-[#d69f3a]" : "fill-stone-300"}`} aria-hidden="true">
                      <path d="M10 1.5l2.5 5.1 5.6.8-4 3.9.9 5.6L10 14.3 5 16.9l.9-5.6-4-3.9 5.6-.8L10 1.5z" />
                    </svg>
                  ))}
                </div>
                <h3 className="font-serif text-lg font-bold text-[#123320] mb-2">{review.title || "Lado Organics Experience"}</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed flex-grow italic mb-6">&quot;{review.comment}&quot;</p>

                <div className="pt-4 border-t border-[#c9a66b]/30 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#123320]">{review.full_name || "Community Member"}</span>
                  {review.is_verified_purchase && (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-[#164028] bg-[#164028]/10 px-2.5 py-1 rounded-full">
                      ✓ Verified
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="lado-heritage-card text-center py-16 px-6">
            <svg viewBox="0 0 24 24" className="mx-auto mb-4 h-10 w-10 stroke-[#b88937] fill-none opacity-80" strokeWidth="1.6" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <h3 className="text-xl font-serif font-bold text-[#123320] mb-2">No Reviews Yet</h3>
            <p className="text-sm text-[var(--text-muted)]">Be the first to share your experience with our Pilani ecosystem.</p>
          </div>
        )}
      </section>
    </main>
  );
}
