import assert from "node:assert/strict";
import test from "node:test";
import { countExternalUrls, stripExternalUrls } from "../src/lib/community-sanitize.ts";
import { evaluateDeterministicCommunityRules } from "../src/lib/community-moderation-rules.ts";

test("stripExternalUrls neutralizes normal, shortener, and obfuscated external links", () => {
  assert.equal(stripExternalUrls("Check https://spam.example.com/offer now"), "Check [External Link Removed] now");
  assert.equal(stripExternalUrls("Visit hxxps://bad-site.xyz/login"), "Visit [External Link Removed]");
  assert.equal(stripExternalUrls("Ping wa.me/919999999999 today"), "Ping [External Link Removed] today");
  assert.equal(stripExternalUrls("Go to myshop dot com"), "Go to [External Link Removed]");
  assert.equal(stripExternalUrls("https://a.com https://b.com"), "[External Link Removed]");
  assert.equal(stripExternalUrls("Fresh Bilona ghee from Pilani!"), "Fresh Bilona ghee from Pilani!");
  assert.equal(countExternalUrls("See https://a.com and www.b.in"), 2);
  assert.equal(countExternalUrls("See https://a\u200B.com and www.b\uFEFF.in"), 2);
  assert.equal(stripExternalUrls("See https://a\u200B.com"), "See [External Link Removed]");
});

test("deterministic safety rules allow clean community posts immediately", () => {
  const clean = [
    "Made dal tadka with Lado A2 Bilona ghee tonight, the aroma was amazing!",
    "Which Tharparkar cow breed characteristics stand out most in Pilani?",
    "Our balcony marigold plants loved Pure Kechua Khad after 2 weeks.",
  ];
  for (const text of clean) {
    assert.equal(evaluateDeterministicCommunityRules(text, 0), null, `Expected clean pass for: ${text}`);
  }
  // Single stripped link stays neutralized and publishes unless unsafe.
  assert.equal(evaluateDeterministicCommunityRules("Loved this recipe [External Link Removed]", 1), null);
});

test("deterministic safety rules hold risky posts for owner approval", () => {
  assert.equal(evaluateDeterministicCommunityRules("Spam [External Link Removed]", 2)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("Earn ₹5000 daily with crypto signal", 0)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("This ghee cures diabetes permanently", 0)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("WhatsApp me at 9876543210 for bulk discount", 0)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("Stop taking your insulin today", 0)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("What an absolute bastard scam", 0)?.status, "pending");
  assert.equal(evaluateDeterministicCommunityRules("hellooooooooooooo everyone", 0)?.status, "pending");
});

console.log("Community moderation contracts passed.");
