"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import type { ProductDTO, LocaleCode } from "@/types/domain";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import ResilientProductImage from "@/components/ResilientProductImage";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import { SITE_URL } from "@/lib/seo-metadata";
import CinematicHeroStage from "@/components/CinematicHeroStage";
import LivingHeroInteractionLayer from "@/components/LivingHeroInteractionLayer";
import AmbientFarmFlyers from "@/components/AmbientFarmFlyers";
import CommunityShopShowcase from "@/components/CommunityShopShowcase";
import Cinematic3DTileCarousel from "@/components/Cinematic3DTileCarousel";
import InteractiveLivingFarm from "@/components/InteractiveLivingFarm";
import SocialLinks from "@/components/SocialLinks";
import {
  BilonaChurnAnimatedIcon,
  CinematicSvgDefs,
  GheeBowlAnimatedIcon,
  NavAccountIcon,
  NavBagIcon,
  NavCommunityIcon,
  NavFarmIcon,
  NavGridIcon,
  NavStoryIcon,
  NavTraceIcon,
  PilaniMoonOrbIcon,
  PilaniSunOrbIcon,
  TharparkarCrestIcon,
} from "@/components/CinematicSvgIcons";
import AmbientSoundToggle from "@/components/AmbientSoundToggle";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

import { HERO_SLIDES, ProductCard, SlideIcon, translations } from "@/components/home/HomeHelpers";

