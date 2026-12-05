"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ProductReviewsSection from "@/components/ProductReviewsSection";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import type { ProductDTO, ProductVariantDTO } from "@/types/domain";
import ResilientProductImage from "@/components/ResilientProductImage";
import { getFallbackProductBySlug } from "@/lib/catalog-fallback";

type PageProps = { params: Promise<{ slug: string }> };
type LoadState = "loading" | "ready" | "not-found" | "error";

function productPresentation(slug: string) {
  if (slug.includes("ghee")) return { kind: "ghee", symbol: "◉", label: "BILONA GHEE", note: "TRADITIONAL DAIRY", category: "Indigenous Tharparkar Dairy" };
  if (slug.includes("dhoop")) return { kind: "dhoop", symbol: "✺", label: "TRADITIONAL DHOOP", note: "NATURAL AROMATICS", category: "Traditional Farm Aromatics" };
  if (slug.includes("khad") || slug.includes("compost")) return { kind: "soil", symbol: "❧", label: "VERMICOMPOST", note: "LIVING SOIL", category: "Farm Soil & Compost" };
  if (slug.includes("stay")) return { kind: "stay", symbol: "⌂", label: "BHUNGA STAY", note: "FARM RETREAT", category: "Farm Stay Experience" };
  if (slug.includes("milk")) return { kind: "milk", symbol: "◒", label: "FARM FRESH", note: "DAIRY COLLECTION", category: "Farm Dairy" };
  if (slug.includes("kesar")) return { kind: "kesar", symbol: "✿", label: "KESAR", note: "FARM COLLECTION", category: "Farm Collection" };
  return { kind: "earth", symbol: "✳", label: "FARM COLLECTION", note: "LADO ORGANICS", category: "Lado Organics Collection" };
}

