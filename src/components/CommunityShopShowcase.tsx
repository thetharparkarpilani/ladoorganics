"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { LocaleCode } from "@/types/domain";

type TopicId = "recipes" | "rituals" | "garden" | "visits";

type TopicItem = {
  id: TopicId;
  tabLabel: Record<LocaleCode, string>;
  eyebrow: Record<LocaleCode, string>;
  title: Record<LocaleCode, string>;
  summary: Record<LocaleCode, string>;
  prompts: Record<LocaleCode, string[]>;
  productName: Record<LocaleCode, string>;
  productTag: Record<LocaleCode, string>;
  productNote: Record<LocaleCode, string>;
  productImage: string;
  productHref: string;
  shopCta: Record<LocaleCode, string>;
  isPackShot?: boolean;
};

const TOPICS: TopicItem[] = [
  {
    id: "recipes",
    tabLabel: { en: "Recipes", hi: "व्यंजन", ma: "रसोई" },
    eyebrow: { en: "COMMUNITY KITCHEN", hi: "समुदाय रसोई", ma: "समुदाय रसोई" },
    title: {
      en: "Tadka, halwas & winter kitchens with Lado A2 Ghee",
      hi: "लडो A2 घी के साथ तड़का, हलवा और सर्दी की रसोई",
      ma: "लाडो A2 घी साथे दाल-बाटी, हलवो अर तड़को",
    },
    summary: {
      en: "Swap slow-cooked family recipes using small-batch A2 Bilona Ghee, ask questions about storage, and share your kitchen photos in the members-only garden.",
      hi: "छोटे बैच के A2 बिलोना घी के साथ पारंपरिक व्यंजन, भंडारण के सवाल और रसोई की तस्वीरें सदस्य समुदाय में साझा करें।",
      ma: "A2 बिलोना घी रा देसी व्यंजन, रख-रखाव रा सवाल अर फोटो सदस्य समुदाय में बांटो।",
    },
    prompts: {
      en: [
        "How do you use A2 Bilona Ghee for morning rotis & warm khichdi?",
        "Post your festive moong dal halwa or bajra churma photo",
        "Ask the farm team about brass vs glass jar storage across seasons",
      ],
      hi: [
        "सुबह की रोटी और गर्म खिचड़ी में A2 बिलोना घी कैसे इस्तेमाल करते हैं?",
        "त्योहारी मूंग दाल हलवा या बाजरा चूरमा की तस्वीर साझा करें",
        "पीतल बनाम कांच के जार में घी रखने पर फार्म टीम से पूछें",
      ],
      ma: [
        "सवेर री रोटी अर खिचड़ी में बिलोना घी कियां काम ल्यो हो?",
        "चूरमा या हलवा री फोटो समुदाय में लगाओ",
        "मौसम हिसाब सूं घी राखण रा तरीका पूछो",
      ],
    },
    productName: { en: "A2 Bilona Ghee", hi: "A2 बिलोना घी", ma: "A2 बिलोना घी" },
    productTag: { en: "SIGNATURE · FOOD", hi: "प्रमुख · खाद्य", ma: "खास · खाणो" },
    productNote: {
      en: "Churned from Tharparkar A2 curd in small Pilani batches with batch traceability.",
      hi: "पिलानी में थारपारकर A2 दही से छोटे बैच में मथकर तैयार, बैच ट्रेसबिलिटी सहित।",
      ma: "पिलानी में थारपारकर दही सूं मथियो ताजो घी, बैच जांच साथे।",
    },
    productImage: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.png",
    productHref: "/store/a2-bilona-ghee",
    shopCta: { en: "Shop A2 Ghee", hi: "A2 घी खरीदें", ma: "A2 घी ल्यो" },
    isPackShot: true,
  },
  {
    id: "rituals",
    tabLabel: { en: "Sacred Rituals", hi: "पूजा व धूप", ma: "पूजा-धूप" },
    eyebrow: { en: "DAILY RITUALS", hi: "दैनिक पूजा", ma: "नित पूजा" },
    title: {
      en: "Calm morning & evening aarti setups with natural dhoop",
      hi: "प्राकृतिक धूप के साथ शांत सुबह-शाम की पूजा और आरती",
      ma: "देसी धूप साथे सवेर-सांझ री शांत पूजा अर आरती",
    },
    summary: {
      en: "Share how you keep your home temple charcoal-free with Tharparkar cow-dung dhoop and natural botanicals.",
      hi: "थारपारकर गोबर और प्राकृतिक जड़ी-बूटियों से बनी चारकोल-रहित धूप के साथ अपने घर के मंदिर के अनुभव साझा करें।",
      ma: "बिना कोयला देसी धूप सूं घर रा मंदिर रो शांत माहौल बांटो।",
    },
    prompts: {
      en: [
        "Share your morning temple corner & natural dhoop pairing",
        "Compare resin vs botanical notes for evening meditation",
        "Tips on storing non-food dhoop sticks in humid monsoon months",
      ],
      hi: [
        "अपने सुबह के मंदिर कोने और प्राकृतिक धूप की जोड़ी साझा करें",
        "शाम के ध्यान के लिए सुगंध और जड़ी-बूटियों पर चर्चा करें",
        "बारिश के मौसम में धूप को सुरक्षित रखने के सुझाव साझा करें",
      ],
      ma: [
        "घर रा मंदिर अर देसी धूप री फोटो बांटो",
        "सांझ ध्यान खातर धूप रा अनुभव लिखो",
        "चौमासा में धूप सीलण सूं बचावण रा उपाय पूछो",
      ],
    },
    productName: { en: "Tharparkar Dhoop", hi: "थारपारकर धूप", ma: "थारपारकर धूप" },
    productTag: { en: "ZERO CHARCOAL · NON-FOOD", hi: "चारकोल-रहित · अखाद्य", ma: "बिना कोयला · अखाद्य" },
    productNote: {
      en: "Traditional desi cow-dung dhoop blended with natural botanicals for calm daily use.",
      hi: "दैनिक शांत पूजा के लिए देसी गाय के गोबर और प्राकृतिक वनस्पतियों से निर्मित।",
      ma: "देसी गाय रा गोबर अर जड़ी-बूटी सूं बणियो शुद्ध धूप।",
    },
    productImage: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.png",
    productHref: "/store/tharparkar-dhoop",
    shopCta: { en: "Shop Dhoop", hi: "धूप खरीदें", ma: "धूप ल्यो" },
    isPackShot: true,
  },
  {
    id: "garden",
    tabLabel: { en: "Kitchen Gardens", hi: "बगीचा व मिट्टी", ma: "बगीचो-माटी" },
    eyebrow: { en: "LIVING SOIL", hi: "जीवंत मिट्टी", ma: "जीवंती माटी" },
    title: {
      en: "Terrace pots, tulsi care & soil notes for home growers",
      hi: "छत के गमले, तुलसी देखभाल और मिट्टी सुधार के अनुभव",
      ma: "छत रा गमला, तुलसी अर माटी सुधार रा अनुभव",
    },
    summary: {
      en: "Exchange practical notes on feeding herbs, vegetables, and potted plants with biogas-slurry Pure Kechua Khad.",
      hi: "बायोगैस स्लरी समृद्ध शुद्ध केंचुआ खाद के साथ तुलसी, सब्जियों और गमलों की देखभाल पर चर्चा करें।",
      ma: "केंचुआ खाद सूं तुलसी अर साग-सब्जी उगावण रा अनुभव बांटो।",
    },
    prompts: {
      en: [
        "Show before-and-after growth in your terrace tulsi or mint pots",
        "How often do you top-dress flowering planters with vermicompost?",
        "Ask about moisture retention during Pilani & Delhi summers",
      ],
      hi: [
        "अपनी छत की तुलसी या पुदीने के गमलों के बदलाव साझा करें",
        "फूलों के गमलों में कितने दिनों में केंचुआ खाद डालते हैं?",
        "गर्मियों में मिट्टी की नमी बनाए रखने के तरीके पूछें",
      ],
      ma: [
        "तुलसी या पुदीना रा गमला रो बदलाव दिखाओ",
        "फूलां रा गमला में खाद कद डालो हो?",
        "गरमी में माटी गीली राखण रा उपाय पूछो",
      ],
    },
    productName: { en: "Pure Kechua Khad", hi: "शुद्ध केंचुआ खाद", ma: "चोखी केंचुआ खाद" },
    productTag: { en: "CIRCULAR SOIL · NON-FOOD", hi: "चक्रीय मिट्टी · अखाद्य", ma: "माटी देखभाल · अखाद्य" },
    productNote: {
      en: "Rich organic vermicompost from our circular Pilani farm cycle for healthier roots.",
      hi: "पिलानी के चक्रीय खेत चक्र से तैयार समृद्ध जैविक वर्मी कम्पोस्ट।",
      ma: "पिलानी खेत सूं तैयार चोखी जैविक केंचुआ खाद।",
    },
    productImage: "/images/lado-organics/Lado Organics Rustic Farm Showcase.png",
    productHref: "/store/pure-kechua-khad",
    shopCta: { en: "Shop Vermicompost", hi: "खाद खरीदें", ma: "खाद ल्यो" },
    isPackShot: true,
  },
  {
    id: "visits",
    tabLabel: { en: "Farm Visits", hi: "खेत भ्रमण", ma: "खेत सैर" },
    eyebrow: { en: "PILANI DIARIES", hi: "पिलानी डायरी", ma: "पिलानी सैर" },
    title: {
      en: "Morning Bilona notes & Bhunga stay planning for families",
      hi: "पिलानी आने वाले परिवारों के लिए सुबह के बिलोना और भुंगा अनुभव",
      ma: "पिलानी आवण वाला घरां खातर बिलोना अर भुंगा जानकारी",
    },
    summary: {
      en: "See what families ask before planning a trip to Pilani, read mud-house craft notes, and plan your own farm morning.",
      hi: "पिलानी यात्रा से पहले परिवारों के सवाल पढ़ें, मिट्टी के भुंगा घर के अनुभव देखें और अपना खेत भ्रमण प्लान करें।",
      ma: "पिलानी आवण सूं पेला सवाल-जवाब पढ़ो अर अपणी सैर तय करो।",
    },
    prompts: {
      en: [
        "Best season and morning slot to watch the wooden Bilona churn",
        "What to expect during a quiet Deep Work mud-house Bhunga stay",
        "Family checklist for meeting the Tharparkar herd in Pilani",
      ],
      hi: [
        "लकड़ी की बिलोना प्रक्रिया देखने के लिए सबसे अच्छा मौसम और समय",
        "शांत डीप-वर्क मिट्टी के भुंगा ठहराव में क्या उम्मीद करें",
        "पिलानी में थारपारकर गायों से मिलने के लिए परिवार गाइड",
      ],
      ma: [
        "बिलोना देखण खातर चोखो मौसम अर टेम",
        "माटी रा भुंगा घर में ठहरणे रा अनुभव",
        "थारपारकर गौशाला देखण री तैयारी",
      ],
    },
    productName: { en: "Bhunga Stay & Farm Visit", hi: "भुंगा ठहराव व भ्रमण", ma: "भुंगा अर खेत सैर" },
    productTag: { en: "EXPERIENCE · PILANI", hi: "अनुभव · पिलानी", ma: "सैर · पिलानी" },
    productNote: {
      en: "Walk the pasture, meet the Tharparkar herd, and experience calm Rajasthani farm mornings.",
      hi: "पिलानी में खेत की सैर करें, थारपारकर गायों से मिलें और शांत राजस्थानी सुबह का अनुभव लें।",
      ma: "खेत में घूमो, थारपारकर गायों सूं मिलो अर राजस्थानी सवेर रो आनंद ल्यो।",
    },
    productImage: "/images/lado-organics/Lado Organics Pastoral Product Collection.png",
    productHref: "/experiences",
    shopCta: { en: "Explore Experiences", hi: "अनुभव देखें", ma: "सैर देखो" },
    isPackShot: true,
  },
];

