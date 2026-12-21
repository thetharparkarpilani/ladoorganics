import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { getLoyaltyTier } from "@/lib/loyalty-tiers";

export const runtime = "nodejs";

/**
 * Guest-safe referral & loyalty summary check for homepage/public widgets.
 * Returns HTTP 200 { authenticated: false } when signed out to avoid 401 console noise.
 */
export async function GET(req: NextRequest) {
  try {
    const identity = await getCustomerIdentity(req);
    if (!identity) {
      return NextResponse.json(
        { authenticated: false },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const [codeResult, balanceResult, refResult] = await Promise.all([
      db.query(
        "SELECT referral_code FROM users WHERE id = $1::uuid LIMIT 1",
        [identity.databaseUserId]
      ),
      db.query(
        "SELECT COALESCE(SUM(points), 0)::int AS balance FROM loyalty_ledgers WHERE user_id = $1::uuid",
        [identity.databaseUserId]
      ),
      db.query(
        "SELECT id FROM referrals WHERE referrer_user_id = $1::uuid",
        [identity.databaseUserId]
      ),
    ]);

    const referralCode = String(codeResult.rows[0]?.referral_code || "");
    const balance = Number(balanceResult.rows[0]?.balance || 0);

    return NextResponse.json(
      {
        authenticated: true,
        referralCode,
        balance,
        tier: getLoyaltyTier(balance),
        referralCount: refResult.rows.length,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
