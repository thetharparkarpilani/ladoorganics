import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { getLoyaltyTier, tierRank, type LoyaltyTierKey } from "@/lib/loyalty-tiers";

export interface ValidatedCoupon {
  couponId: string;
  code: string;
  title: string;
  rewardType: "percent" | "fixed_inr" | "free_sample";
  discountValue: number;
  discountInr: number;
  minOrderInr: number;
  minTier: LoyaltyTierKey;
  sampleItem: string | null;
}

export function normalizeCouponCode(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32)
    : "";
}

type Queryable = Pick<PoolClient, "query"> | typeof db;

export async function validateCouponForCheckout(
  executor: Queryable,
  rawCode: unknown,
  subtotalInr: number,
  userId: string | null
): Promise<{ valid: true; coupon: ValidatedCoupon } | { valid: false; reason: string }> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return { valid: false, reason: "Enter a coupon code." };
  }

  const res = await executor.query(
    `SELECT id, code, title, reward_type, discount_value, min_order_inr, min_tier,
            sample_item, assigned_user_id, max_uses, uses_count, is_active, expires_at
       FROM discount_coupons
      WHERE upper(code) = $1
      LIMIT 1`,
    [code]
  );

  const row = res.rows[0] as
    | {
        id: string;
        code: string;
        title: string;
        reward_type: "percent" | "fixed_inr" | "free_sample";
        discount_value: number;
        min_order_inr: number;
        min_tier: LoyaltyTierKey;
        sample_item: string | null;
        assigned_user_id: string | null;
        max_uses: number;
        uses_count: number;
        is_active: boolean;
        expires_at: string | null;
      }
    | undefined;

  if (!row || !row.is_active) {
    return { valid: false, reason: "This coupon code is not active." };
  }
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return { valid: false, reason: "This coupon code has expired." };
  }
  if (Number(row.uses_count) >= Number(row.max_uses)) {
    return { valid: false, reason: "This coupon has reached its redemption limit." };
  }
  if (row.assigned_user_id && (!userId || row.assigned_user_id !== userId)) {
    return { valid: false, reason: "This reward coupon belongs to another Lado member account." };
  }
  if (subtotalInr < Number(row.min_order_inr || 0)) {
    return {
      valid: false,
      reason: `Minimum order of ₹${Number(row.min_order_inr).toLocaleString("en-IN")} is required for ${row.code}.`,
    };
  }

  const minTier = row.min_tier || "bronze";
  if (tierRank(minTier) > 1) {
    if (!userId) {
      return {
        valid: false,
        reason: `Sign in to your Lado account to redeem ${row.code}.`,
      };
    }
    const ptsRes = await executor.query(
      "SELECT loyalty_points FROM users WHERE id = $1::uuid LIMIT 1",
      [userId]
    );
    const points = Number(ptsRes.rows[0]?.loyalty_points || 0);
    const customerTier = getLoyaltyTier(points).key;
    if (tierRank(customerTier) < tierRank(minTier)) {
      return {
        valid: false,
        reason: `${row.code} unlocks at ${minTier === "pilani_patron" ? "Pilani Patron (1,000+ pts)" : "Silver Steward (300+ pts)"} tier.`,
      };
    }
  }

  if (userId) {
    const usedRes = await executor.query(
      "SELECT 1 FROM coupon_redemptions WHERE coupon_id = $1::uuid AND user_id = $2::uuid LIMIT 1",
      [row.id, userId]
    );
    if (usedRes.rows.length > 0) {
      return { valid: false, reason: `You have already redeemed ${row.code} on a previous order.` };
    }
  }

  const value = Math.max(0, Number(row.discount_value || 0));
  let discountInr = 0;
  if (row.reward_type === "fixed_inr") {
    discountInr = value;
  } else {
    discountInr = Math.round((subtotalInr * value) / 100);
  }
  discountInr = Math.max(0, Math.min(subtotalInr - 1, discountInr));

  return {
    valid: true,
    coupon: {
      couponId: row.id,
      code: row.code,
      title: row.title,
      rewardType: row.reward_type,
      discountValue: value,
      discountInr,
      minOrderInr: Number(row.min_order_inr || 0),
      minTier,
      sampleItem: row.sample_item || null,
    },
  };
}
