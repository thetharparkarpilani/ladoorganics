"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import LadoLogoMotion from "@/components/LadoLogoMotion";
import type { ProductDTO, LocaleCode } from "@/types/domain";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import ResilientProductImage from "@/components/ResilientProductImage";
import EssentialsClubSection from "@/components/EssentialsClubSection";
import CorporateGiftingSection from "@/components/CorporateGiftingSection";
import FarmExperienceSection from "@/components/FarmExperienceSection";
import BuildYourOwnExperience from "@/components/BuildYourOwnExperience";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import CinematicHeroStage from "@/components/CinematicHeroStage";
import Cinematic3DTileCarousel from "@/components/Cinematic3DTileCarousel";
import InteractiveLivingFarm from "@/components/InteractiveLivingFarm";
import FarmShortsSection from "@/components/FarmShortsSection";
import ShareAndReferSection from "@/components/ShareAndReferSection";
import {
  BilonaChurnAnimatedIcon,
  CinematicSvgDefs,
  DhoopSmokeAnimatedIcon,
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
  SoilSproutAnimatedIcon,
  TharparkarCrestIcon,
} from "@/components/CinematicSvgIcons";
import "./lado-cinematic-home.css";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

type HeroSlide = {
  id: string;
  slug: string;
  backdropImage: string;
  spotlightImage: string;
  isPackShot: boolean;
  categoryLabel: Record<LocaleCode, string>;
  title: Record<LocaleCode, string>;
  subtitle: Record<LocaleCode, string>;
  chips: Record<LocaleCode, string[]>;
  defaultPack: string;
  defaultPriceInr: number;
  iconKind: "ghee" | "dhoop" | "soil" | "farm";
  href: string;
};

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "ghee",
    slug: "a2-bilona-ghee",
    backdropImage: "/images/lado-organics/Lado Organics Farm-to-Table Collection.png",
    spotlightImage: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.png",
    isPackShot: true,
    categoryLabel: {
      en: "FOOD · INDIGENOUS DAIRY",
      hi: "खाद्य · देसी डेयरी",
      ma: "खाणो · देसी दूध-घी",
    },
    title: {
      en: "A2 Bilona Ghee",
      hi: "A2 बिलोना घी",
      ma: "A2 बिलोना घी",
    },
    subtitle: {
      en: "LADO THARPARKAR BILONA GHEE",
      hi: "LADO थारपारकर बिलोना घी",
      ma: "LADO थारपारकर बिलोना घी",
    },
    chips: {
      en: ["Tharparkar A2 Milk", "Wooden Bilona Method", "Pilani Small-Batch", "Batch Traceable"],
      hi: ["थारपारकर A2 दूध", "लकड़ी की बिलोना विधि", "पिलानी छोटा बैच", "बैच ट्रेसबिलिटी"],
      ma: ["थारपारकर A2 दूध", "लकड़ी री बिलोना", "पिलानी ताजा बैच", "बैच जांच"],
    },
    defaultPack: "1 Liter",
    defaultPriceInr: 5000,
    iconKind: "ghee",
    href: "/store/a2-bilona-ghee",
  },
  {
    id: "dhoop",
    slug: "tharparkar-dhoop",
    backdropImage: "/images/lado-organics/Lado Organics Tharparkar Dhoop Heritage Display.png",
    spotlightImage: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.png",
    isPackShot: true,
    categoryLabel: {
      en: "NON-FOOD · SACRED CARE",
      hi: "अखाद्य · पूजा व धूप",
      ma: "पूजा · अखाद्य",
    },
    title: {
      en: "Tharparkar Dhoop",
      hi: "थारपारकर धूप",
      ma: "थारपारकर धूप",
    },
    subtitle: {
      en: "ZERO-CHARCOAL BOTANICAL DHOOP",
      hi: "चारकोल-रहित पारंपरिक धूप",
      ma: "बिना कोयला देसी धूप",
    },
    chips: {
      en: ["Zero Charcoal", "Desi Cow Dung", "Natural Botanicals", "Non-Food Sacred Use"],
      hi: ["चारकोल-रहित", "देसी गाय का गोबर", "प्राकृतिक वनस्पति", "अखाद्य पूजा उपयोग"],
      ma: ["बिना कोयला", "देसी गाय रो गोबर", "कुदरती जड़ी-बूटी", "पूजा खातर"],
    },
    defaultPack: "Box",
    defaultPriceInr: 1000,
    iconKind: "dhoop",
    href: "/store/tharparkar-dhoop",
  },
  {
    id: "soil",
    slug: "pure-kechua-khad",
    backdropImage: "/images/lado-organics/Lado Organics Farm-to-Table Collection.png",
    spotlightImage: "/images/lado-organics/Lado Organics Farm-to-Table Collection.png",
    isPackShot: true,
    categoryLabel: {
      en: "NON-FOOD · LIVING SOIL",
      hi: "अखाद्य · मिट्टी देखभाल",
      ma: "माटी · अखाद्य",
    },
    title: {
      en: "Pure Kechua Khad",
      hi: "शुद्ध केंचुआ खाद",
      ma: "चोखी केंचुआ खाद",
    },
    subtitle: {
      en: "ORGANIC VERMICOMPOST · PILANI",
      hi: "जैविक वर्मी कम्पोस्ट · पिलानी",
      ma: "जैविक केंचुआ खाद · पिलानी",
    },
    chips: {
      en: ["Biogas Slurry Fed", "Garden & Terrace Care", "Circular Farm Cycle", "Non-Food Soil Input"],
      hi: ["बायोगैस स्लरी समृद्ध", "बगीचा व गमला देखभाल", "चक्रीय खेत चक्र", "अखाद्य मिट्टी उपयोग"],
      ma: ["बायोगैस स्लरी खाद", "बगीचा-खेत खातर", "चक्रीय खेती", "माटी खातर"],
    },
    defaultPack: "5kg Bag",
    defaultPriceInr: 2000,
    iconKind: "soil",
    href: "/store/pure-kechua-khad",
  },
  {
    id: "farm",
    slug: "deep-work-bhunga-stay",
    backdropImage: "/images/lado-organics/Lado Organics Rustic Farm Showcase.png",
    spotlightImage: "/images/lado-organics/Lado Organics Pastoral Product Collection.png",
    isPackShot: false,
    categoryLabel: {
      en: "PILANI HERITAGE · 3D & STAYS",
      hi: "पिलानी विरासत · 3D और ठहराव",
      ma: "पिलानी परंपरा · ठहराव",
    },
    title: {
      en: "Pilani Farm & Bhunga",
      hi: "पिलानी खेत और भुंगा",
      ma: "पिलानी खेत अर भुंगा",
    },
    subtitle: {
      en: "LADO LOVE PURE · RAJASTHAN",
      hi: "LADO LOVE PURE · राजस्थान",
      ma: "LADO LOVE PURE · राजस्थान",
    },
    chips: {
      en: ["Tharparkar Sanctuary", "Mud Bhunga Architecture", "Interactive 3D Farm", "Visit Pilani"],
      hi: ["थारपारकर गौशाला", "मिट्टी की भुंगा वास्तुकला", "3D खेत अनुभव", "पिलानी भ्रमण"],
      ma: ["थारपारकर गौशाला", "माटी रो भुंगा घर", "3D खेत सैर", "पिलानी आओ"],
    },
    defaultPack: "Night",
    defaultPriceInr: 4000,
    iconKind: "farm",
    href: "/experience-3d",
  },
];

