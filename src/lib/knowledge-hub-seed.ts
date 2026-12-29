/**
 * Plain-English starter seed data for Lado Organics Admin Knowledge Hub:
 * 1. Editable Notion-style startup, website, SOP, and business docs.
 * 2. Visual n8n-style workflow maps explaining how every part of Lado works.
 * 3. Complete 46-repo plain-English handbook explaining what each repo does,
 *    how it is used right now, and how it helps Lado Organics grow.
 *
 * Strictly zero invented prices, certifications, medical claims, or developer jargon.
 * Zero DB/Next imports so Node unit tests verify every item directly.
 */

export type KnowledgeDocSeed = {
  slug: string;
  folder: string;
  title: string;
  summary: string;
  contentMd: string;
  checklist: string[];
  tags: string[];
  isPinned: boolean;
  syncToAi: boolean;
  sortOrder: number;
};

export type WorkflowNodeType = "trigger" | "check" | "action" | "approval" | "notify";

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  title: string;
  detail: string;
};

export type KnowledgeWorkflowSeed = {
  slug: string;
  name: string;
  category: string;
  summary: string;
  enabled: boolean;
  nodes: WorkflowNode[];
};

export type RepoStatus = "used_live" | "installed_skill" | "reference" | "optional_future";

export type RepoGuideEntry = {
  name: string;
  url: string;
  group: "Agent Workflows & Memory" | "Web, UI, Design & Video" | "SEO, AI Search & Audits" | "Selling, CRM & Support";
  status: RepoStatus;
  simpleWhat: string;
  howLadoUses: string;
  howToUse: string;
};

export const KNOWLEDGE_FOLDERS = [
  "Startup & Business",
  "Website Flows",
  "Daily SOPs",
  "Product & Pricing",
  "Tools & Repos",
  "Notes & Ideas",
] as const;

