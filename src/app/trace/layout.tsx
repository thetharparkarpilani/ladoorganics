import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Product Batch Information & Traceability | Lado Organics",
  description: "Use the batch code on your Lado Organics product to view the batch details and records that Lado Organics has published.",
  path: "/trace",
});

export default function TraceLayout({ children }: { children: React.ReactNode }) {
  return children;
}