import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");
const scriptSrc = config.split("\n").find((line) => line.includes('"script-src '));

test("CSP permits WebAssembly compilation without enabling unrestricted eval", () => {
  assert.ok(scriptSrc, "script-src directive must exist");
  assert.ok(scriptSrc.includes("'wasm-unsafe-eval'"));
  assert.ok(!scriptSrc.includes("'unsafe-eval'"));
});
