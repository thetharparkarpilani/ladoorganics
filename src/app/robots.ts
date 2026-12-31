import type { MetadataRoute } from "next";

const PUBLIC_ALLOW = [
  "/",
  "/store",
  "/store/",
  "/blog",
  "/blog/",
  "/experiences",
  "/knowledge",
  "/our-story",
  "/experience-3d",
  "/connect",
  "/connect-card.png",
  "/brand-icon",
  "/trace",
  "/trace/",
  "/contact",
  "/corporate",
  "/essentials-club",
  "/policies",
  "/llms.txt",
];

const PRIVATE_DISALLOW = [
  "/admin",
  "/admin/",
  "/api",
  "/api/",
  "/auth",
  "/auth/",
  "/docs",
  "/docs/",
  "/community",
  "/community/",
  "/dashboard",
  "/dashboard/",
  "/checkout",
  "/login",
  "/search",
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://ladoorganics.in").replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