export const STARTER_KNOWLEDGE_DOCS: KnowledgeDocSeed[] = [
  {
    slug: "lado-startup-blueprint",
    folder: "Startup & Business",
    title: "Lado Organics — Startup & Business Handbook",
    summary: "Everything a founder, partner, or new team member needs to understand our Pilani farm business in 2 minutes.",
    isPinned: true,
    syncToAi: true,
    sortOrder: 1,
    tags: ["startup", "founder", "pilani", "vision"],
    contentMd: [
      "# Who We Are",
      "Lado Organics (tagline: **Lado Love Pure.**) is a heritage farm brand rooted in **Pilani, Jhunjhunu, Rajasthan, India** (Near Ganesh Mandir, PIN 333031). MSME registration: **UDYAM-RJ-21-0104324**.",
      "## What Makes Us Different",
      "- **Indigenous Tharparkar cattle:** Calm desert-adapted breed cared for in Pilani.",
      "- **Zero-waste circular farm:** One herd supports food, home rituals, soil care, and farm stays.",
      "- **Small batches & honesty:** Every jar ties back to approved batch codes on `/trace`. We never make medical cure claims or invent certifications.",
      "## Our 4 Verified Revenue Pillars",
      "1. **A2 Bilona Ghee** (Food) — 1 Liter: Rs. 5,000. Traditional Milk → Curd → Wooden Churn → Butter → Slow-simmered Ghee.",
      "2. **Tharparkar Dhoop** (Non-Food Home Care) — Box: Rs. 1,000. Pure cow dung and natural binders.",
      "3. **Pure Kechua Khad** (Non-Food Soil Care) — 5 kg Bag: Rs. 2,000. Biogas-slurry organic vermicompost.",
      "4. **Deep Work Bhunga Stay** (Experience) — Night: Rs. 4,000. Mud-house eco-stay in Pilani.",
      "## Official Contact Channels",
      "- Website: https://ladoorganics.in",
      "- Public support email: contact@ladoorganics.in",
      "- B2B outreach mailbox (Sellbird): thetharparkarpilani@gmail.com",
      "- WhatsApp / Phone: +91 96361 00337",
      "- Note: Only mention verified facts. Update this page anytime your prices, GST details, or new products change.",
    ].join("\n\n"),
    checklist: [
      "Keep pricing synced with Products tab inside Admin.",
      "Check Batch Traceability (/trace) before dispatching any ghee batch.",
      "Keep food (Ghee) clearly separated from non-food items (Dhoop, Khad).",
      "Review pending blog/community drafts once every morning.",
    ],
  },
  {
    slug: "how-the-website-works-plain-english",
    folder: "Website Flows",
    title: "How Your Website Works (No Tech Words)",
    summary: "A plain-English map of every page on ladoorganics.in, where orders go, and how Admin stays protected.",
    isPinned: true,
    syncToAi: true,
    sortOrder: 2,
    tags: ["website", "pages", "flows"],
    contentMd: [
      "# Public Storefront Pages (What Customers See)",
      "- **Home (`/`):** Living Rajasthan farm story, morning/night lighting, product spotlight, and quick shop links.",
      "- **Shop (`/store` & `/store/[slug]`):** Fast-cached product catalog with real prices, sizes, stock counts, and add-to-cart.",
      "- **Blog (`/blog` & `/blog/[slug]`):** Google-searchable articles written in human farm voice with internal links only to ladoorganics.in.",
      "- **3D Farm Tour (`/experience-3d`) & Experiences (`/experiences`):** Interactive farm journey and Bhunga stay booking enquiries.",
      "- **Trace (`/trace`):** Customers enter their jar batch code to see approved batch records.",
      "- **Community (`/community`):** Private members-only space. Outside links are blocked automatically so users never get redirected off-site.",
      "- **Corporate / B2B (`/corporate`):** Wholesale ghee, festive hampers, and GST enquiry form.",
      "## Private Admin Area (`/admin/*`)",
      "- Locked behind Owner/Staff login. Anyone trying to open `/admin` links without signing in gets redirected straight to Login.",
      "- **Orders & Payments:** Razorpay UPI/Card orders verify automatically with signature checks; Manual UPI & COD orders stay `Pending` until you confirm.",
      "- **Your Only Daily Job in AI:** Agents handle research, skill upgrades, and drafts automatically. **Nothing publishes live until you click Publish.**",
      "## Where Everything Lives",
      "- **Website Hosting:** Vercel (auto-updates whenever we push to `main`).",
      "- **Database & Login:** Supabase (protected with Row-Level Security so strangers cannot read private tables).",
      "- **Domain & Email Routing:** `ladoorganics.in` (remember: wait until domain matures + SPF/DKIM are added before cold emailing from it).",
    ].join("\n\n"),
    checklist: [
      "Open /store once a week to confirm product photos and prices look right.",
      "Check /admin/orders daily for Pending Confirmation orders.",
      "Check /admin/blogs to review and publish daily drafted SEO articles.",
    ],
  },
  {
    slug: "founder-daily-10-minute-routine",
    folder: "Daily SOPs",
    title: "Founder's 10-Minute Daily Routine",
    summary: "Simple morning checklist to run Lado Organics smoothly with zero stress.",
    isPinned: false,
    syncToAi: true,
    sortOrder: 3,
    tags: ["sop", "daily", "routine"],
    contentMd: [
      "# Morning Checklist (10 Minutes)",
      "## Step 1 — Check Orders (2 min)",
      "Open **Orders**. Confirm any Manual UPI or COD orders waiting in `Pending Confirmation`, then mark packed orders shipped.",
      "## Step 2 — Approve AI Drafts (3 min)",
      "Open **Lado AI** or **Blogs & SEO**. Every morning at 5:30 AM IST your agents run checks, evolve their skills, and prepare **1 SEO blog + 1 community post + 3 social drafts**. Read quickly, edit a word if you want (AI learns from your edits!), and click **Publish**.",
      "## Step 3 — Check Stock & Batches (2 min)",
      "Open **Products** and **Farm ERP**. If ghee or dhoop drops to 5 units or less, plan the next small batch.",
      "## Step 4 — Check Support & Community (2 min)",
      "Open **Support** for customer tickets and **Community** for any held member posts.",
      "## Step 5 — Check B2B Outreach (1 min)",
      "If using Sellbird on your computer, review waiting B2B email drafts inside the Sellbird dashboard before clicking Approve.",
    ].join("\n\n"),
    checklist: [
      "Check Pending Orders & Manual UPI proofs",
      "Read & Publish today's SEO blog & community draft",
      "Check low-stock products (<= 5 units)",
      "Answer open customer support tickets",
      "Review Sellbird B2B drafts waiting for approval",
    ],
  },
  {
    slug: "bilona-process-and-safety-rules",
    folder: "Product & Pricing",
    title: "Product Truth & Safety Rules (Food vs Non-Food)",
    summary: "Golden rules so team members and AI agents never make false claims or mix up products.",
    isPinned: false,
    syncToAi: true,
    sortOrder: 4,
    tags: ["safety", "bilona", "rules", "pricing"],
    contentMd: [
      "# The Authentic Bilona Sequence",
      "**Milk → Curd (overnight clay pot) → Traditional Wooden Churning → Butter (Makkhan) → Slow-simmered Ghee**",
      "## Strict Honesty Rules",
      "- **Never claim medical cures** (never say ghee cures diabetes, cancer, heart disease, thyroid, etc.).",
      "- **Never invent certifications or lab reports** that are not actually printed or uploaded.",
      "- **Never invent customer reviews or fake stock numbers.**",
      "- **Food vs Non-Food separation:** Always state clearly that **Tharparkar Dhoop** and **Pure Kechua Khad** are **NOT edible**.",
      "- **Links rule:** Blogs and community posts may ONLY link inside `ladoorganics.in` (never send visitors away to outside sites).",
      "- **Brand icon rule:** Keep our authentic `Ladologo.png` untouched everywhere.",
    ].join("\n\n"),
    checklist: [
      "Verify product prices match Admin → Products before quoting customers.",
      "Check every new blog mentions zero medical cure claims.",
      "Confirm external URLs are stripped from all public posts.",
    ],
  },
  {
    slug: "ai-autonomy-and-skills-guide",
    folder: "Daily SOPs",
    title: "How Your Autonomous AI Team & Skills Work",
    summary: "Plain-English guide to your 16 specialist agents, daily skill evolution, Gemini API, and why Local Gemma is paused.",
    isPinned: false,
    syncToAi: false,
    sortOrder: 5,
    tags: ["ai", "agents", "skills", "gemini"],
    contentMd: [
      "# How Your 16 Agents Work Every Day",
      "You do not need to micromanage your agents. Every day automatically:",
      "1. **5:30 AM IST — Daily Agent Sweep:** All 16 specialists check orders, stock, support tickets, SEO gaps, batches, and finances.",
      "2. **Central AI Evolves Skills:** Central AI creates or upgrades versioned skill playbooks inside `lado_agent_skills` (visible under **AI Knowledge → AI Q&A & Skills → Skills**).",
      "3. **Daily High-SEO Draft Pack:** Picks a fresh Pilani/Tharparkar topic, writes a human-sounding SEO blog + community post + 3 social drafts, and holds them for **your Publish click**.",
      "4. **7:30 AM IST — Memory & Learning Cleanup:** Archives old unused notes, clears expired cache, and proposes turning popular FAQs into permanent answers.",
      "## Instant Smart Brain (Zero Waiting)",
      "- **Tier 1 — Gemini API:** Fast cloud research, SEO writing, and Q&A.",
      "- **Tier 2 — Built-in Self-Mind Intelligence:** If Gemini quota is hit or unavailable, agents instantly finish work using your real Supabase database + verified catalog (zero waiting, zero errors).",
      "- **Local Gemma:** Currently paused to keep your laptop fast. Whenever you buy a new laptop, ask me to turn `ENABLE_LOCAL_GEMMA=true` back on.",
    ].join("\n\n"),
    checklist: [
      "Review evolved skills once a week to prune anything outdated.",
      "Edit drafts before publishing — your edits automatically teach the AI your real voice.",
      "Approve popular learned answers inside AI Q&A & Skills to save Gemini tokens.",
    ],
  },
  {
    slug: "growth-b2b-and-sellbird-notes",
    folder: "Notes & Ideas",
    title: "B2B Outreach & Sellbird Playbook",
    summary: "How we reach cafes, organic stores, hotels, Ayurvedic clinics, and nurseries without spamming.",
    isPinned: false,
    syncToAi: false,
    sortOrder: 6,
    tags: ["sellbird", "b2b", "sales", "gifting"],
    contentMd: [
      "# Who We Reach Out To (Ideal Partners)",
      "- **Specialty cafes & heritage restaurants:** A2 Bilona Ghee for menus & gifting.",
      "- **Organic grocery stores & Ayurvedic clinics:** A2 Bilona Ghee & Tharparkar Dhoop.",
      "- **Plant nurseries & landscaping:** Pure Kechua Khad (5 kg bags / bulk).",
      "- **Boutique hotels & corporate teams:** Custom festival hampers & Bhunga team stays.",
      "## Current Setup Status",
      "- Sending mailbox: `thetharparkarpilani@gmail.com` (verified SMTP + IMAP).",
      "- Email checker: **Reoon** (active — prevents bouncing emails).",
      "- Business finder: **TinyFish** (free web search across Pilani, Jaipur, Gurugram).",
      "- Safety rule: **Approval Mode stays ON** (max 15 emails/day, quiet hours 9 PM–8 AM IST).",
      "- **Warning:** Do NOT cold-email from `@ladoorganics.in` yet because it is a brand-new domain missing SPF/DKIM records.",
    ].join("\n\n"),
    checklist: [
      "Add SPF and DKIM DNS records before ever sending cold mail from @ladoorganics.in.",
      "Read every B2B draft inside Sellbird dashboard before clicking Approve.",
      "Keep daily cold sends gentle (5-15/day) to protect sender reputation.",
    ],
  },
];

