import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const [layout, atmosphere, atmosphereCss, hero, lighthouse, nextConfig, store, productDetail] =
  await Promise.all([
    read("../src/app/layout.tsx"),
    read("../src/components/SitewideFarmAtmosphere.tsx"),
    read("../src/app/lado-sitewide-cinematic.css"),
    read("../src/components/CinematicHeroStage.tsx"),
    read("../.lighthouserc.cjs"),
    read("../next.config.ts"),
    read("../src/components/StoreCatalogExperience.tsx"),
    read("../src/components/ProductDetailClient.tsx"),
  ]);

assert.match(layout, /lado-sitewide-cinematic\.css/);
assert.match(layout, /<SitewideFarmAtmosphere\s*\/>/);
assert.match(atmosphere, /pathname === "\/"/);
assert.match(atmosphere, /EXCLUDED_PREFIXES/);
assert.match(atmosphere, /loading="lazy"/);
assert.match(atmosphere, /quality=\{60\}/);
assert.match(atmosphere, /Lado Organics Rustic Farm Showcase\.png/);
assert.match(atmosphereCss, /prefers-reduced-motion/);
assert.match(atmosphereCss, /rgba\(250, 244, 230, 0\.91\)/);
assert.match(atmosphereCss, /\.lado-heritage-hero/);
assert.match(hero, /IntersectionObserver/);
assert.match(hero, /frameInterval = 1000 \/ 30/);
assert.match(hero, /window\.innerWidth < 768 \? 1\.25 : 1\.5/);
assert.match(hero, /visibilityObserver\.disconnect\(\)/);
assert.doesNotMatch(hero, /pointermove/);
assert.match(lighthouse, /largest-contentful-paint/);
assert.match(lighthouse, /cumulative-layout-shift/);
assert.match(lighthouse, /total-blocking-time/);
assert.match(nextConfig, /qualities:\s*\[60, 75\]/);

assert.match(store, /Lado Organics Rustic Farm Showcase\.png/);
assert.match(store, /priority/);
assert.match(store, /store-origin-strip/);
assert.match(atmosphereCss, /\.store-editorial-hero/);
assert.match(atmosphereCss, /\.store-origin-strip article/);
assert.match(atmosphereCss, /\.product-detail-hero/);
assert.match(atmosphereCss, /opacity: 0\\.44/);
assert.match(atmosphereCss, /rgba\\(8, 30, 18, 0\\.74\\)/);
assert.match(atmosphereCss, /rgba\\(250, 244, 230, 0\\.78\\)/);

assert.match(productDetail, /product-detail-page/);

console.log("Cinematic theme and performance contracts passed.");
