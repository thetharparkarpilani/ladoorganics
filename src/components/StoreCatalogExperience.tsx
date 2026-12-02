"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ResilientProductImage from "@/components/ResilientProductImage";
import { productImageFallback } from "@/lib/product-images";

export interface StoreCatalogItem {
  slug: string;
  name: string;
  description: string;
  sku: string;
  priceInr: number;
  packLabel: string;
  imageUrl?: string | null;
}

type Locale = "en" | "hi" | "ma";
type Category = "all" | "dairy" | "dhoop" | "soil" | "kesar" | "stays";

function categoryFor(slug: string): Exclude<Category, "all"> | "other" {
  if (slug.includes("ghee") || slug.includes("milk")) return "dairy";
  if (slug.includes("dhoop")) return "dhoop";
  if (slug.includes("khad") || slug.includes("compost")) return "soil";
  if (slug.includes("kesar")) return "kesar";
  if (slug.includes("stay")) return "stays";
  return "other";
}

function artworkFor(slug: string) {
  if (slug.includes("ghee")) return { symbol: "◉", label: "BILONA GHEE", kind: "ghee" };
  if (slug.includes("dhoop")) return { symbol: "✺", label: "TRADITIONAL DHOOP", kind: "dhoop" };
  if (slug.includes("khad") || slug.includes("compost")) return { symbol: "❧", label: "VERMICOMPOST", kind: "soil" };
  if (slug.includes("milk")) return { symbol: "◒", label: "THARPARKAR MILK", kind: "milk" };
  if (slug.includes("kesar")) return { symbol: "✿", label: "KESAR", kind: "kesar" };
  if (slug.includes("stay")) return { symbol: "⌂", label: "BHUNGA STAY", kind: "stay" };
  return { symbol: "✳", label: "LADO ORGANICS", kind: "earth" };
}

