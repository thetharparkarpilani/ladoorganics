import { createHash } from "crypto";

export const REFERRAL_REWARD_POINTS = 100;
export const REFERRAL_CODE_REGEX = /^[A-Z0-9-]{4,24}$/;

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  return REFERRAL_CODE_REGEX.test(cleaned) ? cleaned : "";
}

export function deriveFallbackReferralCode(databaseUserId: string, fullName?: string): string {
  const prefixRaw = (fullName || "LADO")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
  const prefix = prefixRaw.length >= 2 ? prefixRaw : "LADO";
  const digest = createHash("sha256")
    .update(`lado-ref:${databaseUserId}`)
    .digest("hex")
    .toUpperCase()
    .slice(0, 5);
  return `${prefix}-${digest}`;
}

export function maskEmailForReferrer(email: string | null | undefined): string {
  if (!email) return "Friend";
  const parts = email.split("@");
  if (parts.length !== 2) return "Friend";
  const local = parts[0] || "";
  const domain = parts[1] || "";
  const visible = local.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, Math.min(5, local.length - 2)))}@${domain}`;
}
