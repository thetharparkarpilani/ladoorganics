"use client";

import Link from "next/link";
import { useLocale } from "@/context/LocaleContext";
import InteractiveLivingFarm from "@/components/InteractiveLivingFarm";
import FarmShortsSection from "@/components/FarmShortsSection";
import ShareAndReferSection from "@/components/ShareAndReferSection";
import FarmExperienceSection from "@/components/FarmExperienceSection";
import BuildYourOwnExperience from "@/components/BuildYourOwnExperience";
import FarmLife from "@/components/premium/FarmLife";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

export function FarmShorts() {
  const { locale } = useLocale();
  return <FarmShortsSection locale={locale} />;
}

export function ShareAndRefer() {
  const { locale } = useLocale();
  return <ShareAndReferSection locale={locale} />;
}

function PageBanner({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <header className="lado-banner">
      <FarmLife />
      <p className="lado-kicker">{kicker}</p>
      <h1>{title}</h1>
      <p>{body}</p>
    </header>
  );
}

export function OurFarmPage() {
  const { locale } = useLocale();
  return (
    <main className="lado-premium-page">
      <PageBanner kicker="LADO ORGANICS · PILANI" title="Our Farm" body="Tharparkar cows, bilona craft and composting at our farm in Pilani, Rajasthan." />
      <InteractiveLivingFarm locale={locale} />
      <div className="lado-center lado-page-links">
        <Link href="/our-story" className="lado-cine-btn-gold">Our story ↗</Link>
        <Link href="/experience-3d" className="lado-cine-btn-glass">Explore the farm in 3D ✦</Link>
        <Link href="/trace" className="lado-cine-btn-glass">Trace a batch ↗</Link>
      </div>
    </main>
  );
}

export function VisitPage() {
  return (
    <main className="lado-premium-page">
      <PageBanner kicker="PILANI FARM" title="Visit and Gifting" body="Plan a farm visit or stay, sponsor Gau Seva, or ask about gifting in bulk." />
      <div className="lado-page-body">
        <FarmExperienceSection whatsappNumber={whatsappNumber} />
        <BuildYourOwnExperience whatsappNumber={whatsappNumber} />
        <div className="lado-center lado-page-links">
          <Link href="/corporate" className="lado-cine-btn-gold">Corporate gifting ↗</Link>
          <Link href="/store/deep-work-bhunga-stay" className="lado-cine-btn-glass">Bhunga farm stay ↗</Link>
        </div>
      </div>
    </main>
  );
}
