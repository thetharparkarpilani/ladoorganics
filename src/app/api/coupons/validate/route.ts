import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { validateCouponForCheckout } from "@/lib/coupons";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "coupon_validate", 20, 600);
  if (rateLimited) return rateLimited;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ valid: false, error: "Coupons unavailable offline." }, { status: 503 });
  }

  let body: { code?: unknown; subtotalInr?: unknown; email?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ valid: false, error: "Invalid request." }, { status: 400 });
  }

  const subtotalInr = Math.max(0, Math.round(Number(body.subtotalInr) || 0));
  if (subtotalInr <= 0 || subtotalInr > 500000) {
    return NextResponse.json({ valid: false, error: "Invalid cart subtotal." }, { status: 400 });
  }

  try {
    const identity = await getCustomerIdentity(req).catch(() => null);
    const outcome = await validateCouponForCheckout(
      db,
      body.code,
      subtotalInr,
      identity?.databaseUserId || null,
      // Apply the same per-email reuse check that checkout enforces, so the cart preview matches the final result.
      { customerEmail: identity?.email || (typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : null) }
    );
    if (!outcome.valid) {
      return NextResponse.json(
        { valid: false, error: outcome.reason },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { valid: true, coupon: outcome.coupon },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Coupon validation error:", error);
    return NextResponse.json({ valid: false, error: "Unable to verify coupon right now." }, { status: 503 });
  }
}
