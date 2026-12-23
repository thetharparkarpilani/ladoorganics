import type { Metadata } from "next";

const SITE_NAME = "Lado Organics";
const DEFAULT_IMAGE = "/connect-card.png?title=Lado+Organics";

/** Build consistent, page-specific search and social metadata for public routes. */
export function createPageMetadata({
  title,
  description,
  path,
  image = DEFAULT_IMAGE,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [{ url: image, alt: `${title} — ${SITE_NAME}` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