const translations = {
  en: {
    shop: "Shop",
    knowledge: "Knowledge",
    community: "Community",
    farm: "Our Farm",
    story: "Farm Story",
    trace: "Trace",
    search: "Search",
    account: "Account",
    bag: "Bag",
    menu: "Menu",
    close: "Close",
    morning: "Morning",
    night: "Night",
    headline: "A little closer to the farm. A little closer to what matters.",
    subhead: "Traditional Bilona craftsmanship & living Tharparkar farm heritage from Pilani, Rajasthan.",
    explore: "Shop Collection",
    explore3d: "Explore 3D Farm",
    discover: "Our Story",
    collectionEyebrow: "THE LADO COLLECTION",
    collectionTitle: "Made with care. Shared with love.",
    collectionBody: "Explore products listed from our live Pilani catalogue. Food and non-food farm offerings are clearly distinguished.",
    loading: "Bringing the live collection together…",
    viewProduct: "Discover product",
    addToBag: "Add to bag +",
    quickAdd: "Quick Add",
    unavailable: "Currently unavailable",
    farmTitle: "From milk to curd, curd to butter, butter to golden ghee.",
    farmBody: "Rooted in Pilani, Rajasthan, Lado Organics brings together indigenous Tharparkar cows, wooden Bilona churning, circular composting and honest batch records.",
    approach: "THE PILANI WAY",
    readStory: "Read full story",
    traceTitle: "Know what you bring home",
    traceBody: "Explore published batch information and product records. We publish only what can be verified.",
    traceAction: "Explore traceability",
    journal: "Stories, knowledge and updates",
    more: "More from Lado",
    moreBody: "Explore the wider Lado Organics ecosystem at your own pace.",
    footer: "Rooted in tradition. Close to nature. Lado Love Pure from Pilani, Rajasthan.",
    contact: "Contact",
    policies: "Policies",
    milk: "Milk",
    kesar: "Kesar",
    enquire: "Ask about availability",
    searchPlaceholder: "Search products and stories",
    pricePending: "Price shown on product page",
    soundOn: "Icon Sound: On",
    soundOff: "Icon Sound: Off",
    trust: [
      ["Rooted in Pilani", "Indigenous Tharparkar farm ecosystem"],
      ["Wooden Bilona Craft", "Traditional slow-churned small batches"],
      ["Batch Traceability", "Inspect published batch records online"],
      ["Direct Farm Support", "Transparent enquiries & checkout"],
    ],
    bilonaSteps: [
      ["1. Clay-Pot Curdling", "Milk warmed gently & cultured overnight"],
      ["2. Wooden Mathani", "Hand-churned curd separated into butter"],
      ["3. Slow Flame Simmer", "Unrushed clarifying into golden Bilona ghee"],
    ],
  },
  hi: {
    shop: "उत्पाद",
    knowledge: "ज्ञान केंद्र",
    community: "समुदाय",
    farm: "हमारा खेत",
    story: "कहानी",
    trace: "ट्रेसबिलिटी",
    search: "खोजें",
    account: "खाता",
    bag: "बैग",
    menu: "मेन्यू",
    close: "बंद करें",
    morning: "सुबह",
    night: "रात",
    headline: "खेत से थोड़ा करीब। उन बातों से थोड़ा करीब जो मायने रखती हैं।",
    subhead: "पिलानी, राजस्थान से पारंपरिक बिलोना विधि और देसी थारपारकर खेत की जीवंत परंपरा।",
    explore: "संग्रह देखें",
    explore3d: "3D खेत देखें",
    discover: "हमारी कहानी",
    collectionEyebrow: "LADO संग्रह",
    collectionTitle: "देखभाल से तैयार। प्यार से साझा।",
    collectionBody: "पिलानी के लाइव कैटलॉग से उपलब्ध उत्पाद देखें। खाद्य और अखाद्य उत्पाद स्पष्ट रूप से अलग दिखाए गए हैं।",
    loading: "वर्तमान संग्रह लोड हो रहा है…",
    viewProduct: "उत्पाद देखें",
    addToBag: "बैग में जोड़ें +",
    quickAdd: "तुरंत जोड़ें",
    unavailable: "अभी उपलब्ध नहीं",
    farmTitle: "दूध से दही, दही से मक्खन, मक्खन से सुनहरा बिलोना घी।",
    farmBody: "पिलानी, राजस्थान में स्थित Lado Organics देसी थारपारकर गायों, लकड़ी की बिलोना मथनी, चक्रीय खाद और सत्यापित बैच जानकारी को जोड़ता है।",
    approach: "पिलानी की परंपरा",
    readStory: "पूरी कहानी पढ़ें",
    traceTitle: "जो घर लाएँ, उसे जानें",
    traceBody: "प्रकाशित बैच जानकारी और उत्पाद विवरण देखें। हम वही जानकारी साझा करते हैं जिसे सत्यापित किया जा सकता है।",
    traceAction: "ट्रेसबिलिटी देखें",
    journal: "कहानियाँ, जानकारी और अपडेट",
    more: "Lado की और बातें",
    moreBody: "Lado की अन्य सेवाएँ और अनुभव अपनी गति से जानें।",
    footer: "परंपरा से जुड़ा। प्रकृति के करीब। पिलानी, राजस्थान से Lado Love Pure।",
    contact: "संपर्क",
    policies: "नीतियाँ",
    milk: "दूध",
    kesar: "केसर",
    enquire: "उपलब्धता पूछें",
    searchPlaceholder: "उत्पाद और कहानियाँ खोजें",
    pricePending: "कीमत उत्पाद पेज पर देखें",
    soundOn: "आइकन साउंड: चालू",
    soundOff: "आइकन साउंड: बंद",
    trust: [
      ["पिलानी से सीधे", "देसी थारपारकर खेत पारिस्थितिकी"],
      ["लकड़ी की बिलोना विधि", "पारंपरिक छोटे बैच में निर्माण"],
      ["बैच ट्रेसबिलिटी", "प्रकाशित बैच रिकॉर्ड ऑनलाइन देखें"],
      ["सीधी सहायता", "पारदर्शी पूछताछ और चेकआउट"],
    ],
    bilonaSteps: [
      ["1. मिट्टी में दही", "दूध को धीमे गरम कर रात भर जमाना"],
      ["2. लकड़ी की मथनी", "हाथ से दही मथकर मक्खन निकालना"],
      ["3. धीमी आँच", "मक्खन से शुद्ध सुनहरा बिलोना घी"],
    ],
  },
  ma: {
    shop: "सामान",
    knowledge: "ज्ञान",
    community: "समुदाय",
    farm: "म्हारो खेत",
    story: "कहाणी",
    trace: "बैच जांच",
    search: "खोज",
    account: "खातो",
    bag: "थैली",
    menu: "मेन्यू",
    close: "बंद",
    morning: "सवार",
    night: "रात",
    headline: "खेत सूं थोड़ा नजदीक। जरूरी बातां सूं थोड़ा नजदीक।",
    subhead: "पिलानी, राजस्थान सूं पुराणी बिलोना रीति अर देसी थारपारकर खेत री जीवती परंपरा।",
    explore: "संग्रह देखो",
    explore3d: "3D खेत देखो",
    discover: "म्हारी कहाणी",
    collectionEyebrow: "LADO संग्रह",
    collectionTitle: "देखभाल सूं बण्या। प्यार सूं साझा।",
    collectionBody: "पिलानी री चालू सूची सूं सामान देखो। खाणो अर अखाद्य सामान साफ अलग लिख्या है।",
    loading: "चालू संग्रह आवै है…",
    viewProduct: "सामान देखो",
    addToBag: "थैली में जोड़ो +",
    quickAdd: "झट जोड़ो",
    unavailable: "अभी उपलब्ध कोनी",
    farmTitle: "दूध सूं दही, दही सूं मक्खण, मक्खण सूं सुणहरो घी।",
    farmBody: "पिलानी, राजस्थान रो Lado Organics देसी थारपारकर गायां, लकड़ी री बिलोना, चक्रीय खाद अर पक्की बैच जानकारी नै जोड़ै है।",
    approach: "पिलानी री रीति",
    readStory: "पूरी कहाणी पढ़ो",
    traceTitle: "घर लावो, तो जाण कै लावो",
    traceBody: "मौजूद बैच जानकारी अर उत्पाद विवरण देखो। पक्की जानकारी ही साझा करां।",
    traceAction: "बैच जांचो",
    journal: "कहाणी, जानकारी अर खबर",
    more: "Lado री और बातां",
    moreBody: "Lado रै बाकी अनुभव अर सेवा आराम सूं देखो।",
    footer: "परंपरा सूं जुड़्या। प्रकृति रै नजदीक। पिलानी, राजस्थान सूं Lado Love Pure।",
    contact: "संपर्क",
    policies: "नीति",
    milk: "दूध",
    kesar: "केसर",
    enquire: "उपलब्धता पूछो",
    searchPlaceholder: "सामान अर कहाणी खोजो",
    pricePending: "भाव उत्पाद पेज पर देखो",
    soundOn: "आइकन साउंड: चालू",
    soundOff: "आइकन साउंड: बंद",
    trust: [
      ["पिलानी सूं सीधो", "देसी थारपारकर खेत री परंपरा"],
      ["लकड़ी री बिलोना", "छोटे बैच में पुराणी बनावण री रीति"],
      ["बैच जांच", "पक्का बैच रिकॉर्ड ऑनलाइन देखो"],
      ["सीधी मदद", "साफ पूछताछ अर चेकआउट"],
    ],
    bilonaSteps: [
      ["1. माटी में दही", "दूध गरम कर रात भर जमावणो"],
      ["2. लकड़ी री मथनी", "हाथ सूं दही मथ मक्खण अलग करवो"],
      ["3. धीमी आंच", "मक्खण सूं दाणेदार सुणहरो घी"],
    ],
  },
} satisfies Record<LocaleCode, Record<string, unknown>>;

