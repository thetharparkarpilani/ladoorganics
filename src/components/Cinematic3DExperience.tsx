"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import type { LocaleCode, ProductDTO } from "@/types/domain";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import styles from "./Cinematic3DExperience.module.css";
import {
  mountLadoWorld,
  type FarmActivityId,
  type FarmAtmosphere,
  type LadoProductKind,
  type LadoWorldController,
  type ProjectedHotspot,
} from "./LadoWorldEngine";

type StationInfo = {
  id: Exclude<FarmActivityId, "overview">;
  icon: string;
  label: Record<LocaleCode, string>;
  tag: Record<LocaleCode, string>;
  title: Record<LocaleCode, string>;
  description: Record<LocaleCode, string>;
  ctaLabel: Record<LocaleCode, string>;
  href: string;
};

const FARM_STATIONS: StationInfo[] = [
  {
    id: "herd",
    icon: "🐄",
    label: { en: "Herd & Gaushala", hi: "गौशाला और गायें", ma: "गायां अर गौशाला" },
    tag: { en: "01 · CALF-FIRST CARE", hi: "01 · बछड़ा-प्रथम देखभाल", ma: "01 · बाछड़ो पैली" },
    title: {
      en: "Indigenous Tharparkar Herd",
      hi: "देसी थारपारकर गौवंश",
      ma: "देसी थारपारकर गायां",
    },
    description: {
      en: "Adult cows and calves graze freely around the Pilani courtyard with clean water troughs, shade trees, and open movement.",
      hi: "पिलानी आँगन में देसी गायें और बछड़े छायादार पेड़ों और ताजे पानी की कुंडियों के बीच खुले वातावरण में रहते हैं।",
      ma: "पिलानी रै बाड़े में देसी गायां अर बाछड़ा छांवदार रूंखां अर साफ पानी संग खुल्ला फिरै है।",
    },
    ctaLabel: { en: "Read farm story", hi: "खेत की कहानी पढ़ें", ma: "खेत री कहाणी पढ़ो" },
    href: "/our-story",
  },
  {
    id: "bilona",
    icon: "🪵",
    label: { en: "Bilona Churning", hi: "बिलोना मथनी", ma: "बिलोना मथणी" },
    tag: { en: "02 · VEDIC METHOD", hi: "02 · पारंपरिक विधि", ma: "02 · पुराणी रीति" },
    title: {
      en: "Wooden Mathani & Slow Hearth",
      hi: "लकड़ी की मथनी और धीमी आँच",
      ma: "लकड़ी री मथणी अर धीमी आंच",
    },
    description: {
      en: "Whole curd in clay matka pots is churned back-and-forth with a wooden Bilona, then butter is gently simmered into A2 Bilona Ghee.",
      hi: "मिट्टी के मटके में जमे दही को लकड़ी की मथनी से मथा जाता है, फिर मक्खन को धीमी आँच पर पकाकर A2 बिलोना घी बनता है।",
      ma: "माटी रै मटके में दही नै लकड़ी री मथणी सूं मथ मक्खण काढै अर धीमी आंच पर A2 बिलोना घी बणावै।",
    },
    ctaLabel: { en: "Explore A2 Ghee", hi: "A2 घी देखें", ma: "A2 घी देखो" },
    href: "/store/a2-bilona-ghee",
  },
  {
    id: "biogas",
    icon: "🪔",
    label: { en: "Biogas & Dhoop", hi: "बायोगैस व धूप", ma: "बायोगैस अर धूप" },
    tag: { en: "03 · ZERO-WASTE CYCLE", hi: "03 · शून्य-अपशिष्ट चक्र", ma: "03 · चक्रीय उपयोग" },
    title: {
      en: "Biogas Dome & Tharparkar Dhoop",
      hi: "बायोगैस डोम और थारपारकर धूप",
      ma: "बायोगैस अर थारपारकर धूप",
    },
    description: {
      en: "Cow dung powers clean biogas energy and is sun-dried with natural botanicals to roll zero-charcoal Tharparkar Dhoop.",
      hi: "गाय के गोबर से बायोगैस ऊर्जा बनती है और प्राकृतिक जड़ी-बूटियों के साथ चारकोल-रहित थारपारकर धूप तैयार की जाती है।",
      ma: "गाय रै गोबर सूं बायोगैस बणै अर कुदरती जड़ी-बूटियां संग बिना कोयला थारपारकर धूप तैयार होवै।",
    },
    ctaLabel: { en: "Explore Dhoop", hi: "धूप देखें", ma: "धूप देखो" },
    href: "/store/tharparkar-dhoop",
  },
  {
    id: "soil",
    icon: "🌱",
    label: { en: "Living Soil Beds", hi: "केंचुआ खाद क्यारियाँ", ma: "माटी अर खाद" },
    tag: { en: "04 · VERMICOMPOST", hi: "04 · जैविक मिट्टी", ma: "04 · जैविक खाद" },
    title: {
      en: "Pure Kechua Khad & Crops",
      hi: "शुद्ध केंचुआ खाद और फसलें",
      ma: "चोखी केंचुआ खाद अर फसल",
    },
    description: {
      en: "Biogas slurry enriches raised vermicompost beds, nourishing young saplings and kitchen-garden soil naturally.",
      hi: "बायोगैस स्लरी से समृद्ध वर्मी कम्पोस्ट क्यारियाँ पौधों और बगीचों की मिट्टी को जीवंत पोषण देती हैं।",
      ma: "बायोगैस स्लरी सूं बणी केंचुआ खाद बगीचे अर खेत री माटी नै कुदरती ताकत देवै है।",
    },
    ctaLabel: { en: "Explore Kechua Khad", hi: "केंचुआ खाद देखें", ma: "केंचुआ खाद देखो" },
    href: "/store/pure-kechua-khad",
  },
  {
    id: "bhunga",
    icon: "🏡",
    label: { en: "Bhunga Stay", hi: "भुंगा ठहराव", ma: "भुंगा ठहराव" },
    tag: { en: "05 · DESERT ARCHITECTURE", hi: "05 · राजस्थानी वास्तुकला", ma: "05 · माटी रो घर" },
    title: {
      en: "Circular Mud Bhunga Retreat",
      hi: "पारंपरिक मिट्टी भुंगा विश्राम",
      ma: "राजस्थानी माटी रो भुंगा",
    },
    description: {
      en: "Climate-responsive circular mud walls and conical thatch roofs keep guests cool by day and calm under Pilani's night sky.",
      hi: "मिट्टी की गोलाकार दीवारें और फूस की छत दिन में शीतलता और पिलानी की तारों भरी रातों में शांति प्रदान करती हैं।",
      ma: "माटी री गोळ भींत अर छान दिन में ठंडक अर पिलानी री रात में तारों री छांव देवै है।",
    },
    ctaLabel: { en: "Explore Bhunga Stay", hi: "भुंगा स्टे देखें", ma: "भुंगा ठहराव देखो" },
    href: "/store/deep-work-bhunga-stay",
  },
];

