import HomePageClient from "@/components/HomePageClient";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Lado Organics | A2 Bilona Ghee & Tharparkar Farm, Pilani",
  description: "Discover Lado Organics, rooted in Pilani, Rajasthan. Explore traditional A2 Bilona Ghee, indigenous Tharparkar farm heritage, farm products and our story.",
  path: "/",
});

export default function HomePage() {
  return <HomePageClient />;
}