export default function StoreCatalogExperience({ products, locale, catalogError = false }: { products: StoreCatalogItem[]; locale: Locale; catalogError?: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [sort, setSort] = useState("featured");

  const copy = locale === "hi" ? {
    kicker: "मॉड्यूल D · देसी स्टोर", title: "खेत से सीधे, सोच-समझकर चुने उत्पाद", subtitle: "पिलानी से उपलब्ध मौजूदा उत्पाद और दर्ज पैक कीमतें।",
    search: "उत्पाद खोजें", all: "सभी उत्पाद", dairy: "डेयरी", dhoop: "धूप", soil: "मिट्टी की देखभाल", kesar: "केसर", stays: "भुंगा स्टे",
    count: "उत्पाद", sort: "क्रम", featured: "विशेष", low: "कम कीमत पहले", high: "अधिक कीमत पहले", az: "नाम A–Z",
    direct: "पिलानी संग्रह", view: "उत्पाद देखें", noResults: "इस खोज से मिलता-जुलता कोई उत्पाद नहीं मिला।", clear: "फ़िल्टर हटाएँ",
    empty: "अभी लाइव कैटलॉग में कोई उत्पाद प्रकाशित नहीं है। सत्यापित उत्पाद रिकॉर्ड प्रकाशित होने पर वे यहाँ दिखाई देंगे।", unavailable: "लाइव कैटलॉग अभी लोड नहीं हो सका। मौजूदा उत्पाद और कीमत की पुष्टि के लिए टीम से संपर्क करें।", contact: "टीम से संपर्क करें",
    intro: "साफ़ जानकारी · मौजूदा पैक · लाइव कैटलॉग"
  } : locale === "ma" ? {
    kicker: "मॉड्यूल D · देसी हाट", title: "खेत सूं सीधो, सोच-समझ कै चुन्यो सामान", subtitle: "पिलानी सूं चालू सामान अर लिख्या पैक भाव।",
    search: "सामान खोजो", all: "सगळो सामान", dairy: "दूध-घी", dhoop: "धूप", soil: "माटी री देखभाल", kesar: "केसर", stays: "भुंगा ठहराव",
    count: "सामान", sort: "क्रम", featured: "खास", low: "कम भाव पैली", high: "ज्यादा भाव पैली", az: "नांव A–Z",
    direct: "पिलानी संग्रह", view: "सामान देखो", noResults: "थारी खोज सूं मेल खातो सामान कोनी मिल्यो।", clear: "छंटाई हटाओ",
    empty: "अभी लाइव सूची में कोई सामान प्रकाशित कोनी है। पक्के उत्पाद रिकॉर्ड प्रकाशित होवै पाछै इहाँ दिखाई देला।", unavailable: "लाइव सूची अभी लोड कोनी हो सकी। चालू सामान अर भाव पक्को करवा टीम सूं बात करो।", contact: "टीम नै खबर करो",
    intro: "साफ जानकारी · चालू पैक · लाइव सूची"
  } : {
    kicker: "MODULE D · THE CIRCULAR STORE", title: "Thoughtful products, direct from Pilani", subtitle: "Explore the current collection and listed pack prices from the Pilani farm.",
    search: "Search the collection", all: "All products", dairy: "Dairy", dhoop: "Dhoop", soil: "Soil care", kesar: "Kesar", stays: "Farm stays",
    count: "products", sort: "Sort", featured: "Featured", low: "Price: low to high", high: "Price: high to low", az: "Name: A to Z",
    direct: "PILANI COLLECTION", view: "Discover product", noResults: "No products match your search and filters.", clear: "Clear filters",
    empty: "No products are currently published in the live catalogue. Products will appear here when verified catalogue records are published.", unavailable: "The live catalogue could not be loaded. Please try again later or contact the team to confirm current products and prices.",
    contact: "Contact the team", intro: "CLEAR PRODUCT DETAILS · CURRENT PACKS · LIVE CATALOGUE"
  };

  const snapshotSubtitle = locale === "hi"
    ? "यह आख़िरी सत्यापित सूची है। मौजूदा कीमत और उपलब्धता टीम से पक्की करें।"
    : locale === "ma"
      ? "ई आख़िरी पक्की सूची है। चालू भाव अर उपलब्धता टीम सूं पक्की करो।"
      : "Browse the last verified catalogue snapshot. Please confirm current prices and availability with our team before ordering.";
  const snapshotIntro = locale === "hi"
    ? "आख़िरी सत्यापित सूची · कीमत और उपलब्धता की पुष्टि ज़रूरी"
    : locale === "ma"
      ? "आख़िरी पक्की सूची · भाव अर उपलब्धता पक्की करो"
      : "LAST VERIFIED SNAPSHOT · CONFIRM PRICE & AVAILABILITY";
  const snapshotNotice = locale === "hi"
    ? "लाइव कैटलॉग से अभी संपर्क नहीं हो पा रहा है। उत्पाद और तस्वीरें आख़िरी सत्यापित सूची से दिखाई जा रही हैं; पैक, कीमत और उपलब्धता बदल सकती है। ऑर्डर से पहले टीम से पुष्टि करें।"
    : locale === "ma"
      ? "चालू सूची सूं अभी संपर्क कोनी हो रह्यो। सामान अर फोटो आख़िरी पक्की सूची सूं दिखावै है; पैक, भाव अर उपलब्धता बदल सकै है। ऑर्डर सूं पैली टीम सूं पक्को करो।"
      : "The live catalogue connection is temporarily unavailable. Product names and images are shown from the last verified snapshot; pack sizes, prices and availability may have changed. Please confirm with the Lado team before ordering.";
  const snapshotPriceLabel = locale === "hi" ? "टीम से कीमत पक्की करें" : locale === "ma" ? "टीम सूं भाव पक्को करो" : "Confirm current price";
  const snapshotDirect = locale === "hi" ? "आख़िरी सत्यापित" : locale === "ma" ? "आख़िरी पक्की" : "LAST VERIFIED";
  const subtitle = catalogError ? snapshotSubtitle : copy.subtitle;
  const intro = catalogError ? snapshotIntro : copy.intro;

  const categories: { key: Category; label: string }[] = [
    { key: "all", label: copy.all }, { key: "dairy", label: copy.dairy }, { key: "dhoop", label: copy.dhoop },
    { key: "soil", label: copy.soil }, { key: "kesar", label: copy.kesar }, { key: "stays", label: copy.stays }
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const result = products.filter((product) => {
      const matchesCategory = category === "all" || categoryFor(product.slug) === category;
      const matchesQuery = !q || [product.name, product.description, product.slug, product.packLabel].some((value) => value.toLocaleLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
    if (sort === "low") result.sort((a, b) => a.priceInr - b.priceInr);
    if (sort === "high") result.sort((a, b) => b.priceInr - a.priceInr);
    if (sort === "az") result.sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [products, query, category, sort]);

  return (
    <main className="store-page min-h-screen px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="store-editorial-hero mb-10 sm:mb-14">
          <div className="store-editorial-copy">
            <span className="store-eyebrow">{copy.kicker}</span>
            <h1>{copy.title}</h1>
            <p>{subtitle}</p>
            <span className="store-editorial-note">{intro}</span>
          </div>
          <div className="store-editorial-mark" aria-hidden="true">
            <Image src="/lado-organics-logo.svg" alt="" width={230} height={126} priority />
          </div>
        </header>

        {catalogError && products.length > 0 && (
          <div role="status" className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-sm leading-6 text-[var(--muted)]">
            <p>{snapshotNotice}</p>
            <Link href="/contact" className="mt-2 inline-flex font-bold text-[var(--terracotta)] underline underline-offset-4">{copy.contact} ↗</Link>
          </div>
        )}

        {products.length === 0 ? (
          <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-9 text-center sm:p-12">
            <p className="text-sm leading-7 text-[var(--muted)]">{catalogError ? copy.unavailable : copy.empty}</p>
            <Link href="/contact" className="primary-btn mt-6 inline-flex rounded-full px-6 py-3 text-xs font-bold">{copy.contact}</Link>
          </div>
        ) : (
          <>
            <section className="store-toolbar" aria-label="Product search and filters">
              <label className="store-search-field">
                <span aria-hidden="true">⌕</span>
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} aria-label={copy.search} />
              </label>
              <label className="store-sort-field">
                <span>{copy.sort}</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label={copy.sort}>
                  <option value="featured">{copy.featured}</option>
                  <option value="low" disabled={catalogError}>{copy.low}</option>
                  <option value="high" disabled={catalogError}>{copy.high}</option>
                  <option value="az">{copy.az}</option>
                </select>
              </label>
            </section>

            <div className="store-category-tabs" role="group" aria-label="Filter products by category">
              {categories.map((item) => (
                <button key={item.key} type="button" aria-pressed={category === item.key} className={category === item.key ? "is-active" : ""} onClick={() => setCategory(item.key)}>
                  {item.label}
                </button>
              ))}
            </div>

            <div className="store-results-heading">
              <p><strong>{filtered.length}</strong> {copy.count}</p>
              {(query || category !== "all" || sort !== "featured") && <button type="button" onClick={() => { setQuery(""); setCategory("all"); setSort("featured"); }}>{copy.clear}</button>}
            </div>

            {filtered.length ? (
              <div className="store-product-grid grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((product) => {
                  const artwork = artworkFor(product.slug);
                  return (
                    <Link href={`/store/${product.slug}`} key={product.sku} className="store-product-card group flex flex-col overflow-hidden">
                      <div className={`store-product-media store-product-media-${artwork.kind}`}>
                        {(product.imageUrl || productImageFallback(product.slug)) ? (
                          <ResilientProductImage src={product.imageUrl || productImageFallback(product.slug) || ""} alt={product.name} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain" />
                        ) : (
                          <div className="store-product-art" aria-hidden="true">
                            <span className="store-product-art-symbol">{artwork.symbol}</span>
                            <small>LADO ORGANICS · PILANI</small>
                            <strong>{artwork.label}</strong>
                            <em>LADO LOVE PURE</em>
                          </div>
                        )}
                        <span className="store-product-ribbon">{catalogError ? snapshotDirect : copy.direct}</span>
                      </div>
                      <div className="flex flex-1 flex-col p-6">
                        <h2 className="mt-1 font-serif text-2xl font-bold text-[var(--mud)] transition group-hover:text-[var(--terracotta)]">{product.name}</h2>
                        <p className="mt-3 mb-6 flex-grow text-sm leading-7 text-[var(--muted)] line-clamp-3">{product.description}</p>
                        <div className="flex items-end justify-between gap-3 border-t border-[var(--border)] pt-4">
                          <div><span className="block text-[9px] font-bold uppercase tracking-[.16em] text-[var(--muted)]">{product.packLabel}</span><strong className="mt-1 block font-serif text-2xl text-[var(--terracotta)]">{catalogError ? snapshotPriceLabel : product.priceInr > 0 ? "₹" + product.priceInr.toLocaleString("en-IN") : "Price to be confirmed"}</strong></div>
                          <span className="text-xs font-bold uppercase tracking-widest text-[var(--terracotta)]">{copy.view} ↗</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="store-no-results rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
                <p className="font-serif text-xl font-bold text-[var(--mud)]">{copy.noResults}</p>
                <button type="button" className="primary-btn mt-5 rounded-full px-6 py-3 text-xs font-bold" onClick={() => { setQuery(""); setCategory("all"); }}>{copy.clear}</button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
