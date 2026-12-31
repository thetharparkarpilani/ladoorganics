import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata: Metadata = createPageMetadata({
  title: "Lado Essentials Club | Lado Organics",
  description: "Join the Lado Essentials Club interest list for repeat small-batch A2 Bilona Ghee, dhoop, and Pilani farm provisions every 15, 30, 45, or 60 days.",
  path: "/essentials-club",
});

export default function EssentialsClubLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Home", path: "/" }, { name: "Essentials Club", path: "/essentials-club" }]} />
      {children}
    </>
  );
}