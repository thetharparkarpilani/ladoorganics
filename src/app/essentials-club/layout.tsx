import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Lado Essentials Club | Lado Organics",
  description: "Request scheduled small-batch A2 Bilona Ghee and Pilani farm provisions every 15, 30, 45, or 60 days.",
  path: "/essentials-club",
});

export default function EssentialsClubLayout({ children }: { children: React.ReactNode }) {
  return children;
}