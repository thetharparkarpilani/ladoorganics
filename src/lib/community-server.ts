import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { getCustomerIdentity, type CustomerIdentity } from "@/lib/customer-auth";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export async function requireCommunityMember(
  req: NextRequest
): Promise<{ identity: CustomerIdentity } | { error: NextResponse }> {
  const hasSecureSession = Boolean(req.cookies.get("lado_secure_session")?.value?.trim());
  if (!hasSecureSession) {
    return {
      error: NextResponse.json(
        { error: "Community access requires an active signed-in Lado account.", restricted: true },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  try {
    const identity = await getCustomerIdentity(req);
    if (!identity) {
      return {
        error: NextResponse.json(
          { error: "Your session has expired. Please sign in again.", restricted: true },
          { status: 401, headers: { "Cache-Control": "no-store" } }
        ),
      };
    }
    return { identity };
  } catch (error) {
    console.error("Community auth verification failed:", error);
    return {
      error: NextResponse.json(
        { error: "Unable to verify your community membership right now." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
}

export function isMissingCommunitySchemaError(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code || "")
      : "";
  const message = error instanceof Error ? error.message : String(error || "");
  return (
    code === "42P01" ||
    code === "42703" ||
    message.includes("community_posts") ||
    message.includes("customer_notifications") ||
    message.includes("discount_coupons") ||
    message.includes("DATABASE_URL is not configured") ||
    message.includes("SUPABASE_CA_CERT is not configured")
  );
}

/**
 * Deletes a community media object from Supabase Storage to protect Free Tier quota
 * whenever a post is rejected or removed by moderation.
 */
export async function deleteCommunityStorageObject(storagePath: string | null | undefined): Promise<boolean> {
  // Only files in the upload layout; this also rejects ".." segments.
  if (!storagePath || !/^posts\/[A-Za-z0-9-]+\/[A-Za-z0-9-]+\.webp$/.test(storagePath)) return false;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_COMMUNITY_BUCKET?.trim() || "community-media";

  if (!supabaseUrl || !serviceRoleKey) return false;

  try {
    // Callers clear or delete their own post first, so any remaining reference
    // means another post still uses this file.
    const stillUsed = await db.query("SELECT 1 FROM community_posts WHERE storage_path = $1 LIMIT 1", [storagePath]);
    if (stillUsed.rows.length) return false;

    const res = await fetch(
      `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${storagePath}`,
      {
        method: "DELETE",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );
    return res.ok;
  } catch (error) {
    console.error("Supabase Storage object cleanup failed:", storagePath, error);
    return false;
  }
}

export async function recordCustomerNotification(
  executor: Pick<PoolClient, "query"> | typeof db,
  input: {
    userId: string;
    kind: string;
    title: string;
    body: string;
    actionUrl?: string;
  }
): Promise<void> {
  try {
    await executor.query(
      `INSERT INTO customer_notifications (user_id, kind, title, body, action_url)
       VALUES ($1::uuid, $2, $3, $4, $5)`,
      [input.userId, input.kind, input.title, input.body, input.actionUrl || "/dashboard"]
    );
  } catch (error) {
    if (!isMissingCommunitySchemaError(error)) {
      console.error("Failed to record in-app customer notification:", error);
    }
  }
}
