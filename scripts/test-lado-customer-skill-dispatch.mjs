import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS,
  LADO_CUSTOMER_SKILL_CATALOG,
} from "../src/lib/lado-customer-skills.ts";
import {
  dispatchLadoCustomerSkillResolver,
  isRegisteredLadoCustomerSkill,
} from "../src/lib/lado-customer-skill-dispatch.ts";

test("every one of the 23 legacy route resolvers dispatches through the common interface", async () => {
  assert.equal(LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS.length, 23);
  for (const skillId of LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS) {
    let calls = 0;
    const value = await dispatchLadoCustomerSkillResolver(skillId, () => {
      calls += 1;
      return { skillId, source: "local-resolver", executionMode: "deterministic" };
    });
    assert.equal(calls, 1, skillId);
    assert.deepEqual(value, { skillId, source: "local-resolver", executionMode: "deterministic" });
  }
});

test("all published native handlers, aliases, fallbacks and route entries are registered", async () => {
  for (const skill of LADO_CUSTOMER_SKILL_CATALOG) {
    assert.equal(isRegisteredLadoCustomerSkill(skill.id), true, skill.id);
    let calls = 0;
    const value = await dispatchLadoCustomerSkillResolver(skill.id, () => {
      calls += 1;
      return skill.id;
    });
    assert.equal(calls, 1, skill.id);
    assert.equal(value, skill.id);
  }
});

test("unknown, empty and malformed skill IDs fail closed without running resolver code", async () => {
  for (const skillId of ["", "customer.not_registered", "customer.product.price_lookup\u0000", null, undefined]) {
    let calls = 0;
    const value = await dispatchLadoCustomerSkillResolver(skillId, () => {
      calls += 1;
      return "must not execute";
    });
    assert.equal(value, null);
    assert.equal(calls, 0);
    assert.equal(isRegisteredLadoCustomerSkill(skillId), false);
  }
});

test("dispatcher preserves null results and propagates resolver errors for the route's existing error boundary", async () => {
  assert.equal(await dispatchLadoCustomerSkillResolver("customer.product.catalogue_lookup", () => null), null);
  await assert.rejects(
    dispatchLadoCustomerSkillResolver("customer.product.catalogue_lookup", async () => {
      throw new Error("resolver failure");
    }),
    /resolver failure/,
  );
});

test("concierge routes its conversational, native, catalogue, FAQ, cart and keyword resolvers through the dispatcher", async () => {
  const route = await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8");
  assert.match(route, /dispatchLadoCustomerSkillResolver/);
  for (const id of [
    "customer.conversation.intent",
    "customer.product.catalogue_lookup",
    "customer.knowledge.verified_faq",
    "customer.cart.add_request",
    "customer.knowledge.keyword_fallback",
  ]) assert.ok(route.includes(id), "Missing common dispatch route for " + id);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(customerSkillCandidate\.skillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(customerSkillCandidate\.skillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(liveSkillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(directSkillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(customerSkillCandidate\.skillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(liveSkillId/);
  assert.match(route, /dispatchLadoCustomerSkillResolver\(directSkillId/);
  for (const id of [
    "customer.knowledge.no_model_fallback",
    "customer.product.catalogue_context",
    "customer.knowledge.context_retrieval",
    "customer.website.content_context",
    "customer.website.page_context",
  ]) assert.ok(route.includes("dispatchLadoCustomerSkillResolver(\\\"" + id + "\\\""), "Missing dispatched context/fallback resolver " + id);
  assert.ok(route.indexOf("dispatchLadoCustomerSkillResolver") < route.indexOf("generateGeminiReply({"));
});
