import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testRunner from "node:test";

const [layout, component, styles] = await Promise.all([
  readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/components/SitewideFarmAtmosphere.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/app/lado-sitewide-cinematic.css", import.meta.url), "utf8"),
]);

testRunner("sitewide living botanical atmosphere is mounted from the root layout", () => {
  assert.match(layout, /import SitewideFarmAtmosphere from "@\/components\/SitewideFarmAtmosphere"/);
  assert.match(layout, /<SitewideFarmAtmosphere\s*\/>/);
  assert.match(layout, /lado-sitewide-cinematic\.css/);
});

testRunner("homepage and protected or transactional routes keep their dedicated experience", () => {
  for (const route of ["/admin", "/auth", "/login", "/account", "/checkout", "/dashboard", "/experience-3d", "/connect", "/community", "/api"]) {
    assert.ok(component.includes(`"${route}"`), `missing exclusion for ${route}`);
  }
  assert.match(component, /isHomePath\(pathname\)/);
});

testRunner("inner pages use living GPU botanical layers instead of static packaging wallpaper", () => {
  assert.doesNotMatch(component, /Lado Organics Rustic Farm Showcase\.webp/);
  assert.match(component, /lado-atmo-beam/);
  assert.match(component, /lado-atmo-botanical/);
  assert.match(component, /lado-atmo-mote/);
  assert.match(component, /lado-atmo-grain/);
  assert.match(component, /data-lado-farm-atmosphere/);
});

testRunner("living atmosphere never intercepts interaction and avoids card blur scroll thrash", () => {
  assert.match(styles, /\.lado-sitewide-atmosphere\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(styles, /pointer-events:\s*none/);
  assert.match(styles, /\.store-product-card\s*\{[\s\S]*?background:\s*#fffdf7/);
  assert.doesNotMatch(styles, /\.store-product-card[\s\S]*?backdrop-filter:\s*blur\(10px\)/);
});

testRunner("reduced-motion visitors receive no animated background effects", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /\.lado-atmo-beam,[\s\S]*?animation:\s*none/);
});
