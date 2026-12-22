import type { Metadata } from "next";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Lado Organics | Traditional Goodness from Pilani, Rajasthan",
  description: "Discover Lado Organics, a brand inspired by Indian traditions, farm heritage and natural goodness. Explore our products and journey from Pilani, Rajasthan.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return <HomePageClient />;
}
