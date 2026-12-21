import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Knowledge Hub & Bilona Craft | Lado Organics",
  description: "Learn the 5 traditional Bilona ghee steps, Tharparkar cattle stewardship, vermicompost soil ratios, and Gau Seva transparency from Pilani.",
  alternates: { canonical: "/knowledge" },
};

export default function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  return children;
}