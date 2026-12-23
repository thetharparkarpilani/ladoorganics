import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const [layout, atmosphere, atmosphereCss, hero, lighthouse, nextConfig] =
  await Promise.all([
    read("../src/app/layout.tsx"),
    read("../src/components/SitewideFarmAtmosphere.tsx"),
    read("../src/app/lado-sitewide-cinematic.css"),
    read("../src/components/CinematicHeroStage.tsx"),
    read("../.lighthouserc.cjs"),
    read("../next.config.ts"),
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

console.log("Cinematic theme and performance contracts passed.");
