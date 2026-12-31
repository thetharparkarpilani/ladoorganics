"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ProductReviewsSection from "@/components/ProductReviewsSection";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import type { ProductDTO, ProductVariantDTO } from "@/types/domain";
import ResilientProductImage from "@/components/ResilientProductImage";
import ShareButton from "@/components/ShareButton";
import ProductOrderFaq from "@/components/ProductOrderFaq";
import { trackAddToCart, trackViewItem } from "@/lib/analytics";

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

export default function ProductDetailClient({
  slug,
  initialProduct = null,
}: {
  slug: string;
  initialProduct?: ProductDTO | null;
}) {
  const { addToCart } = useCart();
  const { locale } = useLocale();
  const [product, setProduct] = useState<ProductDTO | null>(initialProduct);
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialProduct?.variants.find((variant) => variant.isDefault)?.id ||
      initialProduct?.variants[0]?.id ||
      ""
  );
  const [quantity, setQuantity] = useState(1);
  const [loadState, setLoadState] = useState<LoadState>(initialProduct ? "ready" : "loading");
  const [loadError, setLoadError] = useState("");
  const [addedToast, setAddedToast] = useState(false);
  const lastTrackedSkuRef = useRef("");

  useEffect(() => {
    if (initialProduct) {
      setProduct(initialProduct);
      setSelectedVariantId(
        initialProduct.variants.find((variant) => variant.isDefault)?.id ||
          initialProduct.variants[0]?.id ||
          ""
      );
      setLoadState("ready");
      setLoadError("");
      return;
    }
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
        setSelectedVariantId(
          found.variants.find((variant) => variant.isDefault)?.id || found.variants[0]?.id || ""
        );
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : "Unable to load this product.");
        setLoadState("error");
      });
    return () => controller.abort();
  }, [slug, initialProduct]);

  const activeVariant: ProductVariantDTO | undefined = useMemo(
    () =>
      product?.variants.find((variant) => variant.id === selectedVariantId) ||
      product?.variants.find((variant) => variant.isDefault) ||
      product?.variants[0],
    [product, selectedVariantId]
  );

  useEffect(() => {
    if (!product || !activeVariant || lastTrackedSkuRef.current === activeVariant.sku) return;
    lastTrackedSkuRef.current = activeVariant.sku;
    trackViewItem(
      {
        item_id: activeVariant.sku,
        item_name: product.nameEn,
        item_variant: activeVariant.label,
        price: activeVariant.priceInr,
        quantity: 1,
      },
      activeVariant.priceInr
    );
  }, [product, activeVariant]);

  const displayName = (locale === "hi" ? product?.nameHi : locale === "ma" ? product?.nameMa : product?.nameEn) || product?.nameEn || "";
  const displayDescription = locale === "hi"
    ? ({ "a2-bilona-ghee": "पिलानी में देसी थारपारकर गाय के दही से पारंपरिक बिलोना विधि द्वारा तैयार घी।", "tharparkar-dhoop": "देसी थारपारकर गाय के गोबर और प्राकृतिक वनस्पति सामग्री से तैयार धूप।", "pure-kechua-khad": "केंचुओं की मदद से तैयार जैविक खाद। सही उपयोग के लिए उत्पाद का लेबल देखें।", "deep-work-bhunga-stay": "पिलानी में पारंपरिक राजस्थानी मिट्टी की वास्तुकला वाला भुंगा ठहराव। तारीख टीम से पक्की करें।" } as Record<string, string>)[slug] || product?.descriptionEn || ""
    : locale === "ma"
      ? ({ "a2-bilona-ghee": "पिलानी में देसी थारपारकर गाय रै दही नै पुराणी बिलोना सूं मथकै बणायो घी।", "tharparkar-dhoop": "देसी थारपारकर गाय रै गोबर अर कुदरती वनस्पति सूं बणाई धूप।", "pure-kechua-khad": "केंचुआ री मदद सूं बणाई खाद। सही उपयोग खातर पैकेट रो लेबल देखो।", "deep-work-bhunga-stay": "पिलानी में राजस्थानी माटी री पुराणी बनावट वालो भुंगा ठहराव। तारीख टीम सूं पक्की करो।" } as Record<string, string>)[slug] || product?.descriptionEn || ""
      : product?.descriptionEn || "";
  const labels = locale === "hi"
    ? { back: "← उत्पाद संग्रह पर लौटें", trace: "बैच जानकारी पूछें ↗", choose: "अपना पैक चुनें", bring: "खेत की अच्छाई अपने घर लाएँ।", selected: "चुना गया पैक", add: "बैग में जोड़ें", added: "बैग में जोड़ा गया ✓", order: "व्हाट्सऐप पर पूछें", unavailable: "यह उत्पाद अभी उपलब्ध नहीं है।", note: "ऑर्डर पक्का होने से पहले टीम बैच, डिलीवरी और भुगतान की पुष्टि करेगी।", know: "आप क्या घर ला रहे हैं, जानें", origin: "खेत से आपकी रोज़मर्रा तक।", sourcing: "हमारी सोर्सिंग", method: "इसे कैसे बनाया जाता है", storage: "देखभाल और भंडारण", loading: "लाइव उत्पाद जानकारी लोड हो रही है…", failed: "उत्पाद की जानकारी अभी उपलब्ध नहीं है", retry: "फिर कोशिश करें", collection: "संग्रह पर लौटें", notFound: "उत्पाद नहीं मिला", missing: "यह उत्पाद अभी लाइव कैटलॉग में सूचीबद्ध नहीं है।", explore: "उत्पाद देखें", inStock: "स्टॉक में उपलब्ध", outOfStock: "अभी अनुपलब्ध" }
    : locale === "ma"
      ? { back: "← सामान री सूची पर लौटो", trace: "बैच री जानकारी पूछो ↗", choose: "आपरो पैक चुनो", bring: "खेत री अच्छाई घर लावो।", selected: "चुन्यो पैक", add: "थैली में जोड़ो", added: "थैली में जुड़ग्यो ✓", order: "व्हाट्सऐप पर पूछो", unavailable: "ई सामान अभी उपलब्ध कोनी।", note: "ऑर्डर पक्को होण सूं पैली टीम बैच, भेजण अर भुगतान पक्को करैला।", know: "जाणो थां घर काई लावो हो", origin: "खेत री बात सूं रोज रै काम तक।", sourcing: "म्हारी सोर्सिंग", method: "ई कियां बणै", storage: "रखरखाव अर भंडारण", loading: "चालू सामान री जानकारी खुलै है…", failed: "सामान री जानकारी अभी उपलब्ध कोनी", retry: "फेर कोशिश करो", collection: "सामान री सूची पर लौटो", notFound: "सामान कोनी मिल्यो", missing: "ई सामान अभी चालू सूची में कोनी।", explore: "सामान देखो", inStock: "स्टॉक में उपलब्ध", outOfStock: "अभी अनुपलब्ध" }
      : { back: "← Back to the collection", trace: "Verify batch QR ↗", choose: "CHOOSE YOUR PACK", bring: "Bring a little farm goodness home.", selected: "Selected pack", add: "Add to bag", added: "Added to bag ✓", order: "Enquire on WhatsApp", unavailable: "This product is currently out of stock.", note: "The Lado team confirms batch availability, delivery and payment before an order is finalised.", know: "KNOW WHAT YOU BRING HOME", origin: "From our farm story to your everyday rituals.", sourcing: "Our sourcing", method: "How it is made", storage: "Care & storage", loading: "Loading live product details…", failed: "Product information is temporarily unavailable.", retry: "Try again", collection: "Back to collection", notFound: "Product not found", missing: "This product is not currently listed in the live catalogue.", explore: "Explore the collection", inStock: "In Stock · Fresh Batch Available", outOfStock: "Out of Stock" };
  const visual = productPresentation(slug);
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const whatsappUrl = whatsappNumber && product && activeVariant
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Namaste Lado Organics!\nProduct: ${displayName} (${activeVariant.label})\nCurrent listed price: ₹${activeVariant.priceInr.toLocaleString("en-IN")}\nPlease confirm batch availability, delivery and payment details.`
      )}`
    : whatsappNumber
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Namaste Lado Organics, please help me with your product collection.")}`
      : "";

  const handleAddToCart = () => {
    if (!product || !activeVariant || activeVariant.stockQty <= 0) return;
    addToCart({
      variantId: activeVariant.id,
      sku: activeVariant.sku,
      title: `${product.nameEn} (${activeVariant.label})`,
      priceInr: activeVariant.priceInr,
      quantity,
      maxStock: activeVariant.stockQty,
    });
    trackAddToCart({
      item_id: activeVariant.sku,
      item_name: product.nameEn,
      item_variant: activeVariant.label,
      price: activeVariant.priceInr,
      quantity,
    });
    setAddedToast(true);
    window.setTimeout(() => setAddedToast(false), 1800);
  };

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

  return (
    <main className="product-detail-page min-h-screen py-8 sm:py-12 pb-28 md:pb-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <Link href="/store" className="product-detail-back">{labels.back}</Link>
        <Link href="/trace" className="product-detail-trace">{labels.trace}</Link>
      </div>
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <Link href="/" className="hover:underline">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/store" className="hover:underline">Shop</Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[#164028]" aria-current="page">{displayName}</span>
      </nav>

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
          </div>
          <div className="product-detail-note">
            <span className="product-detail-note-mark">L</span>
            <span><strong>{visual.note}</strong><small>A part of the Lado Organics farm story</small></span>
          </div>
        </div>
      </section>

      <section className="product-detail-buy">
        <div className="product-detail-buy-heading">
          <p className="product-detail-kicker">{labels.choose}</p>
          <h2>{labels.bring}</h2>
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
                  <small className="block mt-1 opacity-75">{activeVariant.stockQty > 0 ? labels.inStock : labels.outOfStock}</small>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="product-quantity-control" aria-label="Choose quantity">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(value => Math.max(1, value - 1))} disabled={quantity <= 1}>−</button>
                    <span aria-live="polite">{quantity}</span>
                    <button type="button" aria-label="Increase quantity" onClick={() => setQuantity(value => Math.min(Math.max(1, activeVariant.stockQty), value + 1))} disabled={quantity >= activeVariant.stockQty}>+</button>
                  </div>
                  <button type="button" disabled={activeVariant.stockQty <= 0} onClick={handleAddToCart} className="product-detail-order disabled:cursor-not-allowed disabled:opacity-50">
                    {activeVariant.stockQty > 0 ? (addedToast ? labels.added : labels.add) : labels.outOfStock} <span aria-hidden="true">+</span>
                  </button>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#164028]/35 bg-transparent px-5 py-2.5 text-xs font-bold text-[#164028] transition hover:bg-[#edf5ef]"
                    >
                      {labels.order} <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  <ShareButton
                    title={`${displayName} — Lado Organics Pilani`}
                    text={`Check out ${displayName} from Lado Organics, Pilani:`}
                    path={`/store/${slug}`}
                    productSlug={slug}
                    cardTag="LADO ORGANICS PRODUCT · PILANI"
                    cardSubtitle={`Discover ${displayName} from Lado Organics. View product details, available variants and current availability on the store page.`}
                    variant="light"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="rounded-2xl border border-[var(--border)] p-5 text-sm">{labels.unavailable}</p>
        )}
        <p className="product-detail-order-note">{labels.note}</p>
      </section>

      <section className="product-detail-origin">
        <div className="product-detail-origin-heading">
          <p className="product-detail-kicker">{labels.know}</p>
          <h2>{labels.origin}</h2>
        </div>
        <div className="product-detail-origin-grid">
          <article><span>01</span><h3>{labels.sourcing}</h3><p>{product.sourcingInfo || "Please contact the Lado team for current sourcing details."}</p></article>
          <article><span>02</span><h3>{labels.method}</h3><p>{product.productionMethod || "Please contact the Lado team for verified production details."}</p></article>
          <article><span>03</span><h3>{labels.storage}</h3><p>{product.storageInstructions || "Follow the instructions on the current product label."}</p></article>
        </div>
      </section>

      <ProductOrderFaq slug={product.slug} locale={locale} />

      <div className="product-detail-reviews">
        <ProductReviewsSection productSlug={product.slug} />
      </div>

      {hasVariants && activeVariant && (
        <div className="pdp-sticky-bar md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-2xl border border-[#d4af37]/40 bg-[#fbf6e9]/95 backdrop-blur-md px-4 py-2.5 shadow-xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#515e52]">{activeVariant.label}</p>
            <p className="text-base font-bold text-[#102a1b]">₹{activeVariant.priceInr.toLocaleString("en-IN")}</p>
          </div>
          <button
            type="button"
            disabled={activeVariant.stockQty <= 0}
            onClick={handleAddToCart}
            className="min-h-[44px] shrink-0 rounded-full bg-[#143620] px-5 py-2.5 text-xs font-bold text-[#faf4e6] shadow-md disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activeVariant.stockQty > 0 ? (addedToast ? labels.added : labels.add) : labels.outOfStock}
          </button>
        </div>
      )}
    </main>
  );
}
