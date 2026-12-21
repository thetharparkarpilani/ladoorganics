import type { Metadata } from "next";
import Link from "next/link";
import LadoConnectCard from "@/components/LadoConnectCard";
import { buildConnectCardImageUrl } from "@/lib/connect-card";

const cardImage = buildConnectCardImageUrl({
  title: "Lado Organics Connect Card",
  subtitle: "Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour, Batch QR & Support",
  tag: "LADO ORGANICS CONNECT CARD",
  path: "/connect",
});

export const metadata: Metadata = {
  title: "Lado Organics Connect Card | Lado Love Pure",
  description:
    "Save or share the official Lado Organics Connect Card — direct links to our Pilani organic store, interactive 3D farm tour, batch QR lookup, and WhatsApp support.",
  alternates: { canonical: "/connect" },
  openGraph: {
    type: "website",
    title: "Lado Organics Connect Card | Pilani, Rajasthan",
    description:
      "Connect with Lado Organics — A2 Bilona Ghee, Tharparkar Dhoop, 3D Farm Tour & Batch Traceability.",
    url: "https://ladoorganics.in/connect",
    images: [{ url: cardImage, width: 1200, height: 630, alt: "Lado Organics Connect Card" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lado Organics Connect Card | Pilani, Rajasthan",
    description:
      "Lado Love Pure — Save or share our official Pilani farm Connect Card with photo preview.",
    images: [cardImage],
  },
};

export default function ConnectCardPage() {
  return (
    <main className="min-h-screen px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:text-[var(--terracotta)] hover:underline"
          >
            &larr; Back to Home
          </Link>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8b6c30]">
            OFFICIAL CONNECT CARD · PILANI
          </span>
        </div>

        <header className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#123320]">Lado Organics Connect Card</h1>
          <p className="text-sm text-[#515e52]">Save our Pilani farm contact, explore our store &amp; 3D tour, or share our photo card.</p>
        </header>

        <LadoConnectCard />
      </div>
    </main>
  );
}
