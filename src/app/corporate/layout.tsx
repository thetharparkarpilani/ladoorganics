import { createPageMetadata } from "@/lib/seo-metadata";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const metadata = createPageMetadata({
  title: "Corporate Gifting & Bulk Enquiries | Lado Organics",
  description: "Corporate gifting and bulk enquiry options from Lado Organics in Pilani, Rajasthan. Contact our team for current hampers, quantities, and GST billing.",
  path: "/corporate",
});

export default function CorporateLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Home", path: "/" }, { name: "Corporate Gifting", path: "/corporate" }]} />
      {children}
    </>
  );
}