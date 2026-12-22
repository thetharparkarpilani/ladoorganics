import test from "node:test";
import assert from "node:assert/strict";

import { deriveCardContext, buildConnectCardImageUrl, buildLadoVCard } from "../src/lib/connect-card.ts";
import { sanitizeNextPath, POST_AUTH_REDIRECT_KEY, PKCE_VERIFIER_KEY } from "../src/lib/auth-redirect.ts";
import { stripExternalUrls, containsExternalUrl, sanitizeCommunityImageUrl, ownCommunityStoragePath, isExternalAnchor } from "../src/lib/community-sanitize.ts";
import { productImageFallback } from "../src/lib/product-images.ts";
import { getLoyaltyTier, tierRank } from "../src/lib/loyalty-tiers.ts";
import { TRANSLATIONS } from "../src/lib/i18n.ts";
import { motionTokens, springs } from "../src/lib/motion-tokens.ts";

test("connect-card context chooses route-specific copy", () => {
  assert.equal(deriveCardContext("/experience-3d").tag, "3D HERITAGE FARM TOUR");
  assert.equal(deriveCardContext("/store/a2-bilona-ghee").tag, "PURE PILANI COLLECTION");
  assert.equal(deriveCardContext("/store").tag, "PILANI ORGANIC STORE");
  assert.equal(deriveCardContext("/trace/LOT-1").tag, "BATCH QR TRACEABILITY");
  assert.equal(deriveCardContext("/our-story").tag, "OUR PILANI HERITAGE");
  assert.equal(deriveCardContext("/knowledge").tag, "FARM KNOWLEDGE & PURITY");
  assert.equal(deriveCardContext("/corporate").tag, "CORPORATE GIFTING & HAMPERS");
  assert.equal(deriveCardContext("/unknown").tag, "LADO ORGANICS CONNECT CARD");
});

test("connect-card URL safely trims, bounds and encodes parameters", () => {
  const url = buildConnectCardImageUrl({
    title: "  Lado & Friends  ", subtitle: " ", tag: " ",
    referralCode: " lado-123 ", path: "/store/ghee", origin: "https://ladoorganics.in/",
  });
  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://ladoorganics.in");
  assert.equal(parsed.pathname, "/connect-card.png");
  assert.equal(parsed.searchParams.get("title"), "Lado & Friends");
  assert.ok(parsed.searchParams.get("subtitle"));
  assert.equal(parsed.searchParams.get("ref"), "LADO-123");
  assert.equal(parsed.searchParams.get("path"), "/store/ghee");
  assert.equal(parsed.searchParams.get("v"), "5");
  assert.equal(buildConnectCardImageUrl({format:"square"}).includes("format=square"), true);
  assert.equal(buildConnectCardImageUrl({title:"x".repeat(120)}).length > 0, true);
  const longUrl = new URL(buildConnectCardImageUrl({title:"x".repeat(120)}), "https://ladoorganics.in");
  assert.equal(longUrl.searchParams.get("title")?.length, 90);
});

test("vCard uses normalized Indian phone numbers and stable Lado identity", () => {
  const withPhone = buildLadoVCard({siteUrl:"https://ladoorganics.in/",whatsappNumber:"+91 98765-43210"});
  assert.match(withPhone, /BEGIN:VCARD/);
  assert.match(withPhone, /FN:Lado Organics Pilani/);
  assert.match(withPhone, /TEL;TYPE=CELL,WHATSAPP:\+919876543210/);
  assert.match(withPhone, /URL:https:\/\/ladoorganics\.in\/connect/);
  assert.match(withPhone, /END:VCARD$/);
  assert.equal(buildLadoVCard({siteUrl:"https://ladoorganics.in",whatsappNumber:"9876543210"}).includes("+919876543210"), true);
  assert.equal(buildLadoVCard({siteUrl:"https://ladoorganics.in"}).includes("TEL;"), false);
});

test("auth redirect accepts safe internal paths and preserves query/hash", () => {
  assert.equal(sanitizeNextPath("/dashboard/orders?page=2#latest"), "/dashboard/orders?page=2#latest");
  assert.equal(sanitizeNextPath("/store/a2-bilona-ghee"), "/store/a2-bilona-ghee");
  assert.equal(sanitizeNextPath(null), "/dashboard");
  assert.equal(sanitizeNextPath(""), "/dashboard");
  assert.equal(sanitizeNextPath("/dashboard", "//evil.example"), "/dashboard");
  assert.equal(PKCE_VERIFIER_KEY, "lado_supabase_pkce_verifier");
  assert.equal(POST_AUTH_REDIRECT_KEY, "lado_post_auth_redirect");
});

test("auth redirect blocks external, protocol-relative, malformed and loop targets", () => {
  for (const value of ["https://evil.example","//evil.example","/\\evil.example","/login","/login/reset","/auth/callback","/auth/callback/again","/bad\u0001path","not-a-path","\\evil.example"]) {
    assert.equal(sanitizeNextPath(value), "/dashboard", value);
  }
  assert.equal(sanitizeNextPath("/dashboard", "//attacker"), "/dashboard");
  assert.equal(sanitizeNextPath("/safe", "/safe-fallback"), "/safe");
});

test("community text sanitizer detects and removes external links", () => {
  for (const value of ["https://example.com/path","www.example.com","example.org","ftp://files.example.net/a"]) {
    assert.equal(containsExternalUrl(value), true, value);
    assert.match(stripExternalUrls(value), /External Link Removed/);
  }
  assert.equal(containsExternalUrl("Fresh ghee from Pilani"), false);
  assert.equal(stripExternalUrls("Fresh ghee from Pilani"), "Fresh ghee from Pilani");
  assert.equal(stripExternalUrls("https://a.com https://b.com"), "[External Link Removed]");
  assert.equal(stripExternalUrls(""), "");
});

