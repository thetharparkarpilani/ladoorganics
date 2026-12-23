import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Contact Lado Organics | Pilani, Rajasthan",
  description: "Contact Lado Organics in Pilani, Rajasthan for product questions, orders, farm enquiries and customer support through the official contact channels.",
  path: "/contact",
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}