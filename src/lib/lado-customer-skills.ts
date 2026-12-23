export type LadoCustomerLocale = "en" | "hi" | "ma";

export type LadoSocialProfile = {
  name: string;
  href: string;
  handle?: string;
  detail?: string;
};

export type LadoCustomerSkillContext = {
  socialLinks: readonly LadoSocialProfile[];
  farmMapsUrl: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  unknownWritingSystem?: boolean;
};

export type LadoCustomerSkillResult = {
  skillId: string;
  executionMode: "deterministic";
  reply: string;
  actions: Array<{ label: string; href: string }>;
  suggestedQuestions: string[];
};

export type LadoCustomerSkillMetadata = {
  id: string;
  name: string;
  domain: "customer" | "social" | "navigation";
  version: number;
  description: string;
  executionMode: "deterministic";
  requiredPermissions: readonly string[];
  requiresApproval: false;
};

type SkillDefinition = LadoCustomerSkillMetadata & {
  matches(message: string, context: LadoCustomerSkillContext): boolean;
  execute(message: string, locale: LadoCustomerLocale, context: LadoCustomerSkillContext): LadoCustomerSkillResult;
};

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const hasAny = (value: string, terms: readonly string[]) => terms.some((term) => value.includes(term));

function suggestions(locale: LadoCustomerLocale, context: LadoCustomerSkillContext): string[] {
  if (context.unknownWritingSystem && locale === "en") return [];
  if (locale === "hi") return ["कनेक्ट कार्ड दिखाइए", "आपके उत्पाद कौन-कौन से हैं?", "पिलानी फार्म कहाँ है?"];
  if (locale === "ma") return ["Connect Card देखाओ", "थांरै कठै-कठै सामान मिलै है?", "पिलानी खेत रो पतो काई है?"];
  return ["Show me the Connect Card", "What products do you sell?", "Where is the Pilani farm?"];
}

function result(
  skillId: string,
  reply: string,
  actions: Array<{ label: string; href: string }>,
  locale: LadoCustomerLocale,
  context: LadoCustomerSkillContext,
): LadoCustomerSkillResult {
  return { skillId, executionMode: "deterministic", reply, actions, suggestedQuestions: suggestions(locale, context) };
}

