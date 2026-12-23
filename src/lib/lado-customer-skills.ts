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

type LadoCustomerSkillBaseMetadata = {
  id: string;
  name: string;
  domain: string;
  version: number;
  description: string;
  executionMode: "deterministic";
  requiredPermissions: readonly string[];
  requiresApproval: false;
};

export type LadoCustomerSkillMetadata = LadoCustomerSkillBaseMetadata & {
  implementation: "native_handler" | "native_handler_alias" | "native_fallback" | "concierge_route_resolver";
  handlerId?: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  errorHandling: string;
};

type SkillDefinition = LadoCustomerSkillBaseMetadata & {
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
        if (profile.name === "X") return /\b(?:x|twitter|x\.com)\b/.test(q);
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
      const profileSkillId = selected.length === 1
        ? "customer.social_profile." + selected[0].name.toLowerCase().replace(/[^a-z0-9]+/g, "_")
        : "customer.social_profiles.list";
      return result(profileSkillId, lead, actions, locale, context);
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
      return hasAny(normalize(message), ["whatsapp", "whats app", "contact number", "phone number", "customer care number"]);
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
      const destinationSkillId = destination.href === "/store" ? "customer.navigation.store"
        : destination.href === "/experience-3d" ? "customer.navigation.farm_tour"
        : destination.href === "/our-story" ? "customer.navigation.our_story"
        : destination.href === "/knowledge" ? "customer.navigation.knowledge"
        : destination.href === "/corporate" ? "customer.navigation.corporate"
        : destination.href === "/community" ? "customer.navigation.community"
        : "customer.navigation.contact";
      return result(destinationSkillId, reply, [destination], locale, context);
    },
  },
  {
    id: "customer.account.order_history_guidance",
    name: "Private order history guidance",
    domain: "customer",
    version: 1,
    description: "Direct customers to authenticated order history without exposing private order records in chat.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return /\b(order status|my order|track(?:ing)? (?:my )?order|order history|invoice|delivery status|where is my order|my shipment|track (?:my )?shipment|where is my parcel)\b|मेरा ऑर्डर|म्हारो ऑर्डर|ऑर्डर स्थिति|ऑर्डर हिस्ट्री|ऑर्डर ट्रैक/i.test(normalize(message));
    },
    execute(_message, locale, context) {
      const reply = locale === "hi"
        ? "आपके निजी ऑर्डर की जानकारी सुरक्षित रखने के लिए, कृपया चेकआउट में इस्तेमाल किए गए उसी ईमेल से साइन इन करें और My Lado Journey / Order History खोलें। वहाँ आपका ऑर्डर स्टेटस और उपलब्ध इनवॉइस दिखेंगे।"
        : locale === "ma"
          ? "आपरे निजी ऑर्डर री जानकारी खातर, चेकआउट में इस्तेमाल करेला ईमेल सूं साइन इन करो अर My Lado Journey / Order History खोलो। उणै ऑर्डर रो स्टेटस अर उपलब्ध इनवॉइस देख सको।"
          : "For privacy, I cannot view personal order records in this chat. Sign in with the same email used at checkout and open My Lado Journey / Order History to view your order status and available invoice.";
      return result("customer.account.order_history_guidance", reply, [
        { label: "Open My Lado Journey / Order History", href: "/dashboard" },
        { label: "Contact Lado support", href: "/contact" },
      ], locale, context);
    },
  },
  {
    id: "customer.support.human_escalation",
    name: "Human support escalation",
    domain: "support",
    version: 1,
    description: "Provide official contact and WhatsApp routes without sending a message on the customer's behalf.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return /\b(speak to (a )?(human|person|someone)|talk to (a )?(human|person|someone)|contact (customer )?support|customer care|talk to your team|human support|real person)\b|टीम से बात|किसी से बात|मदद चाहिए/i.test(normalize(message));
    },
    execute(_message, locale, context) {
      const digits = context.whatsappNumber.replace(/\D/g, "");
      const reply = locale === "hi"
        ? "ज़रूर — हमारी टीम से सीधे संपर्क करने के लिए WhatsApp या Contact पेज खोलें। मैं आपकी ओर से कोई संदेश नहीं भेजूँगा।"
        : locale === "ma"
          ? "हां सा — हमारी टीम सूं बात खातर WhatsApp या Contact पन्नो खोलो। थारी मंजूरी बिना मैं संदेश कोनी भेजूं।"
          : "Certainly. Open WhatsApp or our Contact page to reach the team directly. I will not send a message on your behalf.";
      return result("customer.support.human_escalation", reply, [
        { label: "WhatsApp Lado Organics", href: "https://wa.me/" + digits },
        { label: "Open Contact page", href: "/contact" },
      ], locale, context);
    },
  },
  {
    id: "customer.checkout.guidance",
    name: "Checkout steps guidance",
    domain: "commerce",
    version: 1,
    description: "Explain the verified store-to-checkout journey without creating or changing an order.",
    executionMode: "deterministic",
    requiredPermissions: ["public:read"],
    requiresApproval: false,
    matches(message) {
      return /\b(how to order|how do i order|how can i order|place an order|checkout process|how do i checkout|how can i buy|buy from lado|purchase from lado)\b|ऑर्डर कैसे करें|कैसे मंगवाएं|खरीदने का तरीका/i.test(normalize(message));
    },
    execute(_message, locale, context) {
      const reply = locale === "hi"
        ? "Lado Store खोलें, अपना प्रोडक्ट और पैक चुनें, Add to bag दबाएँ, फिर Checkout पर संपर्क और डिलीवरी विवरण भरें। भुगतान के वही विकल्प चुनें जो Checkout पर दिखते हैं और ऑर्डर की पुष्टि स्क्रीन ज़रूर देखें।"
        : locale === "ma"
          ? "Lado Store खोलो, प्रोडक्ट अर पैक चुनो, Add to bag दबाओ, फेर Checkout में संपर्क अर डिलीवरी जानकारी भरो। Checkout पर दिखेला भुगतान विकल्प में सूं चुनो अर ऑर्डर पुष्टि स्क्रीन देखो।"
          : "Open the Lado Store, choose a product and pack, tap Add to bag, then enter your contact and delivery details at Checkout. Choose from the payment methods shown there and review the order confirmation screen.";
      return result("customer.checkout.guidance", reply, [{ label: "Shop Lado Organics", href: "/store" }], locale, context);
    },
  },
];

