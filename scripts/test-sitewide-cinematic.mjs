import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testRunner from "node:test";

const [layout, component, styles] = await Promise.all([
  readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/components/SitewideFarmAtmosphere.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/app/lado-sitewide-cinematic.css", import.meta.url), "utf8"),
]);

testRunner("sitewide cinematic farm atmosphere is mounted from the root layout", () => {
  assert.match(layout, /import SitewideFarmAtmosphere from "@\/components\/SitewideFarmAtmosphere"/);
  assert.match(layout, /<SitewideFarmAtmosphere\s*\/>/);
  assert.match(layout, /lado-sitewide-cinematic\.css/);
});

testRunner("homepage and protected or transactional routes keep their dedicated experience", () => {
  for (const route of ["/", "/admin", "/auth", "/login", "/account", "/checkout", "/dashboard", "/experience-3d", "/connect", "/community", "/api"]) {
    assert.ok(component.includes(`"${route}"`), `missing exclusion for ${route}`);
  }
  assert.match(component, /pathname === "\/"/);
});

testRunner("farm photography uses the approved Lado asset and responsive image delivery", () => {
  assert.match(component, /Lado Organics Rustic Farm Showcase\.png/);
  assert.match(component, /sizes="100vw"/);
  assert.match(component, /quality=\{58\}/);
  assert.match(component, /loading="lazy"/);
  assert.match(component, /data-lado-farm-atmosphere/);
});

testRunner("the farm image is visibly present without intercepting interaction", () => {
  assert.match(styles, /\.lado-sitewide-atmosphere\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(styles, /pointer-events:\s*none/);
  assert.match(styles, /opacity:\s*\.92/);
  assert.match(styles, /rgba\(250, 244, 230, \.64\)/);
  assert.match(styles, /\.store-page[\s\S]*?background:\s*rgba\(250, 244, 230, \.64\)/);
});

testRunner("reduced-motion visitors receive no animated background effects", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});
