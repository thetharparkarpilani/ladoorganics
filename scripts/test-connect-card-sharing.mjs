import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  LADO_CONNECT_SHARE_MESSAGE,
  LADO_INSTAGRAM_SHARE_CAPTION,
  LADO_SOCIAL_LINKS,
  buildLadoConnectShareUrl,
  buildLadoShareIntentUrl,
} from "../src/lib/lado-social-links.ts";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [card, shareButton, socialComponent, imageRoute, page] = await Promise.all([
  read("src/components/LadoConnectCard.tsx"),
  read("src/components/ShareButton.tsx"),
  read("src/components/SocialLinks.tsx"),
  read("src/app/connect-card.png/route.ts"),
  read("src/app/connect/page.tsx"),
]);

// One canonical source of truth must power the card and the site's global social section.
const expectedProfiles = {
  Instagram: "https://www.instagram.com/ladoorganics/",
  Facebook: "https://www.facebook.com/ladoorganics",
  YouTube: "https://www.youtube.com/@ladoorganics",
  Pinterest: "https://www.pinterest.com/ladoorganics/",
  Threads: "https://www.threads.com/@ladoorganics",
  X: "https://x.com/ladoorganics",
};
assert.equal(LADO_SOCIAL_LINKS.length, 6, "All six official Lado profiles must be listed");
for (const [name, href] of Object.entries(expectedProfiles)) {
  const profile = LADO_SOCIAL_LINKS.find((item) => item.name === name);
  assert.ok(profile, `Missing ${name} profile`);
  assert.equal(profile.href, href, `Unexpected ${name} destination`);
  assert.ok(profile.icon, `${name} needs a recognizable brand icon`);
}
assert.match(card, /lado-connect-follow-grid/);
assert.match(card, /data-social-platform=\{social\.name\.toLowerCase\(\)\}/);
assert.match(card, /target="_blank" rel="noopener noreferrer"/);
assert.match(card, /lado-connect-social-node/);
assert.match(socialComponent, /LADO_SOCIAL_LINKS/);

// The share text must include a human invitation, product/farm discovery and a follow CTA.
assert.match(LADO_CONNECT_SHARE_MESSAGE, /Take a look at Lado Organics/i);
assert.match(LADO_CONNECT_SHARE_MESSAGE, /interactive 3D farm tour/i);
assert.match(LADO_CONNECT_SHARE_MESSAGE, /follow our journey/i);
assert.match(LADO_INSTAGRAM_SHARE_CAPTION, /#LadoOrganics/);
assert.match(card, /copyInstagramCaption/);
assert.match(imageRoute, /FOLLOW @LADOORGANICS/);
assert.match(page, /og:image|images:/);

// Source-tagged links keep referral values and give each channel a clear campaign source.
const tracked = buildLadoConnectShareUrl({
  origin: "https://ladoorganics.in",
  referralCode: "friend42",
  source: "whatsapp",
});
const trackedUrl = new URL(tracked);
assert.equal(trackedUrl.pathname, "/connect");
assert.equal(trackedUrl.searchParams.get("ref"), "FRIEND42");
assert.equal(trackedUrl.searchParams.get("utm_source"), "whatsapp");
assert.equal(trackedUrl.searchParams.get("utm_medium"), "social");
assert.equal(trackedUrl.searchParams.get("utm_campaign"), "connect_card");
const instagramTracked = new URL(buildLadoConnectShareUrl({ origin: "https://ladoorganics.in", source: "instagram" }));
const copiedTracked = new URL(buildLadoConnectShareUrl({ origin: "https://ladoorganics.in", source: "copy_link" }));
assert.equal(instagramTracked.searchParams.get("utm_source"), "instagram");
assert.equal(copiedTracked.searchParams.get("utm_source"), "copy_link");
assert.match(card, /instagramShareUrl/);
assert.match(card, /copiedShareUrl/);

const channels = ["whatsapp", "facebook", "telegram", "x", "threads", "pinterest", "email"];
for (const channel of channels) {
  const url = buildLadoConnectShareUrl({
    origin: "https://ladoorganics.in",
    source: channel,
  });
  const intent = buildLadoShareIntentUrl(channel, url);
  assert.ok(intent.includes("ladoorganics"), `The ${channel} share intent must include the Lado URL`);
}
assert.match(buildLadoShareIntentUrl("whatsapp", tracked), /wa\.me/);
assert.match(buildLadoShareIntentUrl("facebook", tracked), /facebook\.com\/sharer/);
assert.match(buildLadoShareIntentUrl("telegram", tracked), /t\.me\/share\/url/);
assert.match(buildLadoShareIntentUrl("x", tracked), /twitter\.com\/intent\/tweet/);
assert.match(buildLadoShareIntentUrl("threads", tracked), /threads\.com\/intent\/post/);
const pinterest = new URL(buildLadoShareIntentUrl("pinterest", tracked));
assert.equal(pinterest.origin, "https://www.pinterest.com");
assert.ok(pinterest.searchParams.get("media")?.includes("/connect-card.png"));
assert.ok(pinterest.searchParams.get("description")?.includes("follow our journey"));
assert.match(buildLadoShareIntentUrl("email", tracked), /^mailto:/);

// Native sharing remains progressive enhancement; file sharing is feature-detected.
assert.match(shareButton, /navigator\.canShare\(\{ files: \[preparedShareFile\] \}\)/);
assert.match(shareButton, /const triggerNativeShare = \(\) =>/);
assert.match(shareButton, /const shareResult = navigator\.share\(shareData\)/);
assert.doesNotMatch(shareButton, /await navigator\.share\(/, "Native share must be invoked directly from the user click.");
assert.match(shareButton, /preparingShareFile/);
assert.match(shareButton, /trackedTargetUrl/);
for (const channel of ["telegramShareUrl", "threadsShareUrl", "pinterestShareUrl", "emailShareUrl"]) {
  assert.ok(shareButton.includes(channel), `Share menu is missing ${channel}`);
}
assert.doesNotMatch(card, /919636100337/, "The card must not invent an unconfigured WhatsApp number");

console.log("Connect Card sharing contracts passed: official clickable profiles, CTA copy, share intents, UTM attribution, Pinterest media, Instagram caption and native-share fallback.");
