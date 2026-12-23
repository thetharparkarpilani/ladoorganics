import { createPageMetadata } from "@/lib/seo-metadata";

export const metadata = createPageMetadata({
  title: "Corporate Gifting & Bulk Enquiries | Lado Organics",
  description: "Explore corporate gifting and bulk enquiry options from Lado Organics in Pilani, Rajasthan. Contact the team for current products, quantities and fulfilment details.",
  path: "/corporate",
});

export default function CorporateLayout({ children }: { children: React.ReactNode }) {
  return children;
}