/**
 * Unified Smart AI Router — inspired by OmniRoute (omni-combos-routing,
 * omni-resilience, omni-budget) and Lado's local-gemma + Gemini failover rules.
 *
 * Guarantees:
 * - Zero stuck `local_gemma` queues when the laptop worker is offline in `auto` mode.
 * - CLOSED -> OPEN -> HALF_OPEN circuit breaker with `resetAt` cooldown.
 * - Daily budget guard: warns at 80%, gracefully degrades to Local Gemma / Self-Mind at 100%.
 * - Pure helpers are importable by Node unit tests without DB/env side effects.
 */

import { deriveWorkerDisplayStatus, isLocalGemmaEnabled, LOCAL_GEMMA_WORKER_ID } from "./local-gemma.ts";

export type SmartRouterMode = "auto" | "local_preferred" | "local_only" | "cloud_only";
export type SmartProvider = "local_gemma" | "gemini" | "self_mind";
export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitRecord {
  state: CircuitState;
  failures: number;
  firstFailureAt: number;
  openedAt: number | null;
  resetAt: number | null;
}

export interface RouteDecision {
  selected: SmartProvider;
  fallbackChain: SmartProvider[];
  fallbackReason: string | null;
  budgetStatus: "ok" | "warning" | "degraded";
  localWorkerOnline: boolean;
}

export const CIRCUIT_FAILURE_THRESHOLD = 3;
export const CIRCUIT_WINDOW_MS = 5 * 60_000;
export const CIRCUIT_COOLDOWN_MS = 2 * 60_000;
export const BUDGET_WARNING_RATIO = 0.8;

const circuits = new Map<SmartProvider, CircuitRecord>();

function getOrCreateCircuit(provider: SmartProvider): CircuitRecord {
  let rec = circuits.get(provider);
  if (!rec) {
    rec = { state: "CLOSED", failures: 0, firstFailureAt: 0, openedAt: null, resetAt: null };
    circuits.set(provider, rec);
  }
  return rec;
}

export function getCircuitState(provider: SmartProvider, nowMs = Date.now()): CircuitRecord {
  const rec = getOrCreateCircuit(provider);
  if (rec.state === "OPEN" && rec.resetAt !== null && nowMs >= rec.resetAt) {
    rec.state = "HALF_OPEN";
  }
  return { ...rec };
}

export function isProviderCircuitOpen(provider: SmartProvider, nowMs = Date.now()): boolean {
  return getCircuitState(provider, nowMs).state === "OPEN";
}

export function recordProviderSuccess(provider: SmartProvider): void {
  circuits.set(provider, {
    state: "CLOSED",
    failures: 0,
    firstFailureAt: 0,
    openedAt: null,
    resetAt: null,
  });
}

export function recordProviderFailure(provider: SmartProvider, nowMs = Date.now()): CircuitRecord {
  const rec = getOrCreateCircuit(provider);
  if (rec.state === "HALF_OPEN" || nowMs - rec.firstFailureAt > CIRCUIT_WINDOW_MS) {
    rec.failures = 1;
    rec.firstFailureAt = nowMs;
  } else {
    rec.failures += 1;
  }
  if (rec.failures >= CIRCUIT_FAILURE_THRESHOLD || rec.state === "HALF_OPEN") {
    rec.state = "OPEN";
    rec.openedAt = nowMs;
    rec.resetAt = nowMs + CIRCUIT_COOLDOWN_MS;
  }
  return { ...rec };
}

export function resetAllCircuits(): void {
  circuits.clear();
}

export function evaluateBudgetGuard(params: {
  usedTokens: number;
  dailyCap: number;
  estimatedTokens?: number;
}): "ok" | "warning" | "degraded" {
  const cap = Number.isFinite(params.dailyCap) && params.dailyCap > 0 ? params.dailyCap : 100_000;
  const projected = Math.max(0, params.usedTokens) + Math.max(0, params.estimatedTokens || 0);
  if (projected > cap) return "degraded";
  if (projected >= cap * BUDGET_WARNING_RATIO) return "warning";
  return "ok";
}

/**
 * Pure routing decision function — deterministic, unit-testable, zero hidden I/O.
 */
