"use client";

import React, { useState, type FormEvent } from "react";
import Link from "next/link";
import type { LocaleCode } from "@/types/domain";

type CompanionGuide = {
  title: string;
  summary: string;
  steps: string[];
  tips: string[];
  pairedProductSlug: string;
  disclaimer: string;
};

type Props = {
  locale: LocaleCode;
};

const PROVISIONS = [
  { slug: "a2-bilona-ghee", label: "A2 Bilona Ghee", defaultMode: "recipe" },
  { slug: "tharparkar-dhoop", label: "Tharparkar Dhoop", defaultMode: "ritual" },
  { slug: "pure-kechua-khad", label: "Pure Kechua Khad", defaultMode: "garden" },
  { slug: "deep-work-bhunga-stay", label: "Bhunga Stay", defaultMode: "ritual" },
] as const;

const MODES = [
  { id: "recipe", label: "Kitchen & Recipe" },
  { id: "ritual", label: "Prayer / Stay Ritual" },
  { id: "garden", label: "Soil & Garden Ratio" },
  { id: "storage", label: "Storage & Care" },
] as const;

export default function GeminiKitchenCompanion({ locale }: Props) {
  const [productSlug, setProductSlug] = useState<string>("a2-bilona-ghee");
  const [mode, setMode] = useState<string>("recipe");
  const [customNote, setCustomNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [guide, setGuide] = useState<CompanionGuide | null>(null);
  const [engineInfo, setEngineInfo] = useState<{ engine: string; model: string | null } | null>(null);

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/gemini/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug,
          mode,
          locale,
          customNote: customNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (
        !res.ok ||
        !data?.guide ||
        typeof data.guide.title !== "string" ||
        !Array.isArray(data.guide.steps) ||
        !Array.isArray(data.guide.tips)
      ) {
        throw new Error(data?.error || "Unable to prepare your guide just now.");
      }
      setGuide(data.guide);
      setEngineInfo({ engine: data.engine || "curated-heritage", model: data.model || null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate guide right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="gemini-companion"
      aria-labelledby="gemini-companion-title"
      className="lado-heritage-card p-6 sm:p-10 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
            Gemini 4 Hydrogen · Pilani Kitchen &amp; Farm Companion
          </p>
          <h2 id="gemini-companion-title" className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#123320]">
            Personalize Recipes, Dhoop Rituals &amp; Garden Ratios
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#515e52]">
            Choose a Lado Organics provision and household goal below to generate a grounded step-by-step kitchen, ritual, soil, or storage guide in your selected language.
          </p>
        </div>
        <span className="rounded-full border border-[#c9a66b]/50 bg-[#123320] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#f8e296]">
          Powered by Gemini API
        </span>
      </div>

      <form onSubmit={handleGenerate} className="grid gap-4 rounded-2xl border border-[#c9a66b]/35 bg-[#fffdf7] p-5 md:grid-cols-[1fr_1fr_1.4fr_auto]">
        <label className="block text-xs font-bold text-[#123320]">
          Farm Provision
          <select
            value={productSlug}
            onChange={(e) => {
              const nextSlug = e.target.value;
              setProductSlug(nextSlug);
              const found = PROVISIONS.find((p) => p.slug === nextSlug);
              if (found) setMode(found.defaultMode);
            }}
            className="mt-1.5 w-full rounded-xl border border-[#d7ccb0] bg-white px-3 py-2.5 text-sm font-medium text-[#123320]"
          >
            {PROVISIONS.map((p) => (
              <option key={p.slug} value={p.slug}>{p.label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-bold text-[#123320]">
          Guide Focus
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#d7ccb0] bg-white px-3 py-2.5 text-sm font-medium text-[#123320]"
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-bold text-[#123320]">
          Optional Note (e.g. &ldquo;6 balcony tomato pots&rdquo; or &ldquo;winter dal tadka&rdquo;)
          <input
            type="text"
            value={customNote}
            maxLength={240}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Describe your dish, prayer corner, or pot count..."
            className="mt-1.5 w-full rounded-xl border border-[#d7ccb0] bg-white px-3 py-2.5 text-sm font-normal text-[#123320]"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="lado-emerald-btn self-end justify-center whitespace-nowrap disabled:opacity-60"
        >
          {loading ? "Preparing…" : "Generate Guide ✦"}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {guide && (
        <article className="rounded-2xl border border-[#c9a66b]/45 bg-[#123320] p-6 sm:p-8 text-[#faf4e6] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-2xl font-bold text-[#fffaf0]">{guide.title}</h3>
            <span className="rounded-full border border-[#e9c76b]/45 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#f8e296]">
              {engineInfo?.engine === "gemini" ? `Gemini (${engineInfo.model})` : "Pilani Heritage Guide"}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#faf4e6]/88">{guide.summary}</p>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-white/15 bg-white/5 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f8e296]">Steps</p>
              <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-sm text-[#faf4e6]/90">
                {guide.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f8e296]">Storage &amp; Craft Tips</p>
              <ul className="mt-2.5 list-disc space-y-2 pl-5 text-sm text-[#faf4e6]/90">
                {guide.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs">
            <p className="text-[#faf4e6]/70">{guide.disclaimer}</p>
            <Link href={`/store/${guide.pairedProductSlug}`} className="lado-gold-btn shrink-0">
              View Product ↗
            </Link>
          </div>
        </article>
      )}
    </section>
  );
}
