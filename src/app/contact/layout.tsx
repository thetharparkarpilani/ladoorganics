import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Support & FAQs | Lado Organics",
  description: "Reach Lado Organics in Pilani, Rajasthan on WhatsApp or email for orders, Bhunga stays, Gau Seva, and product questions.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}