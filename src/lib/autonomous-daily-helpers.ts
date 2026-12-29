/**
 * Pure, zero-I/O helpers for Lado Organics daily autonomous AI execution:
 * - Zero-wait provider selection (Local Gemma if live & idle -> Gemini -> Personal Intelligence).
 * - Non-repeating High-SEO topic rotation grounded strictly in verified Lado Organics offerings.
 * - Deterministic ("Personal Intelligence") SEO blog, community post, social pack, and
 *   daily agent-skill blueprint generators that pass human-voice and Lado-only-link audits.
 *
 * Zero external/DB imports so Node unit tests run directly with --experimental-strip-types.
 */
import { LADO_SEO_KEYWORDS, autoInsertLadoLinks, sanitizeKeepLadoLinks } from "./lado-internal-links.ts";
import { auditHumanVoice, normalizeAsciiPunctuation } from "./lado-voice-guard.ts";

export type AutonomousTier = "local_gemma" | "gemini" | "self_mind";

export interface TopicBlueprint {
  key: string;
  title: string;
  slug: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  questionHeading: string;
  productHref: string;
  productLabel: string;
  angle: string;
  communityPrompt: string;
}

export interface DailySkillBlueprint {
  agentKey: string;
  skillKey: string;
  title: string;
  contentMd: string;
  checklist: string[];
  seoKeywords: string[];
  evidence: Record<string, unknown>;
}

export interface VerifiedProductFact {
  name: string;
  slug: string;
  label?: string;
  priceInr?: number;
  stockQty?: number;
  description?: string;
}

