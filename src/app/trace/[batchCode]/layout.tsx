import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Batch Traceability Lookup | Lado Organics",
  description: "Approved batch lookup record for your Lado Organics jar from Pilani, Rajasthan.",
  robots: { index: false, follow: true },
};

export default function TraceBatchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