export default function HomePage({
  initialProducts = [],
  initialCatalogError = false,
}: {
  initialProducts?: ProductDTO[];
  initialCatalogError?: boolean;
}) {
  const { locale, setLocale } = useLocale();
  const { itemCount, setDrawerOpen, addToCart } = useCart();
  const copy = translations[locale] || translations.en;

  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">(
    initialProducts.length > 0 ? "ready" : initialCatalogError ? "error" : "loading"
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [heroMode, setHeroMode] = useState<"morning" | "night">("morning");
  const [slideIndex, setSlideIndex] = useState(0);

  const heroRef = useRef<HTMLElement | null>(null);
  const heroBackdropRef = useRef<HTMLDivElement | null>(null);
  const parallaxRafRef = useRef<number>(0);
  const parallaxTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  useEffect(() => () => {
    if (parallaxRafRef.current) window.cancelAnimationFrame(parallaxRafRef.current);
  }, []);

  useEffect(() => {
    if (initialProducts.length > 0) return;
    const controller = new AbortController();
    fetch("/api/catalog", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("Catalogue unavailable"))))
      .then((data) => {
        if (!Array.isArray(data?.catalog)) throw new Error("Invalid catalogue response");
        setProducts(data.catalog);
        setCatalogState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setCatalogState("error");
      });
    return () => {
      controller.abort();
    };
  }, [initialProducts.length]);

  const activeSlide = HERO_SLIDES[slideIndex] || HERO_SLIDES[0];
  const matchedLiveProduct = useMemo(
    () => products.find((p) => p.slug === activeSlide.slug) || null,
    [products, activeSlide.slug]
  );

  const matchedVariant = useMemo(
    () => matchedLiveProduct?.variants.find((v) => v.isDefault) || matchedLiveProduct?.variants[0] || null,
    [matchedLiveProduct]
  );

  const spotlightPrice = matchedVariant && matchedVariant.priceInr > 0 ? matchedVariant.priceInr : null;
  const spotlightPack = spotlightPrice !== null && matchedVariant ? matchedVariant.label : null;
  const spotlightTitle = matchedLiveProduct
    ? ((locale === "hi" ? matchedLiveProduct.nameHi : locale === "ma" ? matchedLiveProduct.nameMa : matchedLiveProduct.nameEn) || matchedLiveProduct.nameEn)
    : activeSlide.title[locale];

  const visibleProducts = useMemo(
    () => products.filter((product) => product.slug !== "deep-work-bhunga-stay").slice(0, 6),
    [products]
  );

  const addHomeProduct = (product: ProductDTO) => {
    const variant = product.variants.find((item) => item.isDefault) || product.variants[0];
    if (!variant || variant.stockQty <= 0) return;
    addToCart({
      variantId: variant.id,
      sku: variant.sku,
      title: `${product.nameEn} (${variant.label})`,
      priceInr: variant.priceInr,
      quantity: 1,
      maxStock: variant.stockQty,
    });
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = search.trim();
    window.location.href = value ? `/search?q=${encodeURIComponent(value)}` : "/search";
  };

  const stepHeroSlide = (delta: number) => {
    setSlideIndex((prev) => (prev + delta + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleHeroPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = heroRef.current;
    if (!el || !heroBackdropRef.current) return;
    const rect = el.getBoundingClientRect();
    parallaxTargetRef.current.x = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -28;
    parallaxTargetRef.current.y = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -20;
    if (parallaxRafRef.current) return;
    parallaxRafRef.current = window.requestAnimationFrame(() => {
      parallaxRafRef.current = 0;
      const backdrop = heroBackdropRef.current;
      if (!backdrop) return;
      backdrop.style.transition = "none";
      const { x, y } = parallaxTargetRef.current;
      backdrop.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(1.05)`;
    });
  };

  const handleHeroPointerLeave = () => {
    if (parallaxRafRef.current) {
      window.cancelAnimationFrame(parallaxRafRef.current);
      parallaxRafRef.current = 0;
    }
    if (heroBackdropRef.current) {
      heroBackdropRef.current.style.transition = "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)";
      heroBackdropRef.current.style.transform = "translate3d(0px, 0px, 0) scale(1.05)";
    }
  };

  return (
    <div className={`lado-cine-home ${heroMode === "night" ? "is-night" : "is-morning"}`}>
      <CinematicSvgDefs />
      <a href="#home-main-content" className="lado-skip-link lado-cine-skip">Skip to content</a>
      <AmbientFarmFlyers mode={heroMode} />

      {/* Floating Top Pill Navbar */}
      <div className="lado-cine-nav-shell">
        <header className="lado-cine-nav-pill">
          <div className="lado-cine-nav-group is-left">
            <Link href="#collection" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavGridIcon size={18} /></span>
              <span>{copy.shop}</span>
            </Link>
            <Link href="/knowledge" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavStoryIcon size={18} /></span>
              <span>{copy.knowledge}</span>
            </Link>
            <Link href="/community" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavCommunityIcon size={18} /></span>
              <span>{copy.community}</span>
            </Link>
            <Link href="/our-story" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavFarmIcon size={18} /></span>
              <span>{copy.story}</span>
            </Link>
          </div>

          <button
            type="button"
            className="lado-cine-mobile-toggle"
            aria-expanded={menuOpen}
            aria-controls="lado-cine-mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? copy.close : copy.menu}
          </button>

          <Link href="/" className="lado-cine-crest-link" aria-label="Lado Organics home">
            {logoLoadFailed ? (
              <span className="lado-cine-crest-fallback" role="img" aria-label="Lado Organics — Lado Love Pure">
                <strong>Lado</strong>
                <small>ORGANICS</small>
              </span>
            ) : (
              <Image
                src="/images/lado-organics/Ladologo.png"
                alt="Lado Organics — Lado Love Pure"
                width={54}
                height={54}
                sizes="64px"
                priority
                onError={() => setLogoLoadFailed(true)}
              />
            )}
          </Link>

          <div className="lado-cine-nav-group is-right">
            <Link href="/experiences" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><PilaniSunOrbIcon size={18} /></span>
              <span>Experiences</span>
            </Link>
            <Link href="/blog" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                </svg>
              </span>
              <span>{locale === "hi" || locale === "ma" ? "ब्लॉग" : "Blog"}</span>
            </Link>
            <Link href="/dashboard" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavAccountIcon size={18} /></span>
              <span>{copy.account}</span>
            </Link>
            <button
              type="button"
              className="lado-cine-nav-item"
              onClick={() => setDrawerOpen(true)}
              >
              <span className="lado-cine-nav-icon-ring">
                <NavBagIcon size={18} />
                <span className="lado-cine-bag-count">{itemCount}</span>
              </span>
              <span>{copy.bag}</span>
            </button>
            <button
              type="button"
              className={`lado-cine-theme-toggle ${heroMode === "night" ? "is-night" : ""}`}
              aria-pressed={heroMode === "night"}
              aria-label={heroMode === "night" ? "Switch to light morning mode" : "Switch to dark night mode"}
              title={heroMode === "night" ? "Light mode" : "Dark mode"}
              onClick={() => setHeroMode((prev) => (prev === "morning" ? "night" : "morning"))}
            >
              {heroMode === "night" ? <PilaniSunOrbIcon size={14} /> : <PilaniMoonOrbIcon size={14} />}
              <span>{heroMode === "night" ? "Light" : "Dark"}</span>
            </button>
            <div className="lado-cine-locale-wrap">
              <label className="sr-only" htmlFor="lado-cine-locale">Choose language</label>
              <select
                id="lado-cine-locale"
                className="lado-cine-locale-select"
                value={locale}
                onChange={(event) => setLocale(event.target.value as LocaleCode)}
              >
                <option value="en">EN</option>
                <option value="hi">हिंदी</option>
                <option value="ma">मारवाड़ी</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            className="lado-cine-mobile-bag"
            onClick={() => setDrawerOpen(true)}
            >
            {copy.bag} <span>{itemCount}</span>
          </button>
        </header>
      </div>

      {menuOpen && (
        <nav id="lado-cine-mobile-nav" className="lado-cine-mobile-drawer" aria-label="Mobile navigation">
          <Link href="#collection" onClick={() => setMenuOpen(false)}>{copy.shop} <span>→</span></Link>
          <Link href="/knowledge" onClick={() => setMenuOpen(false)}>{copy.knowledge} <span>→</span></Link>
          <Link href="/community" onClick={() => setMenuOpen(false)}>{copy.community} <span>→</span></Link>
          <Link href="/our-story" onClick={() => setMenuOpen(false)}>{copy.story} <span>→</span></Link>
          <Link href="/blog" onClick={() => setMenuOpen(false)}>{locale === "hi" || locale === "ma" ? "ब्लॉग" : "Blog"} <span>→</span></Link>
          <Link href="/experience-3d" onClick={() => setMenuOpen(false)}>{copy.explore3d} <span>↗</span></Link>
          <Link href="/dashboard" onClick={() => setMenuOpen(false)}>{copy.account} <span>→</span></Link>
          <Link href="/contact" onClick={() => setMenuOpen(false)}>{copy.contact} <span>→</span></Link>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setDrawerOpen(true);
            }}
          >
            {copy.bag} ({itemCount}) <span>↗</span>
          </button>
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#e9c76b]">Language</span>
            <select
              aria-label="Choose language"
              className="lado-cine-locale-select"
              value={locale}
              onChange={(event) => setLocale(event.target.value as LocaleCode)}
            >
              <option value="en">EN</option>
              <option value="hi">हिंदी</option>
              <option value="ma">मारवाड़ी</option>
            </select>
          </div>
          <button
            type="button"
            className="lado-cine-drawer-theme-btn"
            aria-pressed={heroMode === "night"}
            onClick={() => setHeroMode((prev) => (prev === "morning" ? "night" : "morning"))}
          >
            {heroMode === "night" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            <span>{heroMode === "night" ? "☀" : "☾"}</span>
          </button>
        </nav>
      )}

      <main id="home-main-content">
        {/* 3D Cinematic Hero Stage */}
        <section
          ref={heroRef}
          className={`lado-cine-hero ${heroMode === "night" ? "is-night" : "is-morning"}`}
          aria-labelledby="lado-cine-hero-title"
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
        >
          <div ref={heroBackdropRef} className="lado-cine-hero-backdrop" aria-hidden="true">
            <Image
              src={activeSlide.backdropImage}
              alt=""
              fill
              priority
              sizes="100vw"
            />
          </div>
          <div className="lado-cine-hero-vignette" aria-hidden="true" />
          <div className="lado-hero-sunbeams" aria-hidden="true" />
          <div className="lado-hero-mist" aria-hidden="true" />
          <CinematicHeroStage mode={heroMode} />
          <LivingHeroInteractionLayer mode={heroMode} spotlightIndex={slideIndex} />

          <div className="lado-cine-hero-head">
            <p className="lado-cine-eyebrow">
              <span>LADO ORGANICS</span>
              <span aria-hidden="true">·</span>
              <span>PILANI, RAJASTHAN</span>
            </p>
            <h1 id="lado-cine-hero-title">{copy.headline}</h1>
            <div className="lado-cine-subtitle-rule">
              <p>{copy.subhead}</p>
            </div>
            <div className="lado-cine-hero-ctas">
              <Link href="/store" className="lado-cine-btn-gold">
                {copy.explore} <span aria-hidden="true">↗</span>
              </Link>
              <Link href="#community-shop" className="lado-cine-btn-glass">
                {copy.community} <span aria-hidden="true">↓</span>
              </Link>
              <Link href="#farm-story-teaser" className="lado-cine-btn-glass">
                {copy.discover} <span aria-hidden="true">↓</span>
              </Link>
            </div>
            <ul
              className="lado-hero-trust-note"
              aria-label={locale === "hi" ? "स्टोर की विशेषताएं" : locale === "ma" ? "स्टोर री खासियत" : "Store commitments"}
            >
              <li>{locale === "hi" ? "बैच ट्रेसबिलिटी" : locale === "ma" ? "बैच जांच" : "Batch-traceable"}</li>
              <li aria-hidden="true">·</li>
              <li>{locale === "hi" ? "सीधे पिलानी से" : locale === "ma" ? "सीधो पिलानी सूं" : "Direct from Pilani"}</li>
              <li aria-hidden="true">·</li>
              <li>{locale === "hi" ? "COD व UPI उपलब्ध" : locale === "ma" ? "COD अर UPI" : "COD & UPI"}</li>
            </ul>
          </div>

          <div className="lado-cine-hero-stage-center">
            <button
              type="button"
              className="lado-cine-hero-arrow"
              onClick={() => stepHeroSlide(-1)}
              aria-label="Previous hero product"
            >
              ‹
            </button>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="flex justify-center"
              >
                <Link href={activeSlide.href} className="lado-cine-spotlight-pedestal block">
                  <div className="lado-cine-spotlight-media">
                    <Image
                      src={activeSlide.spotlightImage}
                      alt={spotlightTitle}
                      fill
                      priority
                      sizes="370px"
                      className={activeSlide.isPackShot ? "object-contain p-2" : "object-cover"}
                    />
                  </div>
                  <div className="lado-cine-spotlight-caption">
                    <strong>{spotlightTitle}</strong>
                    <span>{spotlightPrice !== null && spotlightPack ? "₹" + spotlightPrice.toLocaleString("en-IN") + " · " + spotlightPack : copy.pricePending}</span>
                  </div>
                </Link>
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              className="lado-cine-hero-arrow"
              onClick={() => stepHeroSlide(1)}
              aria-label="Next hero product"
            >
              ›
            </button>
          </div>

          <div className="lado-cine-hero-footer-bar">
            <div className="lado-cine-daynight" role="group" aria-label="Atmosphere lighting mode">
              <button
                type="button"
                className={heroMode === "morning" ? "is-active" : ""}
                aria-pressed={heroMode === "morning"}
                onClick={() => setHeroMode("morning")}
              >
                <PilaniSunOrbIcon size={15} />
                <span>{copy.morning}</span>
              </button>
              <button
                type="button"
                className={heroMode === "night" ? "is-night-active" : ""}
                aria-pressed={heroMode === "night"}
                onClick={() => setHeroMode("night")}
              >
                <PilaniMoonOrbIcon size={15} />
                <span>{copy.night}</span>
              </button>
            </div>

            <div className="lado-cine-hero-dots" role="group" aria-label="Featured farm offerings">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-pressed={slideIndex === idx}
                  aria-label={slide.title[locale]}
                  className={slideIndex === idx ? "is-active" : ""}
                  onClick={() => setSlideIndex(idx)}
                />
              ))}
            </div>

            <a
              href={FARM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="lado-cine-hero-coord underline-offset-4 hover:underline"
            >
              📍 28.3670° N · PILANI FARM MAP ↗
            </a>
          </div>
        </section>

        {/* Synchronized Metallic Gold Selected Product Banner */}
        <section className="lado-cine-info-section" aria-label="Selected offering highlight">
          <div className="lado-cine-info-card">
            <div className="lado-cine-info-left">
              <div className="lado-cine-info-orb">
                <SlideIcon kind={activeSlide.iconKind} />
              </div>
              <div className="lado-cine-info-copy">
                <h2>{spotlightTitle}</h2>
                <span className="lado-cine-info-sub">{activeSlide.subtitle[locale]}</span>
                <div className="lado-cine-info-chips">
                  {activeSlide.chips[locale].map((chip) => (
                    <span key={chip}>✦ {chip}</span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lado-cine-info-right">
              <div className="lado-cine-info-price">
                {spotlightPrice !== null && spotlightPack ? <>₹{spotlightPrice.toLocaleString("en-IN")} <small>/ {spotlightPack}</small></> : <small>{copy.pricePending}</small>}
              </div>
              <div className="lado-cine-info-actions">
                {matchedLiveProduct && matchedVariant && matchedVariant.stockQty > 0 && matchedVariant.priceInr > 0 ? (
                  <>
                    <button
                      type="button"
                      className="lado-cine-btn-forest"
                      onClick={() => addHomeProduct(matchedLiveProduct)}
                    >
                      {copy.quickAdd} · ₹{matchedVariant.priceInr.toLocaleString("en-IN")}
                    </button>
                    <Link href={activeSlide.href} className="lado-cine-btn-forest-outline">
                      {copy.viewProduct} ↗
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href={activeSlide.href} className="lado-cine-btn-forest">
                      {copy.viewProduct} ↗
                    </Link>
                    <Link href="/store" className="lado-cine-btn-forest-outline">
                      {copy.explore} ↗
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3D Perspective Arc Tile Carousel */}
        <Cinematic3DTileCarousel locale={locale} products={products} />

        {/* Deep Forest Premium Product Grid & Trust Badges Strip */}
        <span id="collection" className="block h-0 scroll-mt-24" aria-hidden="true" />
        <section id="store" className="lado-cine-shop" aria-labelledby="lado-cine-collection-heading">
          <div className="lado-cine-shop-inner">
            <div className="lado-cine-ornamental-title">
              <h2 id="lado-cine-collection-heading">{copy.collectionTitle}</h2>
            </div>
            <p className="lado-cine-shop-sub">{copy.collectionBody}</p>

            <form className="lado-cine-search-bar" onSubmit={handleSearch} role="search">
              <label className="sr-only" htmlFor="lado-cine-product-search">{copy.search}</label>
              <input
                id="lado-cine-product-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={copy.searchPlaceholder}
              />
              <button type="submit" aria-label={copy.search}>⌕</button>
            </form>

            {catalogState === "loading" ? (
              <div className="rounded-3xl border border-[rgba(233,199,107,0.3)] bg-[rgba(11,36,22,0.7)] p-10 text-center text-sm text-[#fff3c0]" role="status">
                {copy.loading}
              </div>
            ) : catalogState === "error" ? (
              <div className="rounded-3xl border border-[rgba(233,199,107,0.3)] bg-[rgba(11,36,22,0.7)] p-8 text-center text-[#fff3c0] sm:p-10" role="status" aria-live="polite">
                <h3 className="font-serif text-2xl">{copy.catalogueUnavailable}</h3>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#fff3c0]/85">{copy.catalogueUnavailableBody}</p>
                <Link href="/contact" className="lado-cine-btn-forest mt-6">{copy.contact} ↗</Link>
              </div>
            ) : visibleProducts.length ? (
              <div className="lado-cine-product-grid">
                {visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    locale={locale}
                    viewLabel={copy.viewProduct}
                    addLabel={copy.addToBag}
                    unavailableLabel={copy.unavailable}
                    pricePendingLabel={copy.pricePending}
                    onAdd={addHomeProduct}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-[rgba(233,199,107,0.3)] bg-[rgba(11,36,22,0.7)] p-10 text-center">
                <p className="text-sm text-[#faf4e6]">The catalogue is being refreshed. Please check the store for current listings.</p>
                <Link href="/store" className="lado-cine-btn-gold mt-5">Browse the store ↗</Link>
              </div>
            )}

            <div className="mt-8 flex justify-center">
              <Link href="/store" className="lado-cine-btn-glass">
                {copy.explore} <span aria-hidden="true">↗</span>
              </Link>
            </div>

            {/* Trust Badges Strip */}
            <div className="lado-cine-trust-strip" aria-label="Lado Organics commitments">
              <div className="lado-cine-trust-item">
                <TharparkarCrestIcon size={40} />
                <div>
                  <strong>{copy.trust[0][0]}</strong>
                  <small>{copy.trust[0][1]}</small>
                </div>
              </div>
              <div className="lado-cine-trust-item">
                <BilonaChurnAnimatedIcon size={40} />
                <div>
                  <strong>{copy.trust[1][0]}</strong>
                  <small>{copy.trust[1][1]}</small>
                </div>
              </div>
              <div className="lado-cine-trust-item">
                <NavTraceIcon size={36} />
                <div>
                  <strong>{copy.trust[2][0]}</strong>
                  <small>{copy.trust[2][1]}</small>
                </div>
              </div>
              <div className="lado-cine-trust-item">
                <GheeBowlAnimatedIcon size={40} />
                <div>
                  <strong>{copy.trust[3][0]}</strong>
                  <small>{copy.trust[3][1]}</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Warm Cream Farm Story & Bilona Craft Teaser */}
        <motion.section
          id="farm-story-teaser"
          className="lado-cine-teaser"
          aria-labelledby="lado-cine-story-heading"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.14 }}
        >
          <div className="lado-cine-teaser-grid">
            <div className="lado-cine-teaser-photo">
              <Image
                src="/images/lado-organics/Lado Organics Heritage Product Collection.webp"
                alt="Lado Organics heritage farm and product traditions in Pilani"
                fill
                sizes="(max-width: 960px) 100vw, 50vw"
              />
            </div>

            <div className="lado-cine-teaser-copy">
              <p className="lado-cine-eyebrow-dark">{copy.approach}</p>
              <h2 id="lado-cine-story-heading">{copy.farmTitle}</h2>
              <p>{copy.farmBody}</p>
              <div className="lado-cine-bilona-cards">
                {copy.bilonaSteps.map(([stepTitle, stepDesc]) => (
                  <div key={stepTitle}>
                    <strong>{stepTitle}</strong>
                    <small>{stepDesc}</small>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/our-story" className="lado-cine-btn-forest">
                  {copy.readStory} ↗
                </Link>
                <Link href="/experience-3d" className="lado-cine-btn-forest-outline">
                  {copy.explore3d} ✦
                </Link>
                <a
                  href={FARM_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lado-cine-btn-forest-outline"
                >
                  📍 Google Maps ↗
                </a>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Decluttered Lado Ecosystem: Interactive Community-to-Shop Showcase, Traceability & Membership */}
        <div className="lado-cine-ecosystem">
          <CommunityShopShowcase locale={locale} />

          <section className="lado-cine-trace-band" aria-labelledby="lado-cine-trace-title">
            <div className="lado-cine-trace-inner">
              <div>
                <p className="lado-cine-eyebrow">{copy.trace}</p>
                <h2 id="lado-cine-trace-title">{copy.traceTitle}</h2>
                <p>{copy.traceBody}</p>
              </div>
              <Link href="/trace" className="lado-cine-btn-gold shrink-0">
                {copy.traceAction} ↗
              </Link>
            </div>
          </section>

          <section className="lado-eco-section" aria-labelledby="lado-eco-heading">
            <div className="lado-eco-head">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">{copy.more}</p>
              <h2 id="lado-eco-heading" className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#102a1b]">Explore the Pilani ecosystem</h2>
              <p className="mt-2 text-sm text-[#515e52] max-w-2xl">Visits, memberships, gifting, and rewards from our Pilani homestead.</p>
            </div>
            <div className="lado-eco-grid">
              <Link href="/experiences" className="lado-eco-card">
                <span className="lado-eco-tag">Stays &amp; Visits</span>
                <h3>Farm Experiences &amp; Bhunga Stays</h3>
                <p>Plan Deep Work mud-house stays, Bilona mornings, and custom Pilani farm itineraries.</p>
                <span className="lado-eco-link">Explore Experiences ↗</span>
              </Link>
              <Link href="/essentials-club" className="lado-eco-card">
                <span className="lado-eco-tag">Recurring Delivery</span>
                <h3>Essentials Club</h3>
                <p>Set up monthly A2 Bilona Ghee and farm staples on your preferred schedule.</p>
                <span className="lado-eco-link">View Essentials Club ↗</span>
              </Link>
              <Link href="/corporate" className="lado-eco-card">
                <span className="lado-eco-tag">Gifting &amp; Bulk</span>
                <h3>Corporate &amp; Festive Hampers</h3>
                <p>Custom Pilani gift boxes and bulk enquiries for teams and families.</p>
                <span className="lado-eco-link">Request Gifting Quote ↗</span>
              </Link>
              <Link href="/connect" className="lado-eco-card">
                <span className="lado-eco-tag">Share &amp; Rewards</span>
                <h3>Connect Card &amp; Referrals</h3>
                <p>Share the Lado Organics card, watch @TheTharparkar stories, and earn member rewards.</p>
                <span className="lado-eco-link">Open Connect Card ↗</span>
              </Link>
            </div>
          </section>
        </div>

        {/* Interactive Living Farm Animation Strip */}
        <InteractiveLivingFarm locale={locale} />
      </main>

      {/* Deep Forest Green & Gold Footer */}
      <footer className="lado-cine-footer">
        <div className="lado-cine-footer-grid">
          <div className="lado-cine-footer-brand">
            <Link href="/" className="lado-cine-footer-crest" aria-label="Lado Organics home">
              {logoLoadFailed ? (
                <span className="inline-flex flex-col text-[#102a1b]" role="img" aria-label="Lado Organics">
                  <strong className="font-serif text-2xl">Lado</strong>
                  <small className="text-[9px] tracking-[0.25em]">ORGANICS</small>
                </span>
              ) : (
                <Image
                  src="/images/lado-organics/Ladologo.png"
                  alt="Lado Organics"
                  width={142}
                  height={76}
                  onError={() => setLogoLoadFailed(true)}
                />
              )}
            </Link>
            <p>{copy.footer}</p>
          </div>

          <div>
            <h3>{copy.shop}</h3>
            <nav className="lado-cine-footer-links" aria-label="Footer store navigation">
              <Link href="/store/a2-bilona-ghee">A2 Bilona Ghee</Link>
              <Link href="/store/tharparkar-dhoop">Tharparkar Dhoop</Link>
              <Link href="/store/pure-kechua-khad">Pure Kechua Khad</Link>
              <Link href="/store">{copy.explore}</Link>
              <Link href="/experience-3d">{copy.explore3d}</Link>
            </nav>
          </div>

          <div>
            <h3>Lado Ecosystem</h3>
            <nav className="lado-cine-footer-links" aria-label="Footer company navigation">
              <Link href="/experiences">Experiences &amp; Stays</Link>
              <Link href="/essentials-club">Essentials Club</Link>
              <Link href="/blog">Blog</Link>
              <Link href="/knowledge">{copy.knowledge}</Link>
              <Link href="/community">{copy.community}</Link>
              <Link href="/our-story">{copy.story}</Link>
              <Link href="/trace">{copy.trace}</Link>
              <Link href="/corporate">Corporate Gifting</Link>
              <Link href="/contact">{copy.contact}</Link>
              {whatsappNumber && (
                <a
                  href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp ↗
                </a>
              )}
              <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer">📍 Farm Location (Maps) ↗</a>
              <Link href="/dashboard">{copy.account}</Link>
              <Link href="/dashboard/rewards">Rewards &amp; Refer</Link>
              <Link href="/connect">Connect Card</Link>
              <Link href="/policies">{copy.policies}</Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("lado:open-consent"))}
              >
                Privacy &amp; cookies
              </button>
            </nav>
          </div>
        </div>
        <SocialLinks variant="home" />

        <div className="lado-cine-footer-bottom">
          <span suppressHydrationWarning>© {new Date().getFullYear()} Lado Organics · Pilani, Rajasthan, India</span>
          <AmbientSoundToggle />
          <span>Lado Love Pure</span>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "LocalBusiness",
                name: "Lado Organics · Pilani Heritage Farm",
                url: SITE_URL,
                telephone: "+91-9636100337",
                email: "contact@ladoorganics.in",
                parentOrganization: { "@id": `${SITE_URL}/#organization` },
                image: `${SITE_URL}/connect-card.png?title=Lado+Organics`,
                address: {
                  "@type": "PostalAddress",
                  streetAddress: "Near Ganesh Mandir",
                  addressLocality: "Pilani",
                  addressRegion: "Rajasthan",
                  postalCode: "333031",
                  addressCountry: "IN",
                },
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: 28.367,
                  longitude: 75.6022,
                },
              },
              {
                "@type": "WebSite",
                name: "Lado Organics",
                url: SITE_URL,
                publisher: { "@id": `${SITE_URL}/#organization` },
              },
            ],
          }).replace(/</g, "\\u003c"),
        }}
      />

      <CartCheckoutDrawer />
    </div>
  );
}
