import assert from "node:assert/strict";

process.env.GEMINI_API_KEY = "lado-test-key";
const originalFetch = globalThis.fetch;
const calls = [];
let singleAttemptMode = false;

globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const body = typeof init?.body === "string"
    ? init.body
    : input instanceof Request
      ? await input.clone().text()
      : "";
  calls.push({ url, body });

  if (url.includes("/interactions")) {
    return new Response(
      JSON.stringify({ error: { code: 503, message: "mock Interactions transport unavailable", status: "UNAVAILABLE" } }),
      {
        status: 503,
        headers: { "content-type": "application/json", "retry-after": singleAttemptMode ? "1" : "0" },
      },
    );
  }

  if (url.includes(":generateContent")) {
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              role: "model",
              parts: [{ text: '{"ok":true,"transport":"generateContent"}' }],
            },
            finishReason: "STOP",
          },
        ],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }

  throw new Error(`Unexpected Gemini request URL in test: ${url}`);
};

try {
  const { generateGeminiStructured } = await import("../src/lib/gemini.ts");
  const result = await generateGeminiStructured({
    prompt: "Return a JSON object confirming the transport fallback.",
    schema: {
      type: "object",
      properties: {
        ok: { type: "boolean" },
        transport: { type: "string" },
      },
      required: ["ok", "transport"],
      additionalProperties: false,
    },
    maxOutputTokens: 64,
    timeoutMs: 20_000,
  });

  assert.deepEqual(result, { ok: true, transport: "generateContent" });
  assert.equal(calls.filter((call) => call.url.includes("/interactions")).length, 2);
  assert.equal(calls.filter((call) => call.url.includes(":generateContent")).length, 1);
  assert.ok(calls.at(-1)?.body.includes("responseJsonSchema"));

  const beforeSingleAttempt = calls.length;
  singleAttemptMode = true;
  await assert.rejects(generateGeminiStructured({
    prompt: "Single-attempt permission gate test.",
    schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
    maxOutputTokens: 64,
    timeoutMs: 5_000,
    singleAttempt: true,
  }));
  const singleAttemptCalls = calls.slice(beforeSingleAttempt);
  assert.equal(singleAttemptCalls.filter((call) => call.url.includes("/interactions")).length, 1);
  assert.equal(singleAttemptCalls.filter((call) => call.url.includes(":generateContent")).length, 0);
  assert.equal(singleAttemptCalls.length, 1);
  console.log("Gemini transport integration passed: default fallback works; owner-approved single-attempt mode makes one request and no fallback.");
} finally {
  globalThis.fetch = originalFetch;
}