export const DAILY_SEO_TOPICS: readonly TopicBlueprint[] = [
  {
    key: "bilona-vs-commercial-ghee",
    title: "How wooden bilona A2 ghee differs from commercial cream ghee",
    slug: "wooden-bilona-a2-ghee-vs-commercial-cream-ghee",
    focusKeyword: "A2 Bilona Ghee",
    secondaryKeywords: ["wooden mathani ghee", "cultured A2 ghee", "Bilona ghee Pilani"],
    questionHeading: "Why does churning cultured curd take longer than separating cream?",
    productHref: "/store/a2-bilona-ghee",
    productLabel: "A2 Bilona Ghee",
    angle: "Explain the 5-step Pilani sequence (Milk -> Curd -> Wooden Bilona -> Butter -> Slow-simmered Ghee) vs direct cream skimming, with batch traceability.",
    communityPrompt: "Which breakfast dish in your kitchen still tastes incomplete without a spoon of warm Bilona ghee?",
  },
  {
    key: "tharparkar-cattle-pilani-care",
    title: "How indigenous Tharparkar cows thrive in Pilani weather",
    slug: "indigenous-tharparkar-cows-pilani-rajasthan-care",
    focusKeyword: "indigenous Tharparkar cattle",
    secondaryKeywords: ["Tharparkar cow ghee", "Rajasthan organic farm", "Lado Organics Pilani"],
    questionHeading: "What makes Tharparkar cows suited to semi-arid Rajasthan summers?",
    productHref: "/our-story",
    productLabel: "Our Story",
    angle: "Focus on real breed calm, shade under neem trees, natural grazing rhythms, and calf-first milking in Pilani, Jhunjhunu.",
    communityPrompt: "Have you ever visited a working farm in Shekhawati or seen indigenous Tharparkar cattle up close?",
  },
  {
    key: "zero-charcoal-dhoop-home-ritual",
    title: "Why families switch to zero-charcoal Tharparkar cow dung dhoop",
    slug: "zero-charcoal-tharparkar-cow-dung-dhoop-guide",
    focusKeyword: "Tharparkar Dhoop",
    secondaryKeywords: ["zero charcoal dhoop", "cow dung dhoop sticks", "Lado Organics Pilani"],
    questionHeading: "How should you light and store cow dung dhoop at home?",
    productHref: "/store/tharparkar-dhoop",
    productLabel: "Tharparkar Dhoop",
    angle: "Clearly state it is a non-food home care item made from cow dung and natural binders; explain dry storage and morning/evening air flow.",
    communityPrompt: "Do you light dhoop in the morning before work, during evening prayer, or when cleaning the house?",
  },
  {
    key: "biogas-slurry-vermicompost-garden",
    title: "Using biogas-slurry Pure Kechua Khad in balcony and kitchen gardens",
    slug: "biogas-slurry-pure-kechua-khad-kitchen-garden-guide",
    focusKeyword: "Pure Kechua Khad",
    secondaryKeywords: ["organic vermicompost Pilani", "Rajasthan organic farm", "Lado Organics Pilani"],
    questionHeading: "How much vermicompost should you mix into potted plants?",
    productHref: "/store/pure-kechua-khad",
    productLabel: "Pure Kechua Khad",
    angle: "Clearly state it is a non-food soil amendment made from biogas slurry; explain watering, topsoil mixing, and circular farm waste reuse.",
    communityPrompt: "What herb, vegetable, or flowering plant are you growing at home right now?",
  },
  {
    key: "bhunga-mud-house-deep-work-pilani",
    title: "Inside a climate-responsive Bhunga mud-house stay in Pilani",
    slug: "bhunga-mud-house-deep-work-stay-pilani-rajasthan",
    focusKeyword: "Bhunga mud house stay",
    secondaryKeywords: ["Pilani farm stay", "Rajasthan organic farm", "Lado Organics Pilani"],
    questionHeading: "What is daily life like during a quiet Bhunga farm stay?",
    productHref: "/experiences",
    productLabel: "Farm Experiences",
    angle: "Describe thick earthen walls, natural ventilation in Pilani weather, quiet morning walks, and distraction-free deep work time.",
    communityPrompt: "If you had two quiet days on a Rajasthan farm with zero meetings, what would you read or build?",
  },
  {
    key: "batch-traceability-a2-ghee-check",
    title: "How to read your Lado Organics batch code before opening a jar",
    slug: "how-to-check-a2-bilona-ghee-batch-code-pilani",
    focusKeyword: "Bilona ghee Pilani",
    secondaryKeywords: ["A2 Bilona Ghee", "pure desi ghee Rajasthan", "Lado Organics Pilani"],
    questionHeading: "What details can you verify with a printed batch code?",
    productHref: "/trace",
    productLabel: "Batch Traceability",
    angle: "Explain how small-batch records connect each jar back to approved production logs and packaging dates without inventing lab claims.",
    communityPrompt: "When you buy pantry staples online, what one origin detail matters most to your family?",
  },
  {
    key: "storing-a2-ghee-indian-seasons",
    title: "How to store pure A2 Bilona ghee across Rajasthan summers and winters",
    slug: "store-a2-bilona-ghee-summer-winter-india",
    focusKeyword: "pure desi ghee Rajasthan",
    secondaryKeywords: ["A2 Bilona Ghee", "cultured A2 ghee", "Tharparkar cow ghee"],
    questionHeading: "Why does pure cultured ghee turn grainy in winter and liquid in summer?",
    productHref: "/store/a2-bilona-ghee",
    productLabel: "A2 Bilona Ghee",
    angle: "Practical kitchen care: clean dry steel spoon, airtight glass lid away from steam, natural temperature texture shifts across seasons.",
    communityPrompt: "Do you prefer spooning grainy winter ghee over hot rotis or pouring melted summer ghee on dal?",
  },
  {
    key: "corporate-heritage-hampers-pilani",
    title: "Choosing Rajasthan farm hampers for thoughtful corporate and festive gifting",
    slug: "corporate-festive-hampers-lado-organics-pilani",
    focusKeyword: "Lado Organics Pilani",
    secondaryKeywords: ["A2 Bilona Ghee", "Tharparkar Dhoop", "Pure Kechua Khad"],
    questionHeading: "How do businesses order custom small-batch hampers with GST invoicing?",
    productHref: "/corporate",
    productLabel: "Corporate Gifting",
    angle: "Cover verified pairings (ghee, zero-charcoal dhoop, vermicompost) with direct Pilani coordination and GST billing on enquiry.",
    communityPrompt: "What farm-made gift do you actually enjoy receiving during festivals instead of boxed sweets?",
  },
  {
    key: "circular-zero-waste-dairy-pilani",
    title: "How one Pilani dairy turns everyday cow care into four farm offerings",
    slug: "circular-zero-waste-tharparkar-farm-pilani",
    focusKeyword: "Rajasthan organic farm",
    secondaryKeywords: ["indigenous Tharparkar cattle", "Tharparkar Dhoop", "Pure Kechua Khad"],
    questionHeading: "What happens to cow dung and biogas slurry on a zero-waste farm?",
    productHref: "/experience-3d",
    productLabel: "3D Farm Tour",
    angle: "Map the honest Pilani circular flow: milk -> Bilona ghee, cow dung -> zero-charcoal dhoop, biogas slurry -> Pure Kechua Khad, earthen stay -> Bhunga.",
    communityPrompt: "Which part of a circular farm would you love to walk through first on a visit to Pilani?",
  },
  {
    key: "everyday-cooking-with-cultured-ghee",
    title: "Simple everyday ways Indian kitchens use cultured A2 ghee",
    slug: "everyday-cooking-cultured-a2-bilona-ghee",
    focusKeyword: "cultured A2 ghee",
    secondaryKeywords: ["A2 Bilona Ghee", "wooden mathani ghee", "Tharparkar cow ghee"],
    questionHeading: "When should you add Bilona ghee at the finish instead of high heat?",
    productHref: "/store/a2-bilona-ghee",
    productLabel: "A2 Bilona Ghee",
    angle: "Focus on aroma, warm dal tadka, khichdi, roti brushing, and keeping portions honest without any medical cure claims.",
    communityPrompt: "Dal tadka, steaming khichdi, or warm phulka, where does your family use ghee first?",
  },
];

