import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const FAST_GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const PRIMARY_TIMEOUT_MS = 16_000;
const FALLBACK_TIMEOUT_MS = 20_000;

export type GeminiChatTurn = {
  role: "user" | "assistant";
  content: string;
};

let cachedClient: { key: string; client: GoogleGenAI } | null = null;

export function getGeminiApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || "";
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

function getClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  if (cachedClient && cachedClient.key === apiKey) {
    return cachedClient.client;
  }
  const client = new GoogleGenAI({ apiKey });
  cachedClient = { key: apiKey, client };
  return client;
}

export function getGeminiProviderStatus(error: unknown): number {
  if (typeof error !== "object" || error === null) return 0;
  const statusCode = "statusCode" in error
    ? Number((error as { statusCode?: unknown }).statusCode)
    : 0;
  const status = "status" in error
    ? Number((error as { status?: unknown }).status)
    : 0;
  return statusCode || status || 0;
}

export function getGeminiRetryAfterSeconds(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("headers" in error)) return undefined;
  const headers = (error as { headers?: Headers | Record<string, unknown> }).headers;
  if (!headers) return undefined;
  const raw = typeof (headers as Headers).get === "function"
    ? (headers as Headers).get("retry-after")
    : (headers as Record<string, unknown>)["retry-after"] ?? (headers as Record<string, unknown>)["Retry-After"];
  if (raw === undefined || raw === null) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  const retryAt = Date.parse(String(raw));
  if (Number.isFinite(retryAt) && retryAt > Date.now()) return Math.ceil((retryAt - Date.now()) / 1_000);
  return undefined;
}

function getRetryAfterDelayMs(error: unknown): number {
  const seconds = getGeminiRetryAfterSeconds(error);
  return seconds ? Math.min(seconds * 1_000, 30_000) : 0;
}

function buildGenerationConfig(model: string, maxOutputTokens: number) {
  const base = { max_output_tokens: Math.max(64, maxOutputTokens) };
  return model.startsWith("gemini-4")
    ? { ...base, thinking_level: "low" as const }
    : base;
}

async function runInteractionWithFallback(
  params: {
    systemInstruction?: string;
    input: Parameters<GoogleGenAI["interactions"]["create"]>[0]["input"];
    responseFormat?: Parameters<GoogleGenAI["interactions"]["create"]>[0]["response_format"];
    maxOutputTokens: number;
    timeoutMs?: number;
    singleAttempt?: boolean;
  },
): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  const primaryModel = getGeminiModel();
  // timeoutMs is the total provider budget shared by primary and fallback.
  // Short probes previously gave each model only 3.5 seconds, causing avoidable client timeouts.
  const probeTimeoutMs = params.timeoutMs ? Math.max(2_500, Math.floor(params.singleAttempt ? params.timeoutMs : params.timeoutMs / 2)) : undefined;
  const candidates = params.singleAttempt || primaryModel === FAST_GEMINI_FALLBACK_MODEL
    ? [{ model: primaryModel, timeoutMs: probeTimeoutMs ?? PRIMARY_TIMEOUT_MS }]
    : [
        { model: primaryModel, timeoutMs: probeTimeoutMs ?? PRIMARY_TIMEOUT_MS },
        { model: FAST_GEMINI_FALLBACK_MODEL, timeoutMs: probeTimeoutMs ?? FALLBACK_TIMEOUT_MS },
      ];

  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      const startedAt = Date.now();
      const request = (timeoutMs: number) => client.interactions.create(
        {
          model: candidate.model,
          system_instruction: params.systemInstruction,
          input: params.input,
          store: false,
          ...(params.responseFormat ? { response_format: params.responseFormat } : {}),
          generation_config: buildGenerationConfig(candidate.model, params.maxOutputTokens),
          stream: false,
        },
        {
          // Interactions.create uses GoogleGenAIRequestOptions (not HttpOptions).
          // In @google/genai 3.11.1 these are the documented option names.
          timeout_ms: timeoutMs,
          retries: { strategy: "none" },
        },
      );
      let interaction;
      try {
        interaction = await request(candidate.timeoutMs);
      } catch (firstError) {
        lastError = firstError;
        const status = getGeminiProviderStatus(firstError);
        const remainingMs = candidate.timeoutMs - (Date.now() - startedAt);
        const delayMs = getRetryAfterDelayMs(firstError);
        if (!params.singleAttempt && (status === 429 || status === 503) && delayMs > 0 && delayMs + 2_500 < remainingMs) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          interaction = await request(Math.max(2_500, remainingMs - delayMs));
        } else {
          throw firstError;
        }
      }
      if (interaction.status && interaction.status !== "completed") {
        const status = interaction.status;
        const detail = "error" in interaction && interaction.error
          ? JSON.stringify(interaction.error).slice(0, 500)
          : "";
        lastError = new Error(
          `Gemini interaction ended with status "${status}" without a completed response.${detail ? ` ${detail}` : ""}`,
        );
        console.warn(`Gemini interaction (${candidate.model}) returned non-completed status:`, status, detail);
        continue;
      }
      const text = typeof interaction.output_text === "string" ? interaction.output_text.trim() : "";
      if (text) return text;
      lastError = new Error(`Gemini interaction (${candidate.model}) completed without output_text.`);
    } catch (error) {
      lastError = error;
      console.warn(`Gemini interaction (${candidate.model}) fell back:`, error instanceof Error ? error.message : error);
    }
  }

  if (lastError) {
    throw lastError;
  }
  return null;
}

