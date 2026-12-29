/**
 * Shared local Ollama (gemma4:e4b) configuration, SSRF-safe loopback guard,
 * hardware-tuned generation options, and structured JSON schemas.
 * Zero runtime imports so both Next.js and Node --experimental-strip-types tests reuse it.
 */

export const LOCAL_GEMMA_DEFAULT_URL = "http://127.0.0.1:11434";
export const LOCAL_GEMMA_DEFAULT_MODEL = "gemma4:e4b";
export const LOCAL_GEMMA_WORKER_ID = "laptop-gemma-primary";
export const LOCAL_GEMMA_HEARTBEAT_STALE_MS = 35_000;

/**
 * Local Gemma is disabled by default until re-enabled on newer hardware via
 * ENABLE_LOCAL_GEMMA=true. Dormant backend/worker code stays intact for easy reactivation.
 */
export function isLocalGemmaEnabled(): boolean {
  return process.env.ENABLE_LOCAL_GEMMA === "true";
}

export type LocalGemmaMode =
  | "web_research"
  | "blog_post"
  | "social_pack"
  | "community_post"
  | "mixed_campaign"
  | "agent_draft";

export type LocalGemmaEngine = "cloud_gemini" | "local_gemma" | "hybrid";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/**
 * Strictly validates that an Ollama endpoint targets local loopback only.
 * Prevents SSRF and guarantees no traffic leaves the owner's laptop.
 */
export function resolveLoopbackOllamaUrl(rawUrl?: string): string {
  const candidate = (rawUrl || LOCAL_GEMMA_DEFAULT_URL).trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Invalid OLLAMA_BASE_URL. Must be http://127.0.0.1:11434 or http://localhost:11434.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("OLLAMA_BASE_URL must use http or https.");
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!LOOPBACK_HOSTS.has(hostname)) {
    throw new Error("Security block: OLLAMA_BASE_URL must point to loopback (127.0.0.1, localhost, or ::1).");
  }
  return parsed.origin;
}

/**
 * Hardware-safe CPU-only options for Intel i5-5200U / 11.9 GB RAM (no CUDA, Vulkan disabled).
 */
export function buildLocalGemmaOptions(mode: LocalGemmaMode): {
  num_thread: number;
  num_ctx: number;
  num_predict: number;
  temperature: number;
} {
  switch (mode) {
    case "blog_post":
    case "mixed_campaign":
      return { num_thread: 2, num_ctx: 4096, num_predict: 1800, temperature: 0.4 };
    case "social_pack":
      return { num_thread: 2, num_ctx: 3072, num_predict: 1100, temperature: 0.5 };
    case "community_post":
      return { num_thread: 2, num_ctx: 2048, num_predict: 600, temperature: 0.5 };
    case "agent_draft":
    case "web_research":
    default:
      return { num_thread: 2, num_ctx: 2048, num_predict: 700, temperature: 0.3 };
  }
}

export function buildLocalGemmaSchema(mode: LocalGemmaMode): Record<string, unknown> | undefined {
  if (mode === "blog_post") {
    return {
      type: "object",
      required: ["title", "slug", "excerpt", "seo_title", "seo_description", "content_md", "faq"],
      properties: {
        title: { type: "string" },
        slug: { type: "string" },
        excerpt: { type: "string" },
        seo_title: { type: "string" },
        seo_description: { type: "string" },
        content_md: { type: "string" },
        faq: {
          type: "array",
          items: {
            type: "object",
            required: ["q", "a"],
            properties: {
              q: { type: "string" },
              a: { type: "string" },
            },
          },
        },
      },
    };
  }
  if (mode === "social_pack") {
    return {
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            required: ["platform", "format", "title", "caption", "hashtags", "media_brief"],
            properties: {
              platform: { type: "string", enum: ["instagram", "facebook", "youtube_short", "whatsapp"] },
              format: { type: "string", enum: ["reel", "carousel", "post", "story", "status"] },
              title: { type: "string" },
              caption: { type: "string" },
              hashtags: { type: "string" },
              media_brief: { type: "string" },
            },
          },
        },
      },
    };
  }
  if (mode === "community_post") {
    return {
      type: "object",
      required: ["content"],
      properties: {
        content: { type: "string" },
      },
    };
  }
  if (mode === "agent_draft") {
    return {
      type: "object",
      required: ["summary", "analysis", "draft", "recommendations", "missing_information"],
      properties: {
        summary: { type: "string" },
        analysis: { type: "string" },
        draft: { type: "string" },
        recommendations: { type: "array", items: { type: "string" } },
        missing_information: { type: "array", items: { type: "string" } },
      },
    };
  }
  return undefined;
}