export const STARTER_KNOWLEDGE_WORKFLOWS: KnowledgeWorkflowSeed[] = [
  {
    slug: "customer-order-to-delivery",
    name: "Customer Order → Delivery",
    category: "Storefront",
    summary: "From clicking Buy on ladoorganics.in to receiving the jar at home.",
    enabled: true,
    nodes: [
      { id: "n1", type: "trigger", title: "Customer Places Order", detail: "Chooses pack size on /store and submits cart at /checkout." },
      { id: "n2", type: "check", title: "Payment Verification", detail: "Razorpay verifies cryptographic signature automatically; Manual UPI & COD pause as Pending Confirmation." },
      { id: "n3", type: "action", title: "Stock Decremented Safely", detail: "Database reduces SKU stock count and triggers low-stock alert if <= 5 units." },
      { id: "n4", type: "approval", title: "Owner Confirms (Manual/COD)", detail: "You verify payment or order details inside Admin → Orders." },
      { id: "n5", type: "notify", title: "Pack, Batch Code & Dispatch", detail: "Match approved batch code (/trace) and ship from Pilani with order updates." },
    ],
  },
  {
    slug: "daily-autonomous-ai-seo-engine",
    name: "Daily AI Skills → High-SEO Drafts",
    category: "AI Autonomy",
    summary: "How your agents upgrade themselves every morning while you only approve posting.",
    enabled: true,
    nodes: [
      { id: "a1", type: "trigger", title: "5:30 AM IST Daily Schedule", detail: "Vercel automatically wakes /api/internal/agents/schedule every morning." },
      { id: "a2", type: "action", title: "16 Agents Run Audits", detail: "Checks orders, low stock, tickets, unapproved batches, SEO gaps & finances (0 tokens)." },
      { id: "a3", type: "action", title: "Central AI Upgrades Skills", detail: "Creates/updates versioned playbooks in lado_agent_skills based on live business gaps." },
      { id: "a4", type: "check", title: "Smart Brain Drafts Content", detail: "Uses Gemini API (falls back instantly to built-in Self-Mind if busy) with Lado-only links & voice check." },
      { id: "a5", type: "approval", title: "Your Only Step: Approve Publish", detail: "Read/edit inside Admin → Blogs & SEO or Lado AI, then click Publish when happy." },
    ],
  },
  {
    slug: "customer-ai-concierge-cache",
    name: "Customer Question → Token-Saving Answer",
    category: "Customer Care",
    summary: "How the website chat saves Gemini tokens by remembering verified answers.",
    enabled: true,
    nodes: [
      { id: "c1", type: "trigger", title: "Visitor Asks a Question", detail: "English, Hindi, or Marwari question in the storefront chat." },
      { id: "c2", type: "check", title: "Check Official FAQ Library", detail: "Matches published items in AI Knowledge Library first (0 tokens)." },
      { id: "c3", type: "check", title: "Check Learned Q&A Cache", detail: "Reuses similar previously verified answers immediately (0 tokens)." },
      { id: "c4", type: "action", title: "Gemini API Fallback", detail: "Only calls Gemini for brand-new questions, then caches the answer for next time." },
      { id: "c5", type: "notify", title: "Promote Repeat Winners", detail: "Daily learning suggests promoting popular answers permanently into AI Knowledge." },
    ],
  },
  {
    slug: "community-safety-walled-garden",
    name: "Community Post → Safe Walled Garden",
    category: "Community",
    summary: "Keeps members inside ladoorganics.in and marks official farm posts clearly.",
    enabled: true,
    nodes: [
      { id: "m1", type: "trigger", title: "Member or Admin Submits Post", detail: "Posted inside the login-protected /community page." },
      { id: "m2", type: "check", title: "Link Filter Runs Automatically", detail: "Strips ALL outside links. Keeps clickable links ONLY to ladoorganics.in pages." },
      { id: "m3", type: "check", title: "Safety & Identity Check", detail: "Flags risky content for Admin review. Official farm posts show 'Admin Post' + Lado logo." },
      { id: "m4", type: "approval", title: "Owner Review Only If Flagged", detail: "Clean member posts publish smoothly; held posts wait inside Admin → Community." },
    ],
  },
  {
    slug: "circular-farm-erp-to-trace",
    name: "Tharparkar Herd → QR Batch Trace",
    category: "Farm ERP",
    summary: "Tracks every liter of milk into Bilona ghee, dhoop, and vermicompost.",
    enabled: true,
    nodes: [
      { id: "f1", type: "trigger", title: "Daily Milk Log", detail: "Log cow herd & morning/evening yield inside Admin → Farm ERP." },
      { id: "f2", type: "action", title: "Bilona Batch Creation", detail: "Record curd, churning, simmer output, and cow-dung/slurry byproducts." },
      { id: "f3", type: "approval", title: "Quality & Compliance Approval", detail: "Approve batch before release; unapproved batches are flagged by Quality agent." },
      { id: "f4", type: "notify", title: "Customer Scans /trace Code", detail: "Jar buyer checks real production & packaging dates on ladoorganics.in/trace." },
    ],
  },
  {
    slug: "sellbird-b2b-outreach-loop",
    name: "Sellbird B2B Outreach (Pilani / Jaipur / Gurugram)",
    category: "Growth",
    summary: "Automated local lead research with human approval before every single email.",
    enabled: true,
    nodes: [
      { id: "s1", type: "trigger", title: "TinyFish Finds Real Businesses", detail: "Searches organic stores, cafes, heritage restaurants, clinics, nurseries & boutique hotels." },
      { id: "s2", type: "action", title: "Website Profiling + Signals", detail: "Reads business sites for free to spot owner details & partnership fit." },
      { id: "s3", type: "check", title: "Reoon Verifies Email", detail: "Only keeps deliverable emails so sender reputation stays healthy." },
      { id: "s4", type: "approval", title: "Owner Approves in Outbox", detail: "Approval Mode stays ON (max 15/day, quiet hours 9 PM-8 AM IST)." },
      { id: "s5", type: "notify", title: "Gmail Sends & Reads Replies", detail: "Sends from thetharparkarpilani@gmail.com and watches replies via IMAP." },
    ],
  },
];

