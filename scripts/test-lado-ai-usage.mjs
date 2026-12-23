import test from "node:test";
import assert from "node:assert/strict";
import { buildLadoAiUsageEvent, recordLadoAiUsage } from "../src/lib/lado-ai-usage.ts";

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
