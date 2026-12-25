import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { executeLadoCustomerSkill, LADO_CUSTOMER_SKILL_CATALOG, LADO_CUSTOMER_SKILL_HANDLER_IDS, LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS, LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS, LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS, LADO_CUSTOMER_FALLBACK_SKILL_IDS } from "../src/lib/lado-customer-skills.ts";
import { LADO_SOCIAL_LINKS } from "../src/lib/lado-social-links.ts";

const context = {
  socialLinks: LADO_SOCIAL_LINKS,
  farmMapsUrl: "https://maps.example.test/lado-pilani",
  whatsappNumber: "+91 96361 00337",
  whatsappDisplay: "+91 96361 00337",
};

test("customer skill catalogue distinguishes native handlers from legacy route-resolver metadata", () => {
  assert.equal(LADO_CUSTOMER_SKILL_CATALOG.length, 45);
  assert.equal(LADO_CUSTOMER_SKILL_HANDLER_IDS.length, 8);
  assert.equal(LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS.length, 37);
  assert.equal(LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS.length, 23);
  assert.equal(LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS.length, 13);
  assert.equal(LADO_CUSTOMER_FALLBACK_SKILL_IDS.length, 1);
  assert.equal(new Set(LADO_CUSTOMER_SKILL_HANDLER_IDS).size, 8);
  assert.equal(new Set(LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS).size, 37);
  assert.equal(LADO_CUSTOMER_SKILL_HANDLER_IDS.some((id) => LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS.includes(id)), false);
  assert.equal(new Set(LADO_CUSTOMER_SKILL_CATALOG.map((skill) => skill.id)).size, 45);
  for (const skill of LADO_CUSTOMER_SKILL_CATALOG) {
    assert.equal(skill.executionMode, "deterministic");
    const expectedImplementation = LADO_CUSTOMER_SKILL_HANDLER_IDS.includes(skill.id) ? "native_handler"
      : LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS.includes(skill.id) ? "native_handler_alias"
      : LADO_CUSTOMER_FALLBACK_SKILL_IDS.includes(skill.id) ? "native_fallback"
      : "concierge_route_resolver";
    assert.equal(skill.implementation, expectedImplementation);
    assert.equal(skill.requiresApproval, false);
    assert.ok(skill.requiredPermissions.length > 0);
    assert.equal(skill.inputSchema.type, "object");
    assert.equal(skill.outputSchema.type, "object");
    assert.ok(skill.errorHandling.length > 0);
    assert.equal(skill.version, 1);
  }
});