const UI_COPY: Record<
  LocaleCode,
  {
    sectionEyebrow: string;
    sectionHeading: string;
    sectionSub: string;
    tablistLabel: string;
    promptsHeading: string;
    membersOnlyNote: string;
    communityCta: string;
    knowledgeCta: string;
    allProductsCta: string;
  }
> = {
  en: {
    sectionEyebrow: "COMMUNITY · SHOP TOGETHER",
    sectionHeading: "Community stories. Direct from our farm.",
    sectionSub:
      "Explore conversation topics from our members-only garden — then shop the exact batch-tracked product behind each topic.",
    tablistLabel: "Community topics",
    promptsHeading: "Conversation starters inside the walled garden",
    membersOnlyNote: "Members only · Sign in required",
    communityCta: "Sign In to Join Community",
    knowledgeCta: "Read Craft Guides",
    allProductsCta: "Browse Store",
  },
  hi: {
    sectionEyebrow: "समुदाय · सीधे खेत से खरीदारी",
    sectionHeading: "समुदाय की चर्चाएं। सीधे हमारे खेत से।",
    sectionSub:
      "हमारे सदस्य समुदाय के चर्चा विषय देखें — और हर विषय से जुड़ा उत्पाद सीधे खरीदें।",
    tablistLabel: "समुदाय विषय",
    promptsHeading: "समुदाय में शुरू की गई चर्चाएं",
    membersOnlyNote: "केवल सदस्य · साइन-इन आवश्यक",
    communityCta: "समुदाय से जुड़ें",
    knowledgeCta: "बिलोना गाइड पढ़ें",
    allProductsCta: "स्टोर देखें",
  },
  ma: {
    sectionEyebrow: "समुदाय · सीधी खरीदारी",
    sectionHeading: "समुदाय री बात। सीधो खेत सूं सामान।",
    sectionSub:
      "देखो समुदाय में किन बातां पर चर्चा होवे — अर सीधो वो ही सामान ल्यो।",
    tablistLabel: "समुदाय विषय",
    promptsHeading: "समुदाय में बातचीत रा विषय",
    membersOnlyNote: "खाली सदस्य · साइन-इन जरूरी",
    communityCta: "समुदाय में जुड़ो",
    knowledgeCta: "जानकारी पढ़ो",
    allProductsCta: "स्टोर देखो",
  },
};

