---
name: seo-accessibility-performance
description: Improve Lado Organics discoverability, accessible interaction, responsive performance and PWA reliability.
---

# SEO, Accessibility, Performance and PWA

## Workflow
1. Inspect current metadata, canonical URLs, robots/sitemap, structured data, route hierarchy, image delivery and PWA setup.
2. Use unique, accurate page titles and descriptions; ensure canonical URLs match the intended production domain.
3. Add structured data only when it accurately represents visible, verified business/product data. Never invent ratings, offers or availability.
4. Check indexability, redirects, 404/500 handling, sitemap coverage and duplicate content.
5. Use semantic headings, landmarks, descriptive links, form labels, keyboard navigation, visible focus and sufficient contrast.
6. Respect reduced-motion preferences and ensure interactions work without hover.
7. Optimize image dimensions, responsive sizes, priority loading for the true hero image, lazy loading below the fold and font loading.
8. Avoid unnecessary client components, oversized bundles, layout shifts and blocking third-party scripts.
9. For PWA changes, validate manifest, icons, installability, offline strategy, cache invalidation and update behaviour. Do not cache private admin/customer data in shared caches.
10. Measure with available tools and report actual findings, not assumed Lighthouse scores.

## Acceptance criteria
- Pages have accurate metadata and canonical URLs.
- Navigation and key tasks are keyboard accessible.
- Layout works at common mobile and desktop widths.
- Images and fonts are efficiently delivered without visible layout shift.
- PWA caching does not expose private data or trap users on stale releases.