test("every legacy route-skill catalogue entry is referenced by the concierge deterministic resolver path", async () => {
  const route = (await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  const legacyRouteIds = LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS;
  for (const id of legacyRouteIds) {
    assert.ok(route.includes(id), "Missing concierge resolver mapping for " + id);
  }
  const customerSkillModule = await readFile(new URL("../src/lib/lado-customer-skills.ts", import.meta.url), "utf8");
  assert.match(customerSkillModule, /safeSkillFailure/);
  assert.match(customerSkillModule, /customer\.skill\.execution_error/);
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
    "customer.account.order_history_guidance",
    "customer.checkout.guidance",
    "customer.support.human_escalation",
    "customer.knowledge.product_storage",
    "customer.knowledge.payment_methods",
    "customer.knowledge.product_specifications",
    "customer.knowledge.order_policy",
    "customer.product.a2_bilona_ghee",
    "customer.product.dhoop",
    "customer.product.vermicompost",
    "customer.product.milk",
    "customer.product.kesar",
    "customer.social_profile.instagram",
    "customer.social_profile.facebook",
    "customer.social_profile.youtube",
    "customer.social_profile.pinterest",
    "customer.social_profile.threads",
    "customer.social_profile.x",
    "customer.navigation.store",
    "customer.navigation.farm_tour",
    "customer.navigation.our_story",
    "customer.navigation.knowledge",
    "customer.navigation.corporate",
    "customer.navigation.community",
    "customer.navigation.contact",
    "customer.skill.execution_error",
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
  assert.equal(instagram?.skillId, "customer.social_profile.instagram");
  assert.equal(instagram?.actions.length, 2);
  assert.equal(instagram?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Instagram")?.href);
  const facebook = executeLadoCustomerSkill("Open Facebook", "en", context);
  assert.equal(facebook?.skillId, "customer.social_profile.facebook");
  assert.equal(facebook?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Facebook")?.href);
  const pinterest = executeLadoCustomerSkill("Open Pinterest", "en", context);
  assert.equal(pinterest?.skillId, "customer.social_profile.pinterest");
  assert.equal(pinterest?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Pinterest")?.href);
  const threads = executeLadoCustomerSkill("Open Threads", "en", context);
  assert.equal(threads?.skillId, "customer.social_profile.threads");
  assert.equal(threads?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "Threads")?.href);
  const youtube = executeLadoCustomerSkill("How can I subscribe on YouTube?", "en", context);
  assert.equal(youtube?.skillId, "customer.social_profile.youtube");
  assert.equal(youtube?.actions[0].href, LADO_SOCIAL_LINKS.find((profile) => profile.name === "YouTube")?.href);
  const x = executeLadoCustomerSkill("Open X", "en", context);
  assert.equal(x?.skillId, "customer.social_profile.x");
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
  assert.equal(tour?.skillId, "customer.navigation.farm_tour");
  assert.equal(tour?.actions[0].href, "/experience-3d");
});

test("account, support and checkout requests resolve through local skills", () => {
  const order = executeLadoCustomerSkill("Where is my order and invoice?", "en", context);
  assert.equal(order?.skillId, "customer.account.order_history_guidance");
  assert.ok(order?.actions.some((action) => action.href === "/dashboard"));

  const support = executeLadoCustomerSkill("I want to speak to a human", "en", context);
  assert.equal(support?.skillId, "customer.support.human_escalation");
  assert.ok(support?.actions.some((action) => action.href === "https://wa.me/919636100337"));
  assert.ok(support?.actions.some((action) => action.href === "/contact"));

  const checkout = executeLadoCustomerSkill("How can I place an order?", "en", context);
  assert.equal(checkout?.skillId, "customer.checkout.guidance");
  assert.ok(checkout?.actions.some((action) => action.href === "/store"));
});

test("each public navigation destination resolves to its own registered skill", () => {
  const cases = [
    ["Open the store", "customer.navigation.store", "/store"],
    ["Open our story", "customer.navigation.our_story", "/our-story"],
    ["Open the knowledge page", "customer.navigation.knowledge", "/knowledge"],
    ["Open corporate enquiries", "customer.navigation.corporate", "/corporate"],
    ["Open the community page", "customer.navigation.community", "/community"],
    ["Open the contact page", "customer.navigation.contact", "/contact"],
  ];
  for (const [message, skillId, href] of cases) {
    const result = executeLadoCustomerSkill(message, "en", context);
    assert.equal(result?.skillId, skillId, message);
    assert.equal(result?.actions[0].href, href, message);
  }
});
test("customer skill runtime rejects invalid input and incomplete public context", () => {
  assert.equal(executeLadoCustomerSkill("", "en", context), null);
  assert.equal(executeLadoCustomerSkill("Open Instagram", "fr", context), null);
  assert.equal(executeLadoCustomerSkill("Open Instagram", "en", { ...context, socialLinks: null }), null);
  assert.equal(executeLadoCustomerSkill("Open Instagram", "en", { ...context, farmMapsUrl: "javascript:alert(1)" }), null);
  assert.equal(executeLadoCustomerSkill("x".repeat(2001), "en", context), null);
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
  const route = (await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  assert.match(route, /executeLadoCustomerSkill/);
  assert.ok(route.includes('const keywordMatch = !otherScript\n    ? await dispatchLadoCustomerSkillResolver("customer.knowledge.keyword_fallback"'));
  assert.ok(route.indexOf("const keywordMatch =") < route.indexOf("generateGeminiReply({"));
  assert.doesNotMatch(route, /generateGeminiStructured/);
  assert.match(route, /if \(!geminiActive && !reply && openai\)/);
  assert.match(route, /Follow-up chips are optional UX\. Keep them local/);
});

test("concierge tags existing deterministic resolvers and marks only advanced generation external", async () => {
  const route = (await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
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
    "customer.product.a2_bilona_ghee",
    "customer.product.dhoop",
    "customer.product.vermicompost",
    "customer.product.milk",
    "customer.product.kesar",
    "customer.knowledge.product_storage",
    "customer.knowledge.payment_methods",
    "customer.knowledge.product_specifications",
    "customer.knowledge.order_policy",
  ]) assert.ok(route.includes(id), id);
  assert.match(route, /executionMode: "external_ai"/);
  assert.match(route, /customer\.product\.catalogue_context/);
  assert.match(route, /customer\.knowledge\.context_retrieval/);
});

test("deterministic customer skill module has no model provider dependency and runs before model fallback", async () => {
  const skillModule = await readFile(new URL("../src/lib/lado-customer-skills.ts", import.meta.url), "utf8");
  const route = (await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  assert.doesNotMatch(skillModule, /OpenAI|Gemini|api[_-]?key|fetch\s*\(/i);
  const providerIndex = route.indexOf("generateGeminiReply({");
  assert.ok(providerIndex > 0);
  for (const localResolver of [
    "executeLadoCustomerSkill(lookupQuery",
    "answerFromLiveCatalog(lookupQuery",
    "findLocalAnswer(lookupQuery",
    "getCartSuggestion(message, locale)",
  ]) assert.ok(route.indexOf(localResolver) < providerIndex, localResolver);
  assert.match(route, /recordLadoDeterministicSkillExecution/);
});
