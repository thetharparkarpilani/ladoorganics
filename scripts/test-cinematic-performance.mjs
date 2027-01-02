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
assert.match(atmosphere, /isHomePath\(pathname\)/);
assert.match(atmosphere, /EXCLUDED_PREFIXES/);
assert.doesNotMatch(atmosphere, /Lado Organics Rustic Farm Showcase\.webp/);
assert.match(atmosphere, /lado-atmo-beam/);
assert.match(atmosphere, /lado-atmo-botanical/);
assert.match(atmosphereCss, /prefers-reduced-motion/);
assert.match(atmosphereCss, /\.lado-heritage-hero/);
assert.match(atmosphereCss, /\.lado-hero-sunbeams/);
assert.match(atmosphereCss, /\.lado-hero-mist/);
assert.match(atmosphereCss, /content-visibility:\s*auto/);
assert.match(hero, /IntersectionObserver/);
assert.match(hero, /frameInterval = 1000 \/ 30/);
assert.match(hero, /window\.innerWidth < 768 \? 1\.25 : 1\.5/);
assert.match(hero, /createFarmSpriteAtlas/);
assert.match(hero, /visibilityObserver\.disconnect\(\)/);
assert.doesNotMatch(hero, /pointermove/);
assert.match(lighthouse, /largest-contentful-paint/);
assert.match(lighthouse, /cumulative-layout-shift/);
assert.match(lighthouse, /total-blocking-time/);
assert.match(nextConfig, /qualities:\s*\[58, 75\]/);

assert.match(store, /Lado Organics Rustic Farm Showcase\.webp/);
assert.match(store, /store-origin-strip/);
assert.match(atmosphereCss, /\.store-editorial-hero/);
assert.match(atmosphereCss, /\.store-origin-strip article/);
assert.match(atmosphereCss, /\.product-detail-hero/);
assert.match(atmosphereCss, /rgba\(8, 29, 18, \.88\)/);
assert.match(productDetail, /product-detail-page/);
for (const selector of [
  ".product-detail-art",
  ".product-detail-copy h1",
  ".product-detail-description",
  ".product-detail-tags span",
  ".product-detail-note",
  ".product-detail-buy-heading h2",
  ".product-detail-origin-heading h2",
  ".product-detail-origin-grid article",
  ".product-detail-back",
  ".product-detail-trace",
]) {
  assert.ok(atmosphereCss.includes(selector), `missing product-detail styling: ${selector}`);
}
assert.match(atmosphereCss, /@media \(max-width: 760px\)[\s\S]*?\.product-detail-hero/);
assert.match(atmosphereCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.product-detail-back/);

console.log("Cinematic theme and performance contracts passed.");
