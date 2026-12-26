import { createHmac } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type LocalE2ERateWindow = { windowStart: number; count: number };
const localE2ERateWindows = new Map<string, LocalE2ERateWindow>();
let warnedMissingRateLimitSecret = false;

function enforceLocalE2ERateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowSeconds: number
): NextResponse | null | undefined {
  const hostname = new URL(req.url).hostname;
  const enabled = process.env.CI === "true"
    && process.env.LADO_E2E_TEST_MODE === "true"
    && ["127.0.0.1", "localhost", "::1"].includes(hostname);
  if (!enabled) return undefined;

  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = bucket + ":" + ip;
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;
  if (localE2ERateWindows.size > 500) localE2ERateWindows.clear();
  const existing = localE2ERateWindows.get(key);
  const count = existing && existing.windowStart === windowStart ? existing.count + 1 : 1;
  localE2ERateWindows.set(key, { windowStart, count });
  if (count > limit) {
    const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please wait a little and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } }
    );
  }
  return null;
}

export async function enforceRateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowSeconds: number
): Promise<NextResponse | null> {
  const localTestLimit = enforceLocalE2ERateLimit(req, bucket, limit, windowSeconds);
  if (localTestLimit !== undefined) return localTestLimit;

  // Keep rate limiting independent from the optional owner/admin break-glass
  // token. Prefer a dedicated secret; DATABASE_URL is a server-only fallback
  // so deployments without RATE_LIMIT_SECRET do not disable customer login.
  const secret = process.env.RATE_LIMIT_SECRET || process.env.DATABASE_URL;
  if (!process.env.RATE_LIMIT_SECRET && !warnedMissingRateLimitSecret) {
    warnedMissingRateLimitSecret = true;
    console.warn("RATE_LIMIT_SECRET is not set; using DATABASE_URL fallback. Set a dedicated 32+ char RATE_LIMIT_SECRET in Vercel.");
  }
  if (!secret || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowSeconds) || windowSeconds < 1) {
    console.error("Rate limiting is not configured safely.");
    return NextResponse.json({ error: "This service is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }

  const forwarded =
    process.env.VERCEL_ENV === "production"
      ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip")?.trim() ||
        "unknown"
      : req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip")?.trim() ||
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        "unknown";
  const identifierHash = createHmac("sha256", secret).update(forwarded).digest("hex");
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);

  try {
    const result = await db.query(
      `INSERT INTO api_rate_limits (bucket, identifier_hash, window_start, hit_count, updated_at)
       VALUES ($1, $2, $3, 1, NOW())
       ON CONFLICT (bucket, identifier_hash) DO UPDATE
         SET window_start = EXCLUDED.window_start,
             hit_count = CASE
               WHEN api_rate_limits.window_start = EXCLUDED.window_start
                 THEN api_rate_limits.hit_count + 1
               ELSE 1
             END,
             updated_at = NOW()
       RETURNING hit_count`,
      [bucket, identifierHash, windowStart]
    );

    const count = Number(result.rows[0]?.hit_count || 0);
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((windowStart.getTime() + windowMs - Date.now()) / 1000));
      return NextResponse.json(
        { error: "Too many requests. Please wait a little and try again." },
        { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } }
      );
    }

    if (count === 1) {
      await db.query("DELETE FROM api_rate_limits WHERE updated_at < NOW() - INTERVAL '48 hours'");
    }
    return null;
  } catch (error) {
    console.error("Shared rate limiter unavailable:", error);
    return NextResponse.json({ error: "This service is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}
