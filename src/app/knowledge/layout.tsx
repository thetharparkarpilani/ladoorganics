import { createPageMetadata } from "@/lib/seo-metadata";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import { GAU_SEVA_FAQS, PILANI_QUICK_ANSWERS, TRUST_PROCESS_FAQS } from "@/lib/knowledge-faqs";

export const metadata = createPageMetadata({
  title: "Farm Knowledge, Tharparkar Cattle & Bilona Craft | Lado Organics",
  description: "Explore Pilani farm guides on Bilona ghee-making, indigenous Tharparkar cattle, organic vermicompost, and zero-waste farm practices from Lado Organics.",
  path: "/knowledge",
});

export default function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const combinedFaqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [...TRUST_PROCESS_FAQS, ...GAU_SEVA_FAQS, ...PILANI_QUICK_ANSWERS].map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Home", path: "/" }, { name: "Knowledge", path: "/knowledge" }]} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(combinedFaqJsonLd).replace(/</g, "\\u003c") }}
      />
      {children}
    </>
  );
}