import test from "node:test";
import assert from "node:assert/strict";
import { handleConversationalIntent, splitGreetingPrefix, greetingPrefixFor, appendContinuationPrompt } from "../src/lib/lado-ai-conversation.ts";

test("greeting prefix is separated without losing the substantive question", () => {
  assert.deepEqual(splitGreetingPrefix("  Namaste! How is Bilona ghee made?  "), { hadGreeting: true, remainder: "How is Bilona ghee made?" });
  assert.deepEqual(splitGreetingPrefix("Hello, "), { hadGreeting: true, remainder: "" });
  assert.deepEqual(splitGreetingPrefix("What is the price?"), { hadGreeting: false, remainder: "What is the price?" });
});

test("pure greetings resolve deterministically in all supported locales", () => {
  for (const locale of ["en", "hi", "ma"]) {
    const result = handleConversationalIntent("Namaste!", [], locale);
    assert.equal(result?.kind, "greeting");
    assert.ok(result?.reply);
    assert.equal(result?.suggestedQuestions.length, 3);
    assert.ok(result?.actionKeys.includes("store"));
  }
  assert.equal(greetingPrefixFor("en"), "Namaste! ");
  assert.equal(greetingPrefixFor("hi"), "नमस्ते! ");
  assert.equal(greetingPrefixFor("ma"), "खम्मा घणी! ");
});

test("capability, gratitude and goodbye intents are distinct and localized", () => {
  const cases = [
    ["What can you help me with?", "capabilities"],
    ["Thank you so much", "gratitude"],
    ["Goodbye", "goodbye"],
  ];
  for (const [message, kind] of cases) {
    for (const locale of ["en", "hi", "ma"]) {
      const result = handleConversationalIntent(message, [], locale);
      assert.equal(result?.kind, kind, locale + " " + message);
      assert.ok(result?.reply);
      assert.equal(result?.suggestedQuestions.length, 3);
      assert.ok(result?.actionKeys.length > 0);
    }
  }
});

test("contextual continuation uses recent conversation history and does not guess an unrelated topic", () => {
  const ghee = handleConversationalIntent("yes, tell me more", [{ role: "user", content: "Tell me about A2 Bilona Ghee" }], "en");
  assert.equal(ghee?.kind, "continuation");
  assert.match(ghee?.reply ?? "", /Bilona/i);
  const dhoop = handleConversationalIntent("continue", [{ role: "user", content: "How do I burn dhoop safely?" }], "en");
  assert.match(dhoop?.reply ?? "", /heat-resistant/i);
  const noContext = handleConversationalIntent("yes", [], "en");
  assert.equal(noContext?.kind, "continuation");
  assert.ok(noContext?.reply);
});

test("page-aware greeting mentions only supported page context", () => {
  const store = handleConversationalIntent("Hello", [], "en", "/store");
  assert.match(store?.reply ?? "", /browsing the store/i);
  const tour = handleConversationalIntent("Hello", [], "en", "/experience-3d/tour");
  assert.match(tour?.reply ?? "", /exploring our 3D farm/i);
  const other = handleConversationalIntent("Hello", [], "en", "/contact");
  assert.doesNotMatch(other?.reply ?? "", /browsing the store|exploring our 3D farm/i);
});

test("unrelated substantive questions are left for the next resolver", () => {
  for (const message of ["What is the current price of ghee?", "Track my order", "Explain the refund policy", "Tell me a joke"]) {
    assert.equal(handleConversationalIntent(message, [], "en"), null, message);
  }
});

test("continuation prompts remain bounded and localized", () => {
  for (const locale of ["en", "hi", "ma"]) {
    const reply = appendContinuationPrompt("Verified answer.", "A2 Bilona Ghee process", locale);
    assert.ok(reply.startsWith("Verified answer."));
    assert.ok(reply.length < 1000);
  }
});
