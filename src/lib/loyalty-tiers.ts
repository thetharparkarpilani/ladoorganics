export type LoyaltyTierKey = "bronze" | "silver" | "pilani_patron";

export interface LoyaltyTierInfo {
  key: LoyaltyTierKey;
  label: string;
  minPoints: number;
  nextTierLabel: string | null;
  pointsToNext: number;
  defaultCouponCode: string;
  perks: string[];
}

export function getLoyaltyTier(points: number): LoyaltyTierInfo {
  const safePoints = Math.max(0, Math.floor(Number(points) || 0));

  if (safePoints >= 1000) {
    return {
      key: "pilani_patron",
      label: "Pilani Patron",
      minPoints: 1000,
      nextTierLabel: null,
      pointsToNext: 0,
      defaultCouponCode: "PILANIPATRON",
      perks: [
        "12% Patron benefit + complementary Dhoop trial on eligible orders",
        "Priority A2 Bilona Ghee fresh-batch reservations",
        "Priority Bhunga farm stay date requests",
      ],
    };
  }

  if (safePoints >= 300) {
    return {
      key: "silver",
      label: "Silver Steward",
      minPoints: 300,
      nextTierLabel: "Pilani Patron",
      pointsToNext: 1000 - safePoints,
      defaultCouponCode: "SILVER10",
      perks: [
        "10% Steward benefit on orders ₹2,000+",
        "Early announcements on seasonal produce & kesar enquiries",
      ],
    };
  }

  return {
    key: "bronze",
    label: "Bronze Member",
    minPoints: 0,
    nextTierLabel: "Silver Steward",
    pointsToNext: 300 - safePoints,
    defaultCouponCode: "BRONZE5",
    perks: [
      "5% Welcome Harvest coupon on orders ₹1,000+",
      "100 Lado Points per confirmed friend referral",
    ],
  };
}

export function tierRank(tier: LoyaltyTierKey): number {
  if (tier === "pilani_patron") return 3;
  if (tier === "silver") return 2;
  return 1;
}