function productKind(slug: string): LadoProductKind {
  if (slug.includes("ghee")) return "ghee";
  if (slug.includes("milk")) return "milk";
  if (slug.includes("dhoop")) return "dhoop";
  if (slug.includes("khad") || slug.includes("compost")) return "soil";
  if (slug.includes("kesar")) return "kesar";
  return "generic";
}

export default function Cinematic3DExperience() {
  const { locale, setLocale } = useLocale();
  const { addToCart, itemCount, setDrawerOpen } = useCart();

  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const [activeStation, setActiveStation] = useState<FarmActivityId>("overview");
  const [atmosphere, setAtmosphere] = useState<FarmAtmosphere>("morning");
  const [autoTour, setAutoTour] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<LadoWorldController | null>(null);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectedProduct = useMemo(
    () => products.find((p) => p.slug === selectedSlug) || products[0] || null,
    [products, selectedSlug]
  );
  const selectedKind = productKind(selectedProduct?.slug || "");
  const activeStationInfo = useMemo(
    () => FARM_STATIONS.find((s) => s.id === activeStation) || FARM_STATIONS[1],
    [activeStation]
  );

  // Mount WebGL 3D Farm Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    const fail = (error: Error) => {
      console.error("Lado 3D scene could not continue:", error);
      if (active) {
        setFallbackMessage(error.message);
        setFallback(true);
      }
    };
    setFallback(false);
    setFallbackMessage("");

    const handleHotspots = (projected: ProjectedHotspot[]) => {
      for (const item of projected) {
        const el = pinRefs.current[item.id];
        if (!el) continue;
        if (!item.visible) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        } else {
          el.style.opacity = "1";
          el.style.pointerEvents = "auto";
          el.style.left = `${item.x.toFixed(2)}%`;
          el.style.top = `${item.y.toFixed(2)}%`;
        }
      }
    };

    try {
      const controller = mountLadoWorld(canvas, selectedKind, fail, handleHotspots);
      controllerRef.current = controller;
      controller.setAtmosphere(atmosphere);
      if (activeStation !== "overview") controller.setActivity(activeStation);
      if (autoTour) controller.setAutoTour(true);
    } catch (error) {
      fail(error instanceof Error ? error : new Error("The browser could not initialize WebGL."));
    }

    return () => {
      active = false;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // Remount only when selected product plinth mesh changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKind]);

  useEffect(() => {
    controllerRef.current?.setAtmosphere(atmosphere);
  }, [atmosphere]);

  useEffect(() => {
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Catalogue unavailable"))))
      .then((data) => {
        if (Array.isArray(data?.catalog)) {
          setProducts(data.catalog);
          setSelectedSlug(data.catalog[0]?.slug || "");
          setCatalogState("ready");
        } else {
          setCatalogState("error");
        }
      })
      .catch(() => setCatalogState("error"));
  }, []);

  const selectActivity = (id: FarmActivityId) => {
    setAutoTour(false);
    setActiveStation(id);
    controllerRef.current?.setActivity(id);
  };

  const cycleNextStation = () => {
    const idx = FARM_STATIONS.findIndex((s) => s.id === activeStation);
    const next = FARM_STATIONS[(idx + 1) % FARM_STATIONS.length];
    selectActivity(next.id);
  };

  const toggleTour = () => {
    const next = !autoTour;
    setAutoTour(next);
    controllerRef.current?.setAutoTour(next);
  };

  const productName = (product: ProductDTO) =>
    locale === "hi" ? product.nameHi || product.nameEn : locale === "ma" ? product.nameMa || product.nameEn : product.nameEn;

  const addSelected = () => {
    if (!selectedProduct) return;
    const variant = selectedProduct.variants.find((v) => v.isDefault) || selectedProduct.variants[0];
    if (!variant || variant.stockQty < 1) return;
    addToCart({
      variantId: variant.id,
      sku: variant.sku,
      title: productName(selectedProduct),
      priceInr: Number(variant.priceInr),
      quantity: 1,
      maxStock: Math.max(1, variant.stockQty),
    });
  };

  return (
    <div className={styles.experience}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Lado Organics classic website">
          <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={84} height={38} priority unoptimized />
        </Link>
        <button
          type="button"
          className={styles.menuButton}
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="lado-3d-navigation"
        >
          {menuOpen ? "Close" : "Explore"}
        </button>
        <nav id="lado-3d-navigation" className={menuOpen ? `${styles.nav} ${styles.navOpen}` : styles.nav} aria-label="3D experience navigation">
          <Link href="#world" onClick={() => setMenuOpen(false)}>3D Farm</Link>
          <Link href="#collection" onClick={() => setMenuOpen(false)}>Collection</Link>
          <Link href="/our-story" onClick={() => setMenuOpen(false)}>Our story</Link>
          <Link href="/trace" onClick={() => setMenuOpen(false)}>Trace batch</Link>
          <Link href="/dashboard" onClick={() => setMenuOpen(false)}>Account</Link>
          <Link href="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
        </nav>
        <div className={styles.headerActions}>
          <select
            aria-label="Choose language"
            className={styles.localeSelect}
            value={locale}
            onChange={(e) => setLocale(e.target.value as LocaleCode)}
          >
            <option value="en">EN</option>
            <option value="hi">हिंदी</option>
            <option value="ma">मारवाड़ी</option>
          </select>
          <button type="button" className={styles.bagButton} onClick={() => setDrawerOpen(true)}>
            Bag <span>{itemCount}</span>
          </button>
          <Link href="/" className={styles.modeSwitch}>Home <span>↗</span></Link>
        </div>
      </header>

      <main>
        <section id="world" className={styles.hero}>
          <div className={styles.canvasFrame}>
            {!fallback ? (
              <canvas
                ref={canvasRef}
                className={styles.canvas}
                aria-label="Interactive three-dimensional Lado farm landscape. Drag to orbit, scroll to zoom, or focus this scene and use the arrow keys. Press Home to reset the view."
                tabIndex={0}
              />
            ) : (
              <div className={styles.sceneFallback} role="img" aria-label="Lado farm landscape visual fallback">
                <span className={styles.fallbackSun} />
                <span className={styles.fallbackHills} />
                <span className={styles.fallbackFarm} />
                <div className={styles.fallbackMessage}>
                  <strong>3D preview unavailable</strong>
                  <span>{fallbackMessage || "Your browser or device could not start the 3D scene."}</span>
                  <span>Try a current desktop browser with hardware acceleration enabled.</span>
                </div>
              </div>
            )}

            {/* Live Screen-Projected 3D Activity Hotspots */}
            {!fallback && (
              <div className={styles.hotspotLayer} aria-label="Interactive 3D farm stations">
                {FARM_STATIONS.map((station) => (
                  <button
                    key={station.id}
                    ref={(el) => {
                      pinRefs.current[station.id] = el;
                    }}
                    type="button"
                    className={`${styles.hotspotPin} ${activeStation === station.id ? styles.hotspotActive : ""}`}
                    onClick={() => selectActivity(station.id)}
                  >
                    <span className={styles.hotspotPulse} aria-hidden="true" />
                    <span>{station.icon} {station.label[locale]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.heroTitleCard}>
            <p className={styles.eyebrow}>LIVING PILANI FARM · 28.3670° N</p>
            <h1>
              Explore the <em>living farm</em> in 3D.
            </h1>
            <p className={styles.intro}>
              Drag to orbit 360°, scroll to zoom, or click any glowing pin to explore our herd, Bilona churning, biogas, compost &amp; Bhunga stay.
            </p>
          </div>

          {/* Atmosphere & Camera Zoom Controls */}
          <div className={styles.worldControls}>
            <div className={styles.atmosphereBar} role="group" aria-label="Time of day lighting">
              <button
                type="button"
                className={atmosphere === "morning" ? styles.atmosphereActive : ""}
                onClick={() => setAtmosphere("morning")}
              >
                ☀ Morning
              </button>
              <button
                type="button"
                className={atmosphere === "golden" ? styles.atmosphereActive : ""}
                onClick={() => setAtmosphere("golden")}
              >
                🌅 Golden
              </button>
              <button
                type="button"
                className={atmosphere === "night" ? styles.atmosphereActive : ""}
                onClick={() => setAtmosphere("night")}
              >
                ☾ Night
              </button>
            </div>
            <div className={styles.zoomRow} role="group" aria-label="Camera zoom and reset">
              <button type="button" onClick={() => controllerRef.current?.zoomBy(-1.6)} aria-label="Zoom in">＋</button>
              <button type="button" onClick={() => controllerRef.current?.zoomBy(1.6)} aria-label="Zoom out">－</button>
              <button type="button" onClick={() => selectActivity("overview")}>Reset</button>
            </div>
          </div>

          {/* Active Station Detail Card */}
          <aside className={styles.activityCard} aria-live="polite">
            <div className={styles.activityCardHead}>
              <span className={styles.activityTag}>{activeStationInfo.tag[locale]}</span>
              <span className="text-base" aria-hidden="true">{activeStationInfo.icon}</span>
            </div>
            <h2>{activeStationInfo.title[locale]}</h2>
            <p>{activeStationInfo.description[locale]}</p>
            <div className={styles.activityActions}>
              <Link href={activeStationInfo.href} className={styles.activityLink}>
                {activeStationInfo.ctaLabel[locale]} ↗
              </Link>
              <button type="button" className={styles.nextStationBtn} onClick={cycleNextStation}>
                Next Activity →
              </button>
            </div>
          </aside>

          <div className={styles.sceneCaption}>
            <span>DRAG TO ORBIT · SCROLL TO ZOOM · ARROW KEYS + HOME TO RESET</span>
          </div>

          {/* Bottom Interactive Activity Tour Dock */}
          <div className={styles.activityDock} role="toolbar" aria-label="Farm activity tour">
            <button
              type="button"
              className={`${styles.dockBtn} ${activeStation === "overview" && !autoTour ? styles.dockBtnActive : ""}`}
              onClick={() => selectActivity("overview")}
            >
              🗺 Overview
            </button>
            {FARM_STATIONS.map((station) => (
              <button
                key={station.id}
                type="button"
                className={`${styles.dockBtn} ${activeStation === station.id ? styles.dockBtnActive : ""}`}
                onClick={() => selectActivity(station.id)}
              >
                <span>{station.icon}</span>
                <span>{station.label[locale]}</span>
              </button>
            ))}
            <button
              type="button"
              className={`${styles.dockBtn} ${styles.dockTourBtn} ${autoTour ? styles.dockTourActive : ""}`}
              onClick={toggleTour}
              aria-pressed={autoTour}
            >
              {autoTour ? "⏸ Pause Tour" : "▶ Guided Tour"}
            </button>
          </div>
        </section>

        {/* Live Collection Showcase Synced to 3D Courtyard Plinth */}
        <section id="collection" className={styles.collection}>
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.eyebrow}>THE LADO COLLECTION</p>
              <h2>
                Made with care.
                <br />
                <em>Chosen with meaning.</em>
              </h2>
            </div>
            <p>
              Select any product below to inspect its silhouette on the 3D farm courtyard plinth, view live pricing, or add it directly to your bag.
            </p>
          </div>
          {catalogState === "loading" ? (
            <p className={styles.state}>Loading the live collection…</p>
          ) : catalogState === "error" ? (
            <p className={styles.state}>
              The live collection is temporarily unavailable. Please visit the <Link href="/store">classic store</Link> or explore the farm stations above.
            </p>
          ) : products.length === 0 ? (
            <p className={styles.state}>There are no products available to display right now.</p>
          ) : (
            <>
              <div className={styles.productRail} role="group" aria-label="Live Lado Organics products">
                {products.map((product) => {
                  const active = selectedProduct?.slug === product.slug;
                  const variant = product.variants.find((v) => v.isDefault) || product.variants[0];
                  return (
                    <button
                      key={product.id}
                      type="button"
                      className={active ? `${styles.productCard} ${styles.productActive}` : styles.productCard}
                      onClick={() => setSelectedSlug(product.slug)}
                      aria-pressed={active}
                    >
                      <span
                        className={styles.productImage}
                        style={product.imageUrl ? { backgroundImage: `url(${JSON.stringify(product.imageUrl)})` } : undefined}
                      />
                      <span className={styles.productInfo}>
                        <strong>{productName(product)}</strong>
                        <small>{variant ? `From ₹${Number(variant.priceInr).toLocaleString("en-IN")}` : "Price to be confirmed"}</small>
                      </span>
                      <span className={styles.productSelect}>{active ? "Selected on 3D Plinth" : "Preview in 3D"} ↗</span>
                    </button>
                  );
                })}
              </div>
              {selectedProduct && (
                <div className={styles.selectedProduct}>
                  <div>
                    <p className={styles.eyebrow}>CURRENTLY EXPLORING</p>
                    <h3>{productName(selectedProduct)}</h3>
                    <p>{selectedProduct.descriptionEn}</p>
                  </div>
                  <div className={styles.selectedActions}>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={addSelected}
                      disabled={!selectedProduct.variants.some((v) => v.stockQty > 0)}
                    >
                      Add to bag <span>＋</span>
                    </button>
                    <Link href={`/store/${selectedProduct.slug}`} className={styles.textButton}>
                      Product details ↗
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section className={styles.storyBand}>
          <div>
            <p className={styles.eyebrow}>LADO LOVE PURE</p>
            <h2>
              Tradition lives
              <br />
              <em>in every detail.</em>
            </h2>
          </div>
          <p>
            From the land around Pilani to the products in your home, discover the story behind Lado Organics at your own pace.
          </p>
          <Link href="/our-story" className={styles.storyLink}>
            Discover our story <span>↗</span>
          </Link>
        </section>
      </main>

      <footer className={styles.footer}>
        <Link href="/" aria-label="Back to Lado Organics home">
          <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics" width={110} height={54} unoptimized />
        </Link>
        <span>© {new Date().getFullYear()} Lado Organics · Pilani, Rajasthan</span>
        <Link href="/">Switch to homepage ↗</Link>
      </footer>
      <CartCheckoutDrawer />
    </div>
  );
}
