import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workerSrc = readFileSync("src/app/api/internal/agents/process/route.ts", "utf8");
const monitorSrc = readFileSync("src/app/api/internal/central-ai/monitor/route.ts", "utf8");
const consoleSrc = readFileSync("src/components/AdminAgentConsole.tsx", "utf8");
const routeSrc = readFileSync("src/app/api/admin/agents/route.ts", "utf8");
const centralAiRouteSrc = readFileSync("src/app/api/admin/ai/route.ts", "utf8");
const centralAiUiSrc = readFileSync("src/components/AdminAIWorkspace.tsx", "utf8");
const wfSql = readFileSync("db/migrations/051_default_automation_workflows.sql", "utf8");

assert.doesNotMatch(workerSrc, /product_variant_id/, "inventory-manager must not reference nonexistent oi.product_variant_id");
assert.match(workerSrc, /sales\.variant_sku=v\.sku/, "inventory-manager must join order_items on variant_sku = v.sku");
assert.match(workerSrc, /UPDATE public\.lado_agents SET last_heartbeat_at=NOW\(\)/, "agent worker must record last_heartbeat_at");
assert.match(workerSrc, /agent\.exception\./, "agent worker must emit deduplicated exception alerts to central_ai_events");
assert.match(workerSrc, /jsonb_build_object\(\x27task_id\x27,\$2::text,\x27summary\x27,\$3::text/, "mission evidence JSON parameters must have explicit text types");
assert.match(workerSrc, /ai_permission_open/, "agent worker must require a separately approved AI permission before Local Gemma use");
assert.match(monitorSrc, /recoveryDispatchScheduled/, "monitor must self-heal stuck/queued agent tasks");
assert.match(consoleSrc, /Last run /, "agent console must display last_heartbeat_at");
assert.match(consoleSrc, /View original instruction/, "agent console must expose the exact task instruction for review");
assert.match(wfSql, /WHERE NOT EXISTS/, "default automation workflows migration must be idempotent");
assert.match(routeSrc, /body\.useLocalGemma === true/, "Local Gemma must require an explicit owner opt-in");
assert.match(routeSrc, /requested_action.*use_ai_tokens/, "AI model permission must be recorded as a separate approval");
assert.match(routeSrc, /requestedAction === "use_ai_tokens"/, "Local AI job creation must wait for AI permission approval");
assert.match(routeSrc, /requested_action IN \('execute_task','use_ai_tokens'\)/, "approval inbox must include task and AI permission approvals");
assert.match(consoleSrc, /useState\(false\)/, "Local Gemma must be off by default");
assert.match(consoleSrc, /Approve AI use/, "AI permission approvals must be distinct from task execution approvals");
assert.match(centralAiRouteSrc, /requestedAiMode === "local_gemma"/, "Central AI must only request Local Gemma when explicitly selected");
assert.match(centralAiRouteSrc, /requested_action IN \('execute_task','use_ai_tokens'\)/, "Central AI approval list must include both approval types");
assert.match(centralAiRouteSrc, /Owner approval requested before Local Gemma model use/, "Central AI must queue no model job before owner approval");
assert.match(centralAiUiSrc, /useState<"self_mind" \| "local_gemma" \| "gemini">\("self_mind"\)/, "Central AI chat must default to zero-token Self-Mind");
assert.match(centralAiUiSrc, /Approve AI use/, "Central AI UI must label model permission approval separately");

console.log("Agent automation contract checks passed (21/21).");