/** Returns YYYY-MM-DD in Asia/Kolkata so daily jobs are idempotent per IST calendar day. */
export function getIstDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  return `${year}-${month}-${day}`;
}

/**
 * Zero-wait autonomous provider selection:
 * 1. Local Gemma ONLY when heartbeat is fresh (`<= 35s`) AND queue is idle (`<= 1`).
 * 2. Gemini API immediately when configured & healthy.
 * 3. Deterministic Personal Intelligence (`self_mind`) so work NEVER blocks or fails.
 */
export function resolveAutonomousProvider(params: {
  localWorkerOnline: boolean;
  localQueueDepth: number;
  geminiConfigured: boolean;
  geminiBudgetDegraded?: boolean;
  geminiCircuitOpen?: boolean;
}): { selected: AutonomousTier; fallbackReason: string | null } {
  if (params.localWorkerOnline && params.localQueueDepth <= 1) {
    return { selected: "local_gemma", fallbackReason: null };
  }
  const localReason = !params.localWorkerOnline ? "local_gemma_offline" : "local_gemma_busy";
  if (params.geminiConfigured && !params.geminiBudgetDegraded && !params.geminiCircuitOpen) {
    return { selected: "gemini", fallbackReason: localReason };
  }
  const cloudReason = !params.geminiConfigured
    ? "gemini_not_configured"
    : params.geminiBudgetDegraded
      ? "gemini_budget_cap"
      : "gemini_circuit_open";
  return { selected: "self_mind", fallbackReason: `${localReason}+${cloudReason}` };
}

/** Picks a fresh, uncovered high-SEO topic by comparing against existing blog slugs & titles. */
export function pickDailyContentTopic(
  existingSlugsAndTitles: string[],
  now = new Date()
): TopicBlueprint {
  const haystack = existingSlugsAndTitles.map((s) => s.toLowerCase());
  const uncovered = DAILY_SEO_TOPICS.filter((topic) => {
    const slugTokens = topic.key.split("-").filter((t) => t.length >= 4);
    return !haystack.some(
      (existing) =>
        existing.includes(topic.slug.slice(0, 22)) ||
        (slugTokens.length >= 2 && slugTokens.filter((t) => existing.includes(t)).length >= 2)
    );
  });
  const pool = uncovered.length > 0 ? uncovered : DAILY_SEO_TOPICS;
  const dayNumber = Math.floor(now.getTime() / 86_400_000);
  return pool[Math.abs(dayNumber) % pool.length];
}

function formatVerifiedPriceNote(products: VerifiedProductFact[], topic: TopicBlueprint): string {
  const match = products.find((p) => topic.productHref.endsWith(`/${p.slug}`) && p.priceInr);
  if (!match || !match.priceInr) return "";
  const pack = match.label ? ` (${match.label})` : "";
  const stockNote =
    typeof match.stockQty === "number"
      ? match.stockQty <= 0
        ? " Currently sold out between small batches."
        : match.stockQty <= 5
          ? ` Only ${match.stockQty} left in the current small batch.`
          : ""
      : "";
  return `Listed at Rs. ${match.priceInr.toLocaleString("en-IN")}${pack} on our store.${stockNote}`;
}

/**
 * Tier 3 ("Personal Intelligence") grounded SEO blog draft.
 * Zero AI API dependency, zero invented claims, passes human-voice and Lado-only-link audits.
 */
