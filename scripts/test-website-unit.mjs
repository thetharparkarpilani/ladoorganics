import test from "node:test";
import assert from "node:assert/strict";

import { deriveCardContext, buildConnectCardImageUrl, buildLadoVCard } from "../src/lib/connect-card.ts";
import { sanitizeNextPath, POST_AUTH_REDIRECT_KEY, PKCE_VERIFIER_KEY } from "../src/lib/auth-redirect.ts";
import { stripExternalUrls, containsExternalUrl, sanitizeCommunityImageUrl, ownCommunityStoragePath, isExternalAnchor } from "../src/lib/community-sanitize.ts";
import { productImageFallback } from "../src/lib/product-images.ts";
import { getLoyaltyTier, tierRank } from "../src/lib/loyalty-tiers.ts";
import { TRANSLATIONS } from "../src/lib/i18n.ts";
import { motionTokens, springs } from "../src/lib/motion-tokens.ts";
import { normalizeReferralCode, deriveFallbackReferralCode, maskEmailForReferrer, REFERRAL_REWARD_POINTS } from "../src/lib/referrals.ts";
import { KNOWLEDGE_RESOURCES } from "../src/lib/knowledge-resources.ts";
import { FARM_MAPS_URL, FARM_LOCATION_LABEL } from "../src/lib/farm-location.ts";
import { motionConfig } from "../src/lib/motion-config.ts";
import { ANALYTICS_CONSENT_KEY, hasAnalyticsConsent, trackViewItem, trackAddToCart, trackBeginCheckout, trackPurchaseConfirmed } from "../src/lib/analytics.ts";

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

test("referral codes normalize, validate and remain deterministic", () => {
  assert.equal(normalizeReferralCode(" lado-2026 "), "LADO-2026");
  assert.equal(normalizeReferralCode("a!b@c#d"), "ABCD");
  assert.equal(normalizeReferralCode("abc"), "");
  assert.equal(normalizeReferralCode(""), "");
  assert.equal(normalizeReferralCode(null), "");
  assert.equal(normalizeReferralCode("A".repeat(30)).length, 24);
  assert.equal(REFERRAL_REWARD_POINTS, 100);
  const first = deriveFallbackReferralCode("user-123", "Lado Owner");
  assert.equal(first, deriveFallbackReferralCode("user-123", "Lado Owner"));
  assert.notEqual(first, deriveFallbackReferralCode("user-456", "Lado Owner"));
  assert.match(first, /^LADO-[A-F0-9]{5}$/);
});

test("referral email masking never returns the full local part", () => {
  assert.equal(maskEmailForReferrer("alice@example.com"), "al***@example.com");
  assert.equal(maskEmailForReferrer("a@example.com"), "a**@example.com");
  assert.equal(maskEmailForReferrer(null), "Friend");
  assert.equal(maskEmailForReferrer("invalid"), "Friend");
});

test("knowledge resources have unique ids and valid internal destinations", () => {
  const ids = KNOWLEDGE_RESOURCES.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(KNOWLEDGE_RESOURCES.length >= 4);
  for (const item of KNOWLEDGE_RESOURCES) {
    assert.ok(item.title.trim().length > 0);
    assert.ok(item.description.trim().length > 0);
    assert.ok(item.href.startsWith("/"));
  }
});

test("farm location constants are complete and use a secure maps destination", () => {
  assert.equal(FARM_LOCATION_LABEL, "Pilani, Rajasthan, India");
  assert.equal(new URL(FARM_MAPS_URL).protocol, "https:");
});

test("motion configuration respects reduced-motion and low-end device preferences", () => {
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const oldWindow = globalThis.window;
  const setHardware = value => Object.defineProperty(globalThis, "navigator", { configurable: true, value: { hardwareConcurrency: value } });
  const setReduced = value => { globalThis.window = { matchMedia: () => ({ matches: value }) }; };
  try {
    setHardware(8); setReduced(false);
    assert.equal(motionConfig.isLowEnd(), false);
    assert.equal(motionConfig.prefersReduced(), false);
    assert.equal(motionConfig.shouldAnimate(), true);
    assert.equal(motionConfig.duration().duration, motionTokens.duration.normal);
    setHardware(2);
    assert.equal(motionConfig.isLowEnd(), true);
    assert.equal(motionConfig.shouldAnimate(), false);
    assert.equal(motionConfig.shouldAnimate({essential:true}), true);
    assert.equal(motionConfig.duration().duration, motionTokens.duration.instant);
    setHardware(8); setReduced(true);
    assert.equal(motionConfig.shouldAnimate({essential:true}), false);
    assert.equal(motionConfig.duration().duration, motionTokens.duration.instant);
  } finally {
    if (oldNavigator) Object.defineProperty(globalThis, "navigator", oldNavigator);
    else delete globalThis.navigator;
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  }
});

test("analytics respects consent and safely emits ecommerce events", () => {
  const calls = [];
  globalThis.window = {
    localStorage: { getItem: key => key === ANALYTICS_CONSENT_KEY ? "denied" : null },
    gtag: (...args) => calls.push(["gtag", ...args]),
    fbq: (...args) => calls.push(["fbq", ...args]),
    dataLayer: [],
  };
  assert.equal(hasAnalyticsConsent(), false);
  const item = { item_id:"ghee-1", item_name:"A2 Bilona Ghee", price:1200, quantity:2 };
  trackViewItem(item, 2400);
  trackAddToCart(item);
  trackBeginCheckout([item], 2400);
  trackPurchaseConfirmed({transactionId:"TEST-ORDER-1",valueInr:2400,items:[item]});
  assert.equal(calls.length, 0);
  globalThis.window.localStorage.getItem = () => "granted";
  assert.equal(hasAnalyticsConsent(), true);
  trackViewItem(item, 2400);
  trackAddToCart(item);
  trackBeginCheckout([item], 2400);
  trackPurchaseConfirmed({transactionId:"TEST-ORDER-1",valueInr:2400,items:[item]});
  assert.equal(calls.filter(call => call[0] === "gtag").length, 4);
  assert.equal(calls.filter(call => call[0] === "fbq").length, 4);
  const addToCart = calls.find(call => call[0] === "gtag" && call[2] === "add_to_cart");
  assert.equal(addToCart[3].value, 2400);
  assert.equal(addToCart[3].items[0].quantity, 2);
  const purchase = calls.find(call => call[0] === "gtag" && call[2] === "purchase");
  assert.equal(purchase[3].transaction_id, "TEST-ORDER-1");
  delete globalThis.window;
});