const routeSkills: LadoCustomerSkillBaseMetadata[] = [
  { id: "customer.conversation.intent", name: "Conversation intent resolver", domain: "conversation", version: 1, description: "Resolve greetings, thanks and short conversational requests with local rules.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.product.catalogue_lookup", name: "Live product catalogue lookup", domain: "commerce", version: 1, description: "Resolve product discovery requests from the live published catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.price_lookup", name: "Live product price lookup", domain: "commerce", version: 1, description: "Return current product and variant prices from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.availability_lookup", name: "Live product availability lookup", domain: "commerce", version: 1, description: "Return current product availability from published stock quantities.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.knowledge.verified_faq", name: "Verified FAQ lookup", domain: "knowledge", version: 1, description: "Answer matched customer questions from approved and verified knowledge records.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.shipping_policy", name: "Shipping policy lookup", domain: "knowledge", version: 1, description: "Retrieve approved shipping and delivery policy answers.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.return_policy", name: "Return policy lookup", domain: "knowledge", version: 1, description: "Retrieve approved returns and refund policy answers without promising a transaction.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.cart.add_request", name: "Cart request and variant matcher", domain: "commerce", version: 1, description: "Match explicit add-to-cart requests to active, in-stock product variants.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.knowledge.keyword_fallback", name: "Keyword knowledge fallback", domain: "knowledge", version: 1, description: "Resolve short topic questions from approved knowledge when no model is configured.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.no_model_fallback", name: "No-model safe fallback", domain: "knowledge", version: 1, description: "Provide a safe contact-oriented response when local knowledge cannot resolve a request and no model is enabled.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.product.catalogue_context", name: "Product catalogue context retrieval", domain: "commerce", version: 1, description: "Load verified product facts and current catalogue context for advanced questions.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.knowledge.context_retrieval", name: "Knowledge context retrieval", domain: "knowledge", version: 1, description: "Retrieve approved knowledge records before any advanced model reasoning.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.website.content_context", name: "Published website context retrieval", domain: "website", version: 1, description: "Load published website content for source-grounded customer answers.", executionMode: "deterministic", requiredPermissions: ["public:content:read"], requiresApproval: false },
  { id: "customer.website.page_context", name: "Current page context resolver", domain: "website", version: 1, description: "Pass the current public page route as context without sending it to a model on routine paths.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.instagram", name: "Instagram profile lookup", domain: "social", version: 1, description: "Resolve the official Instagram profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.facebook", name: "Facebook profile lookup", domain: "social", version: 1, description: "Resolve the official Facebook profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.youtube", name: "Youtube profile lookup", domain: "social", version: 1, description: "Resolve the official Youtube profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.pinterest", name: "Pinterest profile lookup", domain: "social", version: 1, description: "Resolve the official Pinterest profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.threads", name: "Threads profile lookup", domain: "social", version: 1, description: "Resolve the official Threads profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.social_profile.x", name: "X profile lookup", domain: "social", version: 1, description: "Resolve the official X profile and return its verified website-configured link.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.store", name: "Store page navigation", domain: "navigation", version: 1, description: "Open the verified public store route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.farm_tour", name: "3D farm tour navigation", domain: "navigation", version: 1, description: "Open the verified 3D farm tour route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.our_story", name: "Brand story navigation", domain: "navigation", version: 1, description: "Open the verified Lado Organics story route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.knowledge", name: "Farm knowledge navigation", domain: "navigation", version: 1, description: "Open the verified farm knowledge and product education route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.corporate", name: "Corporate enquiry navigation", domain: "navigation", version: 1, description: "Open the verified corporate enquiry route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.community", name: "Community and reviews navigation", domain: "navigation", version: 1, description: "Open the verified community and reviews route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.navigation.contact", name: "Contact page navigation", domain: "navigation", version: 1, description: "Open the verified contact and support route.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
  { id: "customer.product.a2_bilona_ghee", name: "A2 Bilona Ghee product lookup", domain: "commerce", version: 1, description: "Resolve verified A2 Bilona Ghee product facts from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.dhoop", name: "Dhoop product lookup", domain: "commerce", version: 1, description: "Resolve verified Dhoop product facts from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.vermicompost", name: "Vermicompost product lookup", domain: "commerce", version: 1, description: "Resolve verified vermicompost product facts from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.milk", name: "Milk product lookup", domain: "commerce", version: 1, description: "Resolve verified milk product facts from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.product.kesar", name: "Kesar product lookup", domain: "commerce", version: 1, description: "Resolve verified Kesar product facts from the live catalogue.", executionMode: "deterministic", requiredPermissions: ["public:catalogue:read"], requiresApproval: false },
  { id: "customer.knowledge.product_storage", name: "Product storage guidance", domain: "knowledge", version: 1, description: "Retrieve approved product storage and care instructions.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.payment_methods", name: "Checkout payment method guidance", domain: "knowledge", version: 1, description: "Explain only the payment methods currently configured and displayed at checkout.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.product_specifications", name: "Product specification lookup", domain: "knowledge", version: 1, description: "Retrieve approved product specifications without inventing ingredients or nutrition claims.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.knowledge.order_policy", name: "Order process policy lookup", domain: "knowledge", version: 1, description: "Retrieve approved order placement, confirmation and cancellation guidance.", executionMode: "deterministic", requiredPermissions: ["public:knowledge:read"], requiresApproval: false },
  { id: "customer.skill.execution_error", name: "Safe deterministic skill failure fallback", domain: "support", version: 1, description: "Return a safe contact route when a deterministic skill fails; do not escalate the failed request to an external model.", executionMode: "deterministic", requiredPermissions: ["public:read"], requiresApproval: false },
];

export const LADO_CUSTOMER_SKILL_HANDLER_IDS = Object.freeze(definitions.map((skill) => skill.id));
export const LADO_CUSTOMER_ROUTE_RESOLVER_SKILL_IDS = Object.freeze(routeSkills.map((skill) => skill.id));
const nativeHandlerAliasMap: Readonly<Record<string, string>> = Object.freeze({
  "customer.social_profile.instagram": "customer.social_profiles.list",
  "customer.social_profile.facebook": "customer.social_profiles.list",
  "customer.social_profile.youtube": "customer.social_profiles.list",
  "customer.social_profile.pinterest": "customer.social_profiles.list",
  "customer.social_profile.threads": "customer.social_profiles.list",
  "customer.social_profile.x": "customer.social_profiles.list",
  "customer.navigation.store": "customer.navigation.website",
  "customer.navigation.farm_tour": "customer.navigation.website",
  "customer.navigation.our_story": "customer.navigation.website",
  "customer.navigation.knowledge": "customer.navigation.website",
  "customer.navigation.corporate": "customer.navigation.website",
  "customer.navigation.community": "customer.navigation.website",
  "customer.navigation.contact": "customer.navigation.website",
});
export const LADO_CUSTOMER_NATIVE_HANDLER_ALIAS_IDS = Object.freeze(Object.keys(nativeHandlerAliasMap));
export const LADO_CUSTOMER_FALLBACK_SKILL_IDS = Object.freeze(["customer.skill.execution_error"]);
const nativeHandlerIdSet = new Set(LADO_CUSTOMER_SKILL_HANDLER_IDS);
const nativeFallbackIdSet = new Set<string>(LADO_CUSTOMER_FALLBACK_SKILL_IDS);
export const LADO_CUSTOMER_LEGACY_ROUTE_RESOLVER_IDS = Object.freeze(
  routeSkills.map((skill) => skill.id).filter((id) => !nativeHandlerAliasMap[id] && !nativeFallbackIdSet.has(id)),
);

const customerSkillInputSchema = {
  type: "object",
  required: ["message", "locale", "context"],
  properties: {
    message: { type: "string", minLength: 1, maxLength: 2000 },
    locale: { type: "string", enum: ["en", "hi", "ma"] },
    context: {
      type: "object",
      required: ["socialLinks", "farmMapsUrl", "whatsappNumber", "whatsappDisplay"],
      properties: {
        socialLinks: { type: "array", items: { type: "object", required: ["name", "href"], properties: { name: { type: "string" }, href: { type: "string", format: "uri" } } } },
        farmMapsUrl: { type: "string", format: "uri" },
        whatsappNumber: { type: "string" },
        whatsappDisplay: { type: "string" },
        unknownWritingSystem: { type: "boolean" },
      },
    },
  },
};

const customerSkillOutputSchema = {
  type: "object",
  required: ["skillId", "executionMode", "reply", "actions", "suggestedQuestions"],
  properties: {
    skillId: { type: "string" },
    executionMode: { type: "string", const: "deterministic" },
    reply: { type: "string" },
    actions: { type: "array", items: { type: "object", required: ["label", "href"], properties: { label: { type: "string" }, href: { type: "string" } } } },
    suggestedQuestions: { type: "array", items: { type: "string" } },
  },
};

const customerSkillBaseCatalog: LadoCustomerSkillBaseMetadata[] = [
  ...definitions.map((skill) => ({
    id: skill.id,
    name: skill.name,
    domain: skill.domain,
    version: skill.version,
    description: skill.description,
    executionMode: skill.executionMode,
    requiredPermissions: skill.requiredPermissions,
    requiresApproval: skill.requiresApproval,
  })),
  ...routeSkills,
];

export const LADO_CUSTOMER_SKILL_CATALOG: readonly LadoCustomerSkillMetadata[] = customerSkillBaseCatalog.map((skill) => ({
  ...skill,
  implementation: nativeHandlerIdSet.has(skill.id) ? "native_handler" : nativeHandlerAliasMap[skill.id] ? "native_handler_alias" : nativeFallbackIdSet.has(skill.id) ? "native_fallback" : "concierge_route_resolver",
  handlerId: nativeHandlerIdSet.has(skill.id) ? skill.id : nativeHandlerAliasMap[skill.id] || (nativeFallbackIdSet.has(skill.id) ? "safeSkillFailure" : undefined),
  inputSchema: customerSkillInputSchema,
  outputSchema: customerSkillOutputSchema,
  errorHandling: "Use verified public data only; return a safe fallback when no match exists; do not invent prices, stock, policies or customer records; never send a message or perform a purchase.",
}));

function safeSkillFailure(locale: LadoCustomerLocale, context: LadoCustomerSkillContext): LadoCustomerSkillResult {
  const reply = locale === "hi"
    ? "माफ़ कीजिए, यह अनुरोध अभी पूरा नहीं हो पाया। कृपया Contact पेज से हमारी टीम से संपर्क करें।"
    : locale === "ma"
      ? "माफ करो, ई काम अभी पूरा कोनी हो पायो। कृपया Contact पन्ने सूं हमारी टीम नै खबर करो।"
      : "Sorry, I couldn't complete that local action. Please contact our team through the Contact page.";
  return result("customer.skill.execution_error", reply, [{ label: "Open Contact page", href: "/contact" }], locale, context);
}

/** Runs the first matching deterministic customer skill. No model provider is called here. */
export function executeLadoCustomerSkill(
  message: string,
  locale: LadoCustomerLocale,
  context: LadoCustomerSkillContext,
): LadoCustomerSkillResult | null {
  if (typeof message !== "string" || !message.trim() || message.length > 2000) return null;
  if (!["en", "hi", "ma"].includes(locale)) return null;
  if (!context || !Array.isArray(context.socialLinks)) return null;
  const isSafeHttpsUrl = (value: unknown): value is string => {
    if (typeof value !== "string" || value.length > 2048) return false;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
    } catch {
      return false;
    }
  };
  const safeProfileText = (value: unknown): boolean =>
    value === undefined || (typeof value === "string" && value.length <= 80 && !/[\\u0000-\\u001F<>]/.test(value));
  const socialLinksValid = context.socialLinks.every((profile) =>
    typeof profile?.name === "string" && profile.name.trim().length > 0 && profile.name.length <= 40
    && safeProfileText(profile.handle) && safeProfileText(profile.detail)
    && isSafeHttpsUrl(profile.href));
  const whatsappDigits = typeof context.whatsappNumber === "string" ? context.whatsappNumber.replace(/\\D/g, "") : "";
  const displayDigits = typeof context.whatsappDisplay === "string" ? context.whatsappDisplay.replace(/\\D/g, "") : "";
  const whatsappValid = whatsappDigits.length >= 8 && whatsappDigits.length <= 15
    && displayDigits === whatsappDigits
    && typeof context.whatsappDisplay === "string"
    && context.whatsappDisplay.length <= 40
    && !/[\\u0000-\\u001F<>]/.test(context.whatsappDisplay);
  if (!socialLinksValid || !isSafeHttpsUrl(context.farmMapsUrl) || !whatsappValid) return null;

  try {
    const skill = definitions.find((candidate) => candidate.matches(message, context));
    if (!skill) return null;

    const result = skill.execute(message, locale, context);
    const validActions = Array.isArray(result?.actions) && result.actions.every((action) => typeof action?.label === "string" && typeof action?.href === "string");
    const validSuggestions = Array.isArray(result?.suggestedQuestions) && result.suggestedQuestions.every((question) => typeof question === "string");
    if (!result || typeof result.skillId !== "string" || result.executionMode !== "deterministic" || typeof result.reply !== "string" || !validActions || !validSuggestions) {
      console.error("Lado customer skill returned an invalid output:", skill.id);
      return safeSkillFailure(locale, context);
    }
    return result;
  } catch {
    console.error("Lado customer skill failed safely.");
    return safeSkillFailure(locale, context);
  }
}