export function buildPersonalIntelligenceBlogDraft(
  topic: TopicBlueprint,
  products: VerifiedProductFact[]
) {
  const priceLine = formatVerifiedPriceNote(products, topic);
  const contentRaw = [
    `${topic.focusKeyword} at Lado Organics starts in Pilani, Jhunjhunu, Rajasthan with small-batch work rather than factory shortcuts. Every jar, dhoop box, vermicompost bag, and farm stay comes from the same working Tharparkar cattle farm.`,
    `## ${topic.questionHeading}`,
    `Short answer: slow, traceable steps protect aroma, texture, and honest origin. ${topic.angle}`,
    `In our Pilani routine, milk from indigenous Tharparkar cows is set overnight into clay-pot curd before wooden mathani churning. Fresh butter is separated by hand and simmered slowly in small batches so nothing rushes past the kitchen checks.`,
    `## How this fits into the circular Pilani farm`,
    `Nothing gets wasted across the property. Milk becomes [${topic.productLabel}](${topic.productHref}) when dairy is the focus, cow dung is shaped into zero-charcoal [Tharparkar Dhoop](/store/tharparkar-dhoop) strictly for non-food home care, and biogas slurry feeds [Pure Kechua Khad](/store/pure-kechua-khad) for potted soil and kitchen gardens.`,
    priceLine ? `Current store note: ${priceLine} You can also explore [Batch Traceability](/trace) or plan a visit through [Farm Experiences](/experiences).` : `You can inspect batch origin notes on [Batch Traceability](/trace) or browse the full farm collection in the [Lado Organics shop](/store).`,
    `## Practical tips for your home`,
    `- Keep dairy jars closed with a clean dry steel spoon away from stove steam.\n- Store non-food items like [Tharparkar Dhoop](/store/tharparkar-dhoop) and [Pure Kechua Khad](/store/pure-kechua-khad) in dry, shaded spaces away from kitchen food.\n- Reach out via [Contact Us](/contact) before placing custom corporate or festive hamper orders.`,
  ].join("\n\n");

  const contentMd = sanitizeKeepLadoLinks(autoInsertLadoLinks(normalizeAsciiPunctuation(contentRaw), 4));
  const title = normalizeAsciiPunctuation(topic.title).slice(0, 180);
  const excerpt = normalizeAsciiPunctuation(
    `Grounded notes from our Pilani farm on ${topic.focusKeyword}, circular Tharparkar cattle care, and how to check origin details.`
  ).slice(0, 320);
  const seoTitle = normalizeAsciiPunctuation(`${topic.focusKeyword} | Lado Organics Pilani`).slice(0, 60);
  const seoDescription = normalizeAsciiPunctuation(
    `Read how Lado Organics in Pilani, Rajasthan approaches ${topic.focusKeyword} with small-batch care and internal origin tracking.`
  ).slice(0, 155);
  const faq = [
    {
      q: topic.questionHeading,
      a: `Lado Organics works in small traceable batches in Pilani, Rajasthan. ${topic.angle}`,
    },
    {
      q: "Where can I check product details and availability?",
      a: `Visit ${topic.productHref} on ladoorganics.in for current pack sizes and verified store pricing, or check /trace for approved batch records.`,
    },
  ];
  return {
    title,
    slug: topic.slug,
    excerpt,
    seo_title: seoTitle,
    seo_description: seoDescription,
    content_md: contentMd,
    faq,
    voiceAudit: auditHumanVoice(contentMd, "blog"),
  };
}

export function buildPersonalIntelligenceCommunityDraft(topic: TopicBlueprint) {
  const raw = [
    `Quick morning note from Pilani. Today we are documenting ${topic.focusKeyword} for our journal at [Farm Blog](/blog), tied closely to [${topic.productLabel}](${topic.productHref}).`,
    `People often ask why we keep batches small instead of scaling fast with shortcuts. Working around Tharparkar cow rhythms, clay-pot curd, wooden bilona churning, and Rajasthan weather takes patience, and we would rather explain each step plainly.`,
    `${topic.communityPrompt}`,
  ].join("\n\n");
  const content = sanitizeKeepLadoLinks(normalizeAsciiPunctuation(raw)).slice(0, 1450);
  return { content, voiceAudit: auditHumanVoice(content, "community") };
}

