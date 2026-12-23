export type LadoAiProvider = "gemini" | "openai";
export type LadoAiUsageInput = {
  provider: LadoAiProvider;
  model: string;
  status: "success" | "failure";
  inputCharacters: number;
  outputCharacters: number;
  durationMs: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
};

export type LadoAiUsageEvent = {
  eventType: "concierge.ai_provider_call";
  severity: "info" | "warning";
  source: "customer-concierge";
  summary: string;
  details: {
    provider: LadoAiProvider;
    model: string;
    status: "success" | "failure";
    input_characters: number;
    output_characters: number;
    duration_ms: number;
    token_measurement: "provider_reported" | "character_estimate";
    prompt_tokens: number | null;
    completion_tokens: number | null;
    total_tokens: number | null;
    estimated_prompt_tokens: number | null;
    estimated_completion_tokens: number | null;
    estimated_total_tokens: number | null;
    route: "customer_concierge";
    customer_content_stored: false;
  };
};

const safeCount = (value: number) => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
const estimateTokens = (characters: number) => Math.ceil(safeCount(characters) / 4);

/** Creates a privacy-safe usage event; customer messages and identifiers are never included. */
export function buildLadoAiUsageEvent(input: LadoAiUsageInput): LadoAiUsageEvent {
  const inputCharacters = safeCount(input.inputCharacters);
  const outputCharacters = safeCount(input.outputCharacters);
  const durationMs = safeCount(input.durationMs);
  const hasReportedTokens = Number.isFinite(input.promptTokens)
    && Number.isFinite(input.completionTokens)
    && Number.isFinite(input.totalTokens);
  const promptTokens = hasReportedTokens ? safeCount(input.promptTokens as number) : null;
  const completionTokens = hasReportedTokens ? safeCount(input.completionTokens as number) : null;
  const totalTokens = hasReportedTokens ? safeCount(input.totalTokens as number) : null;
  const estimatedPromptTokens = hasReportedTokens ? null : estimateTokens(inputCharacters);
  const estimatedCompletionTokens = hasReportedTokens ? null : estimateTokens(outputCharacters);
  const estimatedTotalTokens = hasReportedTokens ? null : (estimatedPromptTokens || 0) + (estimatedCompletionTokens || 0);
  const measurement = hasReportedTokens ? "provider_reported" : "character_estimate";

  return {
    eventType: "concierge.ai_provider_call",
    severity: input.status === "success" ? "info" : "warning",
    source: "customer-concierge",
    summary: input.status === "success"
      ? "Customer concierge used " + input.provider + " (" + input.model + "); " + measurement.replace(/_/g, " ") + " token usage recorded."
      : "Customer concierge " + input.provider + " request failed; usage attempt recorded.",
    details: {
      provider: input.provider,
      model: input.model.trim().slice(0, 120),
      status: input.status,
      input_characters: inputCharacters,
      output_characters: outputCharacters,
      duration_ms: durationMs,
      token_measurement: measurement,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      estimated_prompt_tokens: estimatedPromptTokens,
      estimated_completion_tokens: estimatedCompletionTokens,
      estimated_total_tokens: estimatedTotalTokens,
      route: "customer_concierge",
      customer_content_stored: false,
    },
  };
}

type QueryExecutor = {
  query: (sql: string, values?: (string | number | boolean | Date | null)[]) => Promise<unknown>;
};

/** Best-effort audit logging; telemetry failure must never break a customer response. */
export async function recordLadoAiUsage(db: QueryExecutor, input: LadoAiUsageInput): Promise<void> {
  const event = buildLadoAiUsageEvent(input);
  try {
    await db.query(
      "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES($1,$2,$3,$4,$5::jsonb)",
      [event.eventType, event.severity, event.source, event.summary, JSON.stringify(event.details)],
    );
  } catch (error) {
    console.warn("Unable to record Lado AI provider usage:", error);
  }
}

export type LadoDeterministicSkillExecutionInput = {
  skillIds: readonly string[];
};

/** Records deterministic customer skill execution without storing customer content. */
export async function recordLadoDeterministicSkillExecution(
  db: QueryExecutor,
  input: LadoDeterministicSkillExecutionInput,
): Promise<void> {
  const skillIds = [...new Set(input.skillIds.filter((id) => typeof id === "string").map((id) => id.trim().slice(0, 120)).filter(Boolean))].slice(0, 20);
  if (!skillIds.length) return;
  const details = {
    skill_ids: skillIds,
    skill_count: skillIds.length,
    skill_version: 1,
    execution_mode: "deterministic",
    ai_provider_called: false,
    external_actions_taken: false,
    customer_content_stored: false,
    route: "customer_concierge",
  };
  try {
    await db.query(
      "INSERT INTO public.central_ai_events(event_type,severity,source,summary,details) VALUES($1,$2,$3,$4,$5::jsonb)",
      ["concierge.skill_executed", "info", "customer-concierge", "Executed deterministic customer skill workflow (" + skillIds.length + " skill(s)).", JSON.stringify(details)],
    );
  } catch {
    console.warn("Unable to record deterministic Lado skill execution.");
  }
}
