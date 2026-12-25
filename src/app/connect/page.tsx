import type { Metadata } from "next";
import Link from "next/link";
import { ShareAndRefer } from "@/components/premium/PageSections";
import LadoConnectCard from "@/components/LadoConnectCard";
import { buildConnectCardImageUrl } from "@/lib/connect-card";

const cardImage = buildConnectCardImageUrl({
  title: "Lado Organics Connect Card",
  subtitle: "Lado Love Pure · Pilani, Jhunjhunu, Rajasthan · A2 Bilona Ghee, Tharparkar Dhoop, 3D Farm Tour & Batch QR",
  tag: "LADO ORGANICS CONNECT CARD",
  path: "/connect",
});

export const metadata: Metadata = {
  title: "Lado Organics Connect Card | Lado Love Pure",
  description:
    "Share the official Lado Organics Connect Card through WhatsApp and other apps. Recipients can contact our team, find the Pilani farm, explore the interactive 3D tour, discover products and follow our official channels.",
  alternates: { canonical: "/connect" },
  openGraph: {
    type: "website",
    title: "Lado Organics Connect Card | Pilani, Rajasthan",
    description:
      "Share one link to reach Lado Organics: WhatsApp contact, Pilani farm directions, interactive 3D farm tour, products and official social channels.",
    url: "https://ladoorganics.in/connect",
    images: [{ url: cardImage, width: 1200, height: 630, alt: "Lado Organics Connect Card" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lado Organics Connect Card | Pilani, Rajasthan",
    description:
      "Share Lado Organics with someone. Open the card for WhatsApp contact, farm directions, the 3D tour and more.",
    images: [cardImage],
  },
};

export default function ConnectCardPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06150e] px-4 py-7 text-[#f8f1df] sm:px-6 sm:py-10 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-12%,rgba(188,145,67,.16),transparent_42%),radial-gradient(ellipse_at_100%_85%,rgba(24,91,55,.2),transparent_36%)]" />
      <div className="relative mx-auto max-w-6xl">
        <nav className="mb-9 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-[10px] font-semibold uppercase tracking-[.22em] text-[#e4d4ae]/70 transition hover:text-[#e8cc87]">
            ← Lado Organics
          </Link>
          <span className="text-[9px] font-bold uppercase tracking-[.24em] text-[#d9bd78]">The official digital connection</span>
        </nav>
        <header className="mb-7 max-w-2xl sm:mb-9">
          <p className="text-[9px] font-bold uppercase tracking-[.32em] text-[#d9bd78]">Welcome to our world</p>
          <h1 className="mt-3 font-serif text-3xl leading-tight tracking-[-.035em] text-[#fff8e9] sm:text-4xl">Share Lado in one tap.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#e8e0d0]/65">Send this card to a friend. They can message our team, find our Pilani farm, explore the 3D tour and discover everything Lado in one place.</p>
        </header>
        <LadoConnectCard />
        <div id="share-and-refer"><ShareAndRefer /></div>
        <p className="mt-7 text-center text-[9px] uppercase tracking-[.22em] text-[#e8e0d0]/35">Lado Love Pure · Proudly rooted in Pilani, Rajasthan</p>
      </div>
    </main>
  );
}
