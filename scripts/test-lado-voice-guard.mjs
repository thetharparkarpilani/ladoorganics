import test from "node:test";
import assert from "node:assert/strict";
import { auditHumanVoice, normalizeAsciiPunctuation } from "../src/lib/lado-voice-guard.ts";

test("flags classic AI slop and Lado cliché phrases below human threshold", () => {
  const sloppy = `Namaste dear Lado Community family! We want to share a gentle reminder about our vibrant tapestry of tradition — it's not just ghee, it's a holistic journey. Mindful souls can delve into complete transparency and trust shining proudly in today's fast-paced world.`;
  const res = auditHumanVoice(sloppy, "community");
  assert.equal(res.passed, false);
  assert.ok(res.score < 50, `expected < 50, got ${res.score}`);
  assert.ok(res.slopHitsCount >= 5, `expected >= 5 slop hits, got ${res.slopHitsCount}`);
});

test("passes natural human-written Pilani farm post at >= 85 with 0 slop hits", () => {
  const human = `We finished churning this morning's Tharparkar milk batch in Pilani before the sun climbed too high.

Warm winter air changes how quickly curd sets in the clay pot, so we keep it covered overnight and churn slow with the wooden mathani right after dawn. One litre takes patience, not shortcuts.

How do you like using fresh ghee at home when the weather turns cold?`;
  const res = auditHumanVoice(human, "community");
  assert.equal(res.slopHitsCount, 0, `unexpected hits: ${res.flaggedPhrases.join(", ")}`);
  assert.ok(res.score >= 85, `expected >= 85, got ${res.score} (${res.structuralWarnings.join("; ")})`);
  assert.equal(res.passed, true);
});

test("normalizeAsciiPunctuation strips em dashes, en dashes, and curly quotes", () => {
  assert.equal(normalizeAsciiPunctuation("Ghee — pure\u201d \u2018bilona\u2019 3\u20135 days"), 'Ghee, pure" \'bilona\' 3-5 days');
});

test("blog audit checks H2 headings and rejects emoji headings", () => {
  const badBlog = `## 🐄 Heritage Ghee\nShort body without enough Pilani detail.`;
  const res = auditHumanVoice(badBlog, "blog");
  assert.equal(res.passed, false);
  assert.ok(res.structuralWarnings.some((w) => w.includes("emoji") || w.includes("H2")));
});
