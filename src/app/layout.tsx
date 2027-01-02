import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "./lado-cinematic-home.css";
import "./lado-release.css";
import "./lado-major-upgrade.css";
import "./lado-design-system.css";
import "./lado-heritage-theme.css";
import "./lado-sitewide-cinematic.css";
import { CartProvider } from "@/context/CartContext";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import PWARegistration from "@/components/PWARegistration";
import ConciergeWidget from "@/components/ConciergeWidget";
import SiteAnnouncement from "@/components/SiteAnnouncement";
import GlobalSiteChrome, { GlobalSiteFooter } from "@/components/GlobalSiteChrome";
import ReferralTracker from "@/components/ReferralTracker";
import LadoMotionProvider from "@/components/LadoMotionProvider";
import CommandPalette from "@/components/CommandPalette";
import { LocaleProvider } from "@/context/LocaleContext";
import { GoogleCustomerReviewsBadge } from "@/components/GoogleCustomerReviews";
import EnquiryTracker from "@/components/EnquiryTracker";
import SitewideFarmAtmosphere from "@/components/SitewideFarmAtmosphere";
import MobileQuickDock from "@/components/MobileQuickDock";

const dmSans = localFont({
  src: "./fonts/dm-sans-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  variable: "--font-sans",
});

const playfairDisplay = localFont({
  src: "./fonts/playfair-display-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  variable: "--font-serif",
});

const notoSerifDevanagari = localFont({
  src: [
    { path: "./fonts/noto-serif-devanagari-devanagari.woff2", weight: "400 700", style: "normal" },
    { path: "./fonts/noto-serif-devanagari-latin.woff2", weight: "400 700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-devanagari",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ladoorganics.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  verification: {
    google: [
      "1oMUBOsOze3ol6eeLYmQOn1oB-t43xaYGi1UZpTn68g",
      "f5aGLH1Dogv0DAoTlKBJFueS8dsw1J5rOq7i16MVT3w",
    ],
  },
  other: {
    "business-profile-verification":
      "TKhy7v8ALdBuw1iATTTi6hq_CmDh2mHbyNoC0Y0ubFs",
  },
  title: "Lado Organics | Traditional Goodness from Pilani, Rajasthan",
  description: "Discover Lado Organics, a brand inspired by Indian traditions, farm heritage and natural goodness. Explore our products and journey from Pilani, Rajasthan.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { url: "/brand-icon?size=16", sizes: "16x16", type: "image/png" },
      { url: "/brand-icon?size=32", sizes: "32x32", type: "image/png" },
    ],
    shortcut: [{ url: "/brand-icon?size=32", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/brand-icon?size=180", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "Lado Organics",
    title: "Lado Organics | Traditional Goodness from Pilani, Rajasthan",
    description: "Discover Lado Organics, a brand inspired by Indian traditions, farm heritage and natural goodness. Explore our products and journey from Pilani, Rajasthan.",
    url: siteUrl,
    images: [{ url: "/connect-card.png?title=Lado+Organics", width: 1200, height: 630, alt: "Lado Organics Connect Card — Lado Love Pure" }],
  },
  twitter: { card: "summary_large_image", title: "Lado Organics | Traditional Goodness from Pilani, Rajasthan", description: "Discover Lado Organics, a brand inspired by Indian traditions, farm heritage and natural goodness. Explore our products and journey from Pilani, Rajasthan.", images: ["/connect-card.png?title=Lado+Organics"] },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Lado Organics" },
};

export const viewport: Viewport = { themeColor: "#244b35", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
  const gtmContainerId = process.env.NEXT_PUBLIC_GTM_ID || process.env.GTM_CONTAINER_ID || process.env.GA_MEASUREMENT_ID || "";
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`scroll-smooth ${dmSans.variable} ${playfairDisplay.variable} ${notoSerifDevanagari.variable}`}
    >
      <body className="antialiased min-h-screen font-sans">
        <SitewideFarmAtmosphere />
        <GoogleCustomerReviewsBadge />
        <EnquiryTracker />
        <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "Lado Organics",
            url: siteUrl,
            "@id": `${siteUrl}/#organization`,
            logo: {
              "@type": "ImageObject",
              url: new URL("/images/lado-organics/logo-schema.png", siteUrl).toString(),
              width: 1536,
              height: 1024,
            },
            description: "Lado Organics crafts traditional A2 Bilona Ghee from indigenous Tharparkar cow milk, zero-charcoal Tharparkar Dhoop, biogas-slurry Pure Kechua Khad, and earthen Bhunga stays in Pilani, Rajasthan, India.",
            email: "contact@ladoorganics.in",
            telephone: "+91-96361-00337",
            areaServed: "IN",
            identifier: {
              "@type": "PropertyValue",
              propertyID: "MSME UDYAM",
              value: "UDYAM-RJ-21-0104324",
            },
            knowsAbout: [
              "A2 Bilona Ghee",
              "Indigenous Tharparkar Cattle",
              "Zero-Charcoal Cow Dung Dhoop",
              "Organic Vermicompost",
              "Bhunga Mud Architecture",
            ],
            contactPoint: {
              "@type": "ContactPoint",
              email: "contact@ladoorganics.in",
              telephone: "+91-96361-00337",
              contactType: "customer support",
              availableLanguage: ["English", "Hindi"],
            },
            address: {
              "@type": "PostalAddress",
              streetAddress: "Near Ganesh Mandir",
              addressLocality: "Pilani",
              addressRegion: "Rajasthan",
              postalCode: "333031",
              addressCountry: "IN"
            },
            sameAs: [
              "https://www.instagram.com/ladoorganics/",
              "https://www.facebook.com/ladoorganics",
              "https://www.youtube.com/@ladoorganics",
              "https://www.pinterest.com/ladoorganics/",
              "https://www.threads.com/@ladoorganics",
              "https://x.com/ladoorganics"
            ]
          }).replace(/</g, "\\u003c"),
        }}
      />
      <PWARegistration />
        <LadoMotionProvider>
          <LocaleProvider>
            <ReferralTracker />
            <AnalyticsProvider gtmContainerId={gtmContainerId}>
              <CartProvider>
                <SiteAnnouncement />
                <GlobalSiteChrome />
                <div id="main-content" className="min-h-screen" tabIndex={-1}>{children}</div>
                <GlobalSiteFooter />
                <MobileQuickDock />
                <CommandPalette whatsappNumber={whatsappNumber} />
                <ConciergeWidget whatsappNumber={whatsappNumber} />
              </CartProvider>
            </AnalyticsProvider>
          </LocaleProvider>
        </LadoMotionProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