export function deriveWorkerDisplayStatus(worker: {
  status?: string | null;
  last_heartbeat_at?: string | Date | null;
} | null | undefined, nowMs = Date.now()): "online" | "busy" | "offline" {
  if (!worker || !worker.last_heartbeat_at) return "offline";
  const lastMs = worker.last_heartbeat_at instanceof Date
    ? worker.last_heartbeat_at.getTime()
    : Date.parse(String(worker.last_heartbeat_at));
  if (!Number.isFinite(lastMs) || nowMs - lastMs > LOCAL_GEMMA_HEARTBEAT_STALE_MS) {
    return "offline";
  }
  if (worker.status === "busy") return "busy";
  if (worker.status === "online") return "online";
  return "offline";
}

export function isLoopbackRequestHost(hostHeader: string | null | undefined): boolean {
  if (!hostHeader) return false;
  const normalized = hostHeader.trim().toLowerCase();
  const bare = normalized.startsWith("[")
    ? normalized.slice(1, normalized.indexOf("]"))
    : normalized.split(":")[0];
  return LOOPBACK_HOSTS.has(bare);
}

/**
 * Lightweight deterministic brand-safety check shared with the local worker.
 */
const MEDICAL_CLAIM_RE =
  /\b(?:cures?|treats?|reverses?|heals?|prevents?)\s+(?:diabetes|cancer|arthritis|asthma|bp|blood\s+pressure|heart\s+disease|heart\s+attack|thyroid|alzheimer'?s?)\b|\bguaranteed\s+(?:weight\s+loss|cure)\b|\b100%\s+medical\b/i;

export function checkLocalBrandSafety(text: string): string[] {
  const warnings: string[] = [];
  if (MEDICAL_CLAIM_RE.test(text)) {
    warnings.push("Contains an unverified medical/cure claim — edit before publishing.");
  }
  if (/\b(?:dhoop|dhup|vermicompost|khad)\b/i.test(text) && /\b(?:eat|edible|drink|consume|ingest)\b/i.test(text)) {
    warnings.push("Check non-food wording: Dhoop and Vermicompost must never be described as edible.");
  }
  return warnings;
}

export function stripExternalUrlsSimple(input: string): string {
  if (!input) return "";
  const cleaned = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  const urlRe =
    /\b(?:(?:https?|hxxps?|ftp):\/\/)[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+|\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|youtu\.be|goo\.gl|forms\.gle)\/[^\s<>"'`)\]]*|\b[a-z0-9-]{2,40}\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*(?:com|org|net|in|co|io|ai|app|shop|store|online|site|club|live|link|ly|me|xyz|info)\b|(?:^|(?<=[\s(\["']))(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|in|co|io|ai|app|dev|xyz|info|biz|me|tv|gov|edu|shop|store|online|site|club|live|link|ly|gg|uk|us|ca|au|de|fr|cc|to|vip|top|click|be|gl|gle)(?:\/[^\s<>"'`)\]]*)?(?=$|[\s.,!?;:)\]"'])/gi;
  return cleaned
    .replace(urlRe, "[External Link Removed]")
    .replace(/(?:\[External Link Removed\]\s*){2,}/g, "[External Link Removed] ")
    .trim();
}

export async function pingLocalOllama(
  baseUrl?: string,
  timeoutMs = 2_000,
): Promise<{ reachable: boolean; modelInstalled: boolean; models: string[]; error?: string }> {
  let origin: string;
  try {
    origin = resolveLoopbackOllamaUrl(baseUrl);
  } catch (err) {
    return {
      reachable: false,
      modelInstalled: false,
      models: [],
      error: err instanceof Error ? err.message : "Invalid Ollama URL",
    };
  }
  try {
    const res = await fetch(`${origin}/api/tags`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { reachable: false, modelInstalled: false, models: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json().catch(() => null)) as { models?: Array<{ name?: string }> } | null;
    const models = Array.isArray(data?.models)
      ? data.models.map((m) => String(m?.name || "")).filter(Boolean)
      : [];
    const modelInstalled = models.some((m) => m === LOCAL_GEMMA_DEFAULT_MODEL || m.startsWith(`${LOCAL_GEMMA_DEFAULT_MODEL}:`));
    return { reachable: true, modelInstalled, models };
  } catch (err) {
    return {
      reachable: false,
      modelInstalled: false,
      models: [],
      error: err instanceof Error ? err.message : "Connection refused",
    };
  }
}
