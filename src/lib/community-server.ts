import { NextRequest, NextResponse } from "next/server";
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
  const code = typeof error === "object" && error !== null && "code" in error
    ? String((error as { code?: string }).code || "")
    : "";
  const message = error instanceof Error ? error.message : String(error || "");
  return (
    code === "42P01" ||
    message.includes("community_posts") ||
    message.includes("DATABASE_URL is not configured") ||
    message.includes("SUPABASE_CA_CERT is not configured")
  );
}
