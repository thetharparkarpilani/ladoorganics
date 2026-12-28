/**
 * Lado Organics Human Voice & Anti-AI-Slop Engine.
 * Ported directly from the installed `unslop-seo` 20-point editorial check +
 * Lado-specific Pilani farm voice rules (`lado-knowledge-writer`).
 *
 * Zero external imports — cleanly unit-testable in Node.
 */

export interface VoiceAuditResult {
  score: number; // 0..100 (>= 85 passes human-written bar)
  passed: boolean;
  slopHitsCount: number;
  flaggedPhrases: string[];
  structuralWarnings: string[];
  fixInstructions: string[];
}

// Direct port of `unslop-seo` 20-point slop regex + Lado-specific AI clichés observed in drafts.
const SLOP_RULES: Array<{ label: string; regex: RegExp; penalty: number }> = [
  { label: "em/en dash (— / –)", regex: /[\u2013\u2014]/g, penalty: 8 },
  { label: "curly quotes", regex: /[\u201c\u201d\u2018\u2019]/g, penalty: 4 },
  { label: "spaced hyphen dash", regex: /(?<=[A-Za-z0-9,)]) - (?=[A-Za-z0-9(])/g, penalty: 5 },
  {
    label: "'not just X, it's Y' frame",
    regex: /\bnot (?:just|only) [^.!?]{1,60}?(?:\bbut\b|[,;] it'?s\b)|\bit'?s not [^.,!?]{1,40}, it'?s\b/gi,
    penalty: 10,
  },
  {
    label: "AI buzzword",
    regex: /\b(delv\w*|pivotal|tapestry|landscape|testament|underscor\w*|foster\w*|garner\w*|interplay|intricate|crucial|vibrant|enduring|showcas\w*|utiliz\w*|leverag\w*|seamless\w*|paradigm|bedrock|substrate|north star|flywheel|nexus|locus|nestled|embark|realm|elevat\w*|unlock\w*)\b/gi,
    penalty: 7,
  },
  {
    label: "puffery / hype",
    regex: /\b(blazing-fast|groundbreaking|game-changing|cutting-edge|revolutionary|world-class|next-generation|robust|unparalleled|beacon of|holistic journey)\b/gi,
    penalty: 8,
  },
  {
    label: "pompous verb / filler",
    regex: /\b(serves as|stands as|boasts|in order to|due to the fact that|facilitat\w*|commenc\w*|moreover|furthermore|additionally)\b/gi,
    penalty: 5,
  },
  {
    label: "chatbot artifact",
    regex: /\b(in this (?:article|guide|post)|let'?s dive|i hope this helps|as we have seen|in conclusion|in today'?s fast-paced|experts (?:believe|say|agree)|industry reports|studies show|many teams find)\b/gi,
    penalty: 12,
  },
  {
    label: "Lado AI cliché",
    regex: /\b(gentle reminder|mindful souls|shining proudly|complete transparency and trust|curated with love|namaste dear lado community family|dear community family|authentic essence|rich heritage of|pure bliss|positive vibes only|straight from our heritage pastures)\b/gi,
    penalty: 12,
  },
];

const FARM_SPECIFIC_ANCHORS =
  /\b(pilani|jhunjhunu|tharparkar|bilona|mathani|clay\s*pot|matka|curd|dahi|butter|makkhan|simmer|wood|cow\s*dung|dhoop|kechua|vermicompost|biogas|bhunga|mud\s*house|batch|trace|morning|evening|winter|summer|monsoon)\b/gi;

const EMOJI_HEADING_RE = /^#{1,4}\s+[\p{Extended_Pictographic}\u2600-\u27BF]/gmu;

function stripCodeFences(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "");
}

