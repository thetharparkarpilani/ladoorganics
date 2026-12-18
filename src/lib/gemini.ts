import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;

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
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: GEMINI_REQUEST_TIMEOUT_MS },
  });
  cachedClient = { key: apiKey, client };
  return client;
}

export async function generateGeminiReply(params: {
  systemInstruction: string;
  history: GeminiChatTurn[];
  message: string;
  maxOutputTokens?: number;
}): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  const input = [
    ...params.history.map((turn) =>
      turn.role === "assistant"
        ? { type: "model_output" as const, content: [{ type: "text" as const, text: turn.content }] }
        : { type: "user_input" as const, content: [{ type: "text" as const, text: turn.content }] }
    ),
    { type: "user_input" as const, content: [{ type: "text" as const, text: params.message }] },
  ];

  const interaction = await client.interactions.create({
    model: getGeminiModel(),
    system_instruction: params.systemInstruction,
    input,
    store: false,
    generation_config: {
      thinking_level: "minimal",
      max_output_tokens: Math.max(2048, params.maxOutputTokens ?? 4096),
    },
  });

  if (interaction.status && interaction.status !== "completed") {
    return null;
  }

  const text = typeof interaction.output_text === "string" ? interaction.output_text.trim() : "";
  return text || null;
}

export async function generateGeminiStructured<T>(params: {
  systemInstruction?: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxOutputTokens?: number;
}): Promise<T | null> {
  const client = getClient();
  if (!client) return null;

  const interaction = await client.interactions.create({
    model: getGeminiModel(),
    system_instruction: params.systemInstruction,
    input: params.prompt,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: params.schema,
    },
    generation_config: {
      thinking_level: "minimal",
      max_output_tokens: Math.max(2048, params.maxOutputTokens ?? 4096),
    },
  });

  if (interaction.status && interaction.status !== "completed") {
    return null;
  }

  const raw = typeof interaction.output_text === "string" ? interaction.output_text.trim() : "";
  if (!raw) return null;
  return JSON.parse(raw) as T;
}
