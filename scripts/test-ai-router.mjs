import test from "node:test";
import assert from "node:assert/strict";
import {
  CIRCUIT_COOLDOWN_MS,
  evaluateBudgetGuard,
  getCircuitState,
  normalizeRouterMode,
  recordProviderFailure,
  recordProviderSuccess,
  resetAllCircuits,
  selectSmartProvider,
} from "../src/lib/ai-router.ts";

test("auto mode selects local_gemma when worker is online and idle", () => {
  resetAllCircuits();
  const d = selectSmartProvider({
    mode: "auto",
    localWorkerOnline: true,
    localQueueDepth: 0,
    geminiConfigured: true,
    usedTokens: 0,
    dailyCap: 100_000,
  });
  assert.equal(d.selected, "local_gemma");
  assert.equal(d.fallbackReason, null);
  assert.deepEqual(d.fallbackChain, ["local_gemma", "gemini", "self_mind"]);
});

test("auto and local_preferred immediately fail over to Gemini when local worker is offline", () => {
  resetAllCircuits();
  for (const mode of ["auto", "local_preferred"]) {
    const d = selectSmartProvider({
      mode,
      localWorkerOnline: false,
      geminiConfigured: true,
      usedTokens: 1000,
      dailyCap: 100_000,
    });
    assert.equal(d.selected, "gemini");
    assert.equal(d.fallbackReason, "local_worker_offline");
  }
});

test("local_only honors explicit offline queueing without spending cloud tokens", () => {
  resetAllCircuits();
  const d = selectSmartProvider({
    mode: "local_only",
    localWorkerOnline: false,
    geminiConfigured: true,
  });
  assert.equal(d.selected, "local_gemma");
  assert.deepEqual(d.fallbackChain, ["local_gemma"]);
});

test("circuit breaker trips after 3 failures and auto-probes in HALF_OPEN after cooldown", () => {
  resetAllCircuits();
  const t0 = 1_000_000;
  recordProviderFailure("gemini", t0);
  recordProviderFailure("gemini", t0 + 1000);
  assert.equal(getCircuitState("gemini", t0 + 2000).state, "CLOSED");
  recordProviderFailure("gemini", t0 + 3000);
  assert.equal(getCircuitState("gemini", t0 + 4000).state, "OPEN");

  // While OPEN, router skips Gemini cleanly to self_mind.
  const dOpen = selectSmartProvider({
    mode: "cloud_only",
    localWorkerOnline: false,
    geminiConfigured: true,
    nowMs: t0 + 5000,
  });
  assert.equal(dOpen.selected, "self_mind");
  assert.equal(dOpen.fallbackReason, "gemini_circuit_open");

  // After cooldown, state becomes HALF_OPEN and success closes it.
  assert.equal(getCircuitState("gemini", t0 + 3000 + CIRCUIT_COOLDOWN_MS + 1).state, "HALF_OPEN");
  recordProviderSuccess("gemini");
  assert.equal(getCircuitState("gemini", t0 + 3000 + CIRCUIT_COOLDOWN_MS + 2).state, "CLOSED");
});

test("budget guard warns at 80% and degrades to self_mind above daily cap", () => {
  resetAllCircuits();
  assert.equal(evaluateBudgetGuard({ usedTokens: 79_000, dailyCap: 100_000 }), "ok");
  assert.equal(evaluateBudgetGuard({ usedTokens: 82_000, dailyCap: 100_000 }), "warning");
  assert.equal(evaluateBudgetGuard({ usedTokens: 96_000, dailyCap: 100_000, estimatedTokens: 8_000 }), "degraded");

  const d = selectSmartProvider({
    mode: "auto",
    localWorkerOnline: false,
    geminiConfigured: true,
    usedTokens: 98_000,
    dailyCap: 100_000,
    estimatedTokens: 5_000,
  });
  assert.equal(d.selected, "self_mind");
  assert.equal(d.budgetStatus, "degraded");
});

test("normalizeRouterMode maps legacy UI labels safely", () => {
  assert.equal(normalizeRouterMode("local_gemma"), "local_preferred");
  assert.equal(normalizeRouterMode("cloud_gemini"), "cloud_only");
  assert.equal(normalizeRouterMode("local_only"), "local_only");
  assert.equal(normalizeRouterMode(undefined), "auto");
});
