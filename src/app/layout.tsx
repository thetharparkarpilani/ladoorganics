import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./lado-release.css";
import "./lado-major-upgrade.css";
import "./lado-design-system.css";
import "./lado-home-v2.css";
import "./lado-heritage-theme.css";
import { CartProvider } from "@/context/CartContext";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import PWARegistration from "@/components/PWARegistration";
import ConciergeWidget from "@/components/ConciergeWidget";
import SiteAnnouncement from "@/components/SiteAnnouncement";
import GlobalSiteChrome, { GlobalSiteFooter } from "@/components/GlobalSiteChrome";
import ReferralTracker from "@/components/ReferralTracker";
import { LocaleProvider } from "@/context/LocaleContext";
import { getServerLocale } from "@/lib/server-locale";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ladoorganics.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Lado Organics | Lado Love Pure",
  description: "Discover thoughtfully presented farm products and the living farm story of Lado Organics, rooted in Pilani, Rajasthan.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/app-icon-192.png?v=4", sizes: "192x192", type: "image/png" },
      { url: "/app-icon-512.png?v=4", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg?v=4", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/app-icon-192.png?v=4", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "Lado Organics",
    title: "Lado Organics | Lado Love Pure",
    description: "Discover thoughtfully presented farm products and the living farm story of Lado Organics, rooted in Pilani, Rajasthan.",
    url: siteUrl,
    images: [{ url: "/images/lado-organics/Ladologo.png", alt: "Lado Organics — Lado Love Pure" }],
  },
  twitter: { card: "summary_large_image", title: "Lado Organics | Lado Love Pure", description: "Traditional farm products and a living farm story from Rajasthan.", images: ["/images/lado-organics/Ladologo.png"] },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Lado Organics" },
};

export const viewport: Viewport = { themeColor: "#244b35", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getServerLocale();
  const documentLanguage = locale === "ma" ? "mwr" : locale;
  return (
    <html lang={documentLanguage} className="scroll-smooth">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased min-h-screen">
        <PWARegistration />
        <LocaleProvider>
          <ReferralTracker />
          <AnalyticsProvider>
            <CartProvider>
              <SiteAnnouncement />
              <GlobalSiteChrome />
              <div id="main-content" className="min-h-screen" tabIndex={-1}>{children}</div>
              <GlobalSiteFooter />
              <ConciergeWidget whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""} />
            </CartProvider>
          </AnalyticsProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