function categoryBadgeForSlug(slug: string, locale: LocaleCode): string {
  if (slug.includes("ghee") || slug.includes("milk")) {
    return locale === "hi" ? "खाद्य · डेयरी" : locale === "ma" ? "खाणो · दूध-घी" : "FOOD · DAIRY";
  }
  if (slug.includes("dhoop")) {
    return locale === "hi" ? "अखाद्य · पूजा" : locale === "ma" ? "पूजा · अखाद्य" : "NON-FOOD · SACRED";
  }
  if (slug.includes("khad") || slug.includes("compost")) {
    return locale === "hi" ? "अखाद्य · मिट्टी" : locale === "ma" ? "माटी · अखाद्य" : "NON-FOOD · SOIL CARE";
  }
  if (slug.includes("stay")) {
    return locale === "hi" ? "अनुभव · ठहराव" : locale === "ma" ? "अनुभव · ठहराव" : "EXPERIENCE · STAY";
  }
  return "LADO · PILANI";
}

function SlideIcon({ kind }: { kind: HeroSlide["iconKind"] }) {
  if (kind === "ghee") return <GheeBowlAnimatedIcon size={40} />;
  if (kind === "dhoop") return <DhoopSmokeAnimatedIcon size={40} />;
  if (kind === "soil") return <SoilSproutAnimatedIcon size={40} />;
  return <TharparkarCrestIcon size={40} />;
}

