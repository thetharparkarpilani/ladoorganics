const EXTERNAL_LINK_REPLACEMENT = "[External Link Removed]";

// Matches full URLs (http/https/ftp/hxxp/hxxps), www.* hosts, obfuscated "name dot com",
// common chat/shortener links, and bare domain names.
const EXTERNAL_URL_REGEX =
  /\b(?:(?:https?|hxxps?|ftp):\/\/)[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+|\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|youtu\.be|goo\.gl|forms\.gle)\/[^\s<>"'`)\]]*|\b[a-z0-9-]{2,40}\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*(?:com|org|net|in|co|io|ai|app|shop|store|online|site|club|live|link|ly|me|xyz|info)\b|(?:^|(?<=[\s(\["']))(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|in|co|io|ai|app|dev|xyz|info|biz|me|tv|gov|edu|shop|store|online|site|club|live|link|ly|gg|uk|us|ca|au|de|fr|cc|to|vip|top|click|be|gl|gle)(?:\/[^\s<>"'`)\]]*)?(?=$|[\s.,!?;:)\]"'])/gi;

export function countExternalUrls(input: string): number {
  if (!input) return 0;
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  EXTERNAL_URL_REGEX.lastIndex = 0;
  const matches = cleaned.match(EXTERNAL_URL_REGEX);
  EXTERNAL_URL_REGEX.lastIndex = 0;
  return matches ? matches.length : 0;
}

export function stripExternalUrls(input: string): string {
  if (!input) return "";
  // Strip invisible zero-width chars people sometimes insert to bypass URL filters.
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  return cleaned
    .replace(EXTERNAL_URL_REGEX, EXTERNAL_LINK_REPLACEMENT)
    .replace(/(?:\[External Link Removed\]\s*){2,}/g, `${EXTERNAL_LINK_REPLACEMENT} `)
    .trim();
}

export function containsExternalUrl(input: string): boolean {
  if (!input) return false;
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  EXTERNAL_URL_REGEX.lastIndex = 0;
  const matched = EXTERNAL_URL_REGEX.test(cleaned);
  EXTERNAL_URL_REGEX.lastIndex = 0;
  return matched;
}

export function sanitizeCommunityImageUrl(rawUrl: unknown, expectedSupabaseOrigin?: string): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (expectedSupabaseOrigin) {
      const expected = new URL(expectedSupabaseOrigin);
      if (parsed.origin !== expected.origin) return null;
    }
    if (!parsed.pathname.includes("/storage/v1/object/public/")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Returns the storage path of an uploaded image only when the URL points into
 * the given member's own upload folder; otherwise null.
 */
export function ownCommunityStoragePath(
  imageUrl: string,
  supabaseUrl: string,
  bucket: string,
  userId: string
): string | null {
  const base = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
  const folder = `posts/${userId}/`;
  if (!imageUrl.startsWith(base + folder)) return null;
  const fileName = imageUrl.slice(base.length + folder.length);
  return /^[A-Za-z0-9-]+\.webp$/.test(fileName) ? folder + fileName : null;
}

export function isExternalAnchor(anchor: HTMLAnchorElement, currentHostname: string): boolean {
  const rawHref = anchor.getAttribute("href");
  if (!rawHref) return false;

  try {
    const resolved = new URL(rawHref, window.location.href);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return true;
    }
    return resolved.hostname.toLowerCase() !== currentHostname.toLowerCase();
  } catch {
    return true;
  }
}
