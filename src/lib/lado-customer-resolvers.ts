import { normalizeLadoText, productAliases } from "./lado-language.ts";

export type LadoCartVariantSuggestion = {
  variantId: string;
  sku: string;
  label: string;
  priceInr: number;
  maxStock: number;
};
export type LadoCartSuggestion = { productName: string; variants: LadoCartVariantSuggestion[] };
type CartRow = Record<string, unknown>;

function clean(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max)
    : "";
}

function isRecord(value: unknown): value is CartRow {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const explicitAddRequest = /\b(add|put|include|place)\b.{0,90}\b(cart|bag)\b|\b(add|put|include)\b.{0,55}\b(ghee|dhoop|khad|compost|milk|kesar)\b|जोड़|डालो|डाल दो|मंगवा|खरीद|थैली में|बैग में|जोड़ो|म्हाने.*मंगवाणो|म्हारी थैली/i;

export function isExplicitLadoCartAddRequest(message: string): boolean {
  return typeof message === "string" && message.length <= 2000 && explicitAddRequest.test(message);
}

export function resolveLadoCartSuggestion(
  message: string,
  locale: "en" | "hi" | "ma",
  rows: readonly unknown[],
): LadoCartSuggestion | null {
  if (!isExplicitLadoCartAddRequest(message) || !Array.isArray(rows)) return null;
  const q = normalizeLadoText(message).replace(/\s/g, "");
  const aliases = productAliases();
  const products = new Map<string, { name: string; variants: LadoCartVariantSuggestion[] }>();

  for (const value of rows) {
    if (!isRecord(value)) continue;
    const slug = clean(value.slug, 100);
    const englishName = clean(value.name_en, 100);
    const name = clean(locale === "hi" ? value.name_hi || englishName : locale === "ma" ? value.name_ma || englishName : englishName, 100);
    const variantId = clean(value.variant_id, 100);
    const sku = clean(value.sku, 100);
    const label = clean(value.label, 60);
    const priceRaw = value.price_inr;
    const stockRaw = value.stock_qty;
    const priceInr = typeof priceRaw === "number" || (typeof priceRaw === "string" && priceRaw.trim()) ? Number(priceRaw) : Number.NaN;
    const stock = typeof stockRaw === "number" || (typeof stockRaw === "string" && stockRaw.trim()) ? Number(stockRaw) : Number.NaN;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !englishName || !name || !variantId || !sku || !label) continue;
    if (!Number.isFinite(priceInr) || priceInr < 0 || !Number.isFinite(stock) || stock <= 0) continue;

    const terms = [englishName, name, slug.replace(/-/g, " "), ...(aliases[slug] || [])];
    if (!terms.some((term) => term && q.includes(normalizeLadoText(term).replace(/\s/g, "")))) continue;
    const current = products.get(slug) || { name, variants: [] };
    current.variants.push({
      variantId, sku, label, priceInr, maxStock: Math.max(1, Math.floor(stock)),
    });
    products.set(slug, current);
  }

  if (products.size !== 1) return null;
  const product = Array.from(products.values())[0];
  const matched = product.variants.filter((variant) => {
    const normalizedLabel = variant.label.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (normalizedLabel && q.includes(normalizedLabel)) return true;
    const size = variant.label.match(/(\d+)\s*(ml|l|kg|g)/i);
    if (!size) return false;
    const number = size[1], unit = size[2].toLowerCase();
    return q.includes(number + unit) || (unit === "l" && q.includes(number + "litre")) || (unit === "kg" && q.includes(number + "kilogram"));
  });
  return { productName: product.name, variants: (matched.length ? matched : product.variants).slice(0, 8) };
}

export function formatLadoLiveCatalogRows(rows: readonly unknown[]): string {
  if (!Array.isArray(rows) || rows.length === 0) return "Live catalogue unavailable. Never guess prices, variants or stock.";
  const formatted = rows.flatMap((value) => {
    if (!isRecord(value)) return [];
    const name = clean(value.name_en, 100);
    const slug = clean(value.slug, 100);
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return [];
    const priceRaw = value.price_inr;
    const price = typeof priceRaw === "number" || (typeof priceRaw === "string" && priceRaw.trim()) ? Number(priceRaw) : null;
    const priceLine = price !== null && Number.isFinite(price) && price >= 0 ? `Listed price: ₹${price.toLocaleString("en-IN")}` : "";
    return [[
      `Product: ${name} | Hindi: ${clean(value.name_hi, 100)} | Marwari: ${clean(value.name_ma, 100)}`,
      `Page: /store/${slug}`,
      `Description: ${clean(value.description_en, 500)}`,
      value.variant_label ? `Listed pack: ${clean(value.variant_label, 60)}` : "",
      priceLine,
      value.sourcing_info ? `Sourcing: ${clean(value.sourcing_info, 250)}` : "",
      value.production_method ? `Production: ${clean(value.production_method, 250)}` : "",
      value.storage_instructions ? `Storage: ${clean(value.storage_instructions, 250)}` : "",
    ].filter(Boolean).join("\n")];
  });
  return formatted.length ? formatted.join("\n\n") : "Live catalogue unavailable. Never guess prices, variants or stock.";
}

export function formatLadoPublishedSiteContentRows(rows: readonly unknown[]): string {
  if (!Array.isArray(rows)) return "";
  return rows.flatMap((value) => {
    if (!isRecord(value)) return [];
    const title = clean(value.title || value.content_key, 180);
    const key = clean(value.content_key, 100);
    const body = clean(value.body, 2400);
    return body ? [`Page/section: ${title}\nKey: ${key}\nPublished content: ${body}`] : [];
  }).join("\n\n").slice(0, 30000);
}
