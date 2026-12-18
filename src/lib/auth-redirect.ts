export const PKCE_VERIFIER_KEY = "lado_supabase_pkce_verifier";
export const POST_AUTH_REDIRECT_KEY = "lado_post_auth_redirect";

/**
 * Validates an internal post-auth redirect target, blocking protocol-relative,
 * backslash, control-character, cross-origin, and login/callback loop targets.
 */
export function sanitizeNextPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  const safeFallback = fallback.startsWith("/") && !fallback.startsWith("//") ? fallback : "/dashboard";
  if (!raw || typeof raw !== "string") return safeFallback;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) return safeFallback;
  if (trimmed.includes("\\") || /[\u0000-\u001f\u007f]/.test(trimmed)) return safeFallback;

  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://ladoorganics.in";
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base) return safeFallback;
    if (
      parsed.pathname === "/login" ||
      parsed.pathname.startsWith("/login/") ||
      parsed.pathname === "/auth/callback" ||
      parsed.pathname.startsWith("/auth/callback/")
    ) {
      return safeFallback;
    }
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return safeFallback;
  }
}
