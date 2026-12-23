import test from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import {
  formatLadoLiveCatalogRows,
  formatLadoPublishedSiteContentRows,
  isExplicitLadoCartAddRequest,
  resolveLadoCartSuggestion,
} from "../src/lib/lado-customer-resolvers.ts";

const rows = [
  { slug: "a2-bilona-ghee", name_en: "A2 Bilona Ghee", name_hi: "ए2 बिलोना घी", name_ma: "A2 बिलोना घी", variant_id: "ghee-250", sku: "GHEE-250", label: "250 ml", price_inr: "1250", stock_qty: 4 },
  { slug: "a2-bilona-ghee", name_en: "A2 Bilona Ghee", name_hi: "ए2 बिलोना घी", name_ma: "A2 बिलोना घी", variant_id: "ghee-500", sku: "GHEE-500", label: "500 ml", price_inr: 2500, stock_qty: 2 },
  { slug: "tharparkar-dhoop", name_en: "Tharparkar Dhoop", name_hi: "थारपारकर धूप", name_ma: "थारपारकर धूप", variant_id: "dhoop-20", sku: "DHOOP-20", label: "20 cones", price_inr: 299, stock_qty: 10 },
];

test("cart intent guard only opens the catalogue path for explicit add requests", () => {
  for (const message of ["Add ghee to my cart", "Please put dhoop in bag", "मुझे घी थैली में जोड़ना है"]) {
    assert.equal(isExplicitLadoCartAddRequest(message), true, message);
  }
  for (const message of ["Tell me about ghee", "What is the price of dhoop?", "show products", "", "x".repeat(2001)]) {
    assert.equal(isExplicitLadoCartAddRequest(message), false, message.slice(0, 50));
  }
});

test("cart resolver matches a product alias and the specifically requested pack", () => {
  const result = resolveLadoCartSuggestion("Add ghee 250 ml to my cart", "en", rows);
  assert.equal(result?.productName, "A2 Bilona Ghee");
  assert.equal(result?.variants.length, 1);
  assert.equal(result?.variants[0].variantId, "ghee-250");
  assert.equal(result?.variants[0].priceInr, 1250);
  assert.equal(result?.variants[0].maxStock, 4);
});

test("cart resolver returns available variants when no pack size is specified", () => {
  const result = resolveLadoCartSuggestion("Add ghee to bag", "en", rows);
  assert.deepEqual(result?.variants.map((v) => v.variantId), ["ghee-250", "ghee-500"]);
});

test("cart resolver localizes product names and supports Hindi add intent", () => {
  const result = resolveLadoCartSuggestion("घी थैली में जोड़ना है", "hi", rows);
  assert.equal(result?.productName, "ए2 बिलोना घी");
});

test("cart resolver refuses ambiguous products instead of selecting the first match", () => {
  const result = resolveLadoCartSuggestion("Add ghee and dhoop to my cart", "en", rows);
  assert.equal(result, null);
});

test("cart resolver refuses unavailable, malformed and non-finite catalogue rows", () => {
  const invalidRows = [
    { ...rows[0], stock_qty: 0 },
    { ...rows[0], stock_qty: -1 },
    { ...rows[0], price_inr: "NaN" },
    { ...rows[0], price_inr: -5 },
    { ...rows[0], variant_id: "" },
    { ...rows[0], slug: "../ghee" },
    null,
    "not a row",
  ];
  assert.equal(resolveLadoCartSuggestion("Add ghee to cart", "en", invalidRows), null);
});

test("cart resolver caps suggested variants and rejects unrelated or oversized requests", () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    ...rows[0], variant_id: "ghee-" + i, sku: "GHEE-" + i, label: (i + 1) + " g",
  }));
  assert.equal(resolveLadoCartSuggestion("Add ghee to bag", "en", many)?.variants.length, 8);
  assert.equal(resolveLadoCartSuggestion("Tell me about ghee", "en", rows), null);
  assert.equal(resolveLadoCartSuggestion("Add ghee to cart" + "x".repeat(2100), "en", rows), null);
});

test("live catalogue formatter uses only supplied product rows and validates route slugs and prices", () => {
  const formatted = formatLadoLiveCatalogRows([
    { ...rows[0], description_en: "Traditional Bilona ghee", sourcing_info: "Pilani", production_method: "Wooden Bilona", storage_instructions: "Keep sealed" },
    { ...rows[2], slug: "../admin", price_inr: "NaN" },
    { ...rows[2], price_inr: -10 },
  ]);
  assert.match(formatted, /Product: A2 Bilona Ghee/);
  assert.match(formatted, /Page: \/store\/a2-bilona-ghee/);
  assert.match(formatted, /Listed price: ₹1,250/);
  assert.doesNotMatch(formatted, /admin|NaN|-10/);
});

test("live catalogue formatter fails closed for empty and unusable result sets", () => {
  assert.match(formatLadoLiveCatalogRows([]), /Never guess prices/);
  assert.match(formatLadoLiveCatalogRows([null, {}, { slug: "../bad", name_en: "Injected" }]), /Never guess prices/);
});

test("published site content formatter ignores empty rows, strips controls and enforces context bounds", () => {
  const formatted = formatLadoPublishedSiteContentRows([
    { content_key: "about", title: "About Lado", body: "Published farm story\u0000 with details" },
    { content_key: "empty", title: "Empty", body: "" },
    null,
  ]);
  assert.match(formatted, /Page\/section: About Lado/);
  assert.match(formatted, /Published content: Published farm story with details/);
  assert.doesNotMatch(formatted, /Empty/);
  const huge = formatLadoPublishedSiteContentRows(Array.from({ length: 20 }, (_, i) => ({ content_key: "large-" + i, title: "Large " + i, body: "x".repeat(2400) })));
  assert.equal(huge.length, 30000);
});

test("concierge database-backed routes delegate to the isolated resolver helpers", async () => {
  const route = await readFile(new URL("../src/app/api/concierge/route.ts", import.meta.url), "utf8");
  assert.match(route, /formatLadoLiveCatalogRows\(result\.rows\)/);
  assert.match(route, /formatLadoPublishedSiteContentRows\(result\.rows\)/);
  assert.match(route, /isExplicitLadoCartAddRequest\(message\)/);
  assert.match(route, /resolveLadoCartSuggestion\(message, locale, result\.rows\)/);
  const cartResolver = route.slice(route.indexOf("async function getCartSuggestion"), route.indexOf("function actionListFromKeys"));
  assert.doesNotMatch(cartResolver, /productAliases\(\)/);
});