export default function CommunityShopShowcase({ locale }: { locale: LocaleCode }) {
  const [activeId, setActiveId] = useState<TopicId>("recipes");
  const tabRefs = useRef<Partial<Record<TopicId, HTMLButtonElement | null>>>({});
  const active = TOPICS.find((item) => item.id === activeId) || TOPICS[0];
  const ui = UI_COPY[locale] || UI_COPY.en;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = TOPICS.findIndex((item) => item.id === activeId);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TOPICS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TOPICS.length) % TOPICS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TOPICS.length - 1;

    if (nextIndex === -1) return;
    event.preventDefault();
    const nextTopic = TOPICS[nextIndex];
    setActiveId(nextTopic.id);
    tabRefs.current[nextTopic.id]?.focus();
  };

  return (
    <section
      id="community-shop"
      aria-labelledby="community-shop-heading"
      className="mx-auto w-[min(1240px,calc(100%-32px))] pt-14 pb-8"
    >
      <div className="overflow-hidden rounded-[2rem] border border-[rgba(233,199,107,0.34)] bg-[linear-gradient(145deg,#0b2416_0%,#123722_60%,#0b2416_100%)] p-4 text-[#faf4e6] shadow-[0_24px_60px_rgba(6,20,12,0.22)] sm:p-6 lg:p-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#f4d47c]">
              {ui.sectionEyebrow}
            </p>
            <h2
              id="community-shop-heading"
              className="mt-2 font-serif text-3xl font-medium leading-tight text-[#fffaf0] sm:text-4xl"
            >
              {ui.sectionHeading}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#faf4e6]/80">
              {ui.sectionSub}
            </p>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label={ui.tablistLabel}
            onKeyDown={handleTabKeyDown}
          >
            {TOPICS.map((topic) => {
              const selected = topic.id === active.id;
              return (
                <button
                  key={topic.id}
                  ref={(el) => {
                    tabRefs.current[topic.id] = el;
                  }}
                  id={`community-tab-${topic.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`community-panel-${topic.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveId(topic.id)}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold tracking-wide transition ${
                    selected
                      ? "bg-[#e9c76b] text-[#0f2e1c] shadow-sm"
                      : "border border-[rgba(233,199,107,0.3)] bg-[rgba(255,250,240,0.06)] text-[#fff3c0] hover:bg-[rgba(233,199,107,0.16)]"
                  }`}
                >
                  {topic.tabLabel[locale] || topic.tabLabel.en}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            id={`community-panel-${active.id}`}
            role="tabpanel"
            aria-labelledby={`community-tab-${active.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_0.9fr]"
          >
            {/* Community conversation panel */}
            <div className="min-w-0 flex flex-col justify-between gap-6 rounded-3xl border border-[rgba(233,199,107,0.22)] bg-[rgba(255,250,240,0.05)] p-5 sm:p-8">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#f4d47c]">
                  {active.eyebrow[locale] || active.eyebrow.en}
                </p>
                <h3 className="mt-2 font-serif text-2xl font-medium text-[#fffaf0]">
                  {active.title[locale] || active.title.en}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#faf4e6]/80">
                  {active.summary[locale] || active.summary.en}
                </p>

                <div className="mt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#e9c76b]/90">
                      {ui.promptsHeading}
                    </p>
                    <span className="text-[10px] font-semibold text-[#faf4e6]/70">
                      {ui.membersOnlyNote}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2.5">
                    {(active.prompts[locale] || active.prompts.en).map((prompt) => (
                      <li key={prompt}>
                        <Link
                          href="/community"
                          className="group flex items-start justify-between gap-3 rounded-2xl border border-[rgba(233,199,107,0.18)] bg-[rgba(8,25,15,0.45)] px-4 py-3 text-sm text-[#fffaf0]/90 transition hover:border-[rgba(233,199,107,0.5)] hover:bg-[rgba(233,199,107,0.1)]"
                        >
                          <span className="leading-snug">{prompt}</span>
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-[#f4d47c] transition-transform group-hover:translate-x-0.5"
                          >
                            →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/community" className="lado-cine-btn-gold">
                  {ui.communityCta} <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/knowledge" className="lado-cine-btn-glass">
                  {ui.knowledgeCta} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>

            {/* Paired Shop conversion card */}
            <div className="lado-community-shop-card min-w-0 flex flex-col overflow-hidden rounded-3xl border border-[rgba(233,199,107,0.38)] bg-[#fffdf7] text-[#102a1b] shadow-lg">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f4ebd4]">
                <Image
                  src={active.productImage}
                  alt={active.productName[locale] || active.productName.en}
                  fill
                  sizes="(max-width: 1024px) 100vw, 420px"
                  className={active.isPackShot ? "object-contain p-3" : "object-cover"}
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
                <div>
                  <span className="inline-block rounded-full border border-[#d8b45c]/55 bg-[#fbf4e1] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7a5213]">
                    {active.productTag[locale] || active.productTag.en}
                  </span>
                  <h4 className="mt-3 font-serif text-2xl font-medium text-[#102a1b]">
                    {active.productName[locale] || active.productName.en}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#4f5c50]">
                    {active.productNote[locale] || active.productNote.en}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={active.productHref}
                    className="lado-cine-btn-forest flex-1 justify-center whitespace-nowrap py-2"
                  >
                    {active.shopCta[locale] || active.shopCta.en} <span aria-hidden="true">↗</span>
                  </Link>
                  <Link
                    href="/store"
                    className="lado-cine-btn-forest-outline whitespace-nowrap py-2"
                  >
                    {ui.allProductsCta}
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
