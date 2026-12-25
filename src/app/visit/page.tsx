import { VisitPage } from "@/components/premium/PageSections";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Visit and Gifting | Lado Organics, Pilani",
  description: "Plan a farm visit or Bhunga stay in Pilani, support Gau Seva, or enquire about bulk and corporate gifting from Lado Organics.",
  path: "/visit",
});

export default function Page() {
  return <VisitPage />;
}
