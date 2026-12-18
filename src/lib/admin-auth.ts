import crypto from "crypto";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export type AdminCapability = "dashboard" | "analytics" | "operations" | "finance" | "inventory" | "support" | "content" | "communications" | "staff";
export type AdminActor = { email: string; role: "owner" | "manager" | "orders" | "inventory" | "support" | "content" | "communications" | "viewer" };

function safeEqual(aValue: string, bValue: string) {
  const a=Buffer.from(aValue,"utf8");const b=Buffer.from(bValue,"utf8");
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}

const ROLE_CAPABILITIES: Record<Exclude<AdminActor["role"],"owner">,AdminCapability[]> = {
  manager:["dashboard","analytics","operations","finance","inventory","support","content","communications","staff"],
  orders:["dashboard","analytics","operations"],
  inventory:["dashboard","analytics","inventory"],
  support:["dashboard","support"],
  content:["dashboard","content"],
  communications:["dashboard","communications"],
  viewer:["dashboard","analytics"],
};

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
  if (expected && ((header && safeEqual(header, expected)) || (bearer && safeEqual(bearer, expected)))) {
    return { actor: { email: "owner", role: "owner" }, signedInEmail: "owner" };
  }

  const accessToken = req.cookies.get("lado_sb_access")?.value;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!accessToken || !supabaseUrl || !supabaseKey) {
    return { actor: null, signedInEmail: null };
  }

  try {
    const identity = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${accessToken}` },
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
      return { actor: { email, role: row.role }, signedInEmail: email };
    }

    if (getOwnerEmails().has(email) && row?.is_active !== false) {
      return { actor: { email, role: "owner" }, signedInEmail: email };
    }

    return { actor: null, signedInEmail: email };
  } catch (error) {
    console.error("Staff authorization failed:", error);
    return { actor: null, signedInEmail: null };
  }
}

export async function getAdminActor(req: NextRequest, capability: AdminCapability): Promise<AdminActor | null> {
  const { actor } = await resolveAdminIdentity(req);
  if (!actor) return null;
  if (actor.role === "owner") return actor;
  if (!ROLE_CAPABILITIES[actor.role]?.includes(capability)) return null;
  return actor;
}

export async function getAdminSession(req: NextRequest): Promise<AdminActor | null> {
  const { actor } = await resolveAdminIdentity(req);
  return actor;
}

export async function getAdminSessionStatus(req: NextRequest) {
  return resolveAdminIdentity(req);
}