const definitions: SkillDefinition[] = [
  {
    id: "customer.social_profiles.list",
    name: "List official social profiles",
    domain: "social",
    version: 1,
    description: "Return the configured official Lado Organics social profiles without an external AI request.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message, context) {
      const q = normalize(message);
      const hasNamedPlatform = context.socialLinks.some((profile) => profile.name === "X"
        ? /\b(?:x|twitter|x\.com)\b/.test(q)
        : q.includes(profile.name.toLowerCase()));
      return hasNamedPlatform
        || hasAny(q, ["social media", "social profiles", "social accounts", "social links", "follow lado", "follow us", "find lado online", "इंस्टाग्राम", "फेसबुक", "यूट्यूब", "थ्रेड्स", "ट्विटर", "सोशल मीडिया"]);
    },
    execute(message, locale, context) {
      const q = normalize(message);
      const aliases: Record<string, string[]> = {
        Instagram: ["instagram", "insta", "इंस्टाग्राम"],
        Facebook: ["facebook", "fb", "फेसबुक"],
        YouTube: ["youtube", "you tube", "yt", "यूट्यूब"],
        Pinterest: ["pinterest", "पिनटेरेस्ट"],
        Threads: ["threads", "थ्रेड्स"],
        X: ["twitter", "x.com", "on x", "ट्विटर"],
      };
      const selected = context.socialLinks.filter((profile) => {
        if (profile.name === "X") return /\\b(?:x|twitter|x\\.com)\\b/.test(q);
        const terms = aliases[profile.name] || [profile.name.toLowerCase()];
        return terms.some((term) => q.includes(term));
      });
      const profiles = selected.length ? selected : context.socialLinks;
      const lead = locale === "hi"
        ? "ये Lado Organics के आधिकारिक सोशल मीडिया अकाउंट हैं। किसी लिंक पर टैप करके अकाउंट खोलें:"
        : locale === "ma"
          ? "इण Lado Organics रा आधिकारिक सोशल मीडिया अकाउंट है। किणी भी लिंक पर टैप कर अकाउंट खोलो:"
          : "Here are the official Lado Organics social profiles. Tap any link to visit the account:";
      const actions = profiles.map((profile) => ({
        label: profile.name + (profile.handle ? " · " + profile.handle : ""),
        href: profile.href,
      }));
      actions.push({ label: "Open Lado Connect Card", href: "/connect" });
      return result("customer.social_profiles.list", lead, actions, locale, context);
    },
  },
  {
    id: "customer.connect_card.open",
    name: "Open and explain the Connect Card",
    domain: "customer",
    version: 1,
    description: "Direct visitors to the shareable Connect Card and its verified contact, location and social destinations.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return hasAny(normalize(message), ["connect card", "share card", "digital business card", "lado card", "share lado"]);
    },
    execute(_message, locale, context) {
      const reply = locale === "hi"
        ? "Lado Connect Card पर आधिकारिक सोशल लिंक, संपर्क जानकारी, पिलानी लोकेशन और 3D फार्म टूर के लिंक मिलेंगे।"
        : locale === "ma"
          ? "Lado Connect Card पर आधिकारिक सोशल लिंक, संपर्क, पिलानी रो पतो अर 3D खेत रो फेरो मिलैला।"
          : "The Lado Connect Card brings together official social links, contact details, the Pilani farm location and the interactive 3D farm tour. It is also the easiest page to share with someone.";
      return result("customer.connect_card.open", reply, [
        { label: "Open Lado Connect Card", href: "/connect" },
        { label: "Explore the 3D Farm Tour", href: "/experience-3d" },
        { label: "Contact Lado Organics", href: "/contact" },
      ], locale, context);
    },
  },
  {
    id: "customer.contact.whatsapp",
    name: "Provide verified WhatsApp contact",
    domain: "customer",
    version: 1,
    description: "Provide the existing public WhatsApp contact and a direct contact action.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return hasAny(normalize(message), ["whatsapp", "whats app", "contact number", "phone number", "customer care number", "talk to the team", "speak to someone", "human support", "real person"]);
    },
    execute(_message, locale, context) {
      const digits = context.whatsappNumber.replace(/\D/g, "");
      const reply = locale === "hi"
        ? "Lado Organics की टीम से WhatsApp पर संपर्क करें: " + context.whatsappDisplay
        : locale === "ma"
          ? "Lado Organics री टीम नै WhatsApp पर खबर करो: " + context.whatsappDisplay
          : "You can contact the Lado Organics team on WhatsApp at " + context.whatsappDisplay + ".";
      return result("customer.contact.whatsapp", reply, [
        { label: "Chat with Lado on WhatsApp", href: "https://wa.me/" + digits },
        { label: "Contact page", href: "/contact" },
      ], locale, context);
    },
  },
  {
    id: "customer.location.pilani",
    name: "Open the Pilani farm location",
    domain: "navigation",
    version: 1,
    description: "Return the configured public Google Maps destination for the Pilani farm.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return hasAny(normalize(message), ["where are you located", "where is your pilani farm", "where is the pilani farm", "pilani farm location", "farm location", "farm address", "pilani location", "google maps", "directions to the farm", "map to the farm", "पिलानी का पता", "खेत का पता", "पिलानी लोकेशन"]);
    },
    execute(_message, locale, context) {
      const reply = locale === "hi"
        ? "Lado Organics का फार्म पिलानी, राजस्थान में है। रास्ता और मैप यहाँ देखें।"
        : locale === "ma"
          ? "Lado Organics रो खेत पिलानी, राजस्थान में है। रस्तो अर मैप इणै देखो।"
          : "Lado Organics is rooted in Pilani, Rajasthan. Open the map for directions to the farm.";
      return result("customer.location.pilani", reply, [
        { label: "Open Pilani farm map", href: context.farmMapsUrl },
        { label: "Explore the 3D Farm Tour", href: "/experience-3d" },
      ], locale, context);
    },
  },
  {
    id: "customer.navigation.website",
    name: "Navigate to a public website feature",
    domain: "navigation",
    version: 1,
    description: "Resolve explicit requests to open a known public Lado Organics page.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      const q = normalize(message);
      return /\b(open|show|take me to|go to|visit|navigate to)\b/.test(q)
        && hasAny(q, ["store", "shop", "3d", "farm tour", "our story", "knowledge", "corporate", "community", "reviews", "contact"]);
    },
    execute(message, locale, context) {
      const q = normalize(message);
      const destination = hasAny(q, ["3d", "farm tour"]) ? { label: "Explore the 3D Farm Tour", href: "/experience-3d" }
        : hasAny(q, ["our story"]) ? { label: "Read Our Story", href: "/our-story" }
        : hasAny(q, ["knowledge"]) ? { label: "Explore Farm Knowledge", href: "/knowledge" }
        : hasAny(q, ["corporate"]) ? { label: "Corporate Enquiries", href: "/corporate" }
        : hasAny(q, ["community", "reviews"]) ? { label: "Community & Reviews", href: "/community" }
        : hasAny(q, ["contact"]) ? { label: "Contact Lado Organics", href: "/contact" }
        : { label: "Visit the Lado Store", href: "/store" };
      const reply = locale === "hi" ? "ज़रूर — यह रहा सही Lado Organics पेज:"
        : locale === "ma" ? "हां सा — Lado Organics रो सही पन्नो इणै है:"
        : "Certainly — here is the Lado Organics page you asked for:";
      return result("customer.navigation.website", reply, [destination], locale, context);
    },
  },
];

export const LADO_CUSTOMER_SKILL_CATALOG: readonly LadoCustomerSkillMetadata[] = definitions.map((skill) => ({
  id: skill.id,
  name: skill.name,
  domain: skill.domain,
  version: skill.version,
  description: skill.description,
  executionMode: skill.executionMode,
  requiredPermissions: skill.requiredPermissions,
  requiresApproval: skill.requiresApproval,
}));

/** Runs the first matching deterministic customer skill. No model provider is called here. */
export function executeLadoCustomerSkill(
  message: string,
  locale: LadoCustomerLocale,
  context: LadoCustomerSkillContext,
): LadoCustomerSkillResult | null {
  const skill = definitions.find((candidate) => candidate.matches(message, context));
  return skill ? skill.execute(message, locale, context) : null;
}