export function auditHumanVoice(rawText: string, kind: "blog" | "community" | "social" = "blog"): VoiceAuditResult {
  const clean = stripCodeFences(String(rawText || "")).trim();
  if (!clean) {
    return {
      score: 0,
      passed: false,
      slopHitsCount: 1,
      flaggedPhrases: ["empty content"],
      structuralWarnings: ["Draft is empty."],
      fixInstructions: ["Write a concrete, first-person Pilani farm draft."],
    };
  }

  let penaltyTotal = 0;
  const flagged = new Set<string>();
  let slopHitsCount = 0;
  const fixInstructions: string[] = [];

  for (const rule of SLOP_RULES) {
    const matches = clean.match(rule.regex);
    if (matches && matches.length > 0) {
      slopHitsCount += matches.length;
      penaltyTotal += Math.min(rule.penalty * matches.length, rule.penalty * 3);
      for (const m of matches.slice(0, 4)) {
        flagged.add(m.trim().replace(/[\u2013\u2014]/g, "em/en-dash").replace(/[\u201c\u201d\u2018\u2019]/g, "curly-quote"));
      }
      fixInstructions.push(`Remove ${rule.label}: ${[...new Set(matches.slice(0, 3))].join(", ")}`);
    }
  }

  const structuralWarnings: string[] = [];

  // Long flat sentences (> 32 words)
  const sentences = clean
    .replace(/^#+\s.*$/gm, "")
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 3);
  const longSentences = sentences.filter((s) => s.split(/\s+/).length > 32);
  if (longSentences.length > 0) {
    penaltyTotal += Math.min(12, longSentences.length * 4);
    structuralWarnings.push(`${longSentences.length} sentence(s) over 32 words (flat AI cadence).`);
    fixInstructions.push("Split long sentences under 25 words and mix short 6-10 word lines.");
  }

  // Uniform paragraph rhythm
  const paragraphs = clean
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 20 && !p.startsWith("#") && !p.startsWith("- "));
  if (paragraphs.length >= 3) {
    const wordCounts = paragraphs.map((p) => p.split(/\s+/).length);
    const max = Math.max(...wordCounts);
    const min = Math.min(...wordCounts);
    if (max - min <= 5 && max >= 25) {
      penaltyTotal += 8;
      structuralWarnings.push("Paragraphs are nearly identical in length (robotic rhythm).");
      fixInstructions.push("Vary paragraph lengths naturally: one crisp 1-line note beside longer thoughts.");
    }
  }

  // Emoji in headings
  if (kind === "blog" && EMOJI_HEADING_RE.test(clean)) {
    penaltyTotal += 6;
    structuralWarnings.push("Headings contain decorative emojis.");
    fixInstructions.push("Use clean sentence-case headings without emojis.");
  }

  // Fact grounding check (must reference real Pilani farm details, not generic copy)
  const anchorHits = clean.match(FARM_SPECIFIC_ANCHORS)?.length || 0;
  if (anchorHits < (kind === "blog" ? 3 : 1)) {
    penaltyTotal += 12;
    structuralWarnings.push("Missing concrete Pilani farm details (competitor-swap test failed).");
    fixInstructions.push("Add real farm details (Pilani, Tharparkar cows, wooden bilona churn, clay pot, batch code, or season).");
  }

  // Blog opening check (direct answer in first 40 words)
  if (kind === "blog") {
    const firstHeadingCount = (clean.match(/^##\s+/gm) || []).length;
    if (firstHeadingCount < 2) {
      penaltyTotal += 6;
      structuralWarnings.push("Too few H2 sections for SEO / AI answer engines.");
      fixInstructions.push("Add clear sentence-case ## headings, including at least one buyer question.");
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(100 - penaltyTotal)));
  return {
    score,
    passed: slopHitsCount === 0 && score >= 85,
    slopHitsCount,
    flaggedPhrases: [...flagged].slice(0, 12),
    structuralWarnings,
    fixInstructions,
  };
}

/**
 * Safe deterministic cleanup for trivial punctuation tells (em/en dash, curly quotes)
 * before invoking a second LLM rewrite pass.
 */
export function normalizeAsciiPunctuation(text: string): string {
  return String(text || "")
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\u2013/g, "-")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,+/g, ", ");
}

export const HUMAN_VOICE_RULES_PROMPT = [
  "HUMAN WRITING RULES (MANDATORY — unslop-seo standard):",
  "- Write like the actual farmer/founder in Pilani speaking calmly to a regular customer, never like a corporate brochure or chatbot.",
  "- Lead with the concrete point in the first 40 words. Zero warm-up fluff.",
  "- Vary sentence length: mix short 6-10 word lines with 15-22 word explanations.",
  "- Use plain everyday verbs ('use', 'make', 'churn', 'keep', 'send'). Never use 'leverage', 'utilize', 'elevate', 'unlock', 'delve', 'tapestry', 'testament', 'seamless', 'vibrant', 'crucial', 'moreover', 'furthermore', 'additionally'.",
  "- NEVER use em dashes (—), en dashes (–), curly quotes, or 'not just X, it's Y' contrast frames.",
  "- NEVER use cheesy openers/phrases: 'Namaste dear Lado Community family!', 'mindful souls', 'gentle reminder', 'shining proudly', 'complete transparency and trust', 'In today's fast-paced world', 'Let's dive in'.",
  "- Name real mechanisms and farm details (Tharparkar cow milk, overnight clay-pot curd, wooden bilona churn, slow simmer, zero-charcoal cow-dung dhoop, biogas-slurry vermicompost, Pilani weather).",
  "- Use sentence-case headings without emojis. For blogs, include at least one H2 phrased as a real buyer question with a 1-2 sentence direct answer right below it.",
].join("\n");
