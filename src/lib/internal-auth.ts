import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() : null;
}

/**
 * Verifies a Bearer CRON_SECRET using constant-time byte-length comparison.
 * Requires a secret of at least 32 characters and an explicit Bearer prefix.
 */
export function isAuthorizedCronRequest(req: NextRequest): boolean {
  const expected = process.env.CRON_SECRET || "";
  if (expected.length < 32) return false;
  const supplied = extractBearerToken(req.headers.get("authorization"));
  if (!supplied) return false;
  const expectedBuf = Buffer.from(expected, "utf8");
  const suppliedBuf = Buffer.from(supplied, "utf8");
  return expectedBuf.length === suppliedBuf.length && timingSafeEqual(expectedBuf, suppliedBuf);
}

/**
 * Returns a trusted origin for internal worker dispatch so CRON_SECRET is never
 * forwarded to an untrusted Host header, cleartext non-loopback HTTP, or
 * from a Vercel preview deployment into production.
 */
export function getTrustedInternalOrigin(req: NextRequest): string {
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const isValidVercelHost = Boolean(vercelUrl && /^[a-z0-9.-]+(?::\d+)?$/i.test(vercelUrl));

  if (process.env.VERCEL_ENV === "preview" && isValidVercelHost) {
    return `https://${vercelUrl}`;
  }

  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      const allowedScheme =
        parsed.protocol === "https:" ||
        (parsed.protocol === "http:" && LOOPBACK_HOSTS.has(parsed.hostname));
      if (allowedScheme && !parsed.username && !parsed.password) {
        return parsed.origin;
      }
    } catch {
      // Fall through to VERCEL_URL / loopback check.
    }
  }

  if (isValidVercelHost) {
    return `https://${vercelUrl}`;
  }

  const reqOrigin = new URL(req.url);
  if (LOOPBACK_HOSTS.has(reqOrigin.hostname)) {
    return reqOrigin.origin;
  }
  return "https://ladoorganics.in";
}
