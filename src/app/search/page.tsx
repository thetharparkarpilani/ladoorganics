"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/context/LocaleContext";

type ProductResult = {
  slug: string;
  nameEn: string;
  nameHi: string | null;
  nameMa: string | null;
  description: string;
  priceInr: number;
  variantLabel: string;
};
type PageResult = { title: string; excerpt: string; href: string; key: string };
type SearchResponse = { products?: ProductResult[]; pages?: PageResult[]; error?: string };

export default function SearchPage() {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductResult[]>([]);
  const [pages, setPages] = useState<PageResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  const copy = locale === "hi" ? {
    kicker: "LADO ORGANICS • खोज", title: "आप क्या खोज रहे हैं?",
    intro: "उत्पादों, खेती की जानकारी और Lado Organics की प्रकाशित गाइड में खोजें।",
    placeholder: "घी, धूप, खाद, खेत की जानकारी…", search: "खोजें",
    products: "उत्पाद", guides: "जानकारी और गाइड",
    empty: "इस खोज से कोई मेल नहीं मिला। दूसरे शब्दों से कोशिश करें।",
    start: "उत्पाद, बैच ट्रेसबिलिटी, खेत या ऑर्डर सहायता खोजें।",
    loading: "खोज रहे हैं…", error: "खोज अभी उपलब्ध नहीं है। कृपया फिर कोशिश करें।",
    view: "उत्पाद देखें", listed: "से शुरू", library: "लाइब्रेरी में पढ़ें",
  } : locale === "ma" ? {
    kicker: "LADO ORGANICS • खोज", title: "थां काई खोजणो चाहो हो?",
    intro: "सामान, खेती री जानकारी अर Lado Organics री लिखी गाइड खोजो।",
    placeholder: "घी, धूप, खाद, खेत री जानकारी…", search: "खोजो",
    products: "सामान", guides: "जानकारी अर गाइड",
    empty: "ई खोज सूं कोई मेल कोनी मिल्यो। दूजा शब्द लिखकै देखो।",
    start: "सामान, बैच जांच, खेत या ऑर्डर मदद खोजो।",
    loading: "खोज चालू है…", error: "खोज अभी उपलब्ध कोनी। फेर कोशिश करो।",
    view: "सामान देखो", listed: "सूं शुरू", library: "लाइब्रेरी में पढ़ो",
  } : {
    kicker: "LADO ORGANICS • DISCOVER", title: "What are you looking for?",
    intro: "Search products, farm information and published Lado Organics guides in one place.",
    placeholder: "Try ghee, dhoop, compost, farm…", search: "Search",
    products: "Products", guides: "Information & guides",
    empty: "No matches found. Try another word or a shorter phrase.",
    start: "Search for products, batch traceability, the farm or order support.",
    loading: "Searching…", error: "Search is temporarily unavailable. Please try again.",
    view: "View product", listed: "From", library: "Read in the library",
  };

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q") || "";
    setQuery(initial);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setProducts([]);
      setPages([]);
      setSearched(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    const delay = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json() as SearchResponse;
        if (!response.ok) throw new Error(data.error || copy.error);
        setProducts(Array.isArray(data.products) ? data.products : []);
        setPages(Array.isArray(data.pages) ? data.pages : []);
        setSearched(true);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : copy.error);
          setSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      window.clearTimeout(delay);
      controller.abort();
    };
  }, [query, copy.error]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    if (value.length >= 2) window.history.replaceState(null, "", `/search?q=${encodeURIComponent(value)}`);
  };

  const resultCount = products.length + pages.length;

  return (
    <main className="lado-search-page min-h-[70vh] px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="max-w-5xl mx-auto">
        <header className="lado-heritage-hero p-7 sm:p-12 text-center mb-10">
          <div className="relative z-10 max-w-3xl mx-auto">
            <span className="lado-pilani-seal">{copy.kicker}</span>
            <h1 className="mt-4 font-serif text-4xl sm:text-5xl font-bold text-[#fffaf0]">{copy.title}</h1>
            <p className="mt-4 text-sm sm:text-base text-[#faf4e6]/85">{copy.intro}</p>

            <form onSubmit={submit} role="search" className="mt-7 max-w-2xl mx-auto flex gap-2 rounded-full border border-[#e9c76b]/55 bg-[#fffdf7] p-1.5 shadow-lg">
              <label htmlFor="lado-site-search" className="sr-only">{copy.placeholder}</label>
              <input id="lado-site-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.placeholder} autoComplete="off"
                className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm text-[#123320] outline-none" />
              <button type="submit" disabled={query.trim().length < 2}
                className="lado-gold-btn px-6 py-2.5 text-sm font-bold disabled:opacity-50">{copy.search}</button>
            </form>
          </div>
        </header>

        <section aria-live="polite">
          {loading && <p className="py-8 text-center text-sm text-[var(--muted)]">{copy.loading}</p>}
          {!loading && error && <p role="alert" className="py-8 text-center text-sm text-red-700">{error}</p>}
          {!loading && !error && !searched && <p className="py-8 text-center text-sm text-[var(--muted)]">{copy.start}</p>}
          {!loading && !error && searched && resultCount === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">{copy.empty}</p>}

          {products.length > 0 && (
            <div className="mb-12">
              <h2 className="mb-5 font-serif text-2xl font-bold text-[#123320]">{copy.products}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product) => {
                  const name = locale === "hi" ? product.nameHi || product.nameEn : locale === "ma" ? product.nameMa || product.nameEn : product.nameEn;
                  return (
                    <Link key={product.slug} href={`/store/${product.slug}`}
                      className="lado-heritage-card p-6 block">
                      <p className="font-serif text-lg font-bold text-[#123320]">{name}</p>
                      <p className="mt-2 text-sm text-[var(--muted)] line-clamp-3">{product.description}</p>
                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#c9a66b]/30 pt-4">
                        <span className="font-bold text-[#164028]">₹{product.priceInr.toLocaleString("en-IN")} <small className="font-normal text-[var(--muted)]">{product.variantLabel}</small></span>
                        <span className="text-xs font-bold text-[var(--terracotta)]">{copy.view} ↗</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {pages.length > 0 && (
            <div>
              <h2 className="mb-5 font-serif text-2xl font-bold text-[#123320]">{copy.guides}</h2>
              <div className="grid gap-5 md:grid-cols-2">
                {pages.map((item, index) => (
                  <Link key={item.key + index} href={item.href}
                    className="lado-heritage-card p-6 block">
                    <p className="font-serif text-lg font-bold text-[#123320]">{item.title}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] line-clamp-3">{item.excerpt}</p>
                    <span className="mt-4 inline-block text-xs font-bold text-[#164028]">{copy.library} ↗</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
