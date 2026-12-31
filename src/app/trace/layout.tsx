import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Product Batch Information & Traceability | Lado Organics",
  description: "Use the batch code on your Lado Organics product to view approved batch details and records published from Pilani, Rajasthan.",
  path: "/trace",
});

export default function TraceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
