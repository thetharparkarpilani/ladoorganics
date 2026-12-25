import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionStatus } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_session_read", 60, 300);
  if (limited) return limited;
  const { actor, signedInEmail } = await getAdminSessionStatus(req);
  if (!actor) {
    const error = signedInEmail
      ? `Signed in as ${signedInEmail}, which is not active in staff access yet. Add this email under Staff Access or sign in with an approved staff Google account.`
      : "Sign in with an approved staff Google account.";
    return NextResponse.json({ error }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: true, actor }, { headers: { "Cache-Control": "no-store" } });
}
