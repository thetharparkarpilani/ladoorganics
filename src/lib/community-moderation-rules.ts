export type ModerationDecision = {
  status: "approved" | "pending";
  flagged: boolean;
  source: "auto" | "rules" | "ai";
  moderationNote: string | null;
};

// Deterministic Layer 1: runs instantaneously with zero API calls (works even during Gemini 429 outages).
export const COMMUNITY_RULE_CHECKS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(?:fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*|motherfuck\w*|porn\w*|nude\w*|sex\s*chat|escort\w*|madarchod|bhenchod|chutiya|gandu|harami|randi)\b/i,
    reason: "Contains inappropriate or abusive language.",
  },
  {
    pattern:
      /\b(?:earn\s+(?:₹|rs\.?|inr)?\s*\d[\d,]*\s*(?:daily|per\s*day|weekly)|guaranteed\s+returns?|double\s+your\s+money|crypto\s*(?:trading|signal|airdrop)|casino|betting\s*app|teen\s*patti\s*cash|loan\s+without|send\s+(?:your\s+)?otp|kyc\s+update\s+urgent|telegram\s+channel)\b/i,
    reason: "Detected possible spam, financial scam, or phishing phrasing.",
  },
  {
    pattern:
      /\b(?:cures?|treats?|reverses?|heals?|prevents?)\s+(?:diabetes|cancer|arthritis|asthma|bp|blood\s+pressure|heart\s+disease|heart\s+attack|thyroid|kidney\s+failure|alzheimer'?s?)\b|\bstop\s+(?:taking\s+)?(?:your\s+)?(?:insulin|medicines?|tablets?|medication)\b/i,
    reason: "Contains unverified medical cure or medication advice.",
  },
  {
    pattern:
      /\b(?:whatsapp\s+(?:me|us|now)\s*(?:on|at)?|call\s+me\s+(?:on|at)|dm\s+(?:me\s+)?for\s+(?:price|order|bulk)|contact\s+my\s+number)\b/i,
    reason: "Contains off-platform contact solicitation.",
  },
  {
    pattern: /\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/,
    reason: "Contains a phone number (held to protect member privacy and prevent spam).",
  },
  {
    pattern: /(.)\1{10,}/,
    reason: "Contains repeated spam characters.",
  },
  {
    pattern: /\b(?:lado\s+refund\s+department|official\s+support\s+call|fake\s+ghee\s+scam|boy?cott\s+lado)\b/i,
    reason: "Flagged for steward verification.",
  },
];

export function evaluateDeterministicCommunityRules(
  content: string,
  linksStrippedCount: number
): ModerationDecision | null {
  if (linksStrippedCount >= 2) {
    return {
      status: "pending",
      flagged: true,
      source: "rules",
      moderationNote: "Held for owner approval: multiple external links were detected.",
    };
  }
  for (const rule of COMMUNITY_RULE_CHECKS) {
    if (rule.pattern.test(content)) {
      return {
        status: "pending",
        flagged: true,
        source: "rules",
        moderationNote: `Held for owner approval: ${rule.reason}`,
      };
    }
  }
  return null;
}
