import React from "react";
import Link from "next/link";

const LIBRARY_RESOURCES = [
  {
    id: "bilona-process",
    category: "Traditional Dairy",
    title: "The Vedic Bilona Process",
    description: "A comprehensive guide to culturing A2 milk into curd and hand-churning it in wooden Bilonas to preserve nutritional integrity.",
    format: "PDF Guide",
    fileSize: "2.4 MB"
  },
  {
    id: "tharparkar-heritage",
    category: "Indigenous Breed",
    title: "Tharparkar Cow Heritage",
    description: "Documentation of the drought-resistant, highly resilient Tharparkar breed native to the Thar desert and their role in rural ecosystems.",
    format: "Research Summary",
    fileSize: "1.8 MB"
  },
  {
    id: "biogas-vermicompost",
    category: "Circular Economy",
    title: "Biogas to Vermicompost Manual",
    description: "Step-by-step methodology for converting anaerobic biogas slurry into nutrient-rich Kechua Khad for organic farming.",
    format: "Workshop PDF",
    fileSize: "3.1 MB"
  },
  {
    id: "mud-architecture",
    category: "Sustainable Living",
    title: "Bhunga Mud Architecture",
    description: "Architectural blueprints and thermal benefits of traditional Rajasthani mud houses utilized in our Deep Work farm stays.",
    format: "Design Whitepaper",
    fileSize: "4.5 MB"
  }
];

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
          {LIBRARY_RESOURCES.map((resource, index) => (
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
                <span className="text-xs font-mono opacity-65 uppercase">{resource.format} • {resource.fileSize}</span>
                <span className="text-xs font-bold text-[#164028]">Pilani Farm Reference</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
