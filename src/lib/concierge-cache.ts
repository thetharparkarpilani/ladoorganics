/**
 * Web Lado AI Self-Training Q&A Cache — inspired by OmniRoute (omni-cache)
 * and gemini-embeddings-rag. Uses PostgreSQL pg_trgm + canonical normalization
 * (zero external vector DB cost) to answer repeated & paraphrased customer
 * questions at 0 Gemini tokens.
 *
 * Strict safety rules:
 * - NEVER caches private/PII queries (orders, phone, address, refund status, OTP).
 * - NEVER caches volatile live queries (current stock right now, pincode ETA).
 * - NEVER caches fallback apologies, unverified medical cures, or responses with PII.
 */

import { createHash } from "node:crypto";

export type CacheAnswerClass = "evergreen" | "policy" | "price_adjacent";
export type CacheLocale = "en" | "hi" | "ma";

const PRIVATE_OR_VOLATILE_RE =
  /\b(my\s+order|order\s+status|order\s+id|tracking|track\s+my|refund\s+status|cancel\s+my|otp|password|login|my\s+account|my\s+address|my\s+phone|my\s+email|stock\s+right\s+now|available\s+today|pincode|pin\s+code|delivery\s+to\s+\d{6}|today'?s\s+discount|coupon\s+code\s+for\s+me)\b|मेरा\s+ऑर्डर|ऑर्डर\s+स्टेटस|रिफंड|मेरा\s+खाता|पिनकोड|ओटीपी/i;

const FALLBACK_OR_UNSAFE_REPLY_RE =
  /\b(couldn'?t complete that answer|temporarily unavailable|please try again later|i don'?t want to guess|api\s+error|rate\s+limit|cures?\s+(?:diabetes|cancer|arthritis|heart\s+disease)|treats?\s+(?:diabetes|cancer))\b|माफ़\s+कीजिए,\s+अभी\s+जवाब\s+तैयार\s+नहीं/i;

const PII_IN_TEXT_RE =
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b|\b(?:\+?91[\s-]?)?[6-9]\d{9}\b|\bLO-\d{4,}\b/;

// Lightweight canonical synonyms matching English, Hindi, Hinglish & Marwari.
const CANONICAL_MAP: Record<string, string> = {
  ghi: "ghee", ghii: "ghee", gheee: "ghee", घी: "ghee", घीया: "ghee",
  dhoopbatti: "dhoop", incense: "dhoop", धूप: "dhoop", धूपबत्ती: "dhoop",
  khaad: "khad", compost: "khad", vermicompost: "khad", kechua: "khad", खाद: "khad", केंचुआ: "khad",
  gai: "cow", gaay: "cow", cattle: "cow", गाय: "cow", गायें: "cow",
  price: "price", cost: "price", rate: "price", bhav: "price", daam: "price", कीमत: "price", दाम: "price", भाव: "price",
  delivery: "shipping", ship: "shipping", dispatch: "shipping", courier: "shipping", डिलीवरी: "shipping",
  refund: "return", returns: "return", exchange: "return",
  stay: "bhunga", booking: "bhunga", भुंगा: "bhunga", ठहराव: "bhunga",
  bulk: "corporate", wholesale: "corporate", b2b: "corporate", hamper: "corporate", gifting: "corporate",
};

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "can", "you", "your", "me", "my", "we", "tell",
  "about", "what", "how", "why", "when", "where", "please", "do", "does", "for",
  "in", "of", "to", "on", "with", "and", "or", "kya", "hai", "hain", "kaise",
  "batao", "bataye", "mujhe", "ka", "ki", "ke", "ko", "se", "aur",
]);

const TOPIC_KEYWORDS = [
  "ghee", "bilona", "tharparkar", "dhoop", "khad", "bhunga", "cow", "shipping",
  "payment", "return", "corporate", "trace", "batch", "storage", "price", "pilani", "biogas",
];

export function normalizeQuestionForCache(raw: string): string {
  return String(raw || "")
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok))
    .map((tok) => CANONICAL_MAP[tok] || tok)
    .slice(0, 32)
    .join(" ");
}

