/**
 * Shared Lado Organics Internal Links, Walled-Garden Link Sanitizer, & SEO Engine.
 *
 * Rules:
 * - Blogs and community posts may ONLY contain clickable links to Lado Organics pages
 *   (relative safe paths or https://(www.)ladoorganics.in/...).
 * - ALL external URLs are neutralized to "[External Link Removed]" (or plain text in blog markdown).
 * - Zero external imports so Node unit tests run cleanly with --experimental-strip-types.
 */

export const LADO_ORIGIN = "https://ladoorganics.in";
const LADO_HOST_RE = /^(?:www\.)?ladoorganics\.in$/i;
const EXTERNAL_LINK_REPLACEMENT = "[External Link Removed]";

const BLOCKED_INTERNAL_PREFIXES = [
  "/admin",
  "/api",
  "/auth",
  "/login",
  "/checkout",
  "/internal",
];

export type LadoDestination = {
  href: string;
  label: string;
  shortLabel: string;
  category: "product" | "page";
  phrases: string[];
};

// Verified live routes & active Supabase product slugs on ladoorganics.in
export const LADO_INTERNAL_DESTINATIONS: LadoDestination[] = [
  { href: "/store/a2-bilona-ghee", label: "A2 Bilona Ghee", shortLabel: "Bilona Ghee", category: "product", phrases: ["A2 Bilona Ghee", "Bilona A2 Ghee", "Tharparkar A2 Ghee", "Bilona ghee"] },
  { href: "/store/tharparkar-dhoop", label: "Tharparkar Dhoop", shortLabel: "Dhoop", category: "product", phrases: ["Tharparkar Dhoop", "zero-charcoal dhoop", "cow dung dhoop"] },
  { href: "/store/pure-kechua-khad", label: "Pure Kechua Khad", shortLabel: "Kechua Khad", category: "product", phrases: ["Pure Kechua Khad", "Kechua Khad", "organic vermicompost"] },
  { href: "/store/deep-work-bhunga-stay", label: "Deep Work Bhunga Stay", shortLabel: "Bhunga Stay", category: "product", phrases: ["Deep Work Bhunga Stay", "Bhunga mud-house", "Bhunga stay", "Bhunga"] },
  { href: "/store", label: "Shop All Products", shortLabel: "Shop", category: "page", phrases: ["Lado Organics shop", "farm store", "our store"] },
  { href: "/experiences", label: "Farm Experiences", shortLabel: "Experiences", category: "page", phrases: ["farm visit", "Pilani farm stay", "eco-stay", "rural heritage stay"] },
  { href: "/experience-3d", label: "3D Farm Tour", shortLabel: "3D Farm", category: "page", phrases: ["3D farm", "virtual farm tour"] },
  { href: "/knowledge", label: "Knowledge Hub", shortLabel: "Knowledge", category: "page", phrases: ["Knowledge Hub", "Bilona process guide"] },
  { href: "/our-story", label: "Our Story", shortLabel: "Our Story", category: "page", phrases: ["Tharparkar heritage", "our story", "Pilani farm"] },
  { href: "/blog", label: "Farm Blog", shortLabel: "Blog", category: "page", phrases: ["farm journal", "Lado blog"] },
  { href: "/trace", label: "Batch Traceability", shortLabel: "Trace", category: "page", phrases: ["batch traceability", "QR batch check"] },
  { href: "/contact", label: "Contact Us", shortLabel: "Contact", category: "page", phrases: ["contact us", "visit Pilani"] },
  { href: "/corporate", label: "Corporate Gifting", shortLabel: "Corporate", category: "page", phrases: ["corporate gifting", "festive hampers"] },
  { href: "/essentials-club", label: "Essentials Club", shortLabel: "Essentials Club", category: "page", phrases: ["Essentials Club", "repeat delivery"] },
  { href: "/community", label: "Community Circle", shortLabel: "Community", category: "page", phrases: ["Lado Community", "member circle"] },
];

export const LADO_SEO_KEYWORDS: string[] = [
  "A2 Bilona Ghee",
  "Tharparkar cow ghee",
  "Bilona ghee Pilani",
  "pure desi ghee Rajasthan",
  "wooden mathani ghee",
  "cultured A2 ghee",
  "Tharparkar Dhoop",
  "zero charcoal dhoop",
  "cow dung dhoop sticks",
  "Pure Kechua Khad",
  "organic vermicompost Pilani",
  "Pilani farm stay",
  "Bhunga mud house stay",
  "Lado Organics Pilani",
  "Rajasthan organic farm",
  "indigenous Tharparkar cattle",
];

