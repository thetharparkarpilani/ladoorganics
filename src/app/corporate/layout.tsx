import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Corporate & Event Gifting | Lado Organics",
  description: "Curated Pilani organic hampers featuring A2 Bilona Ghee and Tharparkar Dhoop with GST-invoiced bulk fulfilment.",
  alternates: { canonical: "/corporate" },
};

export default function CorporateLayout({ children }: { children: React.ReactNode }) {
  return children;
}