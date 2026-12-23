import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildLadoAiUsageEvent, recordLadoAiUsage, recordLadoDeterministicSkillExecution } from "../src/lib/lado-ai-usage.ts";

test("Gemini usage is explicitly estimated from character counts when provider tokens are unavailable", () => {
  const event = buildLadoAiUsageEvent({
    provider: "gemini",
    model: "gemini-3.8-flash",
    status: "success",
    inputCharacters: 101,
    outputCharacters: 41,
    durationMs: 950,
  });
  assert.equal(event.eventType, "concierge.ai_provider_call");
  assert.equal(event.details.token_measurement, "character_estimate");
  assert.equal(event.details.estimated_prompt_tokens, 26);
  assert.equal(event.details.estimated_completion_tokens, 11);
  assert.equal(event.details.estimated_total_tokens, 37);
  assert.equal(event.details.total_tokens, null);
  assert.equal(event.details.customer_content_stored, false);
});

test("OpenAI provider-reported token counts take precedence over estimates", () => {
  const event = buildLadoAiUsageEvent({
    provider: "openai",
    model: "gpt-4o-mini",
    status: "success",
    inputCharacters: 400,
    outputCharacters: 100,
    durationMs: 1200,
    promptTokens: 85,
    completionTokens: 22,
    totalTokens: 107,
  });
  assert.equal(event.details.token_measurement, "provider_reported");
  assert.equal(event.details.prompt_tokens, 85);
  assert.equal(event.details.completion_tokens, 22);
  assert.equal(event.details.total_tokens, 107);
  assert.equal(event.details.estimated_total_tokens, null);
});

test("failed provider attempts are recorded as warnings without customer content", () => {
  const event = buildLadoAiUsageEvent({
    provider: "gemini",
    model: "gemini-3.8-flash",
    status: "failure",
    inputCharacters: 400,
    outputCharacters: 0,
    durationMs: 5000,
  });
  assert.equal(event.severity, "warning");
  assert.equal(event.details.status, "failure");
  assert.equal(event.details.customer_content_stored, false);
  assert.equal("message" in event.details, false);
  assert.equal("email" in event.details, false);
  assert.equal("phone" in event.details, false);
  assert.equal("order_id" in event.details, false);
});

test("usage telemetry failures do not interrupt customer requests", async () => {
  let called = 0;
  await recordLadoAiUsage({
    query: async () => { called += 1; throw new Error("database unavailable"); },
  }, {
    provider: "gemini",
    model: "gemini-3.8-flash",
    status: "success",
    inputCharacters: 10,
    outputCharacters: 10,
    durationMs: 10,
  });
  assert.equal(called, 1);
});

test("usage event stores only aggregate metadata, never prompts or personal identifiers", () => {
  const event = buildLadoAiUsageEvent({
    provider: "openai",
    model: "gpt-4o-mini",
    status: "success",
    inputCharacters: 999,
    outputCharacters: 199,
    durationMs: 10,
  });
  const serialized = JSON.stringify(event);
  assert.doesNotMatch(serialized, /customer@example\.com|9636100337|order-123|prompt text/i);
  assert.match(serialized, /customer_content_stored/);
});

test("concierge records one privacy-safe provider event and uses one Gemini model attempt", async () => {
  const route = await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8");
  const gemini = await readFile(new URL("../src/lib/gemini.ts", import.meta.url), "utf8");
  const controlPlane = await readFile(new URL("../src/app/api/admin/ai/control-plane/route.ts", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../src/components/AdminAIMissionControl.tsx", import.meta.url), "utf8");

  assert.match(route, /recordLadoAiUsage/);
  assert.match(route, /singleAttempt: true/);
  assert.match(route, /maxRetries: 0/);
  assert.match(route, /if \(!geminiActive && !reply && openai\)/);
  assert.match(gemini, /singleAttempt\?: boolean/);
  assert.match(gemini, /singleAttempt: params\.singleAttempt/);
  assert.match(controlPlane, /event_type='concierge\.ai_provider_call'/);
  assert.match(controlPlane, /event_type='concierge\.skill_executed'/);
  assert.match(dashboard, /Deterministic skill runs/);
  assert.match(controlPlane, /aiUsage: aiUsage\.rows\[0\]/);
  assert.match(dashboard, /Customer Concierge AI usage/);
  assert.match(dashboard, /No prompt text, customer messages, emails, phone numbers or order identifiers are stored/);
});

test("deterministic skill execution logs record skill IDs but never customer content or provider calls", async () => {
  let captured;
  await recordLadoDeterministicSkillExecution({
    query: async (sql, values) => { captured = { sql, values }; },
  }, { skillIds: ["customer.product.price_lookup", "customer.product.price_lookup", "customer.checkout.guidance"] });

  assert.match(captured.sql, /INSERT INTO public\.central_ai_events/);
  assert.equal(captured.values[0], "concierge.skill_executed");
  const details = JSON.parse(captured.values[4]);
  assert.deepEqual(details.skill_ids, ["customer.product.price_lookup", "customer.checkout.guidance"]);
  assert.equal(details.skill_count, 2);
  assert.equal(details.execution_mode, "deterministic");
  assert.equal(details.ai_provider_called, false);
  assert.equal(details.external_actions_taken, false);
  assert.equal(details.customer_content_stored, false);
  assert.equal("message" in details, false);
  assert.equal("email" in details, false);
  assert.equal("phone" in details, false);
});

