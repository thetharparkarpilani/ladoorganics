"use client";

import Image from "next/image";
import Link from "next/link";
import type { ProductDTO, LocaleCode } from "@/types/domain";
import ResilientProductImage from "@/components/ResilientProductImage";
import {
  BilonaChurnAnimatedIcon,
  DhoopSmokeAnimatedIcon,
  GheeBowlAnimatedIcon,
  SoilSproutAnimatedIcon,
  TharparkarCrestIcon,
} from "@/components/CinematicSvgIcons";

export type HeroSlide = {
  id: string;
  slug: string;
  backdropImage: string;
  spotlightImage: string;
  isPackShot: boolean;
  categoryLabel: Record<LocaleCode, string>;
  title: Record<LocaleCode, string>;
  subtitle: Record<LocaleCode, string>;
  chips: Record<LocaleCode, string[]>;
  iconKind: "ghee" | "dhoop" | "soil" | "farm";
  href: string;
};

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: "ghee",
    slug: "a2-bilona-ghee",
    backdropImage: "/images/lado-organics/hero-pilani-pasture.jpg",
    spotlightImage: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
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
    iconKind: "ghee",
    href: "/store/a2-bilona-ghee",
  },
  {
    id: "dhoop",
    slug: "tharparkar-dhoop",
    backdropImage: "/images/lado-organics/hero-pilani-pasture.jpg",
    spotlightImage: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.webp",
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
    iconKind: "dhoop",
    href: "/store/tharparkar-dhoop",
  },
  {
    id: "soil",
    slug: "pure-kechua-khad",
    backdropImage: "/images/lado-organics/hero-pilani-pasture.jpg",
    spotlightImage: "/images/lado-organics/Lado Organics Farm-to-Table Collection.webp",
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
    iconKind: "soil",
    href: "/store/pure-kechua-khad",
  },
  {
    id: "farm",
    slug: "deep-work-bhunga-stay",
    backdropImage: "/images/lado-organics/hero-pilani-pasture.jpg",
    spotlightImage: "/images/lado-organics/Lado Organics Pastoral Product Collection.webp",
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
    iconKind: "farm",
    href: "/experience-3d",
  },
];

export const translations = {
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
    headline: "Welcome to Lado Organics – Lado Love Pure.",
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
    catalogueUnavailable: "Our live catalogue is temporarily unavailable.",
    catalogueUnavailableBody: "We will not show estimated prices or stock. Please contact the Lado team to confirm current product details.",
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
    catalogueUnavailable: "हमारा लाइव उत्पाद कैटलॉग अभी उपलब्ध नहीं है।",
    catalogueUnavailableBody: "हम अनुमानित कीमत या स्टॉक नहीं दिखाएँगे। मौजूदा जानकारी के लिए Lado टीम से संपर्क करें।",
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
    catalogueUnavailable: "म्हारो लाइव सामान रो कैटलॉग अभी उपलब्ध कोनी।",
    catalogueUnavailableBody: "हम अनुमानित भाव अर स्टॉक नीं दिखावां। ताजा जानकारी खातर Lado टीम सूं संपर्क करो।",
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

export function categoryBadgeForSlug(slug: string, locale: LocaleCode): string {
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

export function SlideIcon({ kind }: { kind: HeroSlide["iconKind"] }) {
  if (kind === "ghee") return <GheeBowlAnimatedIcon size={40} />;
  if (kind === "dhoop") return <DhoopSmokeAnimatedIcon size={40} />;
  if (kind === "soil") return <SoilSproutAnimatedIcon size={40} />;
  return <TharparkarCrestIcon size={40} />;
}

export function ProductCard({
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
      <Link href={`/store/${product.slug}`} className="flex flex-1 flex-col text-inherit">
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
          aria-label={`${variant && variant.stockQty > 0 ? addLabel : unavailableLabel}: ${title}`}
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

