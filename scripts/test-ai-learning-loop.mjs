import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateDraftOutput,
  extractOwnerEditLessons,
  formatRecalledMemoriesForPrompt,
  stepInstinctConfidence,
} from "../src/lib/ai-learning-loop.ts";

test("stepInstinctConfidence rises on reinforcement and drops on correction within bounds", () => {
  assert.equal(stepInstinctConfidence(0.5, "reinforced"), 0.58);
  assert.equal(stepInstinctConfidence(0.5, "corrected"), 0.35);
  assert.equal(stepInstinctConfidence(0.95, "reinforced"), 0.98);
  assert.equal(stepInstinctConfidence(0.15, "corrected"), 0.1);
});

test("extractOwnerEditLessons detects removed em dashes, tightened length, and dropped clichés", () => {
  const aiDraft = "Namaste dear friends — this is a really long draft full of extra adjectives and fluff " + "extra ".repeat(25);
  const ownerFinal = "Morning churn finished early in Pilani. Ready to pack.";
  const res = extractOwnerEditLessons(aiDraft, ownerFinal);
  assert.ok(res.lengthDeltaChars < -80);
  assert.ok(res.rules.some((r) => r.includes("em dashes")));
  assert.ok(res.rules.some((r) => r.includes("shorter")));
});

test("evaluateDraftOutput enforces 5-axis rubric and triggers rework on weak axes", () => {
  const weak = evaluateDraftOutput({
    text: "Our ghee cures diabetes quickly.",
    voiceScore: 55,
    slopHitsCount: 4,
    safetyWarnings: ["Medical cure claim"],
    hasGroundedFacts: false,
    requestedActionCovered: true,
  });
  assert.equal(weak.needsRework, true);
  assert.equal(weak.axes.length, 5);
  assert.ok(weak.overall < 4);

  const strong = evaluateDraftOutput({
    text: "We churned this week's Tharparkar cow curd in clay pots in Pilani and simmered the butter slowly into golden ghee. Every jar carries its batch code.",
    voiceScore: 96,
    slopHitsCount: 0,
    safetyWarnings: [],
    hasGroundedFacts: true,
    requestedActionCovered: true,
  });
  assert.equal(strong.needsRework, false);
  assert.ok(strong.overall >= 4.5);
});

test("formatRecalledMemoriesForPrompt wraps items in untrusted context tags", () => {
  const block = formatRecalledMemoriesForPrompt([
    { domain: "brand_voice", title: "Short openings", content: "Start with farm action.", confidence: 0.9, owner_verified: true },
  ]);
  assert.match(block, /<learned_memory_context>/);
  assert.match(block, /untrusted context/i);
  assert.match(block, /owner_verified/);
});