export default function ProductDetailPage(props: PageProps) {
  const params = use(props.params);
  const slug = params.slug || "";
  const isStay = slug.includes("stay");
  const { addToCart } = useCart();
  const { locale } = useLocale();
  const [product, setProduct] = useState<ProductDTO | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [catalogIsFallback, setCatalogIsFallback] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState("loading");
    setLoadError("");
    fetch("/api/catalog", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("The live product catalogue is temporarily unavailable.");
        return response.json();
      })
      .then((data: { catalog?: ProductDTO[] }) => {
        if (controller.signal.aborted) return;
        const found = Array.isArray(data.catalog) ? data.catalog.find((item) => item.slug === slug) : undefined;
        if (!found) {
          setProduct(null);
          setLoadState("not-found");
          return;
        }
        setProduct(found);
        setCatalogIsFallback(false);
        setQuantity(1);
        setSelectedVariantId(found.variants.find((variant) => variant.isDefault)?.id || found.variants[0]?.id || "");
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const fallbackProduct = getFallbackProductBySlug(slug);
        if (fallbackProduct) {
          setProduct(fallbackProduct);
          setSelectedVariantId("");
          setQuantity(1);
          setCatalogIsFallback(true);
          setLoadState("ready");
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Unable to load this product.");
        setLoadState("error");
      });
    return () => controller.abort();
  }, [slug]);

  const activeVariant: ProductVariantDTO | undefined = useMemo(
    () => product?.variants.find((variant) => variant.id === selectedVariantId) || product?.variants.find((variant) => variant.isDefault) || product?.variants[0],
    [product, selectedVariantId]
  );

  const displayName = (locale === "hi" ? product?.nameHi : locale === "ma" ? product?.nameMa : product?.nameEn) || product?.nameEn || "";
  const displayDescription = locale === "hi"
    ? ({ "a2-bilona-ghee": "पिलानी में देसी थारपारकर गाय के दही से पारंपरिक बिलोना विधि द्वारा तैयार घी।", "tharparkar-dhoop": "देसी थारपारकर गाय के गोबर और प्राकृतिक वनस्पति सामग्री से तैयार धूप।", "pure-kechua-khad": "केंचुओं की मदद से तैयार जैविक खाद। सही उपयोग के लिए उत्पाद का लेबल देखें।", "deep-work-bhunga-stay": "पिलानी में पारंपरिक राजस्थानी मिट्टी की वास्तुकला वाला भुंगा ठहराव। तारीख टीम से पक्की करें।" } as Record<string,string>)[slug] || product?.descriptionEn || ""
    : locale === "ma"
      ? ({ "a2-bilona-ghee": "पिलानी में देसी थारपारकर गाय रै दही नै पुराणी बिलोना सूं मथकै बणायो घी।", "tharparkar-dhoop": "देसी थारपारकर गाय रै गोबर अर कुदरती वनस्पति सूं बणाई धूप।", "pure-kechua-khad": "केंचुआ री मदद सूं बणाई खाद। सही उपयोग खातर पैकेट रो लेबल देखो।", "deep-work-bhunga-stay": "पिलानी में राजस्थानी माटी री पुराणी बनावट वालो भुंगा ठहराव। तारीख टीम सूं पक्की करो।" } as Record<string,string>)[slug] || product?.descriptionEn || ""
      : product?.descriptionEn || "";
  const baseLabels = locale === "hi" ? { back: "← उत्पाद संग्रह पर लौटें", trace: "बैच जानकारी पूछें ↗", choose: "अपना पैक चुनें", bring: "खेत की अच्छाई अपने घर लाएँ।", selected: "चुना गया पैक", add: "बैग में जोड़ें", order: "व्हाट्सऐप पर पूछें", unavailable: "यह उत्पाद अभी उपलब्ध नहीं है।", note: "ऑर्डर पक्का होने से पहले टीम बैच, डिलीवरी और भुगतान की पुष्टि करेगी।", know: "आप क्या घर ला रहे हैं, जानें", origin: "खेत से आपकी रोज़मर्रा तक।", sourcing: "हमारी सोर्सिंग", method: "इसे कैसे बनाया जाता है", storage: "देखभाल और भंडारण", loading: "लाइव उत्पाद जानकारी लोड हो रही है…", failed: "उत्पाद की जानकारी अभी उपलब्ध नहीं है", retry: "फिर कोशिश करें", collection: "संग्रह पर लौटें", notFound: "उत्पाद नहीं मिला", missing: "यह उत्पाद अभी लाइव कैटलॉग में सूचीबद्ध नहीं है।", explore: "उत्पाद देखें" }
    : locale === "ma" ? { back: "← सामान री सूची पर लौटो", trace: "बैच री जानकारी पूछो ↗", choose: "आपरो पैक चुनो", bring: "खेत री अच्छाई घर लावो।", selected: "चुन्यो पैक", add: "थैली में जोड़ो", order: "व्हाट्सऐप पर पूछो", unavailable: "ई सामान अभी उपलब्ध कोनी।", note: "ऑर्डर पक्को होण सूं पैली टीम बैच, भेजण अर भुगतान पक्को करैला।", know: "जाणो थां घर काई लावो हो", origin: "खेत री बात सूं रोज रै काम तक।", sourcing: "म्हारी सोर्सिंग", method: "ई कियां बणै", storage: "रखरखाव अर भंडारण", loading: "चालू सामान री जानकारी खुलै है…", failed: "सामान री जानकारी अभी उपलब्ध कोनी", retry: "फेर कोशिश करो", collection: "सामान री सूची पर लौटो", notFound: "सामान कोनी मिल्यो", missing: "ई सामान अभी चालू सूची में कोनी।", explore: "सामान देखो" }
    : { back: "← Back to the collection", trace: "Ask about batch records ↗", choose: "CHOOSE YOUR PACK", bring: "Bring a little farm goodness home.", selected: "Selected pack", add: "Add to bag", order: "Enquire on WhatsApp", unavailable: "This product is currently out of stock.", note: "The Lado team confirms batch availability, delivery and payment before an order is finalised.", know: "KNOW WHAT YOU BRING HOME", origin: "From our farm story to your everyday rituals.", sourcing: "Our sourcing", method: "How it is made", storage: "Care & storage", loading: "Loading live product details…", failed: "Product information is temporarily unavailable.", retry: "Try again", collection: "Back to collection", notFound: "Product not found", missing: "This product is not currently listed in the live catalogue.", explore: "Explore the collection" };
  const labels = isStay ? {
    ...baseLabels,
    choose: locale === "hi" ? "अपना ठहराव विकल्प चुनें" : locale === "ma" ? "ठहराव रो विकल्प चुनो" : "CHOOSE YOUR STAY OPTION",
    bring: locale === "hi" ? "पिलानी में अपने ठहराव की योजना बनाएं।" : locale === "ma" ? "पिलानी में आपरो ठहराव सोचो।" : "Plan your stay in Pilani.",
    selected: locale === "hi" ? "चुना गया विकल्प" : locale === "ma" ? "चुन्यो विकल्प" : "Selected stay option",
    order: locale === "hi" ? "तारीख पूछें" : locale === "ma" ? "तारीख पूछो" : "Enquire about dates",
    note: locale === "hi" ? "ठहराव का अनुरोध तारीख और उपलब्धता की टीम से पुष्टि के बाद ही पक्का होगा।" : locale === "ma" ? "ठहराव री अरजी तारीख अर उपलब्धता टीम सूं पक्की होण पाछै ही पक्की होवैला।" : "A stay request is not confirmed until the team verifies dates and availability.",
    know: locale === "hi" ? "अपने ठहराव की योजना बनाएं" : locale === "ma" ? "आपरो ठहराव सोचो" : "PLAN YOUR STAY",
    origin: locale === "hi" ? "पिलानी को सुकून से अनुभव करें।" : locale === "ma" ? "पिलानी नै सुकून सूं जाणो।" : "A quieter way to experience Pilani.",
    sourcing: locale === "hi" ? "स्थान" : locale === "ma" ? "ठिकाणो" : "Location",
    method: locale === "hi" ? "ठहराव की जानकारी" : locale === "ma" ? "ठहराव री जानकारी" : "Stay details",
    storage: locale === "hi" ? "आने से पहले" : locale === "ma" ? "आवण सूं पैली" : "Before you arrive"
  } : baseLabels;
  const fallbackNotice = isStay
    ? locale === "hi"
      ? "लाइव कैटलॉग अभी उपलब्ध नहीं है। इस ठहराव की जानकारी आख़िरी सत्यापित सूची से दिखाई जा रही है। तारीख, प्रति रात दर और उपलब्धता टीम से पक्की करें।"
      : locale === "ma"
        ? "चालू सूची अभी उपलब्ध कोनी। ई ठहराव री जानकारी आख़िरी पक्की सूची सूं दिखावै है। तारीख, रात रो भाव अर उपलब्धता टीम सूं पक्की करो।"
        : "The live catalogue is temporarily unavailable. This stay information is from the last verified snapshot; please confirm dates, nightly rate and availability with the team."
    : locale === "hi"
      ? "लाइव कैटलॉग अभी उपलब्ध नहीं है। यह उत्पाद जानकारी आख़िरी सत्यापित सूची से दिखाई जा रही है। मौजूदा पैक, कीमत और उपलब्धता टीम से पक्की करें।"
      : locale === "ma"
        ? "चालू सूची अभी उपलब्ध कोनी। ई सामान री जानकारी आख़िरी पक्की सूची सूं दिखावै है। चालू पैक, भाव अर उपलब्धता टीम सूं पक्की करो।"
        : "The live catalogue is temporarily unavailable. This product information is from the last verified snapshot; please confirm current pack options, price and availability with the team.";
  const fallbackProductTag = locale === "hi" ? "आख़िरी सत्यापित उत्पाद जानकारी" : locale === "ma" ? "आख़िरी पक्की सामान जानकारी" : "LAST VERIFIED PRODUCT INFORMATION";
  const fallbackPackLabel = isStay
    ? locale === "hi" ? "तारीख और उपलब्धता पूछें" : locale === "ma" ? "तारीख अर उपलब्धता पूछो" : "ENQUIRE ABOUT DATES"
    : locale === "hi" ? "पैक विकल्प पूछें" : locale === "ma" ? "पैक री जानकारी पूछो" : "ENQUIRE ABOUT PACK OPTIONS";
  const fallbackPackTitle = isStay
    ? locale === "hi" ? "अपनी तारीखें हमारी टीम से पक्की करें।" : locale === "ma" ? "अपणी तारीख टीम सूं पक्की करो।" : "Confirm your dates with our team."
    : locale === "hi" ? "मौजूदा कीमत और उपलब्धता टीम से पक्की करें।" : locale === "ma" ? "चालू भाव अर उपलब्धता टीम सूं पक्की करो।" : "Confirm the right pack with our team.";
  const fallbackPackNote = isStay
    ? locale === "hi" ? "तारीख, प्रति रात दर और उपलब्धता टीम सीधे बताएगी।" : locale === "ma" ? "तारीख, रात रो भाव अर उपलब्धता टीम सीधी बतावैला।" : "Dates, nightly rate and availability are confirmed directly with our team."
    : locale === "hi" ? "पैक विकल्प, मौजूदा कीमत और उपलब्धता टीम सीधे बताएगी।" : locale === "ma" ? "पैक, चालू भाव अर उपलब्धता टीम सीधी बतावैला।" : "Pack options, current price and availability are confirmed directly with our team.";
  const fallbackOrderLabel = locale === "hi" ? "व्हाट्सऐप पर पूछें" : locale === "ma" ? "व्हाट्सऐप पर पूछो" : "Enquire on WhatsApp";
  const visual = productPresentation(slug);
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919636100337").replace(/\D/g, "");
  const whatsappUrl = product && activeVariant
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        isStay
          ? `Namaste Lado Organics!\\nStay: ${displayName} (${activeVariant.label})\\nListed nightly rate: ₹${activeVariant.priceInr.toLocaleString("en-IN")}\\nPlease confirm available dates, stay details and booking process.`
          : `Namaste Lado Organics!\\nProduct: ${displayName} (${activeVariant.label})\\nCurrent listed price: ₹${activeVariant.priceInr.toLocaleString("en-IN")}\\nPlease confirm batch availability, delivery and payment details.`
      )}`
    : product
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          isStay
            ? `Namaste Lado Organics!\\nStay: ${displayName}\\nPlease confirm available dates, nightly rate, stay details and booking process.`
            : `Namaste Lado Organics!\\nProduct: ${displayName}\\nPlease confirm current pack options, price, availability and delivery.`
        )}`
      : `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics, please help me with your product collection.")}`;

  if (loadState === "loading") {
    return <div className="min-h-[60vh] grid place-items-center px-4 text-sm text-[var(--text-muted)]" role="status">{labels.loading}</div>;
  }

  if (loadState === "error") {
    return (
      <main className="min-h-[60vh] max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold">Product details are temporarily unavailable</h1>
        <p className="mt-3 text-sm opacity-75">{loadError}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="primary-btn rounded-full px-5 py-3 text-sm font-bold">{labels.retry}</button>
          <Link href="/store" className="rounded-full border border-[var(--border)] px-5 py-3 text-sm font-bold">{labels.collection}</Link>
        </div>
      </main>
    );
  }

  if (loadState === "not-found" || !product) {
    return (
      <main className="min-h-[60vh] max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold">{labels.notFound}</h1>
        <p className="mt-3 text-sm opacity-75">{labels.missing}</p>
        <Link href="/store" className="primary-btn mt-6 inline-flex rounded-full px-6 py-3 text-sm font-bold">{labels.explore}</Link>
      </main>
    );
  }

  const hasVariants = product.variants.length > 0;
  const productStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayName,
    description: displayDescription,
    image: product.imageUrl || undefined,
    brand: { "@type": "Brand", name: "Lado Organics" },
    category: visual.category,
    offers: activeVariant ? {
      "@type": "Offer",
      priceCurrency: "INR",
      price: Number(activeVariant.priceInr).toFixed(2),
      availability: Number(activeVariant.stockQty) > 0
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: `https://ladoorganics.in/store/${encodeURIComponent(slug)}`,
      itemCondition: "https://schema.org/NewCondition",
    } : undefined,
  };

  return (
    <main className="product-detail-page min-h-screen py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {catalogIsFallback && (
        <div role="status" className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-sm leading-6 text-[var(--muted)]">
          {fallbackNotice}
        </div>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productStructuredData).replace(/</g, "\\u003c") }} />
      <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
        <Link href="/store" className="product-detail-back">{labels.back}</Link>
        <Link href="/trace" className="product-detail-trace">{labels.trace}</Link>
      </div>

      <section className={`product-detail-hero product-detail-${visual.kind}`}>
        <div className="product-detail-art relative" aria-label={`${displayName} product artwork`}>
          {product.imageUrl ? (
            <ResilientProductImage src={product.imageUrl} alt={displayName} priority sizes="(max-width: 760px) 100vw, 45vw" className="object-contain" />
          ) : (
            <>
              <span className="product-detail-art-top">LADO ORGANICS <i>·</i> PILANI</span>
              <span className="product-detail-art-orbit product-detail-orbit-one" />
              <span className="product-detail-art-orbit product-detail-orbit-two" />
              <span className="product-detail-art-symbol" aria-hidden="true">{visual.symbol}</span>
              <span className="product-detail-art-name">{visual.label}</span>
              <span className="product-detail-art-bottom">LADO LOVE PURE</span>
            </>
          )}
        </div>
        <div className="product-detail-copy">
          <p className="product-detail-kicker"><span /> {visual.category}</p>
          <h1>{displayName}</h1>
          <p className="product-detail-description">{displayDescription}</p>
          <div className="product-detail-tags">
            <span>Rooted in Pilani, Rajasthan</span>
            <span>{catalogIsFallback ? fallbackProductTag : "Product details from the live catalogue"}</span>
          </div>
          <div className="product-detail-note">
            <span className="product-detail-note-mark">L</span>
            <span><strong>{visual.note}</strong><small>A part of the Lado Organics farm story</small></span>
          </div>
        </div>
      </section>

      <section className="product-detail-buy">
        <div className="product-detail-buy-heading">
          <p className="product-detail-kicker">{catalogIsFallback ? fallbackPackLabel : labels.choose}</p>
          <h2>{catalogIsFallback ? fallbackPackTitle : labels.bring}</h2>
        </div>
        {hasVariants ? (
          <>
            {product.variants.length > 1 && (
              <div className="product-detail-variants">
                {product.variants.map((variant) => (
                  <button key={variant.id} type="button" aria-pressed={variant.id === activeVariant?.id} onClick={() => { setSelectedVariantId(variant.id); setQuantity(1); }} className={variant.id === activeVariant?.id ? "is-selected" : ""}>
                    <span>{variant.label}</span>
                    <strong>₹{variant.priceInr.toLocaleString("en-IN")}</strong>
                  </button>
                ))}
              </div>
            )}
            {activeVariant && (
              <div className="product-detail-checkout">
                <div>
                  <span>{labels.selected} · {activeVariant.label}</span>
                  <strong>₹{activeVariant.priceInr.toLocaleString("en-IN")}</strong>
                  <small className="block mt-1 opacity-70">{activeVariant.stockQty > 0 ? `${activeVariant.stockQty} currently listed in stock` : "Currently unavailable"}</small>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="product-quantity-control" aria-label="Choose quantity">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(value => Math.max(1, value - 1))} disabled={quantity <= 1}>−</button>
                    <span aria-live="polite">{quantity}</span>
                    <button type="button" aria-label="Increase quantity" onClick={() => setQuantity(value => Math.min(Math.max(1, activeVariant.stockQty), value + 1))} disabled={quantity >= activeVariant.stockQty}>+</button>
                  </div>
                  <button type="button" disabled={activeVariant.stockQty <= 0} onClick={() => addToCart({ variantId: activeVariant.id, sku: activeVariant.sku, title: `${product.nameEn} (${activeVariant.label})`, priceInr: activeVariant.priceInr, quantity, maxStock: activeVariant.stockQty })} className="product-detail-order disabled:cursor-not-allowed disabled:opacity-50">
                    {activeVariant.stockQty > 0 ? labels.add : "Out of stock"} <span aria-hidden="true">+</span>
                  </button>
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="product-detail-order">
                    {catalogIsFallback ? fallbackOrderLabel : labels.order} <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-sm leading-6">{catalogIsFallback ? fallbackPackNote : labels.unavailable}</p>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="product-detail-order mt-4 inline-flex">
              {labels.order} <span aria-hidden="true">↗</span>
            </a>
          </div>
        )}
        <p className="product-detail-order-note">{labels.note}</p>
      </section>

      <section className="product-detail-origin">
        <div className="product-detail-origin-heading">
          <p className="product-detail-kicker">{labels.know}</p>
          <h2>{labels.origin}</h2>
        </div>
        <div className="product-detail-origin-grid">
          <article><span>01</span><h3>{labels.sourcing}</h3><p>{product.sourcingInfo || (isStay ? locale === "hi" ? "टीम आपके ठहराव की पूछताछ की पुष्टि के बाद स्थान और रास्ते की जानकारी साझा करेगी।" : locale === "ma" ? "टीम थारी पूछताछ पक्की होण पाछै ठिकाणे अर रास्ते री जानकारी देसी।" : "The team will share location and directions after confirming your stay enquiry." : "Please contact the Lado team for current sourcing details.")}</p></article>
          <article><span>02</span><h3>{labels.method}</h3><p>{product.productionMethod || (isStay ? locale === "hi" ? "उपलब्ध तारीखों, सुविधाओं और ठहराव की व्यवस्था के बारे में टीम से पूछें।" : locale === "ma" ? "चालू तारीख, सुविधा अर ठहराव री व्यवस्था खातर टीम सूं पूछो।" : "Ask the team about available dates, amenities and stay arrangements." : "Please contact the Lado team for verified production details.")}</p></article>
          <article><span>03</span><h3>{labels.storage}</h3><p>{product.storageInstructions || (isStay ? locale === "hi" ? "कृपया आने से पहले चेक-इन, चेक-आउट और पहुंचने की जानकारी पक्की करें।" : locale === "ma" ? "आवण सूं पैली चेक-इन, चेक-आउट अर पहुंचण री बात पक्की करो।" : "Please confirm check-in, check-out and arrival details with the team." : "Follow the instructions on the current product label.")}</p></article>
        </div>
      </section>

      <div className="product-detail-reviews">
        <ProductReviewsSection productSlug={product.slug} />
      </div>
    </main>
  );
}
