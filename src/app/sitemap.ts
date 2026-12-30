import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const configuredBase = process.env.NEXT_PUBLIC_SITE_URL || "https://ladoorganics.in";
  const baseUrl = configuredBase.replace(/\/$/, "");

  // Only public, customer-facing routes belong in search indexes.
  // Admin, auth, checkout and customer-specific dashboard routes are excluded.
  const publicRoutes: Array<[string, MetadataRoute.Sitemap[number]["changeFrequency"], number]> = [
    ["/", "weekly", 1],
    ["/store", "daily", 0.95],
    ["/experience-3d", "monthly", 0.85],
    ["/experiences", "monthly", 0.8],
    ["/blog", "weekly", 0.8],
    ["/knowledge", "weekly", 0.8],
    ["/our-story", "monthly", 0.8],
    ["/connect", "monthly", 0.85],
    ["/contact", "monthly", 0.65],
    ["/trace", "monthly", 0.55],
    ["/corporate", "monthly", 0.7],
    ["/essentials-club", "monthly", 0.65],
    ["/policies", "monthly", 0.45],
    ["/policies/privacy", "yearly", 0.3],
    ["/policies/shipping", "monthly", 0.35],
    ["/policies/refunds", "monthly", 0.35],
    ["/policies/terms", "yearly", 0.3],
  ];

  const entries: MetadataRoute.Sitemap = publicRoutes.map(([path, changeFrequency, priority]) => ({
    url: `${baseUrl}${path}`,
    changeFrequency,
    priority,
  }));

  const toValidDate = (value: unknown): Date | undefined => {
    if (!value) return undefined;
    const d = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(d.getTime()) ? undefined : d;
  };

  // Include every active product page and published blog post without making a database outage break sitemap generation.
  try {
    const result = await db.query(
      "SELECT slug, created_at AS updated_at FROM products WHERE is_active = TRUE AND slug IS NOT NULL ORDER BY slug ASC LIMIT 500"
    );
    for (const row of result.rows) {
      const slug = typeof row.slug === "string" ? row.slug.trim() : "";
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      const lastModified = toValidDate(row.updated_at);
      entries.push({
        url: `${baseUrl}/store/${slug}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch (error) {
    console.warn("Sitemap product discovery unavailable; serving public route index only.", error);
  }

  try {
    const posts = await db.query(
      "SELECT slug, updated_at FROM public.blog_posts WHERE status = 'published' AND slug IS NOT NULL ORDER BY published_at DESC NULLS LAST LIMIT 500"
    );
    for (const row of posts.rows) {
      const slug = typeof row.slug === "string" ? row.slug.trim() : "";
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      const lastModified = toValidDate(row.updated_at);
      entries.push({
        url: `${baseUrl}/blog/${slug}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "monthly",
        priority: 0.75,
      });
    }
  } catch (error) {
    console.warn("Sitemap blog discovery unavailable; skipping blog post entries.", error);
  }

  return entries;
}
