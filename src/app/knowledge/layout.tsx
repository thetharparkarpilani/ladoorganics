import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Farm Knowledge, Tharparkar Cattle & Bilona Craft | Lado Organics",
  description: "Explore educational guides from Lado Organics on traditional Bilona ghee-making, indigenous Tharparkar cattle, farm practices and vermicompost from Pilani, Rajasthan.",
  path: "/knowledge",
});

export default function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  return children;
}