// Same detection scope as community-sanitize.ts, checked against Lado host allowlist.
const ANY_URL_REGEX =
  /\b(?:(?:https?|hxxps?|ftp):\/\/)[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+|\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|youtu\.be|goo\.gl|forms\.gle)\/[^\s<>"'`)\]]*|\b[a-z0-9-]{2,40}\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*(?:com|org|net|in|co|io|ai|app|shop|store|online|site|club|live|link|ly|me|xyz|info)\b|(?:^|(?<=[\s(\["']))(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|in|co|io|ai|app|dev|xyz|info|biz|me|tv|gov|edu|shop|store|online|site|club|live|link|ly|gg|uk|us|ca|au|de|fr|cc|to|vip|top|click|be|gl|gle)(?:\/[^\s<>"'`)\]]*)?(?=$|[\s.,!?;:)\]"'])/gi;

const MARKDOWN_LINK_REGEX = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/**
 * Accepts only safe internal Lado Organics paths or https://(www.)ladoorganics.in URLs.
 * Returns normalized relative path (e.g. "/store/a2-bilona-ghee"), or null if rejected.
 */
export function normalizeToLadoRelativePath(rawHref: string | null | undefined): string | null {
  if (!rawHref || typeof rawHref !== "string") return null;
  const cleaned = rawHref.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, "").trim();
  if (!cleaned) return null;

  // Reject protocol-relative, backslash, or scheme tricks.
  if (cleaned.startsWith("//") || cleaned.includes("\\")) return null;

  if (cleaned.startsWith("/")) {
    try {
      const parsed = new URL(cleaned, LADO_ORIGIN);
      if (parsed.origin !== LADO_ORIGIN) return null;
      const pathLower = parsed.pathname.toLowerCase();
      if (BLOCKED_INTERNAL_PREFIXES.some((prefix) => pathLower === prefix || pathLower.startsWith(`${prefix}/`))) {
        return null;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }

  // Absolute URL: allow ONLY https://ladoorganics.in or https://www.ladoorganics.in (and http -> upgraded).
  const candidate = /^(?:www\.)?ladoorganics\.in(?:\/|$|\?|#)/i.test(cleaned)
    ? `https://${cleaned}`
    : cleaned;
  if (!/^https?:\/\//i.test(candidate)) return null;

  try {
    const parsed = new URL(candidate);
    if (!LADO_HOST_RE.test(parsed.hostname)) return null;
    if (parsed.username || parsed.password) return null;
    const pathLower = parsed.pathname.toLowerCase();
    if (BLOCKED_INTERNAL_PREFIXES.some((prefix) => pathLower === prefix || pathLower.startsWith(`${prefix}/`))) {
      return null;
    }
    return `${parsed.pathname || "/"}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function isAllowedLadoInternalHref(rawHref: string | null | undefined): boolean {
  return normalizeToLadoRelativePath(rawHref) !== null;
}

/**
 * Counts URLs that do NOT point to ladoorganics.in.
 */
export function countNonLadoExternalUrls(input: string): number {
  if (!input) return 0;
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  ANY_URL_REGEX.lastIndex = 0;
  const matches = cleaned.match(ANY_URL_REGEX) || [];
  ANY_URL_REGEX.lastIndex = 0;
  let count = 0;
  for (const m of matches) {
    if (!isAllowedLadoInternalHref(m)) count += 1;
  }
  return count;
}

/**
 * Preserves Lado Organics internal links (normalized to safe relative paths) while
 * stripping ALL external URLs (including obfuscated domains and shorteners).
 */
export function sanitizeKeepLadoLinks(input: string): string {
  if (!input) return "";
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");

  // Step 1: Process Markdown links first so internal [label](https://ladoorganics.in/...)
  // stays cleanly intact and external [label](https://evil.com) loses its URL.
  const preserved: string[] = [];
  let working = cleaned.replace(MARKDOWN_LINK_REGEX, (_full, rawLabel: string, rawHref: string) => {
    const label = rawLabel.trim();
    const safePath = normalizeToLadoRelativePath(rawHref);
    if (safePath) {
      const token = `\u0000LADO_LINK_${preserved.length}\u0000`;
      preserved.push(`[${label}](${safePath})`);
      return token;
    }
    return `${label} ${EXTERNAL_LINK_REPLACEMENT}`;
  });

  // Step 2: Strip any remaining bare external URLs while preserving bare ladoorganics.in URLs.
  ANY_URL_REGEX.lastIndex = 0;
  working = working.replace(ANY_URL_REGEX, (match) => {
    const safePath = normalizeToLadoRelativePath(match);
    if (safePath) {
      const token = `\u0000LADO_LINK_${preserved.length}\u0000`;
      preserved.push(`${LADO_ORIGIN}${safePath}`);
      return token;
    }
    return EXTERNAL_LINK_REPLACEMENT;
  });
  ANY_URL_REGEX.lastIndex = 0;

  // Step 3: Collapse duplicate removal markers and restore preserved safe Lado links.
  working = working
    .replace(/(?:\[External Link Removed\]\s*){2,}/g, `${EXTERNAL_LINK_REPLACEMENT} `)
    .replace(/\u0000LADO_LINK_(\d+)\u0000/g, (_m, idxStr: string) => preserved[Number(idxStr)] || "");

  return working.trim();
}

export type TextLinkSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

const INLINE_LADO_TOKEN_RE =
  /\[([^\]\n]+)\]\(([^)\s]+)\)|(https?:\/\/(?:www\.)?ladoorganics\.in(?:\/[^\s<>"'`)\]]*)?|(?:www\.)?ladoorganics\.in\/[^\s<>"'`)\]]*)|((?:^|(?<=[\s(]))\/(?:store|experiences|experience-3d|knowledge|our-story|blog|community|trace|contact|corporate|essentials-club|connect)(?:\/[a-z0-9][a-z0-9-]*)*)/gi;

/**
 * Splits post/comment text into safe React-renderable text and internal Lado link segments.
 * Never returns external hrefs; anything external is plain text or [External Link Removed].
 */
export function parseLadoLinkSegments(rawText: string): TextLinkSegment[] {
  if (!rawText) return [];
  const text = sanitizeKeepLadoLinks(rawText);
  const segments: TextLinkSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_LADO_TOKEN_RE.lastIndex = 0;

  while ((match = INLINE_LADO_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: "text", text: text.slice(lastIndex, match.index) });
    }

    if (match[1] && match[2]) {
      const safePath = normalizeToLadoRelativePath(match[2]);
      if (safePath) {
        segments.push({ kind: "link", text: match[1].trim(), href: safePath });
      } else {
        segments.push({ kind: "text", text: match[1].trim() });
      }
    } else {
      const rawUrl = (match[3] || match[4] || "").replace(/[.,!?;:]+$/, "");
      const trailingPunct = (match[3] || match[4] || "").slice(rawUrl.length);
      const safePath = normalizeToLadoRelativePath(rawUrl);
      if (safePath) {
        const dest = LADO_INTERNAL_DESTINATIONS.find((d) => d.href === safePath);
        const label = dest ? dest.label : safePath;
        segments.push({ kind: "link", text: rawUrl.startsWith("/") ? label : rawUrl.replace(/^https?:\/\//i, ""), href: safePath });
        if (trailingPunct) segments.push({ kind: "text", text: trailingPunct });
      } else {
        segments.push({ kind: "text", text: match[0] });
      }
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ kind: "text", text: text.slice(lastIndex) });
  }
  return segments;
}

/**
 * Counts how many unique safe internal Lado links exist in text.
 */
export function extractInternalLadoLinks(text: string): string[] {
  const found = new Set<string>();
  for (const seg of parseLadoLinkSegments(text || "")) {
    if (seg.kind === "link") found.add(seg.href);
  }
  return [...found];
}

/**
 * Automatically turns first natural mentions of Lado products/pages into safe internal
 * Markdown links without touching headings or already-linked text.
 */
export function autoInsertLadoLinks(rawText: string, maxLinks = 4): string {
  if (!rawText) return "";
  const lines = rawText.split("\n");
  const usedHrefs = new Set(extractInternalLadoLinks(rawText));
  let added = 0;

  const updated = lines.map((line) => {
    if (added >= maxLinks) return line;
    // Skip markdown headings and pure link lines.
    if (/^\s*#{1,4}\s/.test(line)) return line;

    // Protect existing markdown links in this line.
    const protectedLinks: string[] = [];
    let safeLine = line.replace(MARKDOWN_LINK_REGEX, (m) => {
      const token = `\u0000P${protectedLinks.length}\u0000`;
      protectedLinks.push(m);
      return token;
    });

    for (const dest of LADO_INTERNAL_DESTINATIONS) {
      if (added >= maxLinks) break;
      if (usedHrefs.has(dest.href)) continue;
      for (const phrase of dest.phrases) {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`(?<![\\[\\/])\\b(${escaped})\\b(?![\\]\\(])`, "i");
        if (re.test(safeLine)) {
          safeLine = safeLine.replace(re, `[$1](${dest.href})`);
          usedHrefs.add(dest.href);
          added += 1;
          break;
        }
      }
    }

    return safeLine.replace(/\u0000P(\d+)\u0000/g, (_m, i: string) => protectedLinks[Number(i)] || "");
  });

  return updated.join("\n");
}

export type SeoLinkAudit = {
  score: number; // 0..100
  wordCount: number;
  seoTitleLength: number;
  seoDescLength: number;
  matchedKeywords: string[];
  suggestedKeywords: string[];
  internalLinks: string[];
  externalUrlCount: number;
  tips: string[];
};

export function auditSeoAndLinks(params: {
  title?: string;
  excerpt?: string;
  seoTitle?: string;
  seoDescription?: string;
  content: string;
  kind: "blog" | "community";
}): SeoLinkAudit {
  const combined = `${params.title || ""} ${params.excerpt || ""} ${params.seoTitle || ""} ${params.seoDescription || ""} ${params.content || ""}`.toLowerCase();
  const wordCount = (params.content || "").trim().split(/\s+/).filter(Boolean).length;
  const seoTitleLength = (params.seoTitle || "").trim().length;
  const seoDescLength = (params.seoDescription || "").trim().length;
  const internalLinks = extractInternalLadoLinks(params.content || "");
  const externalUrlCount = countNonLadoExternalUrls(params.content || "");

  const matchedKeywords: string[] = [];
  const suggestedKeywords: string[] = [];
  for (const kw of LADO_SEO_KEYWORDS) {
    if (combined.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      suggestedKeywords.push(kw);
    }
  }

  let score = 100;
  const tips: string[] = [];

  if (externalUrlCount > 0) {
    score -= 25;
    tips.push(`Remove ${externalUrlCount} external link(s); only ladoorganics.in links are allowed.`);
  }

  if (params.kind === "blog") {
    if (seoTitleLength < 30 || seoTitleLength > 65) {
      score -= 12;
      tips.push("Keep SEO Title between 35 and 65 characters for best Google display.");
    }
    if (seoDescLength < 100 || seoDescLength > 160) {
      score -= 12;
      tips.push("Keep SEO Description between 110 and 160 characters.");
    }
    if (wordCount < 350) {
      score -= 15;
      tips.push(`Add more helpful detail (${wordCount} words now; aim for 450+ words).`);
    }
    if (internalLinks.length < 2) {
      score -= 15;
      tips.push("Add at least 2 internal Lado Organics links (e.g. /store/a2-bilona-ghee, /our-story).");
    }
    if (matchedKeywords.length < 3) {
      score -= 12;
      tips.push("Weave in 3+ Pilani / Tharparkar / Bilona SEO keywords naturally.");
    }
  } else {
    if (internalLinks.length < 1) {
      score -= 15;
      tips.push("Add 1 internal Lado Organics link (e.g. /store/a2-bilona-ghee or /blog) so readers can visit that tab.");
    }
    if (matchedKeywords.length < 1) {
      score -= 15;
      tips.push("Include at least 1 natural SEO keyword (e.g. A2 Bilona Ghee, Tharparkar Dhoop, Pilani).");
    }
    if (wordCount < 25) {
      score -= 10;
      tips.push("Add a short practical farm detail or question to encourage member replies.");
    }
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    wordCount,
    seoTitleLength,
    seoDescLength,
    matchedKeywords,
    suggestedKeywords: suggestedKeywords.slice(0, 8),
    internalLinks,
    externalUrlCount,
    tips,
  };
}
