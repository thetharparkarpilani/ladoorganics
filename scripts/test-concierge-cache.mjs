import test from "node:test";
import assert from "node:assert/strict";
import {
  canCacheGeneratedAnswer,
  classifyCacheAnswer,
  extractTopicKeys,
  isCacheBypassQuery,
  normalizeQuestionForCache,
  ttlHoursForAnswerClass,
} from "../src/lib/concierge-cache.ts";

test("normalizes English and Hinglish synonyms into the same canonical form", () => {
  assert.equal(normalizeQuestionForCache("How is Bilona ghi made?"), "bilona ghee made");
  assert.equal(normalizeQuestionForCache("Tell me about dhoopbatti"), "dhoop");
  assert.deepEqual(extractTopicKeys("bilona ghee storage pilani"), ["ghee", "bilona", "storage", "pilani"]);
});

test("bypasses cache for private order, PII, and live volatile stock questions", () => {
  assert.equal(isCacheBypassQuery("Where is my order status?"), true);
  assert.equal(isCacheBypassQuery("Check delivery to 333031"), true);
  assert.equal(isCacheBypassQuery("Is A2 ghee in stock right now?"), true);
  assert.equal(isCacheBypassQuery("Call me at 9876543210"), true);
  assert.equal(isCacheBypassQuery("मेरा ऑर्डर कहाँ है?"), true);
  assert.equal(isCacheBypassQuery("How is A2 Bilona Ghee made in Pilani?"), false);
});

test("blocks caching fallback apologies, medical cure claims, and PII in replies", () => {
  assert.equal(
    canCacheGeneratedAnswer("How is ghee made?", "I'm sorry — I couldn't complete that answer just now.").allowed,
    false
  );
  assert.equal(
    canCacheGeneratedAnswer("Is ghee healthy?", "Our ghee cures diabetes completely in 30 days.").allowed,
    false
  );
  assert.equal(
    canCacheGeneratedAnswer("How to contact you?", "Email support@example.com or call 9876543210 directly.").allowed,
    false
  );
  assert.equal(
    canCacheGeneratedAnswer(
      "How do you churn Bilona ghee?",
      "We culture indigenous Tharparkar cow milk in clay pots overnight, churn the curd with a wooden bilona, and simmer slowly."
    ).allowed,
    true
  );
});

test("assigns shorter TTL to price-adjacent answers than evergreen farm answers", () => {
  const evergreen = classifyCacheAnswer("How is Bilona ghee churned?", "Slow wooden mathani churning.");
  const policy = classifyCacheAnswer("What is your shipping policy?", "Orders dispatch from Pilani.");
  const priceAdj = classifyCacheAnswer("What is the price of ghee?", "Currently listed at ₹5,000 for 1 L.");
  assert.equal(evergreen, "evergreen");
  assert.equal(policy, "policy");
  assert.equal(priceAdj, "price_adjacent");
  assert.ok(ttlHoursForAnswerClass(priceAdj) < ttlHoursForAnswerClass(policy));
  assert.ok(ttlHoursForAnswerClass(policy) < ttlHoursForAnswerClass(evergreen));
});
