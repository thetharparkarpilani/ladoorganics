import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
const inventory = JSON.parse(await readFile(new URL("../tests/route-inventory.json", import.meta.url), "utf8"));

const all = [...inventory.pages, ...inventory.routes];
test("route inventory has no duplicate source entries", () => {
  const paths = all.map(item => item.path);
  assert.equal(new Set(paths).size, paths.length);
});
test("every inventoried page and API route exists in the repository", () => {
  for (const item of all) assert.equal(existsSync(item.path), true, item.path);
});
test("every App Router page exports a default component", async () => {
  for (const item of inventory.pages) {
    const source = await readFile(item.path, "utf8");
    assert.match(source, /export\s+default\s+(?:async\s+)?function|export\s+default\s+(?:async\s+)?\(/, item.path);
  }
});
test("every API route exports at least one HTTP handler", async () => {
  const methods = /export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b|export\s+const\s+(?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s*=/;
  for (const item of inventory.routes) {
    const source = await readFile(item.path, "utf8");
    assert.match(source, methods, item.path);
  }
});
test("inventory classifies all routes into a known test domain", () => {
  const allowed = new Set(["admin","internal","authentication","customer-account","payments","community","public-api","public-page"]);
  for (const item of all) assert.ok(allowed.has(item.area), item.path + " has no valid test domain");
});
test("route inventory baseline covers the existing application surface", () => {
  assert.equal(inventory.pages.length, 54);
  assert.equal(inventory.routes.length, 69);
});