async function runGenerateContentFallback(params: {
  systemInstruction?: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  timeoutMs: number;
}): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  const primaryModel = getGeminiModel();
  const candidates = primaryModel === FAST_GEMINI_FALLBACK_MODEL
    ? [primaryModel]
    : [primaryModel, FAST_GEMINI_FALLBACK_MODEL];
  const candidateTimeoutMs = Math.max(2_500, Math.floor(params.timeoutMs / candidates.length));
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          maxOutputTokens: Math.max(64, params.maxOutputTokens),
          responseMimeType: "application/json",
          responseJsonSchema: params.schema,
          httpOptions: {
            timeout: candidateTimeoutMs,
            retryOptions: { attempts: 1 },
          },
        },
      });
      const text = typeof response.text === "string" ? response.text.trim() : "";
      if (text) return text;
      console.warn(`Gemini generateContent fallback (${model}) completed without text.`);
    } catch (error) {
      lastError = error;
      console.warn(
        `Gemini generateContent fallback (${model}) failed:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  if (lastError) throw lastError;
  return null;
}

export async function generateGeminiReply(params: {
  systemInstruction: string;
  history: GeminiChatTurn[];
  message: string;
  maxOutputTokens?: number;
  singleAttempt?: boolean;
}): Promise<string | null> {
  const input = [
    ...params.history.map((turn) =>
      turn.role === "assistant"
        ? { type: "model_output" as const, content: [{ type: "text" as const, text: turn.content }] }
        : { type: "user_input" as const, content: [{ type: "text" as const, text: turn.content }] }
    ),
    { type: "user_input" as const, content: [{ type: "text" as const, text: params.message }] },
  ];

  return runInteractionWithFallback({
    systemInstruction: params.systemInstruction,
    input,
    maxOutputTokens: params.maxOutputTokens ?? 4096,
    singleAttempt: params.singleAttempt,
  });
}

export async function generateGeminiStructured<T>(params: {
  systemInstruction?: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxOutputTokens?: number;
  timeoutMs?: number;
  singleAttempt?: boolean;
}): Promise<T | null> {
  const totalBudgetMs = params.timeoutMs ?? 90_000;
  const interactionBudgetMs = params.singleAttempt ? totalBudgetMs : Math.floor(totalBudgetMs * 0.75);
  const contentFallbackBudgetMs = totalBudgetMs - interactionBudgetMs;
  let raw: string | null;

  try {
    raw = await runInteractionWithFallback({
      systemInstruction: params.systemInstruction,
      input: params.prompt,
      responseFormat: {
        type: "text",
        mime_type: "application/json",
        schema: params.schema,
      },
      maxOutputTokens: params.maxOutputTokens ?? 4096,
      timeoutMs: interactionBudgetMs,
      singleAttempt: params.singleAttempt,
    });
  } catch (error) {
    if (params.singleAttempt) throw error;
    const status = getGeminiProviderStatus(error);
    if (status !== 429 && status !== 503) throw error;

    console.warn(
      "Gemini Interactions API exhausted its model fallback; trying the supported generateContent transport.",
      { status, retryAfterSeconds: getGeminiRetryAfterSeconds(error) },
    );
    raw = await runGenerateContentFallback({
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      schema: params.schema,
      maxOutputTokens: params.maxOutputTokens ?? 4096,
      timeoutMs: contentFallbackBudgetMs,
    });
    if (!raw) throw error;
  }

  if (!raw) return null;
  return JSON.parse(raw) as T;
}
