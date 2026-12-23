import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { executeLadoCustomerSkill, LADO_CUSTOMER_SKILL_CATALOG } from "../src/lib/lado-customer-skills.ts";
import { LADO_SOCIAL_LINKS } from "../src/lib/lado-social-links.ts";

const context = {
  socialLinks: LADO_SOCIAL_LINKS,
  farmMapsUrl: "https://maps.example.test/lado-pilani",
  whatsappNumber: "+91 96361 00337",
  whatsappDisplay: "+91 96361 00337",
};

test("customer skill registry contains executable, deterministic, public-read skills", () => {
  assert.equal(LADO_CUSTOMER_SKILL_CATALOG.length, 19);
  assert.equal(new Set(LADO_CUSTOMER_SKILL_CATALOG.map((skill) => skill.id)).size, 19);
  for (const skill of LADO_CUSTOMER_SKILL_CATALOG) {
    assert.equal(skill.executionMode, "deterministic");
    assert.equal(skill.requiresApproval, false);
    assert.ok(skill.requiredPermissions.length > 0);
    assert.equal(skill.version, 1);
  }
});

test("existing catalogue, FAQ, cart and context resolvers are registered as deterministic skills", () => {
  const ids = new Set(LADO_CUSTOMER_SKILL_CATALOG.map((skill) => skill.id));
  for (const id of [
    "customer.conversation.intent",
    "customer.product.catalogue_lookup",
    "customer.product.price_lookup",
    "customer.product.availability_lookup",
    "customer.knowledge.verified_faq",
    "customer.knowledge.shipping_policy",
    "customer.knowledge.return_policy",
    "customer.cart.add_request",
    "customer.knowledge.keyword_fallback",
    "customer.knowledge.no_model_fallback",
    "customer.product.catalogue_context",
    "customer.knowledge.context_retrieval",
    "customer.website.content_context",
    "customer.website.page_context",
  ]) assert.ok(ids.has(id), id);
});
test("general social question returns every official profile from the shared website registry", () => {
  const result = executeLadoCustomerSkill("What are all your social media links?", "en", context);
  assert.equal(result?.skillId, "customer.social_profiles.list");
  assert.equal(result?.executionMode, "deterministic");
  assert.equal(result?.actions.length, 7);
  for (const profile of LADO_SOCIAL_LINKS) {
    assert.ok(result?.actions.some((action) => action.label.startsWith(profile.name) && action.href === profile.href), profile.name);
  }
  assert.ok(result?.actions.some((action) => action.href === "/connect"));
});

test("platform-specific requests resolve only the requested official destination", () => {
  const instagram = executeLadoCustomerSkill("Please show me Instagram", "en", context);
  assert.equal(instagram?.actions.length, 2);
  assert.equal(instagram?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Instagram")?.href);
  const threads = executeLadoCustomerSkill("Open Threads", "en", context);
  assert.equal(threads?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Threads")?.href);
  const youtube = executeLadoCustomerSkill("How can I subscribe on YouTube?", "en", context);
  assert.equal(youtube?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "YouTube")?.href);
  const x = executeLadoCustomerSkill("Open X", "en", context);
  assert.equal(x?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "X")?.href);
});

test("Hindi and Marwari social queries receive local responses without model-generated suggestions", () => {
  const hindi = executeLadoCustomerSkill("सोशल मीडिया अकाउंट बताइए", "hi", context);
  assert.match(hindi?.reply || "", /आधिकारिक सोशल मीडिया/);
  assert.equal(hindi?.suggestedQuestions.length, 3);
  const marwari = executeLadoCustomerSkill("थांरा सोशल मीडिया लिंक काई है?", "ma", context);
  assert.match(marwari?.reply || "", /आधिकारिक सोशल मीडिया/);
  assert.equal(marwari?.suggestedQuestions.length, 3);
  const unknownScript = executeLadoCustomerSkill("Show your Instagram", "en", { ...context, unknownWritingSystem: true });
  assert.deepEqual(unknownScript?.suggestedQuestions, []);
});

test("Connect Card, WhatsApp, farm map and explicit website navigation are deterministic", () => {
  const card = executeLadoCustomerSkill("How do I share your Connect Card?", "en", context);
  assert.equal(card?.skillId, "customer.connect_card.open");
  assert.ok(card?.actions.some((action) => action.href === "/connect"));

  const whatsapp = executeLadoCustomerSkill("What is your WhatsApp number?", "en", context);
  assert.equal(whatsapp?.skillId, "customer.contact.whatsapp");
  assert.equal(whatsapp?.actions[0].href, "https://wa.me/919636100337");

  const location = executeLadoCustomerSkill("Where is your Pilani farm located?", "en", context);
  assert.equal(location?.skillId, "customer.location.pilani");
  assert.equal(location?.actions[0].href, context.farmMapsUrl);

  const tour = executeLadoCustomerSkill("Open the 3D farm tour", "en", context);
  assert.equal(tour?.skillId, "customer.navigation.website");
  assert.equal(tour?.actions[0].href, "/experience-3d");
});

test("unrelated and ambiguous questions do not get forced into a customer skill", () => {
  assert.equal(executeLadoCustomerSkill("Tell me a joke", "en", context), null);
  assert.equal(executeLadoCustomerSkill("What is the price of ghee?", "en", context), null);
  assert.equal(executeLadoCustomerSkill("Can you explain the next step?", "en", context), null);
  assert.equal(executeLadoCustomerSkill("I need an address for my parcel", "en", context), null);
});

test("customer deterministic skill module contains no external AI provider dependency", async () => {
  const source = await readFile(new URL("../src/lib/lado-customer-skills.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /openai|gemini|api[_-]?key|fetch\s*\(/i);
});

test("concierge uses deterministic skills and avoids a second model call for follow-up suggestions", async () => {
  const route = await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8");
  assert.match(route, /executeLadoCustomerSkill/);
  assert.doesNotMatch(route, /generateGeminiStructured/);
  assert.match(route, /if \(!geminiActive && !reply && openai\)/);
  assert.match(route, /Follow-up chips are optional UX\. Keep them local/);
});

test("concierge tags existing deterministic resolvers and marks only advanced generation external", async () => {
  const route = await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8");
  for (const id of [
    "customer.conversation.intent",
    "customer.product.price_lookup",
    "customer.product.availability_lookup",
    "customer.product.catalogue_lookup",
    "customer.knowledge.shipping_policy",
    "customer.knowledge.return_policy",
    "customer.knowledge.verified_faq",
    "customer.cart.add_request",
    "customer.knowledge.keyword_fallback",
    "customer.knowledge.no_model_fallback",
  ]) assert.ok(route.includes(id), id);
  assert.match(route, /executionMode: "external_ai"/);
  assert.match(route, /customer\.product\.catalogue_context/);
  assert.match(route, /customer\.knowledge\.context_retrieval/);
});
