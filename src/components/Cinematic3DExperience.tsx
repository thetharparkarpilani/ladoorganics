"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import type { LocaleCode, ProductDTO } from "@/types/domain";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import ShareButton from "@/components/ShareButton";
import styles from "./Cinematic3DExperience.module.css";
import { mountLadoWorldAdapter } from "./world3d/mountWorld";
import { useFarmAudio } from "./world3d/useFarmAudio";
import FarmMinimap from "./world3d/FarmMinimap";
import type {
  EngineTelemetry,
  FarmActivityId,
  FarmAtmosphere,
  LadoProductKind,
  LadoWorldAdapter,
  ProjectedHotspot,
  QualityPreset,
} from "./world3d/types";

type StationInfo = {
  id: Exclude<FarmActivityId, "overview">;
  icon: string;
  label: Record<LocaleCode, string>;
  tag: Record<LocaleCode, string>;
  title: Record<LocaleCode, string>;
  guideQuote: Record<LocaleCode, string>;
  description: Record<LocaleCode, string>;
  actionLabel: Record<LocaleCode, string>;
  ctaLabel: Record<LocaleCode, string>;
  href: string;
};

const FARM_STATIONS: StationInfo[] = [
  {
    id: "gate",
    icon: "⛩",
    label: { en: "Main Gate", hi: "मुख्य द्वार", ma: "मुख्य द्वार" },
    tag: { en: "00 · RAJASTHANI POL", hi: "00 · राजस्थानी द्वार", ma: "00 · राजस्थानी पोळ" },
    title: {
      en: "Lado Organics Heritage Gate",
      hi: "Lado Organics राजस्थानी द्वार",
      ma: "Lado Organics राजस्थानी पोळ",
    },
    guideQuote: {
      en: "“Khamma Ghani! Ring our brass bell and step through the Pilani Pol gate.”",
      hi: "“खम्मा घणी! हमारे पिलानी द्वार पर पीतल की घंटी बजाएँ और अंदर पधारें।”",
      ma: "“खम्मा घणी! म्हारी पिलानी पोळ री घंटी बजावो अर खेत में पधारो।”",
    },
    description: {
      en: "Carved sandstone towers, twin chhatri domes, marigold toran, brass welcome bell, and Lado Organics crests welcoming visitors into Pilani.",
      hi: "नक्काशीदार बलुआ पत्थर के स्तंभ, दो छतरियाँ, गेंदे का तोरण, पीतल की घंटी और Lado Organics का स्वागत चिन्ह।",
      ma: "बलुआ पाथर रा खंभा, दो छतरियां, गेंदे रो तोरण, पीतल री घंटी अर Lado Organics रो निशान।",
    },
    actionLabel: { en: "🔔 Ring Gate Bell", hi: "🔔 द्वार घंटी बजाएँ", ma: "🔔 घंटी बजाओ" },
    ctaLabel: { en: "Visit & Contact", hi: "पिलानी भ्रमण", ma: "पिलानी संपर्क" },
    href: "/contact",
  },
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
    guideQuote: {
      en: "“Meet our Tharparkar cows & calves—their care and comfort always come first.”",
      hi: "“हमारी देसी थारपारकर गायों और बछड़ों से मिलें—इनकी देखभाल सबसे पहले है।”",
      ma: "“म्हारी थारपारकर गायां अर बाछड़ां सूं मिलो—उण री देखभाल पैली आवै।”",
    },
    description: {
      en: "Adult cows and calves graze freely around the Pilani courtyard beside clean water kunds, neem shade, and open pasture.",
      hi: "पिलानी आँगन में देसी गायें और बछड़े छायादार पेड़ों और ताजे पानी की कुंडियों के बीच खुले वातावरण में रहते हैं।",
      ma: "पिलानी रै बाड़े में देसी गायां अर बाछड़ा छांवदार रूंखां अर साफ पानी संग खुल्ला फिरै है।",
    },
    actionLabel: { en: "🌾 Call Herd", hi: "🌾 गायों को बुलाएँ", ma: "🌾 गायां नै बुलाओ" },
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
    guideQuote: {
      en: "“Watch the wooden mathani churn clay-pot curd before slow hearth clarifying!”",
      hi: "“देखिए कैसे मिट्टी के मटके में लकड़ी की मथनी से दही मथकर बिलोना घी बनता है!”",
      ma: "“देखो माटी रै मटके में लकड़ी री मथणी सूं बिलोना घी कियां तैयार होवै!”",
    },
    description: {
      en: "Whole curd in clay matka pots is churned back-and-forth with a wooden Bilona, then butter is gently simmered into A2 Bilona Ghee.",
      hi: "मिट्टी के मटके में जमे दही को लकड़ी की मथनी से मथा जाता है, फिर मक्खन को धीमी आँच पर पकाकर A2 बिलोना घी बनता है।",
      ma: "माटी रै मटके में दही नै लकड़ी री मथणी सूं मथ मक्खण काढै अर धीमी आंच पर A2 बिलोना घी बणावै।",
    },
    actionLabel: { en: "🪵 Churn Faster", hi: "🪵 तेज़ मथें", ma: "🪵 झट मथो" },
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
    guideQuote: {
      en: "“Nothing goes to waste here—clean biogas and zero-charcoal Tharparkar Dhoop.”",
      hi: "“यहाँ कुछ भी व्यर्थ नहीं जाता—स्वच्छ बायोगैस और प्राकृतिक थारपारकर धूप!”",
      ma: "“अठै काई बेकार कोनी जावै—साफ बायोगैस अर बिना कोयला थारपारकर धूप!”",
    },
    description: {
      en: "Cow dung powers clean biogas energy and is sun-dried with natural botanicals to roll zero-charcoal Tharparkar Dhoop.",
      hi: "गाय के गोबर से बायोगैस ऊर्जा बनती है और प्राकृतिक जड़ी-बूटियों के साथ चारकोल-रहित थारपारकर धूप तैयार की जाती है।",
      ma: "गाय रै गोबर सूं बायोगैस बणै अर कुदरती जड़ी-बूटियां संग बिना कोयला थारपारकर धूप तैयार होवै।",
    },
    actionLabel: { en: "🪔 Light Dhoop", hi: "🪔 धूप जलाएँ", ma: "🪔 धूप जलावो" },
    ctaLabel: { en: "Explore Dhoop", hi: "धूप देखें", ma: "धूप देखो" },
    href: "/store/tharparkar-dhoop",
  },
  {
    id: "soil",
    icon: "🌱",
    label: { en: "Soil & Kesar", hi: "मिट्टी व केसर", ma: "माटी अर केसर" },
    tag: { en: "04 · VERMICOMPOST", hi: "04 · जैविक मिट्टी", ma: "04 · जैविक खाद" },
    title: {
      en: "Pure Kechua Khad & Kesar Beds",
      hi: "शुद्ध केंचुआ खाद और केसर क्यारी",
      ma: "चोखी केंचुआ खाद अर केसर",
    },
    guideQuote: {
      en: "“Our biogas slurry feeds earthworms to create living Kechua Khad for our beds.”",
      hi: "“बायोगैस स्लरी से केंचुआ खाद बनती है जो हमारी मिट्टी और केसर को पोषण देती है।”",
      ma: "“बायोगैस स्लरी सूं बणी केंचुआ खाद म्हारी माटी अर केसर नै जीवती ताकत देवै।”",
    },
    description: {
      en: "Biogas slurry enriches raised vermicompost beds beside our saffron crocus patch, nourishing living desert soil naturally.",
      hi: "बायोगैस स्लरी से समृद्ध वर्मी कम्पोस्ट क्यारियाँ और केसर की फसल मिट्टी को जीवंत पोषण देती हैं।",
      ma: "बायोगैस स्लरी सूं बणी केंचुआ खाद अर केसर री क्यारी माटी नै कुदरती ताकत देवै है।",
    },
    actionLabel: { en: "🌱 Nurture Beds", hi: "🌱 क्यारी सँवारें", ma: "🌱 क्यारी देखभाल" },
    ctaLabel: { en: "Explore Kechua Khad", hi: "केंचुआ खाद देखें", ma: "केंचुआ खाद देखो" },
    href: "/store/pure-kechua-khad",
  },
  {
    id: "bhunga",
    icon: "🏡",
    label: { en: "Bhunga & Peacock", hi: "भुंगा और मोर", ma: "भुंगा अर मोर" },
    tag: { en: "05 · DESERT SANCTUARY", hi: "05 · राजस्थानी वास्तुकला", ma: "05 · माटी रो घर" },
    title: {
      en: "Circular Mud Bhunga & Courtyard",
      hi: "पारंपरिक मिट्टी भुंगा व तुलसी आँगन",
      ma: "राजस्थानी माटी रो भुंगा",
    },
    guideQuote: {
      en: "“Light the evening diyas around the mud Bhunga and watch our peacock by Tulsi!”",
      hi: "“मिट्टी के भुंगा और तुलसी आँगन में शाम के दीये जलाएँ और मोर को निहारें!”",
      ma: "“माटी रै भुंगा अर तुलसी चौरे रा शाम रा दीया जलावो अर मोर नै देखो!”",
    },
    description: {
      en: "Climate-responsive circular mud walls, Tulsi Vrindavan, matka stand, and a desert peacock beneath Pilani's starlit sky.",
      hi: "मिट्टी की गोलाकार दीवारें, तुलसी वृंदावन, मटका स्टैंड और पिलानी की रातों में चमकते दीयों का शांत आँगन।",
      ma: "माटी री गोळ भींत, तुलसी चौरो, मटका अर पिलानी री रात में दीयां री रोशनी।",
    },
    actionLabel: { en: "🪔 Toggle Diyas", hi: "🪔 दीये जलाएँ", ma: "🪔 दीया जलावो" },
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
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>("auto");
  const [preferLegacy, setPreferLegacy] = useState(false);
  const [activeBackend, setActiveBackend] = useState<"three-webgl2" | "legacy-webgl1">("three-webgl2");
  const [canvasNonce, setCanvasNonce] = useState(0);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [telemetry, setTelemetry] = useState<EngineTelemetry | null>(null);
  const [contextNotice, setContextNotice] = useState("");
  const contextTimerRef = useRef<number | null>(null);
  const [autoTour, setAutoTour] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(true);
  const [actionFeedback, setActionFeedback] = useState("");
  const [fallback, setFallback] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState("");
  const [sceneReady, setSceneReady] = useState(false);

  const audio = useFarmAudio(atmosphere, locale);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<LadoWorldAdapter | null>(null);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dockTrackRef = useRef<HTMLDivElement>(null);
  const activeStationRef = useRef<FarmActivityId>("overview");
  const [dockScrollState, setDockScrollState] = useState({ left: false, right: true });

  useEffect(() => {
    activeStationRef.current = activeStation;
  }, [activeStation]);

  const syncDockScrollState = useCallback(() => {
    const track = dockTrackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setDockScrollState({
      left: track.scrollLeft > 4,
      right: maxScroll > 4 && track.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    syncDockScrollState();
    const track = dockTrackRef.current;
    window.addEventListener("resize", syncDockScrollState);
    const observer =
      track && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncDockScrollState())
        : null;
    if (track && observer) observer.observe(track);
    return () => {
      window.removeEventListener("resize", syncDockScrollState);
      observer?.disconnect();
    };
  }, [syncDockScrollState, locale]);

  useEffect(() => {
    const track = dockTrackRef.current;
    if (!track) return;
    const activeBtn = track.querySelector<HTMLButtonElement>(`[data-station-id="${activeStation}"]`);
    activeBtn?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    const timer = window.setTimeout(syncDockScrollState, 260);
    return () => window.clearTimeout(timer);
  }, [activeStation, syncDockScrollState]);

  const scrollDock = (direction: -1 | 1) => {
    const track = dockTrackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * 220, behavior: "smooth" });
  };

  // Collapse the info panel by default on smaller/narrow viewports so the 3D farm stays wide open
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1100) {
      setInfoExpanded(false);
    }
  }, []);

  const selectedProduct = useMemo(
    () => products.find((p) => p.slug === selectedSlug) || products[0] || null,
    [products, selectedSlug]
  );
  const selectedKind = productKind(selectedProduct?.slug || "");
  const activeStationInfo = useMemo(
    () => FARM_STATIONS.find((s) => s.id === activeStation) || FARM_STATIONS[0],
    [activeStation]
  );

  const playBellTone = useCallback(() => {
    audio.playBell();
  }, [audio]);

  // Mount Three.js WebGL2 PBR Engine; auto-switch to a fresh <canvas> with Legacy WebGL1 if WebGL2 fails
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    const clearContextTimer = () => {
      if (contextTimerRef.current !== null) {
        window.clearTimeout(contextTimerRef.current);
        contextTimerRef.current = null;
      }
    };
    const fail = (error: Error) => {
      console.error("Lado 3D scene could not continue:", error);
      if (!active) return;
      // If Three.js WebGL2 failed, retry once on a brand-new canvas using Legacy WebGL1.
      if (!preferLegacy) {
        console.warn("Switching to fresh canvas with Legacy WebGL1 fallback.");
        setFallback(false);
        setFallbackMessage("");
        setPreferLegacy(true);
        setCanvasNonce((n) => n + 1);
        return;
      }
      setFallbackMessage(error.message);
      setFallback(true);
      setSceneReady(true);
    };
    setFallback(false);
    setFallbackMessage("");
    setContextNotice("");
    setTelemetry(null);

    const handleHotspots = (projected: ProjectedHotspot[]) => {
      const current = activeStationRef.current;
      for (const item of projected) {
        const el = pinRefs.current[item.id];
        if (!el) continue;
        const underTitleCard = item.x < 28 && item.y < 36;
        const suppressedInZoom = current !== "overview" && current !== item.id;
        if (!item.visible || underTitleCard || suppressedInZoom) {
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
      const controller = mountLadoWorldAdapter(
        canvas,
        selectedKind,
        qualityPreset,
        {
          onFailure: fail,
          onHotspotsFrame: handleHotspots,
          onTelemetry: (stats) => {
            if (active) setTelemetry(stats);
          },
          onContextStatus: (status) => {
            if (!active) return;
            clearContextTimer();
            if (status === "lost") {
              setContextNotice("Graphics context paused — waiting for GPU restore…");
            } else if (status === "restored") {
              setContextNotice("Graphics context restored.");
              contextTimerRef.current = window.setTimeout(() => {
                if (active) setContextNotice("");
              }, 2400);
            }
          },
        },
        preferLegacy
      );
      controllerRef.current = controller;
      setActiveBackend(controller.backend);
      controller.setAtmosphere(atmosphere);
      if (activeStation !== "overview") controller.setActivity(activeStation);
      if (autoTour) controller.setAutoTour(true);
      setSceneReady(true);
    } catch (error) {
      fail(error instanceof Error ? error : new Error("The browser could not initialize WebGL."));
    }

    return () => {
      active = false;
      clearContextTimer();
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // Remount only when user switches renderer backend or retries on a fresh canvas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferLegacy, canvasNonce]);

  useEffect(() => {
    controllerRef.current?.setQuality?.(qualityPreset);
  }, [qualityPreset]);

  useEffect(() => {
    controllerRef.current?.setProductFocus(selectedKind);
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

  // Keyboard number shortcuts (0 = overview, 1-6 = stations) for accessible quick navigation
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "0") {
        setAutoTour(false);
        setActionFeedback("");
        setActiveStation("overview");
        controllerRef.current?.setActivity("overview");
      } else if (/^[1-6]$/.test(event.key)) {
        const station = FARM_STATIONS[Number(event.key) - 1];
        if (!station) return;
        setAutoTour(false);
        setActionFeedback("");
        setActiveStation(station.id);
        controllerRef.current?.setActivity(station.id);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const selectActivity = (id: FarmActivityId) => {
    setAutoTour(false);
    setActionFeedback("");
    setActiveStation(id);
    controllerRef.current?.setActivity(id);
  };

  const handleStationAction = () => {
    const id = activeStationInfo.id;
    controllerRef.current?.triggerAction(id);
    if (id === "gate") {
      playBellTone();
      setActionFeedback("Brass welcome bell ringing at the Rajasthani Main Gate!");
    } else if (id === "bilona") {
      setActionFeedback("Wooden mathani churning faster in the clay matka!");
    } else if (id === "herd") {
      setActionFeedback("Tharparkar cows & calf looking up happily!");
    } else if (id === "biogas") {
      setActionFeedback("Tharparkar Dhoop incense smoke rising!");
    } else if (id === "bhunga") {
      setActionFeedback("Toggled terracotta walkway diyas & lanterns!");
    } else {
      setActionFeedback("Nurturing the living soil & saffron beds!");
    }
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
                key={`${preferLegacy ? "legacy" : "three"}-${canvasNonce}`}
                ref={canvasRef}
                className={styles.canvas}
                aria-label="Interactive three-dimensional Lado farm landscape with Rajasthani main gate, logos, and live farm activities. Drag to orbit, scroll to zoom, or focus this scene and use the arrow keys. Press Home to reset the view."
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
            {!sceneReady && !fallback && (
              <div className={styles.sceneLoading} role="status" aria-live="polite">
                <span className={styles.sceneLoadingMark} aria-hidden="true" />
                <span>Preparing the Lado farm experience…</span>
              </div>
            )}

            {/* Live Screen-Projected 3D Activity Hotspots (compact icon beacons; label reveals on hover/active) */}
            {!fallback && (
              <div className={styles.hotspotLayer} aria-label="Interactive 3D farm stations">
                {FARM_STATIONS.map((station) => (
                  <button
                    key={station.id}
                    ref={(el) => {
                      pinRefs.current[station.id] = el;
                    }}
                    type="button"
                    aria-label={station.label[locale]}
                    title={station.label[locale]}
                    className={`${styles.hotspotPin} ${activeStation === station.id ? styles.hotspotActive : ""}`}
                    onClick={() => selectActivity(station.id)}
                  >
                    <span className={styles.hotspotPulse} aria-hidden="true" />
                    <span className={styles.hotspotIcon} aria-hidden="true">{station.icon}</span>
                    <span className={styles.hotspotLabel}>{station.label[locale]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.heroTitleCard}>
            <p className={styles.eyebrow}>PILANI HERITAGE · 28.3670° N</p>
            <h1>
              Welcome to <em>Lado Farm</em> in 3D.
            </h1>
            <p className={styles.intro}>
              Enter through our carved Rajasthani Pol gate, ring the brass bell, and explore every living farm craft.
            </p>
          </div>

          {contextNotice && (
            <div className={styles.contextBanner} role="status" aria-live="polite">
              {contextNotice}
            </div>
          )}

          {/* Atmosphere, Quality, Audio, Telemetry & Camera Controls */}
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
              <button type="button" onClick={() => controllerRef.current?.enterThroughGate()}>🚪 Enter Gate</button>
              <button type="button" onClick={() => controllerRef.current?.zoomBy(-1.6)} aria-label="Zoom in">＋</button>
              <button type="button" onClick={() => controllerRef.current?.zoomBy(1.6)} aria-label="Zoom out">－</button>
              <button type="button" onClick={() => selectActivity("overview")}>Reset</button>
            </div>
            <div className={styles.hudUtilityRow} role="group" aria-label="3D graphics and audio controls">
              <button
                type="button"
                className={`${styles.hudPill} ${audio.enabled ? styles.hudPillActive : ""}`}
                onClick={audio.toggleAmbient}
                aria-pressed={audio.enabled}
                aria-label={audio.enabled ? "Mute ambient farm sound" : "Enable ambient farm sound"}
              >
                {audio.enabled ? "🔊 Sound" : "🔇 Sound"}
              </button>
              {audio.enabled && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.volume}
                  aria-label="Ambient audio volume"
                  className={styles.hudVolume}
                  onChange={(e) => audio.setVolume(Number(e.target.value))}
                />
              )}
              <select
                aria-label="Graphics quality profile"
                className={styles.hudSelect}
                value={qualityPreset}
                onChange={(e) => setQualityPreset(e.target.value as QualityPreset)}
                disabled={activeBackend === "legacy-webgl1"}
              >
                <option value="auto">Auto</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <button
                type="button"
                className={`${styles.hudPill} ${showTelemetry ? styles.hudPillActive : ""}`}
                onClick={() => setShowTelemetry((v) => !v)}
                aria-pressed={showTelemetry}
                aria-label="Toggle 3D performance metrics"
              >
                📊 Stats
              </button>
              <button
                type="button"
                className={`${styles.hudPill} ${activeBackend === "legacy-webgl1" ? styles.hudPillActive : ""}`}
                aria-pressed={activeBackend === "legacy-webgl1"}
                onClick={() => {
                  setFallback(false);
                  setFallbackMessage("");
                  setSceneReady(false);
                  setPreferLegacy((v) => !v);
                  setCanvasNonce((n) => n + 1);
                }}
                title="Switch between Three.js PBR WebGL2 and Legacy WebGL1 renderer"
              >
                {activeBackend === "legacy-webgl1" ? "Legacy GL" : "PBR 2.0"}
              </button>
            </div>
            {showTelemetry && (
              <div className={styles.telemetryBox} role="status" aria-live="off">
                {activeBackend === "legacy-webgl1" ? (
                  <span>Renderer: legacy-webgl1 (fallback)</span>
                ) : telemetry ? (
                  <>
                    <div>{telemetry.backend} · {telemetry.quality.toUpperCase()} · {telemetry.dpr.toFixed(2)}× DPR</div>
                    <div>{telemetry.fps} FPS · {telemetry.drawCalls} calls · {(telemetry.triangles / 1000).toFixed(1)}k tris</div>
                    <div>Geo {telemetry.geometries} · Tex {telemetry.textures}</div>
                  </>
                ) : (
                  <span>Sampling GPU metrics…</span>
                )}
              </div>
            )}
          </div>

          {!fallback && activeBackend === "three-webgl2" && (
            <div className={styles.minimapWrap}>
              <FarmMinimap
                activeStation={activeStation}
                cameraYawRad={telemetry?.cameraYawRad ?? 0}
                onSelectStation={selectActivity}
              />
            </div>
          )}

          {/* Compact Collapsible Station Card (keeps 3D farm unobstructed) */}
          {infoExpanded ? (
            <aside className={styles.activityCard} aria-live="polite">
              <div className={styles.activityCardHead}>
                <span className={styles.activityTag}>{activeStationInfo.tag[locale]}</span>
                <button
                  type="button"
                  className={styles.collapseCardBtn}
                  onClick={() => setInfoExpanded(false)}
                  aria-label="Minimize station details"
                  title="Minimize"
                >
                  ✕
                </button>
              </div>
              <h2>{activeStationInfo.title[locale]}</h2>
              <p className={styles.guideQuote}>
                <span aria-hidden="true">👳🏽‍♂️</span> {activeStationInfo.guideQuote[locale]}
              </p>
              <p>{activeStationInfo.description[locale]}</p>
              {actionFeedback && <p className={styles.actionFeedback}>{actionFeedback}</p>}
              <div className={styles.activityActions}>
                <button type="button" className={styles.activityActionBtn} onClick={handleStationAction}>
                  {activeStationInfo.actionLabel[locale]}
                </button>
                <button
                  type="button"
                  className={styles.nextStationBtn}
                  onClick={() =>
                    audio.speaking
                      ? audio.stopNarration()
                      : audio.narrate(
                          `${activeStationInfo.title[locale]}. ${activeStationInfo.description[locale]}`
                        )
                  }
                  aria-pressed={audio.speaking}
                >
                  {audio.speaking ? "■ Stop" : "🗣 Listen"}
                </button>
                <Link href={activeStationInfo.href} className={styles.activityLink}>
                  {activeStationInfo.ctaLabel[locale]} ↗
                </Link>
                {activeStationInfo.id === "gate" && (
                  <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className={styles.activityLink}>
                    📍 Map ↗
                  </a>
                )}
                <button type="button" className={styles.nextStationBtn} onClick={cycleNextStation}>
                  Next →
                </button>
              </div>
            </aside>
          ) : (
            <div className={styles.compactActionBar} aria-live="polite">
              <button type="button" className={styles.activityActionBtn} onClick={handleStationAction}>
                {activeStationInfo.actionLabel[locale]}
              </button>
              <button type="button" className={styles.expandCardBtn} onClick={() => setInfoExpanded(true)}>
                {activeStationInfo.icon} {activeStationInfo.label[locale]} · Info ▴
              </button>
            </div>
          )}

          <div className={styles.sceneCaption}>
            <span>DRAG TO ORBIT · SCROLL TO ZOOM · ARROWS / WASD · KEYS 1–6 · HOME TO RESET</span>
          </div>

          {/* Bottom Interactive Activity Tour Dock — Left/Right controls + horizontal scroll */}
          <div className={styles.activityDock} role="toolbar" aria-label="Farm activity tour">
            <button
              type="button"
              className={`${styles.dockArrowBtn} ${dockScrollState.left ? styles.dockArrowReady : ""}`}
              onClick={() => scrollDock(-1)}
              disabled={!dockScrollState.left}
              aria-label="Scroll farm tabs left"
              title="Scroll left"
            >
              ‹
            </button>

            <div
              ref={dockTrackRef}
              className={styles.activityTrack}
              onScroll={syncDockScrollState}
            >
              <button
                type="button"
                data-station-id="overview"
                className={`${styles.dockBtn} ${activeStation === "overview" && !autoTour ? styles.dockBtnActive : ""}`}
                onClick={() => selectActivity("overview")}
              >
                🗺 Overview
              </button>
              {FARM_STATIONS.map((station) => (
                <button
                  key={station.id}
                  type="button"
                  data-station-id={station.id}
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
                {autoTour ? "⏸ Pause Tour" : "▶ Walkthrough"}
              </button>
            </div>

            <button
              type="button"
              className={`${styles.dockArrowBtn} ${dockScrollState.right ? styles.dockArrowReady : ""}`}
              onClick={() => scrollDock(1)}
              disabled={!dockScrollState.right}
              aria-label="Scroll farm tabs right"
              title="Scroll right"
            >
              ›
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
                    <ShareButton
                      title="Explore Lado Organics 3D Heritage Farm"
                      text="Take an interactive 3D tour of our Pilani organic farm homestead:"
                      path="/experience-3d"
                      label="Share Farm Tour"
                      variant="dark"
                      compact
                    />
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
        <span>
          © {new Date().getFullYear()} Lado Organics · Pilani, Rajasthan ·{" "}
          <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className="underline">
            📍 Farm Location ↗
          </a>
        </span>
        <Link href="/">Switch to homepage ↗</Link>
      </footer>
      <CartCheckoutDrawer />
    </div>
  );
}
