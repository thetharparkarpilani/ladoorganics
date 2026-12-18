import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionStatus } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { actor, signedInEmail } = await getAdminSessionStatus(req);
  if (!actor) {
    const error = signedInEmail
      ? `Signed in as ${signedInEmail}, which is not active in staff access yet. Add this email under Staff Access or sign in with an approved staff Google account.`
      : "Sign in with an approved staff Google account.";
    return NextResponse.json({ error }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: true, actor }, { headers: { "Cache-Control": "no-store" } });
}