function ProductCard({
  product,
  locale,
  viewLabel,
  addLabel,
  unavailableLabel,
  pricePendingLabel,
  onAdd,
}: {
  product: ProductDTO;
  locale: LocaleCode;
  viewLabel: string;
  addLabel: string;
  unavailableLabel: string;
  pricePendingLabel: string;
  onAdd: (product: ProductDTO) => void;
}) {
  const title = (locale === "hi" ? product.nameHi : locale === "ma" ? product.nameMa : product.nameEn) || product.nameEn;
  const image = product.imageUrl;
  const variant = product.variants.find((item) => item.isDefault) || product.variants[0];

  return (
    <article className="lado-cine-product-card">
      <Link href={`/store/${product.slug}`} className="flex flex-1 flex-col text-inherit" aria-label={`${viewLabel}: ${title}`}>
        <div className="lado-cine-card-media">
          <span className="lado-cine-card-badge">{categoryBadgeForSlug(product.slug, locale)}</span>
          {image ? (
            <ResilientProductImage
              src={image}
              alt={title}
              sizes="(max-width: 680px) 90vw, (max-width: 1080px) 45vw, 28vw"
              className="object-contain p-3"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-[#102a1b]">
              <div>
                <span className="block text-[10px] font-extrabold tracking-[0.2em] opacity-70">LADO ORGANICS · PILANI</span>
                <strong className="mt-2 block font-serif text-2xl">{title}</strong>
              </div>
            </div>
          )}
        </div>
        <div className="lado-cine-card-body">
          <h3>{title}</h3>
          <p>{product.descriptionEn}</p>
          <div className="lado-cine-card-meta">
            <span>{variant ? variant.label : pricePendingLabel}</span>
            <strong>{variant && variant.priceInr > 0 ? `₹${variant.priceInr.toLocaleString("en-IN")}` : pricePendingLabel}</strong>
          </div>
        </div>
      </Link>
      <div className="lado-cine-card-actions">
        <button
          type="button"
          className="lado-cine-btn-forest"
          onClick={() => onAdd(product)}
          disabled={!variant || variant.stockQty <= 0}
        >
          {variant && variant.stockQty > 0 ? addLabel : unavailableLabel}
        </button>
        <Link href={`/store/${product.slug}`} className="lado-cine-btn-forest-outline" aria-label={`${viewLabel}: ${title}`}>
          ↗
        </Link>
      </div>
    </article>
  );
}

export default function HomePage() {
  const { locale, setLocale } = useLocale();
  const { itemCount, setDrawerOpen, addToCart } = useCart();
  const copy = translations[locale] || translations.en;

  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [heroMode, setHeroMode] = useState<"morning" | "night">("morning");
  const [slideIndex, setSlideIndex] = useState(0);

  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { cache: "no-store", signal: controller.signal })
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
    return () => controller.abort();
  }, []);

  const activeSlide = HERO_SLIDES[slideIndex] || HERO_SLIDES[0];
  const matchedLiveProduct = useMemo(
    () => products.find((p) => p.slug === activeSlide.slug) || null,
    [products, activeSlide.slug]
  );

  const matchedVariant = useMemo(
    () => matchedLiveProduct?.variants.find((v) => v.isDefault) || matchedLiveProduct?.variants[0] || null,
    [matchedLiveProduct]
  );

  const spotlightPrice = matchedVariant && matchedVariant.priceInr > 0
    ? matchedVariant.priceInr
    : activeSlide.defaultPriceInr;
  const spotlightPack = matchedVariant ? matchedVariant.label : activeSlide.defaultPack;
  const spotlightTitle = matchedLiveProduct
    ? ((locale === "hi" ? matchedLiveProduct.nameHi : locale === "ma" ? matchedLiveProduct.nameMa : matchedLiveProduct.nameEn) || matchedLiveProduct.nameEn)
    : activeSlide.title[locale];

  const visibleProducts = useMemo(
    () => products.filter((product) => product.slug !== "deep-work-bhunga-stay").slice(0, 6),
    [products]
  );

  const fallbackProducts = [
    { slug: "a2-bilona-ghee", name: "A2 Bilona Ghee", pack: "1 Liter", price: 5000, description: "Traditional Bilona ghee made from indigenous Tharparkar cow curd in Pilani, Rajasthan." },
    { slug: "tharparkar-dhoop", name: "Tharparkar Dhoop", pack: "Box", price: 1000, description: "Traditional dhoop prepared in Pilani using desi cow dung and natural botanical ingredients." },
    { slug: "pure-kechua-khad", name: "Pure Kechua Khad", pack: "5kg Bag", price: 2000, description: "Vermicompost for home gardens, terraces and soil care." },
  ];

  const orderFallbackProduct = (product: typeof fallbackProducts[number]) => {
    if (!whatsappNumber) return;
    const message = `Namaste Lado Organics! I would like to order ${product.name} ( ${product.pack} ) at the listed price ₹${product.price.toLocaleString("en-IN")}. Please confirm current stock, delivery and payment details.`;
    window.open(`https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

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
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const py = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    el.style.setProperty("--px", px.toFixed(3));
    el.style.setProperty("--py", py.toFixed(3));
  };

  return (
    <div className="lado-cine-home">
      <CinematicSvgDefs />
      <a href="#main-content" className="lado-cine-skip">Skip to content</a>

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
            <LadoLogoMotion>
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
            </LadoLogoMotion>
          </Link>

          <div className="lado-cine-nav-group is-right">
            <Link href="/trace" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavTraceIcon size={18} /></span>
              <span>{copy.trace}</span>
            </Link>
            <Link href="/dashboard" className="lado-cine-nav-item">
              <span className="lado-cine-nav-icon-ring"><NavAccountIcon size={18} /></span>
              <span>{copy.account}</span>
            </Link>
            <button
              type="button"
              className="lado-cine-nav-item"
              onClick={() => setDrawerOpen(true)}
              aria-label={`${copy.bag}, ${itemCount} items`}
            >
              <span className="lado-cine-nav-icon-ring">
                <NavBagIcon size={18} />
                <span className="lado-cine-bag-count">{itemCount}</span>
              </span>
              <span>{copy.bag}</span>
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
            aria-label={`${copy.bag}, ${itemCount} items`}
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
          <Link href="/trace" onClick={() => setMenuOpen(false)}>{copy.trace} <span>→</span></Link>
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
        </nav>
      )}

      <main id="home-main-content">
        {/* 3D Cinematic Hero Stage */}
        <section
          ref={heroRef}
          className={`lado-cine-hero ${heroMode === "night" ? "is-night" : "is-morning"}`}
          aria-labelledby="lado-cine-hero-title"
          onPointerMove={handleHeroPointerMove}
        >
          <div className="lado-cine-hero-backdrop" aria-hidden="true">
            <Image
              src={activeSlide.backdropImage}
              alt=""
              fill
              priority
              sizes="100vw"
            />
          </div>
          <div className="lado-cine-hero-vignette" aria-hidden="true" />
          <CinematicHeroStage mode={heroMode} />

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
              <Link href="/experience-3d" className="lado-cine-btn-glass">
                {copy.explore3d} <span aria-hidden="true">✦</span>
              </Link>
              <Link href="#farm-story-teaser" className="lado-cine-btn-glass">
                {copy.discover} <span aria-hidden="true">↓</span>
              </Link>
            </div>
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
                <Link href={activeSlide.href} className="lado-cine-spotlight-pedestal block" aria-label={`${spotlightTitle} — ${copy.viewProduct}`}>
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
                    <span>₹{spotlightPrice.toLocaleString("en-IN")} · {spotlightPack}</span>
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

            <div className="lado-cine-hero-dots" role="tablist" aria-label="Featured farm offerings">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={slideIndex === idx}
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
                ₹{spotlightPrice.toLocaleString("en-IN")} <small>/ {spotlightPack}</small>
              </div>
              <div className="lado-cine-info-actions">
                {matchedLiveProduct && matchedVariant && matchedVariant.stockQty > 0 ? (
                  <>
                    <button
                      type="button"
                      className="lado-cine-btn-forest"
                      onClick={() => addHomeProduct(matchedLiveProduct)}
                    >
                      ⚡ {copy.quickAdd} · ₹{spotlightPrice.toLocaleString("en-IN")}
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
              <div className="lado-cine-product-grid" aria-label="Lado products available to order">
                {fallbackProducts.map((product) => (
                  <article className="lado-cine-product-card" key={product.slug}>
                    <Link href={`/store/${product.slug}`} className="flex flex-1 flex-col text-inherit">
                      <div className="lado-cine-card-media">
                        <span className="lado-cine-card-badge">{categoryBadgeForSlug(product.slug, locale)}</span>
                        <div className="absolute inset-0 grid place-items-center p-6 text-center text-[#102a1b]">
                          <div>
                            <span className="block text-[10px] font-extrabold tracking-[0.2em] opacity-70">LADO · PILANI</span>
                            <strong className="mt-2 block font-serif text-2xl">{product.name}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="lado-cine-card-body">
                        <h3>{product.name}</h3>
                        <p>{product.description}</p>
                        <div className="lado-cine-card-meta">
                          <span>{product.pack}</span>
                          <strong>₹{product.price.toLocaleString("en-IN")}</strong>
                        </div>
                      </div>
                    </Link>
                    <div className="lado-cine-card-actions">
                      <button type="button" className="lado-cine-btn-forest" onClick={() => orderFallbackProduct(product)}>
                        Order on WhatsApp ↗
                      </button>
                      <Link href={`/store/${product.slug}`} className="lado-cine-btn-forest-outline">↗</Link>
                    </div>
                  </article>
                ))}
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
                src="/images/lado-organics/Lado Organics Heritage Product Collection.png"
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

        {/* Decluttered Lado Ecosystem: Knowledge Hub, Community Garden, Traceability & Membership */}
        <div className="lado-cine-ecosystem">
          <section className="mx-auto w-[min(1240px,calc(100%-32px))] pt-12 pb-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-[#e3c168]/45 bg-[#fffdf7] p-7 sm:p-9 shadow-sm flex flex-col justify-between gap-5">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
                    {copy.knowledge} · Pilani Archive
                  </p>
                  <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-medium text-[#102a1b]">
                    Bilona craft, herd transparency &amp; farm calculators
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#515e52]">
                    All educational manuals, the 5 stages of Bilona, soil &amp; yield calculators, and
                    Gau Seva reports are neatly organized in our Knowledge tab.
                  </p>
                </div>
                <div>
                  <Link href="/knowledge" className="lado-cine-btn-forest">
                    Open Knowledge Hub ↗
                  </Link>
                </div>
              </div>

              <div className="rounded-3xl border border-[#163a24]/25 bg-[#102a1b] p-7 sm:p-9 text-[#faf4e6] shadow-sm flex flex-col justify-between gap-5">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f4d47c]">
                    {copy.community} · Walled Garden
                  </p>
                  <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-medium text-[#fffaf0]">
                    Share recipes, kitchen photos &amp; farm visits
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#faf4e6]/80">
                    Members-only discussion space for verified Lado households with spam-free posts,
                    photo sharing, likes, and replies.
                  </p>
                </div>
                <div>
                  <Link href="/community" className="lado-cine-btn-gold">
                    Enter Member Community ↗
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <EssentialsClubSection />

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

          <CorporateGiftingSection whatsappNumber={whatsappNumber} />

          <section className="lado-cine-more-band">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">{copy.more}</p>
              <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#102a1b]">There is more to discover.</h2>
              <p className="mt-3 text-sm text-[#515e52]">{copy.moreBody}</p>
            </div>
            <div className="lado-cine-more-links">
              <Link href="/knowledge">Knowledge hub ↗</Link>
              <Link href="/community">Member community ↗</Link>
              <Link href="/contact?topic=milk">{copy.milk} · {copy.enquire} ↗</Link>
              <Link href="/contact?topic=kesar">{copy.kesar} · {copy.enquire} ↗</Link>
              <Link href="/dashboard">Customer account ↗</Link>
              <Link href="/policies">{copy.policies} ↗</Link>
            </div>
          </section>

          <motion.section
            initial={false}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            className="mx-auto w-[min(1240px,calc(100%-32px))] pt-4 pb-10 space-y-6"
          >
            <div className="grid gap-6">
              <FarmExperienceSection whatsappNumber={whatsappNumber} />
              <div>
                <BuildYourOwnExperience whatsappNumber={whatsappNumber} />
              </div>
            </div>
          </motion.section>
        </div>

        {/* YouTube Shorts from @TheTharparkar */}
        <FarmShortsSection locale={locale} />

        {/* Share & Referral Rewards Section */}
        <ShareAndReferSection locale={locale} />

        {/* Interactive Living Farm Animation Strip */}
        <InteractiveLivingFarm locale={locale} />
      </main>

      {/* Deep Forest Green & Gold Footer */}
      <footer className="lado-cine-footer">
        <div className="lado-cine-footer-grid">
          <div className="lado-cine-footer-brand">
            <Link href="/" className="lado-cine-footer-crest" aria-label="Lado Organics home">
              <LadoLogoMotion>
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
              </LadoLogoMotion>
            </Link>
            <p>{copy.footer}</p>
          </div>

          <div>
            <h4>{copy.shop}</h4>
            <nav className="lado-cine-footer-links" aria-label="Footer store navigation">
              <Link href="/store/a2-bilona-ghee">A2 Bilona Ghee</Link>
              <Link href="/store/tharparkar-dhoop">Tharparkar Dhoop</Link>
              <Link href="/store/pure-kechua-khad">Pure Kechua Khad</Link>
              <Link href="/store">{copy.explore}</Link>
              <Link href="/experience-3d">{copy.explore3d}</Link>
            </nav>
          </div>

          <div>
            <h4>Lado Ecosystem</h4>
            <nav className="lado-cine-footer-links" aria-label="Footer company navigation">
              <Link href="/knowledge">{copy.knowledge}</Link>
              <Link href="/community">{copy.community}</Link>
              <Link href="/our-story">{copy.story}</Link>
              <Link href="/trace">{copy.trace}</Link>
              <Link href="/contact">{copy.contact}</Link>
              <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer">📍 Farm Location (Maps) ↗</a>
              <Link href="/dashboard">{copy.account}</Link>
              <Link href="/dashboard/rewards">Rewards &amp; Refer</Link>
              <Link href="/connect">Connect Card</Link>
              <a href="#share-and-refer">Share Lado</a>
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

        <div className="lado-cine-footer-bottom">
          <span>© {new Date().getFullYear()} Lado Organics · Pilani, Rajasthan, India</span>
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
                "@type": "Organization",
                name: "Lado Organics",
                url: "https://ladoorganics.in",
                logo: "https://ladoorganics.in/app-icon-512.png?v=5",
                email: "contact@ladoorganics.in",
                address: {
                  "@type": "PostalAddress",
                  addressLocality: "Pilani",
                  addressRegion: "Rajasthan",
                  addressCountry: "IN",
                },
                sameAs: [
                  "https://www.youtube.com/@TheTharparkar",
                  "https://ladoorganics.in/connect",
                ],
              },
              {
                "@type": "LocalBusiness",
                name: "Lado Organics · Pilani Heritage Farm",
                url: "https://ladoorganics.in",
                image: "https://ladoorganics.in/connect-card.png?title=Lado+Organics",
                priceRange: "₹1,000 - ₹5,000",
                address: {
                  "@type": "PostalAddress",
                  addressLocality: "Pilani",
                  addressRegion: "Rajasthan",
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
                url: "https://ladoorganics.in",
              },
            ],
          }).replace(/</g, "\\u003c"),
        }}
      />

      <link rel="canonical" href="https://ladoorganics.in/" />

      <CartCheckoutDrawer />
    </div>
  );
}
