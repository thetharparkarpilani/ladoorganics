import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import QRCode from "qrcode";
import { LADO_SOCIAL_LINKS, getLadoConnectShareMessage, getLadoInstagramCaption } from "../src/lib/lado-social-links.ts";
const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const [card, og, qr, events, analytics, product, shareButton, adminApi, adminUi, migration, monitor, preview] = await Promise.all([
  read("src/components/LadoConnectCard.tsx"), read("src/app/connect-card.png/route.ts"),
  read("src/app/connect-qr/route.ts"), read("src/app/api/connect-card-events/route.ts"),
  read("src/lib/analytics.ts"), read("src/components/ProductDetailClient.tsx"), read("src/components/ShareButton.tsx"),
  read("src/app/api/admin/stats/route.ts"), read("src/components/AdminAnalytics.tsx"),
  read("supabase/migrations/20261223051556_connect_card_engagement.sql"), read("scripts/check-social-links.mjs"),
  read("scripts/check-connect-card-preview.mjs"),
]);
for (const locale of ["en", "hi", "ma"]) {
  assert.ok(getLadoConnectShareMessage(locale).length > 80);
  assert.ok(getLadoInstagramCaption(locale).includes("#LadoOrganics"));
}
assert.match(card, /shareLocale/);
assert.match(card, /downloadCardImage\("story"\)/);
assert.match(card, /downloadCardImage\("square"\)/);
assert.match(card, /connect-qr\?format=svg/);
assert.match(og, /format === "story"/);
assert.match(og, /QRCode\.toDataURL/);
assert.match(qr, /QRCode\.toBuffer/);
assert.match(qr, /QRCode\.toString/);
assert.match(qr, /1600/);
const png = await QRCode.toBuffer("https://ladoorganics.in/connect", { type: "png", width: 420, margin: 3, errorCorrectionLevel: "H" });
const svg = await QRCode.toString("https://ladoorganics.in/connect", { type: "svg", width: 420, margin: 3, errorCorrectionLevel: "H" });
assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
assert.ok(svg.includes("<svg"));
assert.match(analytics, /if \(!hasAnalyticsConsent\(\)\) return/);
assert.match(analytics, /connect-card-events/);
assert.match(events, /enforceRateLimit/);
assert.match(events, /new TextEncoder\(\)\.encode\(rawBody\)\.byteLength > 1024/);
assert.match(events, /EVENT_NAMES/);
assert.match(events, /PLATFORMS/);
assert.match(events, /INSERT INTO public\.connect_card_events/);
assert.match(events, /INTERVAL '90 days'/);
assert.doesNotMatch(events, /email_address|full_name|user_agent|referrer_url|raw_ip/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /REVOKE ALL PRIVILEGES.*anon, authenticated/);
assert.match(migration, /product_share_open/);
assert.match(product, /productSlug=\{slug\}/);
assert.match(product, /cardTag="LADO ORGANICS PRODUCT/);
assert.match(shareButton, /const shareDestinationUrl = productSlug \? targetUrl : connectPageUrl/);
assert.match(adminApi, /connect_card_events/);
assert.match(adminUi, /Connect Card performance/);
assert.match(adminUi, /Anonymous action counts/);
assert.equal(LADO_SOCIAL_LINKS.length, 6);
assert.match(monitor, /LADO_SOCIAL_LINKS/);
assert.match(monitor, /response.status === 404 || response.status === 410/);
assert.match(preview, /connect-qr/);
console.log("Connect Card growth contracts passed: translations, export formats, QR generation, consented private analytics, product shares, admin metrics and link/preview monitors.");
