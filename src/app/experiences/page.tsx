import type { Metadata } from "next";
import Link from "next/link";
import FarmExperienceSection from "@/components/FarmExperienceSection";
import BuildYourOwnExperience from "@/components/BuildYourOwnExperience";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = {
  title: "Pilani Farm Experiences & Bhunga Stays | Lado Organics",
  description:
    "Explore Deep Work Bhunga stays, Tharparkar farm visits, Bilona rituals, and custom Pilani itineraries at Lado Organics.",
  alternates: { canonical: "/experiences" },
  openGraph: {
    title: "Pilani Farm Experiences & Bhunga Stays | Lado Organics",
    description:
      "Explore Deep Work Bhunga stays, Tharparkar farm visits, Bilona rituals, and custom Pilani itineraries at Lado Organics.",
    url: "https://ladoorganics.in/experiences",
    type: "website",
    images: [{ url: "/connect-card.png?title=Lado+Organics", width: 1200, height: 630, alt: "Pilani Farm Experiences" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pilani Farm Experiences & Bhunga Stays | Lado Organics",
    description:
      "Explore Deep Work Bhunga stays, Tharparkar farm visits, Bilona rituals, and custom Pilani itineraries at Lado Organics.",
    images: ["/connect-card.png?title=Lado+Organics"],
  },
};

export default function ExperiencesPage() {
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

  return (
    <main className="lado-experiences-page min-h-screen px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <BreadcrumbJsonLd items={[{ name: "Home", path: "/" }, { name: "Experiences & Stays", path: "/experiences" }]} />
      <section className="mx-auto max-w-6xl">
        <div className="lado-heritage-hero px-6 py-12 sm:px-12 sm:py-16">
          <div className="relative z-10">
            <span className="lado-pilani-seal">Pilani, Rajasthan · 28.3670° N</span>
            <h1 className="mt-6 max-w-4xl font-serif text-4xl font-bold leading-tight text-[#fffaf0] sm:text-6xl">
              Live the Tharparkar farm, <em className="not-italic text-[#e9c76b]">slowly.</em>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-[#faf4e6]/88 sm:text-lg">
              Plan a Deep Work Bhunga mud-house stay, witness morning Bilona churning, or build a custom family visit in Pilani.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/store" className="lado-gold-btn">Shop the collection</Link>
              <Link href="/experience-3d" className="inline-flex items-center rounded-full border border-[#e9c76b]/55 bg-white/10 px-6 py-3 text-sm font-bold text-[#f8e296] transition hover:bg-white/20">
                Explore 3D Farm ↗
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-6xl space-y-8">
        <FarmExperienceSection whatsappNumber={whatsappNumber} />
        <BuildYourOwnExperience whatsappNumber={whatsappNumber} />
      </section>
    </main>
  );
}
