import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizePathname,
  isHomePath,
  isGlobalChromeHidden,
} from "../src/lib/pathname.ts";

const read = (rel) => readFile(new URL(`../${rel}`, import.meta.url), "utf8");

test("normalizePathname handles Next.js ISR /index and empty root values", () => {
  assert.equal(normalizePathname("/"), "/");
  assert.equal(normalizePathname("/index"), "/");
  assert.equal(normalizePathname(""), "/");
  assert.equal(normalizePathname(null), "/");
  assert.equal(normalizePathname(undefined), "/");
  assert.equal(normalizePathname("/knowledge/"), "/knowledge");
  assert.equal(normalizePathname("/admin/agents"), "/admin/agents");
  assert.equal(isHomePath("/"), true);
  assert.equal(isHomePath("/index"), true);
  assert.equal(isHomePath("/store"), false);
  assert.equal(isGlobalChromeHidden("/"), true);
  assert.equal(isGlobalChromeHidden("/index"), true);
  assert.equal(isGlobalChromeHidden("/experience-3d"), true);
  assert.equal(isGlobalChromeHidden("/experience-3d/tour"), true);
  assert.equal(isGlobalChromeHidden("/admin"), true);
  assert.equal(isGlobalChromeHidden("/admin/agents"), true);
  assert.equal(isGlobalChromeHidden("/knowledge"), false);
  assert.equal(isGlobalChromeHidden("/blog"), false);
  assert.equal(isGlobalChromeHidden("/store"), false);
});

test("all root-layout chrome consumers normalize usePathname()", async () => {
  for (const file of [
    "src/components/GlobalSiteChrome.tsx",
    "src/components/SiteAnnouncement.tsx",
    "src/components/SitewideFarmAtmosphere.tsx",
    "src/components/MobileQuickDock.tsx",
    "src/components/ConciergeWidget.tsx",
  ]) {
    const src = await read(file);
    assert.match(
      src,
      /from "@\/lib\/pathname"/,
      `${file} must import pathname helpers from @/lib/pathname`
    );
    assert.doesNotMatch(
      src,
      /(?<!normalizePathname\()usePathname\(\)/,
      `${file} must pass every usePathname() call through normalizePathname()`
    );
  }
  const chrome = await read("src/components/GlobalSiteChrome.tsx");
  assert.match(chrome, /if \(isGlobalChromeHidden\(pathname\)\) return null;/);
  const announcement = await read("src/components/SiteAnnouncement.tsx");
  assert.match(announcement, /isGlobalChromeHidden\(pathname\)/);
  const atmosphere = await read("src/components/SitewideFarmAtmosphere.tsx");
  assert.match(atmosphere, /isHomePath\(pathname\)/);
});

test("global header CSS hides mobile account link on desktop and prevents wrapping", async () => {
  const heritage = await read("src/app/lado-heritage-theme.css");
  const major = await read("src/app/lado-major-upgrade.css");

  const mobileBreakpointIdx = heritage.indexOf("@media (max-width: 1260px)");
  assert.ok(mobileBreakpointIdx > 0, "Expected tablet/mobile header collapse breakpoint at 1260px");
  const desktopCss = heritage.slice(0, mobileBreakpointIdx);
  const mobileCss = heritage.slice(mobileBreakpointIdx);

  assert.match(
    desktopCss,
    /\.lado-global-nav\s*\{[^}]*flex-wrap:\s*nowrap;/,
    "Desktop .lado-global-nav must stay on a single row (flex-wrap: nowrap)"
  );
  assert.match(
    desktopCss,
    /\.lado-global-nav\s+a\.lado-global-mobile-account[\s\S]*?display:\s*none;/,
    "Desktop CSS must override .lado-global-nav a specificity to hide .lado-global-mobile-account"
  );
  assert.match(
    mobileCss,
    /\.lado-global-nav\s+a\.lado-global-mobile-account[\s\S]*?display:\s*inline-flex;/,
    "Mobile/tablet drawer CSS must show .lado-global-mobile-account"
  );
  assert.match(
    desktopCss,
    /\.lado-global-header\s+\.lado-global-account\[aria-current="page"\][\s\S]*?color:\s*var\(--heritage-gold\);/,
    "Active MY ACCOUNT pill on dark emerald header must use high-contrast gold"
  );
  assert.doesNotMatch(
    major,
    /\.lado-global-account\[aria-current="page"\][^}]*--lado-clay/,
    "Active MY ACCOUNT link must not use low-contrast --lado-clay"
  );
});

test("copyright year elements suppress year-rollover hydration mismatch", async () => {
  for (const file of [
    "src/components/GlobalSiteChrome.tsx",
    "src/components/HomePageClient.tsx",
    "src/components/Cinematic3DExperience.tsx",
  ]) {
    const src = await read(file);
    assert.match(
      src,
      /<span suppressHydrationWarning>[^<]*new Date\(\)\.getFullYear\(\)/,
      `${file} must guard new Date().getFullYear() against cached-year hydration error #418`
    );
  }
});

test("CSP connect-src permits Umami gateway beacon endpoint", async () => {
  const nextConfig = await read("next.config.ts");
  const connectLine = nextConfig.split("\n").find((line) => line.includes('"connect-src '));
  assert.ok(connectLine, "connect-src directive must exist");
  const connectMatch = connectLine.match(/"connect-src\s+([^"]+)"/);
  assert.ok(connectMatch, "connect-src tokens must parse");
  const connectTokens = connectMatch[1].split(/\s+/);
  assert.ok(connectTokens.includes("https://cloud.umami.is"));
  assert.ok(connectTokens.includes("https://gateway.umami.is"));
});
