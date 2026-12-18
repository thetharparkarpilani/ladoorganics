import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Batch QR Traceability | Lado Organics",
  description: "Verify production dates, Pilani farm origin, and published purity records using the batch code on your Lado Organics jar.",
};

export default function TraceLayout({ children }: { children: React.ReactNode }) {
  return children;
}