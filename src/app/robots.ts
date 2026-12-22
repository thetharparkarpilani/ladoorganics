import type { MetadataRoute } from "next";

const PUBLIC_ALLOW = [
  "/",
  "/store",
  "/store/",
  "/store/",
  "/knowledge",
  "/our-story",
  "/about",
  "/experience-3d",
  "/connect",
  "/connect-card.png",
  "/brand-icon",
  "/trace/",
  "/library",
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
    host: baseUrl,
  };
}
