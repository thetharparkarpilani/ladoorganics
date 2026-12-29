import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Member Community | Lado Organics",
  description: "Members-only Pilani farm community circle for Lado Organics households.",
  robots: { index: false, follow: false },
};

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