export function buildPersonalIntelligenceSocialPack(topic: TopicBlueprint) {
  const hashtags = `#LadoOrganics #Pilani #Rajasthan #TharparkarCow ${topic.secondaryKeywords.slice(0, 2).map((k) => `#${k.replace(/[^a-zA-Z0-9]/g, "")}`).join(" ")}`;
  return [
    {
      platform: "instagram" as const,
      format: "reel" as const,
      title: `${topic.focusKeyword} in 20 seconds`,
      caption: `From Pilani mornings to your home. Real steps behind ${topic.focusKeyword}, zero shortcuts. Full note on ladoorganics.in.`,
      hashtags,
      media_brief: "Shot 1: Pilani sunrise pasture. Shot 2: real farm/product close-up. Shot 3: clean label and ladoorganics.in link sticker.",
    },
    {
      platform: "instagram" as const,
      format: "carousel" as const,
      title: topic.questionHeading.slice(0, 120),
      caption: `Slide through the plain facts behind ${topic.focusKeyword} and how our circular Pilani farm connects every product.`,
      hashtags,
      media_brief: "5 warm ivory/forest-green slides: Question hook, step sequence, non-food boundary if relevant, batch trace note, shop CTA.",
    },
    {
      platform: "whatsapp" as const,
      format: "status" as const,
      title: `Daily Pilani note: ${topic.focusKeyword}`.slice(0, 120),
      caption: `Fresh draft ready about ${topic.focusKeyword}. Read the full story on ladoorganics.in after approval.`,
      hashtags: "#LadoOrganics #Pilani",
      media_brief: "Single vertical farm/product photo with short 2-line caption.",
    },
  ];
}

/**
 * Generates concrete, evidence-backed daily skill blueprints for Central AI to create
 * or version-bump inside `public.lado_agent_skills` using live operational DB metrics.
 */