/**
 * Complete 46-Repo Guide (all 4 groups requested by the owner).
 * Written in plain everyday English for non-technical founders.
 */
export const REPO_HANDBOOK_ENTRIES: RepoGuideEntry[] = [
  // Group 1: Agent Workflows, Memory, Knowledge Graphs & Model Routing (11)
  {
    name: "addyosmani/agent-skills",
    url: "https://github.com/addyosmani/agent-skills",
    group: "Agent Workflows & Memory",
    status: "installed_skill",
    simpleWhat: "Step-by-step checklists that make AI work carefully like a senior engineer.",
    howLadoUses: "Guides planning, speed checks, security checks, and testing before anything goes live on ladoorganics.in.",
    howToUse: "Already installed — automatically followed whenever you ask your AI to build or fix features.",
  },
  {
    name: "thedotmack/claude-mem",
    url: "https://github.com/thedotmack/claude-mem",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "Long-term notebook so AI remembers past decisions across separate chats.",
    howLadoUses: "Remembers fixes, deployment IDs, Sellbird setup, and rules like 'never touch Ladologo.png'.",
    howToUse: "Works automatically — ask 'remember what we decided about X' anytime.",
  },
  {
    name: "shanraisshan/claude-code-best-practice",
    url: "https://github.com/shanraisshan/claude-code-best-practice",
    group: "Agent Workflows & Memory",
    status: "reference",
    simpleWhat: "Guidebook showing clean ways to organize AI rules and workflows.",
    howLadoUses: "Helps keep our agent folders and safety rules tidy instead of messy.",
    howToUse: "Reference only — no setup needed by you.",
  },
  {
    name: "affaan-m/ECC",
    url: "https://github.com/affaan-m/ECC",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "Full team of specialist AI reviewers (code reviewer, planner, security checker).",
    howLadoUses: "Reviews changes before deployment (caught 7 real bugs before our autonomous AI upgrade went live!).",
    howToUse: "Runs automatically when big features are built.",
  },
  {
    name: "google-gemini/gemini-skills",
    url: "https://github.com/google-gemini/gemini-skills",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "Official up-to-date Google Gemini recipes and best practices.",
    howLadoUses: "Powers our Gemini fallback chain, web search research, timeouts, and token savings.",
    howToUse: "Active inside Admin AI, Blogs & SEO, and Customer Concierge.",
  },
  {
    name: "Graphify-Labs/graphify",
    url: "https://github.com/Graphify-Labs/graphify",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "Turns your whole website codebase into a searchable visual map.",
    howLadoUses: "Indexes all files in ladoorganics (2,500+ connected nodes) so AI finds bugs fast without guessing.",
    howToUse: "Ask 'use Graphify to show how X connects to Y' anytime.",
  },
  {
    name: "mattpocock/skills",
    url: "https://github.com/mattpocock/skills",
    group: "Agent Workflows & Memory",
    status: "installed_skill",
    simpleWhat: "Practical planning and interview skills to clarify ideas before building.",
    howLadoUses: "Helps turn rough ideas into clear specifications and testable tasks.",
    howToUse: "Say 'grill me on this idea' or 'turn this into a spec'.",
  },
  {
    name: "cheaper-inference/omniroute",
    url: "https://github.com/cheaper-inference/omniroute",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "Smart traffic controller for AI models with backup failover and budget caps.",
    howLadoUses: "Inspired our smart router (src/lib/ai-router.ts): circuit breaker, daily token cap, and instant fallback.",
    howToUse: "Runs invisibly behind every Admin AI call.",
  },
  {
    name: "dietrichgebert/ponytail",
    url: "https://github.com/dietrichgebert/ponytail",
    group: "Agent Workflows & Memory",
    status: "used_live",
    simpleWhat: "'Keep it simple' discipline — reuse existing code, avoid bloat.",
    howLadoUses: "Prevents unnecessary rewrites and bloated libraries across ladoorganics.",
    howToUse: "Active automatically on every coding task.",
  },
  {
    name: "github/spec-kit",
    url: "https://github.com/github/spec-kit",
    group: "Agent Workflows & Memory",
    status: "installed_skill",
    simpleWhat: "GitHub's template tool for writing clear feature plans first.",
    howLadoUses: "Used when planning large multi-step upgrades before touching live code.",
    howToUse: "Say 'write a spec first' before major new features.",
  },
  {
    name: "obra/superpowers",
    url: "https://github.com/obra/superpowers",
    group: "Agent Workflows & Memory",
    status: "installed_skill",
    simpleWhat: "Structured debugging, planning, and verification checklists.",
    howLadoUses: "Keeps bug hunts methodical (check real DB logs first, never guess).",
    howToUse: "Active automatically during debugging and big upgrades.",
  },

  // Group 2: Vibe-Coding, Web Frameworks, UI, Design, Auth & Video (13)
  {
    name: "withastro/astro",
    url: "https://github.com/withastro/astro",
    group: "Web, UI, Design & Video",
    status: "optional_future",
    simpleWhat: "Lightweight website builder great for simple blogs or landing pages.",
    howLadoUses: "Not mixed into our live Next.js store (mixing two frameworks breaks things). Good only if you want a separate mini-site later.",
    howToUse: "Skip for now — Next.js already handles our blog fast with caching.",
  },
  {
    name: "VoltAgent/awesome-design-md",
    url: "https://github.com/VoltAgent/awesome-design-md",
    group: "Web, UI, Design & Video",
    status: "reference",
    simpleWhat: "Collection of 134 brand style guides (colors, fonts, spacing).",
    howLadoUses: "Inspiration for keeping our forest-green, ivory, and gold visual identity cohesive.",
    howToUse: "Browse when refreshing a page's look or brochure.",
  },
  {
    name: "better-auth/better-auth",
    url: "https://github.com/better-auth/better-auth",
    group: "Web, UI, Design & Video",
    status: "optional_future",
    simpleWhat: "Login library with sessions, OAuth, and passkeys.",
    howLadoUses: "Not needed right now because Supabase Auth + signed admin sessions already protect ladoorganics.in.",
    howToUse: "Skip unless migrating off Supabase Auth in the future.",
  },
  {
    name: "stackblitz-labs/bolt.diy",
    url: "https://github.com/stackblitz-labs/bolt.diy",
    group: "Web, UI, Design & Video",
    status: "optional_future",
    simpleWhat: "Local browser app builder for prototyping ideas quickly.",
    howLadoUses: "Useful for rough mockups outside the live store.",
    howToUse: "Use only for standalone experiments.",
  },
  {
    name: "dyad-sh/dyad",
    url: "https://github.com/dyad-sh/dyad",
    group: "Web, UI, Design & Video",
    status: "optional_future",
    simpleWhat: "Free desktop AI app builder for scaffolding side projects.",
    howLadoUses: "Separate sandbox tool — doesn't touch your main store.",
    howToUse: "Optional for separate mini-apps.",
  },
  {
    name: "lucide-icons/lucide",
    url: "https://github.com/lucide-icons/lucide",
    group: "Web, UI, Design & Video",
    status: "installed_skill",
    simpleWhat: "Clean, matching set of simple UI icons.",
    howLadoUses: "Keeps buttons and menus crisp and consistent across web and Admin.",
    howToUse: "Used automatically when adding icons.",
  },
  {
    name: "magicuidesign/magicui",
    url: "https://github.com/magicuidesign/magicui",
    group: "Web, UI, Design & Video",
    status: "reference",
    simpleWhat: "Modern animated landing-page sections and effects.",
    howLadoUses: "Ideas for smooth reveals without making pages heavy.",
    howToUse: "Ask to apply subtle Magic UI touches on marketing pages.",
  },
  {
    name: "motiondivision/motion",
    url: "https://github.com/motiondivision/motion",
    group: "Web, UI, Design & Video",
    status: "used_live",
    simpleWhat: "Smooth animation engine (framer-motion) for React.",
    howLadoUses: "Powers smooth hero card transitions and living farm reveals while respecting reduced-motion settings.",
    howToUse: "Already installed and active inside ladoorganics.",
  },
  {
    name: "remotion-dev/remotion",
    url: "https://github.com/remotion-dev/remotion",
    group: "Web, UI, Design & Video",
    status: "used_live",
    simpleWhat: "Builds real HD promo videos & Instagram Reels using code.",
    howLadoUses: "Created your 23s vertical Reel (1080x1920) & Landscape (1920x1080) MP4 promo videos at lado-promo-video/out/.",
    howToUse: "Ask 'edit Scene 2 text' or 'add music and re-render promo MP4s'.",
  },
  {
    name: "shadcn-ui/ui",
    url: "https://github.com/shadcn-ui/ui",
    group: "Web, UI, Design & Video",
    status: "reference",
    simpleWhat: "Accessible, ready-made React buttons, modals, and drawers.",
    howLadoUses: "Accessibility and clean keyboard/screen-reader patterns inside Admin.",
    howToUse: "Reference when adding complex dialogs or tables.",
  },
  {
    name: "supabase/supabase",
    url: "https://github.com/supabase/supabase",
    group: "Web, UI, Design & Video",
    status: "used_live",
    simpleWhat: "Cloud database, file storage, login system, and security locks (RLS).",
    howLadoUses: "Holds ALL orders, products, blogs, community posts, ERP logs, AI skills, knowledge docs & workflows.",
    howToUse: "Managed automatically via migrations; never share DB password publicly.",
  },
  {
    name: "tailwindlabs/tailwindcss",
    url: "https://github.com/tailwindlabs/tailwindcss",
    group: "Web, UI, Design & Video",
    status: "used_live",
    simpleWhat: "Fast styling system used to lay out pages neatly.",
    howLadoUses: "Powers responsive desktop & mobile layouts across the entire website (kept on stable v3.4 to protect custom CSS).",
    howToUse: "Works automatically everywhere.",
  },
  {
    name: "nextlevelbuilder/ui-ux-pro-max-skill",
    url: "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
    group: "Web, UI, Design & Video",
    status: "installed_skill",
    simpleWhat: "Color, typography, and layout design intelligence.",
    howLadoUses: "Keeps our warm luxury Rajasthan farm aesthetic clean and readable.",
    howToUse: "Ask 'review this screen using UI/UX Pro Max'.",
  },

  // Group 3: SEO, GEO (AI Search) & Site Audits (9)
  {
    name: "AgriciDaniel/claude-seo",
    url: "https://github.com/AgriciDaniel/claude-seo",
    group: "SEO, AI Search & Audits",
    status: "used_live",
    simpleWhat: "Complete Google SEO checklist (titles, speed, sitemaps, schema).",
    howLadoUses: "Shaped our Store & Blog JSON-LD schema, noindex on private /community, and daily SEO audits.",
    howToUse: "Ask 'run an SEO check on /store or /blog'.",
  },
  {
    name: "zubair-trabzada/geo-seo-claude",
    url: "https://github.com/zubair-trabzada/geo-seo-claude",
    group: "SEO, AI Search & Audits",
    status: "installed_skill",
    simpleWhat: "Optimizes your site to get recommended by ChatGPT, Gemini & Perplexity.",
    howLadoUses: "Direct answer in first 40 words + question headings + FAQs in every daily blog draft.",
    howToUse: "Say 'optimize this page for AI search / GEO'.",
  },
  {
    name: "joshbuchea/HEAD",
    url: "https://github.com/joshbuchea/HEAD",
    group: "SEO, AI Search & Audits",
    status: "reference",
    simpleWhat: "Master checklist for link previews, favicons, and social cards.",
    howLadoUses: "Makes WhatsApp / Instagram link shares show clean title, image, and description.",
    howToUse: "Reference when updating Open Graph tags.",
  },
  {
    name: "garmeeh/next-seo",
    url: "https://github.com/garmeeh/next-seo",
    group: "SEO, AI Search & Audits",
    status: "reference",
    simpleWhat: "Next.js structured data (JSON-LD) patterns.",
    howLadoUses: "Helps Google display star prices, FAQs, and article dates right in search results.",
    howToUse: "Built natively into our Next.js page metadata.",
  },
  {
    name: "iamvishnusankar/next-sitemap",
    url: "https://github.com/iamvishnusankar/next-sitemap",
    group: "SEO, AI Search & Audits",
    status: "reference",
    simpleWhat: "Automatic sitemap.xml and robots.txt guide for search engines.",
    howLadoUses: "Our native src/app/sitemap.ts updates hourly with every published blog & product.",
    howToUse: "Automatic — Google reads https://ladoorganics.in/sitemap.xml.",
  },
  {
    name: "every-app/open-seo",
    url: "https://github.com/every-app/open-seo",
    group: "SEO, AI Search & Audits",
    status: "optional_future",
    simpleWhat: "Pay-as-you-go keyword & rank tracker (budget alternative to Semrush).",
    howLadoUses: "Optional later once you want live Google keyword ranking dashboards.",
    howToUse: "No setup needed right now.",
  },
  {
    name: "TheCraigHewitt/seomachine",
    url: "https://github.com/TheCraigHewitt/seomachine",
    group: "SEO, AI Search & Audits",
    status: "used_live",
    simpleWhat: "Workflow for writing long-form human-sounding SEO blogs.",
    howLadoUses: "Combined with unslop-seo rules inside our daily blog engine so posts don't sound robotic.",
    howToUse: "Runs automatically every morning at 5:30 AM IST.",
  },
  {
    name: "Illyism/seo-skills",
    url: "https://github.com/Illyism/seo-skills",
    group: "SEO, AI Search & Audits",
    status: "used_live",
    simpleWhat: "32 focused SEO skills including human-voice ('unslop-seo') checks.",
    howLadoUses: "Powers src/lib/lado-voice-guard.ts scoring every draft out of 100 to kill AI clichés.",
    howToUse: "Automatic on every blog and community draft.",
  },
  {
    name: "harlan-zw/unlighthouse",
    url: "https://github.com/harlan-zw/unlighthouse",
    group: "SEO, AI Search & Audits",
    status: "optional_future",
    simpleWhat: "Scans every page on your site for speed & Google Lighthouse score.",
    howLadoUses: "Great periodic check after big visual or video updates.",
    howToUse: "Ask 'run an Unlighthouse speed scan' when ready.",
  },

  // Group 4: Selling, Commerce, Billing, CRM, Scheduling, Support & Marketing (13)
  {
    name: "thetharparkarpilani/ladoorganics",
    url: "https://github.com/thetharparkarpilani/ladoorganics",
    group: "Selling, CRM & Support",
    status: "used_live",
    simpleWhat: "Your main Lado Organics live website, Admin, ERP, and AI platform.",
    howLadoUses: "Everything running at https://ladoorganics.in right now.",
    howToUse: "Auto-deploys to Vercel whenever changes merge to main.",
  },
  {
    name: "ethanplusai/sellbird",
    url: "https://github.com/ethanplusai/sellbird",
    group: "Selling, CRM & Support",
    status: "used_live",
    simpleWhat: "Automated B2B sales outreach app installed on your laptop.",
    howLadoUses: "Finds cafes, organic stores, clinics, nurseries & hotels via TinyFish, verifies with Reoon, sends via Gmail with Approval Mode ON.",
    howToUse: "Open your local Sellbird dashboard (127.0.0.1:5555) to approve waiting emails.",
  },
  {
    name: "coreyhaines31/marketingskills",
    url: "https://github.com/coreyhaines31/marketingskills",
    group: "Selling, CRM & Support",
    status: "installed_skill",
    simpleWhat: "Conversion copywriting, pricing, offers, and launch playbooks.",
    howLadoUses: "Shapes clearer product pages, festival hamper offers, and promo video CTAs.",
    howToUse: "Say 'review this page for conversions / copywriting'.",
  },
  {
    name: "vercel/commerce",
    url: "https://github.com/vercel/commerce",
    group: "Selling, CRM & Support",
    status: "reference",
    simpleWhat: "Next.js storefront reference pattern from Vercel.",
    howLadoUses: "Fast page caching (ISR) patterns used on /store and /blog.",
    howToUse: "Reference only — already applied to our store.",
  },
  {
    name: "frappe/erpnext",
    url: "https://github.com/frappe/erpnext",
    group: "Selling, CRM & Support",
    status: "reference",
    simpleWhat: "Full open-source business ERP (stock, accounting, purchasing).",
    howLadoUses: "Inspired our lightweight built-in Farm ERP (herd, milk logs, Bilona batches, purchase ledger).",
    howToUse: "Use Admin → Farm ERP & Ledger right here — no separate server needed.",
  },
  {
    name: "twentyhq/twenty",
    url: "https://github.com/twentyhq/twenty",
    group: "Selling, CRM & Support",
    status: "reference",
    simpleWhat: "Modern customizable customer & B2B pipeline CRM.",
    howLadoUses: "Ideas for tracking corporate hampers and wholesale enquiries cleanly.",
    howToUse: "Use Admin → Customers & Sellbird for now.",
  },
  {
    name: "chatwoot/chatwoot",
    url: "https://github.com/chatwoot/chatwoot",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Shared live-chat inbox (WhatsApp, email, website chat in one place).",
    howLadoUses: "Helpful only once support volume grows beyond Admin → Support + WhatsApp.",
    howToUse: "Skip for now to keep hosting free and simple.",
  },
  {
    name: "calcom/cal.diy",
    url: "https://github.com/calcom/cal.diy",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Self-hosted booking calendar for visits & consultations.",
    howLadoUses: "Could power instant Bhunga Stay or Farm Visit slot booking later.",
    howToUse: "Admin → Bhunga Stays handles enquiries cleanly right now.",
  },
  {
    name: "TryGhost/Ghost",
    url: "https://github.com/TryGhost/Ghost",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Paid newsletter & membership publishing platform.",
    howLadoUses: "Ideas for our Blog + Essentials Club — we already run blogs natively on ladoorganics.in.",
    howToUse: "No separate server needed right now.",
  },
  {
    name: "getlago/lago",
    url: "https://github.com/getlago/lago",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Usage-based subscription billing engine.",
    howLadoUses: "Overkill for D2C ghee/dhoop orders; Razorpay covers our payments cleanly.",
    howToUse: "Skip for now.",
  },
  {
    name: "bagisto/bagisto",
    url: "https://github.com/bagisto/bagisto",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Separate PHP/Laravel eCommerce platform.",
    howLadoUses: "Competing stack — do NOT bolt onto our Next.js website.",
    howToUse: "Skip (kept only as a reference).",
  },
  {
    name: "medusajs/medusa",
    url: "https://github.com/medusajs/medusa",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Separate Node headless eCommerce backend.",
    howLadoUses: "Competing backend — Supabase + Next.js already handles our full store.",
    howToUse: "Skip for now.",
  },
  {
    name: "saleor/saleor",
    url: "https://github.com/saleor/saleor",
    group: "Selling, CRM & Support",
    status: "optional_future",
    simpleWhat: "Separate Python/Django GraphQL eCommerce platform.",
    howLadoUses: "Competing backend — kept only for architectural reference.",
    howToUse: "Skip for now.",
  },
];

export function slugifyKnowledgeKey(title: string): string {
  const clean = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 72)
    .replace(/^-|-$/g, "");
  return clean || `doc-${Date.now()}`;
}

export function validateWorkflowNodes(raw: unknown): WorkflowNode[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<WorkflowNodeType>(["trigger", "check", "action", "approval", "notify"]);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 20)
    .map((item, idx) => {
      const rawType = String(item.type || "action");
      return {
        id: String(item.id || `step-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || `step-${idx + 1}`,
        type: allowed.has(rawType as WorkflowNodeType) ? (rawType as WorkflowNodeType) : "action",
        title: String(item.title || "").trim().slice(0, 100) || `Step ${idx + 1}`,
        detail: String(item.detail || "").trim().slice(0, 320),
      };
    });
}
