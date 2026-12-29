import type { LocaleCode } from "@/types/domain";
import type { FarmActivityId, LadoProductKind } from "./types";

export type StationInfo = {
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

export const FARM_STATIONS: StationInfo[] = [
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

export function productKind(slug: string): LadoProductKind {
  if (slug.includes("ghee")) return "ghee";
  if (slug.includes("milk")) return "milk";
  if (slug.includes("dhoop")) return "dhoop";
  if (slug.includes("khad") || slug.includes("compost")) return "soil";
  if (slug.includes("kesar")) return "kesar";
  return "generic";
}

