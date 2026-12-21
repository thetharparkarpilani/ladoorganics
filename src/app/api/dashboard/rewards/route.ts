import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import {
  deriveFallbackReferralCode,
  maskEmailForReferrer,
  REFERRAL_REWARD_POINTS,
} from "@/lib/referrals";
import { getLoyaltyTier, tierRank, type LoyaltyTierKey } from "@/lib/loyalty-tiers";

export const runtime = "nodejs";

type ReferralRow = {
  id: string;
  referral_code: string;
  referred_email: string | null;
  status: string;
  points_awarded: number;
  created_at: string;
};

async function ensureUserReferralCode(userId: string, fullName: string): Promise<string> {
  const fallback = deriveFallbackReferralCode(userId, fullName);
  try {
    const existing = await db.query(
      "SELECT referral_code FROM users WHERE id = $1 LIMIT 1",
      [userId]
    );
    const current = existing.rows[0]?.referral_code;
    if (typeof current === "string" && current.trim()) {
      return current.trim().toUpperCase();
    }
    const updated = await db.query(
      `UPDATE users
          SET referral_code = $2
        WHERE id = $1 AND referral_code IS NULL
      RETURNING referral_code`,
      [userId, fallback]
    );
    return String(updated.rows[0]?.referral_code || fallback);
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json({ error: "Please sign in to view your rewards." }, { status: 401 });
    }

    const [balanceResult, historyResult, referralCode, referrals] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(points), 0) AS balance
         FROM loyalty_ledgers
         WHERE user_id = $1`,
        [customer.databaseUserId]
      ),
      db.query(
        `SELECT id, points, transaction_type, description, created_at
         FROM loyalty_ledgers
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [customer.databaseUserId]
      ),
      ensureUserReferralCode(customer.databaseUserId, customer.fullName),
      db
        .query(
          `SELECT id, referral_code, referred_email, status, points_awarded, created_at
             FROM referrals
            WHERE referrer_user_id = $1
            ORDER BY created_at DESC
            LIMIT 50`,
          [customer.databaseUserId]
        )
        .then((res) =>
          (res.rows as ReferralRow[]).map((row) => ({
            id: row.id,
            referralCode: row.referral_code,
            referredLabel: maskEmailForReferrer(row.referred_email),
            status: row.status,
            pointsAwarded: Number(row.points_awarded || 0),
            createdAt: row.created_at,
          }))
        )
        .catch(() => []),
    ]);

    const balance = Number(balanceResult.rows[0]?.balance || 0);
    const tier = getLoyaltyTier(balance);

    let coupons: Array<{
      code: string;
      title: string;
      rewardType: string;
      discountValue: number;
      minOrderInr: number;
      minTier: string;
      sampleItem: string | null;
      unlocked: boolean;
    }> = [];
    try {
      const couponRes = await db.query(
        `SELECT code, title, reward_type, discount_value, min_order_inr, min_tier, sample_item
           FROM discount_coupons
          WHERE is_active = TRUE
            AND (expires_at IS NULL OR expires_at > NOW())
            AND (assigned_user_id IS NULL OR assigned_user_id = $1::uuid)
            AND uses_count < max_uses
          ORDER BY min_order_inr ASC
          LIMIT 20`,
        [customer.databaseUserId]
      );
      coupons = couponRes.rows.map((c) => {
        const minTier = String(c.min_tier || "bronze") as LoyaltyTierKey;
        return {
          code: String(c.code),
          title: String(c.title),
          rewardType: String(c.reward_type),
          discountValue: Number(c.discount_value || 0),
          minOrderInr: Number(c.min_order_inr || 0),
          minTier,
          sampleItem: c.sample_item ? String(c.sample_item) : null,
          unlocked: tierRank(tier.key) >= tierRank(minTier),
        };
      });
    } catch {
      coupons = [];
    }

    return NextResponse.json(
      {
        balance,
        tier,
        coupons,
        entries: historyResult.rows,
        referralCode,
        pointsPerReferral: REFERRAL_REWARD_POINTS,
        referrals,
      },
      {
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      }
    );
  } catch (err) {
    console.error("Customer rewards history failed:", err);
    return NextResponse.json(
      { error: "Your rewards are temporarily unavailable. Please try again later." },
      { status: 500 }
    );
  }
}
