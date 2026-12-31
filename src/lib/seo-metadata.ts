import type { Metadata } from "next";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ladoorganics.in").replace(/\/$/, "");
const SITE_NAME = "Lado Organics";
const DEFAULT_IMAGE = "/connect-card.png?title=Lado+Organics";

function buildDynamicOgImage(title: string, subtitle?: string): string {
  const shortTitle = title.replace(/\s*\|\s*Lado Organics.*$/i, "").trim().slice(0, 68);
  const params = new URLSearchParams({ title: shortTitle || SITE_NAME });
  if (subtitle) params.set("subtitle", subtitle.replace(/\s+/g, " ").trim().slice(0, 110));
  return `/connect-card.png?${params.toString()}`;
}

/** Build consistent, page-specific search and social metadata for public routes. */
export function createPageMetadata({
  title,
  description,
  path,
  image,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  const ogImage = image || (path === "/" ? DEFAULT_IMAGE : buildDynamicOgImage(title, description));
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${title} — ${SITE_NAME}` }],
    },
    twitter: {
      card: "summary_large_image",
      site: "@ladoorganics",
      title,
      description,
      images: [ogImage],
    },
  };
}
