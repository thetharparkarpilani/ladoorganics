import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../src/components/GlobalSiteChrome.tsx", import.meta.url),
  "utf8"
);
const bagButton = source.match(/<button className="lado-global-bag"[\\s\\S]*?<\\/button>/)?.[0];

test("bag button keeps its visible label in its accessible name", () => {
  assert.ok(bagButton, "global bag button must exist");
  assert.doesNotMatch(bagButton, /aria-label=/);
  assert.match(bagButton, /\{labels\.bag\}/);
  assert.match(bagButton, /className="sr-only"/);
  assert.match(bagButton, /\{itemCount\}/);
});