export function buildDailySkillBlueprints(signals: {
  dateKey: string;
  outOfStockCount: number;
  lowStockCount: number;
  pendingOrders: number;
  openTickets: number;
  unapprovedBatches: number;
  draftBlogs: number;
  publishedBlogs: number;
  topCachedQuestions: string[];
  ownerEditLessons: string[];
  shortProductCount: number;
  avgVoiceScore: number | null;
  activeKeywordsMissing: string[];
  nextTopic: TopicBlueprint;
}): DailySkillBlueprint[] {
  const missingKwList = signals.activeKeywordsMissing.slice(0, 6);
  const voiceRules = signals.ownerEditLessons.length > 0
    ? signals.ownerEditLessons.slice(0, 4)
    : ["Lead with concrete Pilani farm details in the first 40 words.", "Never use em dashes, buzzwords, or generic greetings."];

  const blueprints: DailySkillBlueprint[] = [
    {
      agentKey: "central-manager",
      skillKey: "daily-autonomy-orchestration",
      title: "Daily Autonomous Operations & Skill Governance",
      contentMd: [
        `Daily run (${signals.dateKey}) snapshot: ${signals.pendingOrders} pending order(s), ${signals.outOfStockCount} out-of-stock SKU(s), ${signals.lowStockCount} low-stock SKU(s), ${signals.unapprovedBatches} unapproved batch(es), ${signals.openTickets} open ticket(s).`,
        "Execute all read-only audits, skill upgrades, and draft pipelines autonomously with zero waiting on offline Local Gemma. Escalate only live publishing, refunds, prices, and customer outreach for owner approval.",
      ].join("\n\n"),
      checklist: [
        "Drain deterministic checks for all 16 enabled agents.",
        "Evolve SEO, voice, and ops skills across specialists.",
        `Keep owner queue focused on publishing approval (${signals.draftBlogs} blog draft(s) currently awaiting review).`,
      ],
      seoKeywords: LADO_SEO_KEYWORDS.slice(0, 4),
      evidence: { dateKey: signals.dateKey, pendingOrders: signals.pendingOrders, unapprovedBatches: signals.unapprovedBatches },
    },
    {
      agentKey: "seo-manager",
      skillKey: "pilani-seo-cluster-playbook",
      title: "Pilani & Tharparkar Search Ranking Playbook",
      contentMd: [
        `Current blog footprint: ${signals.publishedBlogs} published, ${signals.draftBlogs} draft. Products with short descriptions: ${signals.shortProductCount}.`,
        `Next priority topic: "${signals.nextTopic.title}" (focus keyword: ${signals.nextTopic.focusKeyword}).`,
        missingKwList.length > 0
          ? `Uncovered SEO phrases to weave naturally next: ${missingKwList.join(", ")}.`
          : "All core Lado Organics SEO phrases appear across published pages; focus on depth and question headings.",
      ].join("\n\n"),
      checklist: [
        "Keep SEO title 35-65 chars and meta description 110-160 chars.",
        "Include at least one H2 phrased as a real buyer question with a 1-2 sentence direct answer.",
        "Link ONLY to verified ladoorganics.in paths (at least 2 internal links per blog).",
      ],
      seoKeywords: [signals.nextTopic.focusKeyword, ...signals.nextTopic.secondaryKeywords, ...missingKwList].slice(0, 8),
      evidence: { dateKey: signals.dateKey, publishedBlogs: signals.publishedBlogs, shortProductCount: signals.shortProductCount },
    },
    {
      agentKey: "marketing-manager",
      skillKey: "human-voice-blog-conversion",
      title: "Human-Voice Blog & Community Conversion Skill",
      contentMd: [
        `Latest 7-day average human-voice score: ${signals.avgVoiceScore ?? "pending telemetry"}.`,
        "Learned writing rules from owner feedback:",
        ...voiceRules.map((r) => `- ${r}`),
      ].join("\n\n"),
      checklist: [
        "Score >= 85/100 on human-voice check with 0 AI clichés.",
        "Verify zero unverified medical/cure claims and clear food vs non-food labeling.",
        "End community drafts with one plain, answerable question.",
      ],
      seoKeywords: [signals.nextTopic.focusKeyword, "A2 Bilona Ghee", "Lado Organics Pilani"],
      evidence: { dateKey: signals.dateKey, avgVoiceScore: signals.avgVoiceScore, lessonCount: signals.ownerEditLessons.length },
    },
    {
      agentKey: "social-media-manager",
      skillKey: "daily-multiformat-repurposing",
      title: "Blog-to-Reel, Carousel & Community Repurposing",
      contentMd: [
        `Repurpose "${signals.nextTopic.title}" into 1 Instagram reel hook, 1 educational carousel, 1 WhatsApp status, and 1 members-only community question.`,
        "Every social and community draft waits in review; never auto-publish externally.",
      ].join("\n\n"),
      checklist: [
        "Match tone to calm Pilani farm founder voice.",
        "Include 1 internal ladoorganics.in path inside community drafts.",
        "Label Tharparkar Dhoop and Pure Kechua Khad clearly as non-food.",
      ],
      seoKeywords: [signals.nextTopic.focusKeyword, "Tharparkar Dhoop", "Pure Kechua Khad"],
      evidence: { dateKey: signals.dateKey, topicKey: signals.nextTopic.key },
    },
    {
      agentKey: "customer-support",
      skillKey: "faq-gap-distillation",
      title: "Customer Question & FAQ Knowledge Evolution",
      contentMd: signals.topCachedQuestions.length > 0
        ? `Repeated customer questions to turn into permanent verified FAQs:\n${signals.topCachedQuestions.slice(0, 5).map((q) => `- ${q}`).join("\n")}`
        : `No unverified repeat FAQ clusters flagged on ${signals.dateKey}. Keep answers grounded strictly in published ai_knowledge and /trace origin notes.`,
      checklist: [
        "Reuse verified cached answers before spending Gemini tokens.",
        "Never guess delivery dates, batch lab metrics, or discounts.",
      ],
      seoKeywords: ["A2 Bilona Ghee", "Batch Traceability", "Pilani farm stay"],
      evidence: { dateKey: signals.dateKey, topQuestionCount: signals.topCachedQuestions.length },
    },
    {
      agentKey: "inventory-manager",
      skillKey: "small-batch-stock-watch",
      title: "Small-Batch Replenishment & Transparency Skill",
      contentMd: `Live stock signal (${signals.dateKey}): ${signals.outOfStockCount} out-of-stock and ${signals.lowStockCount} low-stock active variant(s). Coordinate honest small-batch updates with Social Media Manager without inventing restock dates.`,
      checklist: [
        "Flag 0-stock SKUs as P0 and <= 5 units as replenishment review.",
        "Cross-hand off honest small-batch notice drafts when stock drops.",
      ],
      seoKeywords: ["A2 Bilona Ghee", "Tharparkar Dhoop", "Pure Kechua Khad"],
      evidence: { dateKey: signals.dateKey, outOfStockCount: signals.outOfStockCount, lowStockCount: signals.lowStockCount },
    },
  ];

  return blueprints;
}
