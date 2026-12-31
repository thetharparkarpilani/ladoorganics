import type { Metadata } from "next";
import Link from "next/link";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import ShareButton from "@/components/ShareButton";
import FarmShortsSection from "@/components/FarmShortsSection";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = {
  title: "Our Story — Tharparkar Farm Heritage in Pilani | Lado Organics",
  description: "Meet Lado Organics in Pilani, Rajasthan: indigenous Tharparkar cattle care, traditional wooden Bilona ghee craft, and transparent batch records.",
  alternates: { canonical: "/our-story" },
  openGraph: {
    title: "Our Story | Lado Organics",
    description: "A living farm story from Pilani, Rajasthan. Lado Love Pure.",
    type: "website",
    url: "https://ladoorganics.in/our-story",
    images: [{ url: "/connect-card.png?title=Our+Story+%7C+Lado+Organics&path=/our-story", width: 1200, height: 630, alt: "Lado Organics Story Connect Card" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Our Story | Lado Organics",
    description: "A living farm story from Pilani, Rajasthan. Lado Love Pure.",
    images: ["/connect-card.png?title=Our+Story+%7C+Lado+Organics&path=/our-story"],
  },
};

const principles = [
  {
    number: "01",
    title: "Rooted in Pilani",
    description: "Lado Organics is based in Pilani, Rajasthan. The place and its traditions are part of the way we introduce our brand and the products in our collection.",
  },
  {
    number: "02",
    title: "Traditional product stories",
    description: "Our collection brings together categories such as Tharparkar cow milk, Bilona ghee, dhoop, vermicompost and kesar. Each product has its own purpose, details and availability.",
  },
  {
    number: "03",
    title: "Clarity over claims",
    description: "We aim to show product information that can be checked. Batch traceability is displayed only when an approved production record exists; pending details are not presented as completed facts.",
  },
];

export default function OurStoryPage() {
  return (
    <main className="lado-story-page min-h-screen px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <BreadcrumbJsonLd items={[{ name: "Home", path: "/" }, { name: "Our Story", path: "/our-story" }]} />
      <section className="mx-auto max-w-5xl">
        <div className="lado-heritage-hero px-6 py-12 sm:px-12 sm:py-16">
          <div className="relative z-10">
            <span className="lado-pilani-seal">Lado Organics · Pilani, Rajasthan · 28.3670° N</span>
            <h1 className="mt-6 max-w-4xl font-serif text-4xl font-bold leading-tight text-[#fffaf0] sm:text-6xl">
              A living farm story, <em className="text-[#e9c76b] not-italic font-serif">shared with care.</em>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[#faf4e6]/85 sm:text-lg">
              Lado Organics brings a thoughtful collection of farm and traditional products together under one name. Our guiding idea is simple: stay connected to our Pilani roots, explain products clearly, and let verified information speak for itself.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/store" className="lado-gold-btn">Explore the collection</Link>
              <Link href="/experience-3d" className="inline-flex items-center rounded-full border border-[#e9c76b]/55 bg-white/5 px-6 py-3 text-sm font-bold text-[#f8e296] transition hover:bg-white/15">Explore 3D Farm ↗</Link>
              <Link href="/trace" className="inline-flex items-center rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-[#faf4e6] transition hover:border-[#e9c76b]">Explore batch traceability</Link>
              <ShareButton
                title="Our Story — Lado Organics, Pilani"
                text="Read the living farm story of Lado Organics in Pilani, Rajasthan:"
                path="/our-story"
                label="Share Story"
                variant="dark"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl py-14 sm:py-20">
        <div className="lado-heritage-card p-7 sm:p-11">
          <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-14">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--terracotta)]">The Lado approach</p>
              <h2 className="mt-4 font-serif text-3xl font-bold leading-tight text-[#123320] sm:text-4xl">Tradition deserves thoughtful details.</h2>
            </div>
            <div className="space-y-5 text-sm leading-8 text-[var(--muted)] sm:text-base">
              <p>
                A product is more than its name on a shelf. People should be able to understand what it is, how it is presented, how to use or store it, and which details are supported by the product record.
              </p>
              <p>
                That is why the Lado Organics experience connects the store catalogue with product pages and a batch lookup. When an approved batch record is available, the trace page can show the information recorded for that batch. Dispatch and delivery remain tied to the actual order and shipment.
              </p>
              <p>
                We do not use this story page to imply certifications, laboratory results, health benefits or production claims that have not been verified and published for the relevant product or batch.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl pb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--terracotta)]">What guides us</p>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {principles.map((principle) => (
            <article key={principle.number} className="lado-heritage-card p-6 sm:p-7">
              <span className="inline-flex rounded-full border border-[#c9a66b]/45 bg-[#123320] px-3 py-1 font-mono text-xs font-bold tracking-widest text-[#e9c76b]">{principle.number}</span>
              <h2 className="mt-5 font-serif text-2xl font-bold text-[#123320]">{principle.title}</h2>
              <p className="mt-4 text-sm leading-7 text-[var(--muted)]">{principle.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl py-12 sm:py-16">
        <div className="lado-heritage-hero px-6 py-10 sm:px-10 sm:py-14">
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#e9c76b]">Lado Love Pure · Pilani</p>
            <h2 className="mt-4 max-w-2xl font-serif text-3xl font-bold text-[#fffaf0] sm:text-4xl">Explore the products. Check the details. Stay connected.</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#faf4e6]/85">
              Browse the live catalogue for current listings, walk our 3D Pilani farm, use batch lookup with your pack code, or contact the team when you need help confirming product or delivery details.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/store" className="lado-gold-btn">Visit the store</Link>
              <Link href="/experience-3d" className="inline-flex items-center rounded-full border border-[#e9c76b]/55 bg-white/5 px-6 py-3 text-sm font-bold text-[#f8e296] transition hover:bg-white/15">Explore 3D Farm ↗</Link>
              <Link href="/contact" className="inline-flex items-center rounded-full border border-white/35 px-6 py-3 text-sm font-bold text-[#faf4e6] transition hover:border-[#e9c76b]">Contact Lado Organics</Link>
              <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-full border border-white/35 px-6 py-3 text-sm font-bold text-[#faf4e6] transition hover:border-[#e9c76b]">📍 Pilani Farm Location (Maps) ↗</a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl pb-12">
        <FarmShortsSection locale="en" />
      </div>
    </main>
  );
}
