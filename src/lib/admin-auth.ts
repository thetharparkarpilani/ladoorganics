import crypto from "crypto";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hasAdminCapability, type AdminCapability, type AdminRole } from "@/lib/admin-capabilities";

export type { AdminCapability } from "@/lib/admin-capabilities";
export type AdminActor = { email: string; role: AdminRole };

const IDENTITY_CACHE_TTL_MS = 20_000;
const IDENTITY_CACHE_MAX = 64;
const identityCache = new Map<string, { actor: AdminActor | null; signedInEmail: string | null; expiresAt: number }>();

function readCachedIdentity(tokenHash: string) {
  const hit = identityCache.get(tokenHash);
  if (!hit) return undefined;
  if (Date.now() >= hit.expiresAt) {
    identityCache.delete(tokenHash);
    return undefined;
  }
  return { actor: hit.actor, signedInEmail: hit.signedInEmail };
}

function writeCachedIdentity(tokenHash: string, value: { actor: AdminActor | null; signedInEmail: string | null }) {
  if (identityCache.size >= IDENTITY_CACHE_MAX) {
    const oldestKey = identityCache.keys().next().value;
    if (oldestKey) identityCache.delete(oldestKey);
  }
  identityCache.set(tokenHash, { ...value, expiresAt: Date.now() + IDENTITY_CACHE_TTL_MS });
}

function safeEqual(aValue: string, bValue: string) {
  const a=Buffer.from(aValue,"utf8");const b=Buffer.from(bValue,"utf8");
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}

function getOwnerEmails(): Set<string> {
  const raw = process.env.ADMIN_OWNER_EMAILS || "";
  return new Set(
    raw
      .split(/[\s,;]+/)
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isConfiguredOwnerEmail(email: string): boolean {
  return Boolean(email) && getOwnerEmails().has(email.trim().toLowerCase());
}

async function resolveAdminIdentity(req: NextRequest): Promise<{ actor: AdminActor | null; signedInEmail: string | null }> {
  const expected = process.env.ADMIN_ACCESS_TOKEN || "";
  const header = req.headers.get("x-admin-token") || "";
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (expected.length >= 32 && ((header && safeEqual(header, expected)) || (bearer && safeEqual(bearer, expected)))) {
    // Best-effort audit log for break-glass token use (never logs token material).
    void db.query(
      "INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('ADMIN_BREAK_GLASS_TOKEN_USED', 'security', 'admin-auth', $1::jsonb)",
      [JSON.stringify({ path: req.nextUrl.pathname, method: req.method })]
    ).catch(() => undefined);
    return { actor: { email: "owner", role: "owner" }, signedInEmail: "owner" };
  }

  const accessToken = req.cookies.get("lado_sb_access")?.value;
  return verifyAdminAccessToken(accessToken);
}

export async function verifyAdminAccessToken(
  accessToken: string | undefined | null
): Promise<{ actor: AdminActor | null; signedInEmail: string | null }> {
  const token = (accessToken || "").trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !supabaseKey) {
    return { actor: null, signedInEmail: null };
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const cached = readCachedIdentity(tokenHash);
  if (cached !== undefined) return cached;

  try {
    const identity = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!identity.ok) return { actor: null, signedInEmail: null };
    const user = await identity.json();
    const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
    const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
    if (!email || !emailVerified) return { actor: null, signedInEmail: null };

    const result = await db.query(
      "SELECT role, is_active FROM staff_accounts WHERE lower(email) = lower($1) ORDER BY is_active ASC LIMIT 1",
      [email]
    );
    const row = result.rows[0] as { role?: AdminActor["role"]; is_active?: boolean } | undefined;
    if (row?.is_active && row.role) {
      const value = { actor: { email, role: row.role }, signedInEmail: email };
      writeCachedIdentity(tokenHash, value);
      return value;
    }

    if (getOwnerEmails().has(email) && row?.is_active !== false) {
      const value = { actor: { email, role: "owner" as const }, signedInEmail: email };
      writeCachedIdentity(tokenHash, value);
      return value;
    }

    const value = { actor: null, signedInEmail: email };
    writeCachedIdentity(tokenHash, value);
    return value;
  } catch (error) {
    console.error("Staff authorization failed:", error);
    return { actor: null, signedInEmail: null };
  }
}

export async function getAdminActor(req: NextRequest, capability: AdminCapability): Promise<AdminActor | null> {
  const { actor } = await resolveAdminIdentity(req);
  if (!actor) return null;
  if (!hasAdminCapability(actor.role, capability)) return null;
  return actor;
}

export async function getAdminSession(req: NextRequest): Promise<AdminActor | null> {
  const { actor } = await resolveAdminIdentity(req);
  return actor;
}

export async function getAdminSessionStatus(req: NextRequest) {
  return resolveAdminIdentity(req);
}