test("community image URL only accepts HTTPS public-storage objects on expected origin", () => {
  const valid = "https://project.supabase.co/storage/v1/object/public/community-media/posts/u1/photo.webp";
  assert.equal(sanitizeCommunityImageUrl(valid, "https://project.supabase.co"), valid);
  assert.equal(sanitizeCommunityImageUrl("http://project.supabase.co/storage/v1/object/public/community-media/a.webp"), null);
  assert.equal(sanitizeCommunityImageUrl("https://attacker.example/storage/v1/object/public/community-media/a.webp", "https://project.supabase.co"), null);
  assert.equal(sanitizeCommunityImageUrl("https://project.supabase.co/storage/v1/object/sign/community-media/a.webp"), null);
  assert.equal(sanitizeCommunityImageUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeCommunityImageUrl(null), null);
});

test("community upload path is restricted to the requesting user's own WebP folder", () => {
  const base = "https://project.supabase.co";
  const own = "https://project.supabase.co/storage/v1/object/public/community-media/posts/user-1/image-123.webp";
  assert.equal(ownCommunityStoragePath(own, base, "community-media", "user-1"), "posts/user-1/image-123.webp");
  assert.equal(ownCommunityStoragePath(own, base, "community-media", "user-2"), null);
  assert.equal(ownCommunityStoragePath(own.replace(".webp",".png"), base, "community-media", "user-1"), null);
  assert.equal(ownCommunityStoragePath(own.replace("community-media","other"), base, "community-media", "user-1"), null);
  assert.equal(ownCommunityStoragePath(own.replace("image-123","../escape"), base, "community-media", "user-1"), null);
});

test("external anchor classification handles same-origin, external and unsafe schemes", () => {
  globalThis.window = { location: { href: "https://ladoorganics.in/store" } };
  const anchor = href => ({ getAttribute: name => name === "href" ? href : null });
  assert.equal(isExternalAnchor(anchor("/contact"), "ladoorganics.in"), false);
  assert.equal(isExternalAnchor(anchor("https://ladoorganics.in/about"), "ladoorganics.in"), false);
  assert.equal(isExternalAnchor(anchor("https://evil.example"), "ladoorganics.in"), true);
  assert.equal(isExternalAnchor(anchor("mailto:hello@example.com"), "ladoorganics.in"), true);
  assert.equal(isExternalAnchor(anchor(null), "ladoorganics.in"), false);
  delete globalThis.window;
});

test("product image fallbacks point to approved original Lado assets", () => {
  assert.equal(productImageFallback("a2-bilona-ghee"), "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.png");
  assert.equal(productImageFallback("tharparkar-dhoop"), "/images/lado-organics/Lado Organics_ Pure Fragrance, Positive Vibes.png");
  assert.equal(productImageFallback("pure-kechua-khad"), "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.png");
  assert.equal(productImageFallback("deep-work-bhunga-stay"), "/images/lado-organics/Lado Organics Rustic Farm Showcase.png");
  assert.equal(productImageFallback("unknown-product"), undefined);
});

test("loyalty tier thresholds are correct at boundaries", () => {
  assert.equal(getLoyaltyTier(0).key, "bronze");
  assert.equal(getLoyaltyTier(299).key, "bronze");
  assert.equal(getLoyaltyTier(300).key, "silver");
  assert.equal(getLoyaltyTier(999).key, "silver");
  assert.equal(getLoyaltyTier(1000).key, "pilani_patron");
  assert.equal(getLoyaltyTier(1001).key, "pilani_patron");
  assert.equal(getLoyaltyTier(-10).key, "bronze");
  assert.equal(getLoyaltyTier(299.9).pointsToNext, 1);
  assert.equal(getLoyaltyTier(Number.NaN).key, "bronze");
  assert.deepEqual([tierRank("bronze"),tierRank("silver"),tierRank("pilani_patron")], [1,2,3]);
});

test("all supported locales contain the essential storefront navigation keys", () => {
  const locales = Object.keys(TRANSLATIONS).sort();
  assert.deepEqual(locales, ["en","hi","ma"]);
  const required = ["brand_tagline","hero_title","hero_subtitle","cta_shop","cta_whatsapp","nav_menu","nav_close","search","bag","footer_help","footer_policies"];
  for (const locale of locales) {
    for (const key of required) {
      assert.equal(typeof TRANSLATIONS[locale][key], "string", locale + ":" + key);
      assert.ok(TRANSLATIONS[locale][key].trim().length > 0, locale + ":" + key);
    }
  }
});

test("motion design tokens are finite, ordered and include required spring presets", () => {
  const durations = Object.values(motionTokens.duration);
  assert.ok(durations.every(value => Number.isFinite(value) && value > 0));
  assert.ok(durations.every((value,index) => index === 0 || value >= durations[index-1]));
  assert.equal(motionTokens.distance.md, 16);
  assert.equal(motionTokens.scale.press, 0.95);
  assert.deepEqual(Object.keys(springs).sort(), ["bouncy","gentle","instant","release","snappy"]);
  for (const spring of Object.values(springs)) {
    assert.equal(spring.type, "spring");
    assert.ok(spring.stiffness > 0 && spring.damping > 0);
  }
});
