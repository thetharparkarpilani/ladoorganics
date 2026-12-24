"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "@/context/LocaleContext";
import FarmWorldSection from "@/components/FarmWorldSection";
import TrustAndProcessSection from "@/components/TrustAndProcessSection";
import JournalLibrarySection from "@/components/JournalLibrarySection";
import FarmCalculatorsSuite from "@/components/FarmCalculatorsSuite";
import GauSevaTransparencySection from "@/components/GauSevaTransparencySection";
import GeminiKitchenCompanion from "@/components/GeminiKitchenCompanion";
import PilaniQuickAnswers from "@/components/PilaniQuickAnswers";
import { KNOWLEDGE_RESOURCES } from "@/lib/knowledge-resources";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

export default function KnowledgePage() {
  const { locale } = useLocale();

  return (
    <main className="lado-knowledge-page min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:text-[var(--terracotta)] hover:underline"
          >
            ← Back to Lado Organics Home
          </Link>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8b6c30]">
            Pilani Knowledge &amp; Craft Archive
          </span>
        </div>

        <section className="lado-heritage-hero p-6 sm:p-11">
          <div className="relative z-10">
            <span className="lado-pilani-seal mb-4">
              Pilani Knowledge Hub · Bilona, Soil &amp; Gau Seva
            </span>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#fffaf0] mb-4">
              Lado Farm Knowledge Center
            </h1>
            <p className="text-sm sm:text-base text-[#faf4e6]/85 max-w-3xl leading-relaxed">
              Every educational guide, circular farm pillar, five-stage Bilona breakdown, soil &amp;
              dosage calculator, and Tharparkar herd transparency report lives here so the home page
              stays crisp and focused.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#bilona-process" className="lado-gold-btn">
                5 Stages of Bilona ↓
              </a>
              <a
                href="#farm-calculators"
                className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
              >
                Farm Calculators ↓
              </a>
              <Link
                href="/community"
                className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
              >
                Community Garden →
              </Link>
              <Link
                href="/store"
                className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
              >
                Browse Store
              </Link>
            </div>
          </div>
        </section>

        {/* Living Farm World Pillars */}
        <section id="ecosystem-pillars" className="space-y-4">
          <FarmWorldSection />
        </section>

        {/* Five Stages of Bilona & Quality Process */}
        <section id="bilona-process" className="space-y-4">
          <TrustAndProcessSection whatsappNumber={whatsappNumber} />
        </section>

        {/* Interactive Bilona Purity Verification Checklist */}
        <section id="bilona-purity" className="lado-heritage-card p-6 sm:p-10 space-y-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
              Home Purity Checklist · Pilani Craft
            </p>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#123320]">
              How to inspect authentic A2 Bilona Ghee at home
            </h2>
            <p className="mt-2 text-sm text-[#515e52] max-w-3xl">
              Practical sensory checks rooted in traditional curd-churned clarified butter preparation—always verify approved batch details via Trace a Batch.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4">
              <strong className="block font-serif text-base text-[#123320]">1. Warm Palm Melt</strong>
              <p className="mt-1.5 leading-relaxed text-[#515e52]">Place half a teaspoon on a warm palm: pure clarified milkfat melts evenly at skin warmth cleanly without waxy residue.</p>
            </div>
            <div className="rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4">
              <strong className="block font-serif text-base text-[#123320]">2. Natural Dana Grain</strong>
              <p className="mt-1.5 leading-relaxed text-[#515e52]">Slow-cooled Bilona ghee forms fine golden granules (danedaar) at Pilani ambient temperatures.</p>
            </div>
            <div className="rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4">
              <strong className="block font-serif text-base text-[#123320]">3. Nutty Curd Aroma</strong>
              <p className="mt-1.5 leading-relaxed text-[#515e52]">Warm gently in a spoon: expect a toasted butterfat note rather than harsh boiled milk or synthetic essence.</p>
            </div>
            <div className="rounded-2xl border border-[#c9a66b]/45 bg-[#fffdf7] p-4">
              <strong className="block font-serif text-base text-[#123320]">4. Batch Verification</strong>
              <p className="mt-1.5 leading-relaxed text-[#515e52]">Check published production dates and approved records anytime on our <Link href="/trace" className="font-bold text-[#123320] underline">Traceability</Link> page.</p>
            </div>
          </div>
        </section>

        {/* Farm Journal & Agritech Knowledge Notes */}
        <section id="farm-journal" className="space-y-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
              Field Notes &amp; Research
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#102a1b]">
              Notes from the farm, the craft and the everyday.
            </h2>
          </div>
          <JournalLibrarySection locale={locale} />
        </section>

        {/* Curated Pilani Craft Manuals */}
        <section id="craft-manuals" className="space-y-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
              Published Reference Guides
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#102a1b]">
              Pilani Farm &amp; Architecture Documentation
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {KNOWLEDGE_RESOURCES.map((resource, index) => (
              <article
                key={resource.id}
                className="lado-heritage-card p-6 sm:p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--terracotta)]">
                      {resource.category}
                    </span>
                    <span className="inline-flex rounded-full bg-[#123320] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#e9c76b]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#123320] mb-3">
                    {resource.title}
                  </h3>
                  <p className="text-sm text-[var(--muted)] mb-6 leading-relaxed">
                    {resource.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-[#c9a66b]/30">
                  <span className="text-xs font-mono opacity-65 uppercase">
                    {resource.format}
                  </span>
                  <Link
                    href={resource.href}
                    className="text-xs font-bold text-[#164028] hover:text-[var(--terracotta)] hover:underline"
                  >
                    {resource.actionLabel}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Essential Search & AI-Citable Quick Answers */}
        <PilaniQuickAnswers />

        {/* Gemini 4 Hydrogen Kitchen & Farm Companion */}
        <GeminiKitchenCompanion locale={locale} />

        {/* Interactive Soil & Bilona Calculators */}
        <section id="farm-calculators" className="space-y-4">
          <FarmCalculatorsSuite locale={locale} />
        </section>

        {/* Gau Seva Transparency */}
        <section id="gau-seva" className="space-y-4">
          <GauSevaTransparencySection />
        </section>
      </div>
    </main>
  );
}