export function hashNormalizedQuestion(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

export function extractTopicKeys(normalized: string): string[] {
  const tokens = new Set(normalized.split(/\s+/).filter(Boolean));
  return TOPIC_KEYWORDS.filter((topic) => tokens.has(topic));
}

export function isCacheBypassQuery(rawQuestion: string): boolean {
  const q = String(rawQuestion || "").trim();
  if (q.length < 4 || q.length > 500) return true;
  if (PRIVATE_OR_VOLATILE_RE.test(q)) return true;
  if (PII_IN_TEXT_RE.test(q)) return true;
  return false;
}

export function classifyCacheAnswer(rawQuestion: string, answerText: string): CacheAnswerClass {
  const combined = `${rawQuestion} ${answerText}`.toLowerCase();
  if (/\b(price|cost|inr|₹|rs\.?|pack\s+size|available|in\s+stock|discount|offer|bhav|daam)\b|कीमत|दाम|भाव/.test(combined)) {
    return "price_adjacent";
  }
  if (/\b(shipping|delivery|return|refund|cancel|policy|payment|upi|cod|corporate|gst|wholesale)\b|डिलीवरी|भुगतान|नीति/.test(combined)) {
    return "policy";
  }
  return "evergreen";
}

export function ttlHoursForAnswerClass(cls: CacheAnswerClass): number {
  switch (cls) {
    case "price_adjacent":
      return 6;
    case "policy":
      return 24 * 7;
    case "evergreen":
    default:
      return 24 * 30;
  }
}

export function canCacheGeneratedAnswer(rawQuestion: string, answerText: string): {
  allowed: boolean;
  reason?: string;
} {
  if (isCacheBypassQuery(rawQuestion)) return { allowed: false, reason: "private_or_volatile_query" };
  const answer = String(answerText || "").trim();
  if (answer.length < 24 || answer.length > 3500) return { allowed: false, reason: "length_out_of_bounds" };
  if (FALLBACK_OR_UNSAFE_REPLY_RE.test(answer)) return { allowed: false, reason: "fallback_or_unsafe_claim" };
  if (PII_IN_TEXT_RE.test(answer)) return { allowed: false, reason: "pii_detected_in_answer" };
  const norm = normalizeQuestionForCache(rawQuestion);
  if (norm.length < 4) return { allowed: false, reason: "normalized_query_too_short" };
  return { allowed: true };
}

export interface CachedQaMatch {
  id: string;
  answerText: string;
  actions: Array<{ label: string; href: string }>;
  similarity: number;
  answerClass: CacheAnswerClass;
  hitCount: number;
  verifiedByOwner: boolean;
}

type QueryExecutor = (
  sql: string,
  params?: Array<string | number | boolean | Date | null>
) => Promise<{ rows: Array<Record<string, unknown>> }>;

/**
 * Tier 1 lookup: exact normalized hash first, then pg_trgm similarity >= 0.68
 * gated by overlapping canonical topic keys so unrelated questions never collide.
 */
export async function lookupLearnedQaCache(
  queryFn: QueryExecutor,
  params: { rawQuestion: string; locale: CacheLocale }
): Promise<CachedQaMatch | null> {
  if (isCacheBypassQuery(params.rawQuestion)) return null;
  const normalized = normalizeQuestionForCache(params.rawQuestion);
  if (normalized.length < 4) return null;
  const qHash = hashNormalizedQuestion(normalized);
  const topics = extractTopicKeys(normalized);

  try {
    const res = await queryFn(
      `SELECT id::text,
              answer_text,
              actions_json,
              answer_class,
              hit_count,
              verified_by_owner,
              topic_keys,
              CASE WHEN question_hash = $2 THEN 1.0 ELSE similarity(normalized_question, $3) END AS sim
         FROM public.ai_qa_cache
        WHERE locale = $1
          AND is_active = TRUE
          AND expires_at > NOW()
          AND confidence_score >= 0.55
          AND (
            question_hash = $2
            OR (
              similarity(normalized_question, $3) >= 0.68
              AND (jsonb_array_length($4::jsonb) = 0 OR topic_keys && ARRAY(SELECT jsonb_array_elements_text($4::jsonb)))
            )
          )
        ORDER BY (question_hash = $2) DESC, verified_by_owner DESC, sim DESC, hit_count DESC
        LIMIT 1`,
      [params.locale, qHash, normalized, JSON.stringify(topics)]
    );
    const row = res.rows[0];
    if (!row) return null;
    const match: CachedQaMatch = {
      id: String(row.id),
      answerText: String(row.answer_text),
      actions: Array.isArray(row.actions_json)
        ? (row.actions_json as Array<{ label: string; href: string }>).slice(0, 4)
        : [],
      similarity: Number(row.sim || 0),
      answerClass: (String(row.answer_class || "evergreen") as CacheAnswerClass),
      hitCount: Number(row.hit_count || 0),
      verifiedByOwner: Boolean(row.verified_by_owner),
    };
    // Best-effort hit tracking (never blocks customer reply).
    void queryFn(
      `UPDATE public.ai_qa_cache
          SET hit_count = hit_count + 1,
              last_hit_at = NOW(),
              updated_at = NOW()
        WHERE id = $1::uuid`,
      [match.id]
    ).catch(() => undefined);
    return match;
  } catch {
    return null;
  }
}

/**
 * Self-trains the cache safely after a verified Gemini reply.
 */
export async function storeLearnedQaAnswer(
  queryFn: QueryExecutor,
  params: {
    rawQuestion: string;
    answerText: string;
    actions?: Array<{ label: string; href: string }>;
    locale: CacheLocale;
    sourceProvider?: "gemini" | "owner_verified";
    tokensSavedEst?: number;
  }
): Promise<{ stored: boolean; id?: string; reason?: string }> {
  const gate = canCacheGeneratedAnswer(params.rawQuestion, params.answerText);
  if (!gate.allowed) return { stored: false, reason: gate.reason };

  const normalized = normalizeQuestionForCache(params.rawQuestion);
  const qHash = hashNormalizedQuestion(normalized);
  const topics = extractTopicKeys(normalized);
  const answerClass = classifyCacheAnswer(params.rawQuestion, params.answerText);
  const ttlHours = ttlHoursForAnswerClass(answerClass);
  const provider = params.sourceProvider || "gemini";

  try {
    const res = await queryFn(
      `INSERT INTO public.ai_qa_cache(
         locale, question_hash, normalized_question, raw_question, answer_text,
         actions_json, topic_keys, answer_class, source_provider, confidence_score,
         verified_by_owner, is_active, expires_at
       )
       VALUES(
         $1, $2, $3, $4, $5,
         $6::jsonb, ARRAY(SELECT jsonb_array_elements_text($7::jsonb)), $8, $9, $10,
         $11, TRUE, NOW() + ($12::text || ' hours')::interval
       )
       ON CONFLICT (locale, question_hash) DO UPDATE
         SET answer_text = CASE WHEN ai_qa_cache.verified_by_owner THEN ai_qa_cache.answer_text ELSE EXCLUDED.answer_text END,
             actions_json = CASE WHEN ai_qa_cache.verified_by_owner THEN ai_qa_cache.actions_json ELSE EXCLUDED.actions_json END,
             expires_at = EXCLUDED.expires_at,
             is_active = CASE WHEN ai_qa_cache.negative_feedback > ai_qa_cache.positive_feedback THEN FALSE ELSE TRUE END,
             updated_at = NOW()
       RETURNING id::text`,
      [
        params.locale,
        qHash,
        normalized,
        params.rawQuestion.trim().slice(0, 1000),
        params.answerText.trim().slice(0, 4000),
        JSON.stringify((params.actions || []).slice(0, 4)),
        JSON.stringify(topics),
        answerClass,
        provider,
        provider === "owner_verified" ? 0.98 : 0.72,
        provider === "owner_verified",
        String(ttlHours),
      ]
    );
    return { stored: true, id: res.rows[0]?.id ? String(res.rows[0].id) : undefined };
  } catch {
    return { stored: false, reason: "db_write_failed" };
  }
}

/**
 * Marks stale cached entries inactive when owner edits prices, site_content, or ai_knowledge.
 */
export async function invalidateQaCacheByClass(
  queryFn: QueryExecutor,
  classes: CacheAnswerClass[]
): Promise<number> {
  if (!classes.length) return 0;
  try {
    const res = await queryFn(
      `UPDATE public.ai_qa_cache
          SET is_active = FALSE, updated_at = NOW()
        WHERE answer_class = ANY(ARRAY(SELECT jsonb_array_elements_text($1::jsonb)))
          AND verified_by_owner = FALSE
          AND is_active = TRUE
        RETURNING id`,
      [JSON.stringify(classes)]
    );
    return res.rows.length;
  } catch {
    return 0;
  }
}