export function selectSmartProvider(params: {
  mode: SmartRouterMode;
  localWorkerOnline: boolean;
  localQueueDepth?: number;
  geminiConfigured: boolean;
  usedTokens?: number;
  dailyCap?: number;
  estimatedTokens?: number;
  nowMs?: number;
}): RouteDecision {
  const nowMs = params.nowMs ?? Date.now();
  const queueDepth = Math.max(0, params.localQueueDepth || 0);
  const localAvailable =
    params.localWorkerOnline && queueDepth <= 1 && !isProviderCircuitOpen("local_gemma", nowMs);
  const budgetStatus = evaluateBudgetGuard({
    usedTokens: params.usedTokens || 0,
    dailyCap: params.dailyCap || 100_000,
    estimatedTokens: params.estimatedTokens || 0,
  });
  const geminiAvailable =
    params.geminiConfigured && budgetStatus !== "degraded" && !isProviderCircuitOpen("gemini", nowMs);

  const geminiSkipReason = !params.geminiConfigured
    ? "gemini_not_configured"
    : budgetStatus === "degraded"
      ? "daily_budget_degraded"
      : isProviderCircuitOpen("gemini", nowMs)
        ? "gemini_circuit_open"
        : null;

  const localSkipReason = !params.localWorkerOnline
    ? "local_worker_offline"
    : queueDepth > 1
      ? "local_worker_busy"
      : isProviderCircuitOpen("local_gemma", nowMs)
        ? "local_circuit_open"
        : null;

  if (params.mode === "local_only") {
    return {
      selected: "local_gemma",
      fallbackChain: ["local_gemma"],
      fallbackReason: params.localWorkerOnline ? null : "local_worker_offline_queued",
      budgetStatus,
      localWorkerOnline: params.localWorkerOnline,
    };
  }

  if (params.mode === "cloud_only") {
    if (geminiAvailable) {
      return {
        selected: "gemini",
        fallbackChain: ["gemini", "self_mind"],
        fallbackReason: null,
        budgetStatus,
        localWorkerOnline: params.localWorkerOnline,
      };
    }
    return {
      selected: "self_mind",
      fallbackChain: ["self_mind"],
      fallbackReason: geminiSkipReason,
      budgetStatus,
      localWorkerOnline: params.localWorkerOnline,
    };
  }

  // `auto` & `local_preferred`: prefer healthy idle Local Gemma (0 cloud tokens),
  // automatically fail over to Gemini immediately if Local Gemma is offline/busy/open,
  // then finally degrade cleanly to deterministic Self-Mind.
  if (localAvailable) {
    return {
      selected: "local_gemma",
      fallbackChain: geminiAvailable ? ["local_gemma", "gemini", "self_mind"] : ["local_gemma", "self_mind"],
      fallbackReason: null,
      budgetStatus,
      localWorkerOnline: params.localWorkerOnline,
    };
  }

  if (geminiAvailable) {
    return {
      selected: "gemini",
      fallbackChain: ["gemini", "self_mind"],
      fallbackReason: localSkipReason,
      budgetStatus,
      localWorkerOnline: params.localWorkerOnline,
    };
  }

  return {
    selected: "self_mind",
    fallbackChain: ["self_mind"],
    fallbackReason: [localSkipReason, geminiSkipReason].filter(Boolean).join("+") || "all_models_unavailable",
    budgetStatus,
    localWorkerOnline: params.localWorkerOnline,
  };
}

/**
 * Normalizes UI engine labels into unified SmartRouterMode.
 */
export function normalizeRouterMode(rawEngine: string | null | undefined): SmartRouterMode {
  const clean = String(rawEngine || "").trim().toLowerCase();
  if (clean === "local_only") return "local_only";
  if (clean === "cloud_gemini" || clean === "cloud_only") return "cloud_only";
  if (clean === "local_gemma" || clean === "local_preferred") return "local_preferred";
  return "auto";
}

export interface LiveWorkerHealth {
  online: boolean;
  status: "online" | "busy" | "offline";
  queueDepth: number;
  lastHeartbeatAt: string | null;
}

export type DbQueryParam = string | number | boolean | Date | null;
export type DbQueryParamList = Array<DbQueryParam | string[]>;

/**
 * Reads live Local Gemma heartbeat + pending queue depth from PostgreSQL.
 * Fails closed to `offline` on DB errors so callers smoothly fail over to Gemini.
 */
export async function checkLocalWorkerHealth(
  queryFn: (sql: string, params?: Array<string | number | boolean | Date | null>) => Promise<{ rows: Array<Record<string, unknown>> }>
): Promise<LiveWorkerHealth> {
  if (!isLocalGemmaEnabled()) {
    return { online: false, status: "offline", queueDepth: 0, lastHeartbeatAt: null };
  }
  try {
    const [workerRes, queueRes] = await Promise.all([
      queryFn(
        `SELECT status, last_heartbeat_at
           FROM public.local_ai_workers
          WHERE worker_id = $1
          LIMIT 1`,
        [LOCAL_GEMMA_WORKER_ID]
      ),
      queryFn(
        `SELECT COUNT(*)::int AS depth
           FROM public.local_ai_jobs
          WHERE status IN ('queued', 'running')`
      ),
    ]);
    const row = workerRes.rows[0] as { status?: string | null; last_heartbeat_at?: string | Date | null } | undefined;
    const status = deriveWorkerDisplayStatus(row);
    const queueDepth = Number(queueRes.rows[0]?.depth || 0);
    return {
      online: status === "online" || status === "busy",
      status,
      queueDepth,
      lastHeartbeatAt: row?.last_heartbeat_at ? String(row.last_heartbeat_at) : null,
    };
  } catch {
    return { online: false, status: "offline", queueDepth: 0, lastHeartbeatAt: null };
  }
}

export function getRouterMetricsSnapshot(nowMs = Date.now()) {
  return {
    local_gemma: getCircuitState("local_gemma", nowMs),
    gemini: getCircuitState("gemini", nowMs),
    self_mind: getCircuitState("self_mind", nowMs),
  };
}
