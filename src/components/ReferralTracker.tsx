"use client";

import { useEffect } from "react";

export const REFERRAL_STORAGE_KEY = "lado_referral_code";
const REFERRAL_CODE_PATTERN = /^[A-Z0-9-]{4,24}$/;

export function cleanReferralCode(raw: string | null | undefined): string {
  if (!raw) return "";
  const normalized = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  return REFERRAL_CODE_PATTERN.test(normalized) ? normalized : "";
}

export function getSavedReferralCode(): string {
  if (typeof window === "undefined") return "";
  try {
    return cleanReferralCode(window.localStorage.getItem(REFERRAL_STORAGE_KEY));
  } catch {
    return "";
  }
}

export function saveReferralCode(code: string): string {
  const cleaned = cleanReferralCode(code);
  if (typeof window === "undefined") return cleaned;
  try {
    if (cleaned) {
      window.localStorage.setItem(REFERRAL_STORAGE_KEY, cleaned);
    } else {
      window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent("lado:referral-updated", { detail: cleaned }));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
  return cleaned;
}

export function clearSavedReferralCode() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent("lado:referral-updated", { detail: "" }));
  } catch {
    // Ignore storage errors
  }
}

export default function ReferralTracker() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref") || params.get("referral");
      if (ref) {
        const cleaned = cleanReferralCode(ref);
        if (cleaned) {
          saveReferralCode(cleaned);
        }
      }
    } catch {
      // Ignore invalid URL query parsing
    }
  }, []);

  return null;
}
