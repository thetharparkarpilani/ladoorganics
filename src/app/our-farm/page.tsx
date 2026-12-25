import { OurFarmPage } from "@/components/premium/PageSections";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Our Farm | Lado Organics, Pilani",
  description: "Meet the Tharparkar farm behind Lado Organics in Pilani, Rajasthan: the herd, wooden bilona craft and vermicompost.",
  path: "/our-farm",
});

export default function Page() {
  return <OurFarmPage />;
}
