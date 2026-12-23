import test from "node:test";
import assert from "node:assert/strict";
import { executeLadoCustomerSkill } from "../src/lib/lado-customer-skills.ts";
import { LADO_SOCIAL_LINKS } from "../src/lib/lado-social-links.ts";

const context = {
  socialLinks: LADO_SOCIAL_LINKS,
  farmMapsUrl: "https://maps.example.test/lado-pilani",
  whatsappNumber: "+91 96361 00337",
  whatsappDisplay: "+91 96361 00337",
};

const skillCases = [
  ["Show the Connect Card", "customer.connect_card.open", "/connect"],
  ["What is your WhatsApp number?", "customer.contact.whatsapp", "https://wa.me/919636100337"],
  ["Where is your Pilani farm located?", "customer.location.pilani", context.farmMapsUrl],
  ["Open the 3D farm tour", "customer.navigation.farm_tour", "/experience-3d"],
  ["Where is my order?", "customer.account.order_history_guidance", "/dashboard"],
  ["I want to speak to a human", "customer.support.human_escalation", "/contact"],
  ["How can I place an order?", "customer.checkout.guidance", "/store"],
  ["Open the store", "customer.navigation.store", "/store"],
  ["Open our story", "customer.navigation.our_story", "/our-story"],
  ["Open the knowledge page", "customer.navigation.knowledge", "/knowledge"],
  ["Open corporate enquiries", "customer.navigation.corporate", "/corporate"],
  ["Open the community page", "customer.navigation.community", "/community"],
  ["Open the contact page", "customer.navigation.contact", "/contact"],
];

test("all native customer intent handlers return deterministic, well-shaped results", () => {
  for (const [message, skillId, href] of skillCases) {
    const result = executeLadoCustomerSkill(message, "en", context);
    assert.equal(result?.skillId, skillId, message);
    assert.equal(result?.executionMode, "deterministic", message);
    assert.ok(result?.reply.trim(), message);
    assert.ok(Array.isArray(result?.actions) && result.actions.length > 0, message);
    assert.ok(result?.actions.some((action) => action.href === href), message);
    assert.ok(Array.isArray(result?.suggestedQuestions), message);
    for (const action of result?.actions ?? []) {
      assert.ok(action.label.trim().length > 0, message);
      assert.match(action.href, /^(https:\/\/|\/)/, message);
      assert.doesNotMatch(action.href, /^(?:javascript|data|vbscript):/i, message);
    }
  }
});

test("native handlers localize replies and suggestions for supported locales", () => {
  for (const locale of ["en", "hi", "ma"]) {
    for (const message of ["Show the Connect Card", "What is your WhatsApp number?", "Where is my order?", "How can I place an order?"]) {
      const result = executeLadoCustomerSkill(message, locale, context);
      assert.ok(result?.reply, locale + " " + message);
      assert.equal(result?.executionMode, "deterministic");
    }
  }
});

test("malicious social profile URLs fail closed instead of becoming customer actions", () => {
  for (const href of ["javascript:alert(1)", "data:text/html,hello", "http://unsafe.example", "//evil.example/path", "https://user:pass@example.test"]) {
    const result = executeLadoCustomerSkill("Show all social media links", "en", {
      ...context,
      socialLinks: [{ name: "Instagram", href }],
    });
    assert.equal(result, null, href);
  }
});

test("malicious and malformed farm map URLs fail closed", () => {
  for (const farmMapsUrl of ["javascript:alert(1)", "data:text/html,hello", "http://maps.example.test", "//evil.example", "https://user:pass@maps.example.test"]) {
    assert.equal(executeLadoCustomerSkill("Where is your Pilani farm located?", "en", { ...context, farmMapsUrl }), null);
  }
});

test("WhatsApp destination must be a plausible phone number matching its display value", () => {
  for (const whatsappNumber of ["", "123", "1234567890123456", "+91 96361 00338", "<script>12345678</script>"]) {
    assert.equal(executeLadoCustomerSkill("What is your WhatsApp number?", "en", { ...context, whatsappNumber }), null);
  }
  for (const whatsappDisplay of ["", "12345678", "<b>+91 96361 00337</b>", "+91 96361 00338"]) {
    assert.equal(executeLadoCustomerSkill("What is your WhatsApp number?", "en", { ...context, whatsappDisplay }), null);
  }
});

test("social profile metadata rejects empty or oversized names and unsafe hrefs", () => {
  assert.equal(executeLadoCustomerSkill("Show social media links", "en", { ...context, socialLinks: [{ name: " ", href: "https://example.test" }] }), null);
  assert.equal(executeLadoCustomerSkill("Show social media links", "en", { ...context, socialLinks: [{ name: "x".repeat(41), href: "https://example.test" }] }), null);
  assert.equal(executeLadoCustomerSkill("Show social media links", "en", { ...context, socialLinks: [{ name: "Instagram", href: "https://example.test/" + "x".repeat(2050) }] }), null);
});

test("customer messages at the length boundary are bounded and unknown requests remain unresolved", () => {
  assert.equal(executeLadoCustomerSkill("x".repeat(2001), "en", context), null);
  assert.equal(executeLadoCustomerSkill("x".repeat(2000), "en", context), null);
  assert.equal(executeLadoCustomerSkill("Tell me a joke", "en", context), null);
  assert.equal(executeLadoCustomerSkill("What is the current price of ghee?", "en", context), null);
});

test("untrusted writing-system and locale inputs cannot bypass validation", () => {
  assert.equal(executeLadoCustomerSkill("Open Instagram", "fr", context), null);
  assert.equal(executeLadoCustomerSkill("Open Instagram", "en", null), null);
  assert.equal(executeLadoCustomerSkill("Open Instagram", "en", { ...context, socialLinks: [{ name: "Instagram", href: "https://example.test", handle: "<script>" }] }), null);
  const unknownScript = executeLadoCustomerSkill("Show Instagram", "en", { ...context, unknownWritingSystem: true });
  assert.deepEqual(unknownScript?.suggestedQuestions, []);
});
