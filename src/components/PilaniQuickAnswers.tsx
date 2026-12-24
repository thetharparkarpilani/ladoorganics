import Link from "next/link";

const QUICK_ANSWERS = [
  {
    q: "How is Lado Organics A2 Bilona Ghee prepared in Pilani?",
    a: "Fresh indigenous Tharparkar cow milk is gently boiled, set into whole curd, hand-churned with a traditional wooden Bilona to separate cultured makkhan (butter), and slow-simmered over low flame into aromatic golden ghee without industrial centrifugal shortcuts. Check your jar's batch code on /trace when published.",
    href: "/store/a2-bilona-ghee",
    cta: "Shop A2 Bilona Ghee",
    secondaryHref: "/trace",
    secondaryCta: "Verify Batch QR",
  },
  {
    q: "What makes Tharparkar Dhoop distinct from synthetic incense?",
    a: "Tharparkar Dhoop connects Lado's zero-waste Pilani gaushala with daily puja and calm indoor spaces, crafted around indigenous cow dung and natural farm traditions. Burn only in a heat-resistant holder on a stable surface with good ventilation, and follow the printed pack label.",
    href: "/store/tharparkar-dhoop",
    cta: "Shop Tharparkar Dhoop",
    secondaryHref: "/trace",
    secondaryCta: "Verify Batch QR",
  },
  {
    q: "How does Pure Kechua Khad support soil and home gardens?",
    a: "Kechua Khad is organic vermicompost processed with earthworms from farm biomass and biogas slurry inside Lado's circular Pilani ecosystem. Follow the packaging guidance and adjust application quantities to your specific plant, pot size, and soil type.",
    href: "/store/pure-kechua-khad",
    cta: "Shop Pure Kechua Khad",
    secondaryHref: "/trace",
    secondaryCta: "Verify Batch QR",
  },
  {
    q: "What is included in a Deep Work Bhunga stay at Pilani?",
    a: "A Bhunga is a circular mud-and-lime cottage inspired by desert architecture that stays naturally cool by day and quiet under Rajasthan stars. Listed base rate is ₹4,000 per night; meals, dates, and custom farm workshops are confirmed directly by the host team.",
    href: "/experiences",
    cta: "Plan a Farm Stay",
    secondaryHref: "/contact",
    secondaryCta: "Ask Host Team",
  },
];

export default function PilaniQuickAnswers() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: QUICK_ANSWERS.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <section
      id="quick-answers"
      className="rounded-3xl border border-[#d4ad55]/45 bg-[#fffaf0]/95 p-6 shadow-sm sm:p-10"
      aria-labelledby="quick-answers-title"
    >
      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
        Quick Reference · Search &amp; AI Guide
      </p>
      <h2
        id="quick-answers-title"
        className="mt-2 font-serif text-3xl font-bold text-[#102a1b]"
      >
        Essential Pilani Craft Answers
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-[#515e52]">
        Concise, verified answers about our products, batch lookup, and farm experiences.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {QUICK_ANSWERS.map((item) => (
          <article
            key={item.q}
            className="flex flex-col rounded-2xl border border-[#d4ad55]/30 bg-gradient-to-br from-[#fffdf7] to-[#f3e9d2]/70 p-5"
          >
            <h3 className="font-serif text-lg font-bold text-[#0f3621]">{item.q}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[#3f4d40]">{item.a}</p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold">
              <Link href={item.href} className="text-[#14462b] underline-offset-4 hover:underline">
                {item.cta} ↗
              </Link>
              <Link href={item.secondaryHref} className="text-[#8a5e19] underline-offset-4 hover:underline">
                {item.secondaryCta} ↗
              </Link>
            </div>
          </article>
        ))}
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }}
      />
    </section>
  );
}
