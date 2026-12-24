---
name: lado-seo-geo-growth
description: Use when auditing or improving Lado Organics metadata, canonicals, sitemap, Schema.org JSON-LD, AI search citability, Knowledge guides, or Core Web Vitals.
---

# Lado Organics SEO, GEO & Content Discovery

Distilled for Lado Organics (`https://ladoorganics.in`) from `claude-seo`, `geo-seo-claude`, `open-seo`, `seo-skills`, `seomachine`, `HEAD`, `next-seo`, `next-sitemap`, and `unlighthouse`.

## Key Project Surfaces
- App metadata, sitemap & robots: `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `next.config.ts` (`X-Robots-Tag: noindex, nofollow` on `preview`)
- Product & Knowledge pages: `src/app/store/[slug]/page.tsx`, `src/app/products/[slug]/page.tsx`, `src/app/knowledge/page.tsx`, `src/app/our-story/page.tsx`
- Editorial & trace endpoints: `src/app/trace/[batchCode]/page.tsx`, `src/app/connect/page.tsx`

## Core Patterns
1. **Production vs Preview Indexing:** Keep `https://ladoorganics.in` canonical everywhere in metadata and JSON-LD, and preserve `X-Robots-Tag: noindex, nofollow` when `VERCEL_ENV === "preview"` (`ladoorganics.vercel.app`) so staging never competes with production.
2. **Truthful Structured Data (`next-seo` / `claude-seo`):** Emit `Product`, `Organization`, `LocalBusiness`, and `BreadcrumbList` JSON-LD strictly from verified database/catalog fields (`nameEn`, `descriptionEn`, verified price/availability). Never invent aggregate star ratings or reviews.
3. **GEO & AI Citability (`geo-seo-claude` / `open-seo`):** Keep Pilani sourcing facts (Tharparkar indigenous herd, Bilona hand-churned A2 ghee, natural cow-dung dhoop, vermicompost, Bhunga mud architecture) structured in clear factual Q&A/spec blocks for AI Overviews, Perplexity, and LLM crawlers.
4. **Long-Form Craft Guides (`seomachine`):** Structure `/knowledge` articles around genuine search intent (storage, A2 bilona smoke point, seasonal usage, vermicompost ratios, Pilani farm heritage) with internal links straight to `/store/[slug]` and `/trace`.
5. **Minimal Head & CWV (`HEAD` / `unlighthouse`):** Audit LCP image `priority`, Google Font loading, unused client scripts, and ensure CSP in `next.config.ts` does not block required first-party/analytics assets on `ladoorganics.in`.

## Verification Checklist
- Run `npm run test:full-roadmap` and `npm run test:roadmap` (verifies PDP SEO & sitemap contracts).
- Inspect `<title>`, canonical URL, `<meta name="description">`, and `robots` headers on live routes.
