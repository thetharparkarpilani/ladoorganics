import React from "react";
import Link from "next/link";
import { KNOWLEDGE_RESOURCES } from "@/lib/knowledge-resources";

export default function KnowledgeLibraryPage() {
  return (
    <main className="lado-library-page min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:text-[var(--terracotta)] hover:underline">
            ← Back to Lado Organics Home
          </Link>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8b6c30]">
            Pilani Craft &amp; Farm Archive
          </span>
        </div>

        <section className="lado-heritage-hero p-6 sm:p-11 mb-10">
          <div className="relative z-10">
            <span className="lado-pilani-seal mb-4">Pilani Knowledge Archive · Rajasthan</span>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#fffaf0] mb-4">Lado Knowledge Library</h1>
            <p className="text-sm sm:text-base text-[#faf4e6]/85 max-w-3xl leading-relaxed">
              Explore verified craft notes, research summaries, and architectural documentation detailing our zero-waste circular farm ecosystem in Pilani, Rajasthan.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/experience-3d" className="lado-gold-btn">Explore 3D Farm ↗</Link>
              <Link href="/store" className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]">Browse Store</Link>
            </div>
          </div>
        </section>

        <div className="lado-library-grid grid md:grid-cols-2 gap-6">
          {KNOWLEDGE_RESOURCES.map((resource, index) => (
            <article
              key={resource.id}
              className="lado-library-card lado-heritage-card p-6 sm:p-8 flex flex-col justify-between"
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
                <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#123320] mb-3">{resource.title}</h2>
                <p className="text-sm text-[var(--muted)] mb-6 leading-relaxed">{resource.description}</p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[#c9a66b]/30">
                <span className="text-xs font-mono opacity-65 uppercase">{resource.format}</span>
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
      </div>
    </main>
  );
}
