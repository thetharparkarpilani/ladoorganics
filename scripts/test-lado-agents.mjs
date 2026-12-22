import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const registry=await readFile(new URL("../src/lib/lado-agent-registry.ts",import.meta.url),"utf8");
const migration=await readFile(new URL("../db/migrations/036_lado_autonomous_agents.sql",import.meta.url),"utf8");
const route=await readFile(new URL("../src/app/api/admin/agents/route.ts",import.meta.url),"utf8");
const ui=await readFile(new URL("../src/components/AdminAgentConsole.tsx",import.meta.url),"utf8");
const keys=[...registry.matchAll(/key:"([a-z0-9-]+)"/g)].map(x=>x[1]);
assert.equal(keys.length,16);assert.equal(new Set(keys).size,16);assert.ok(keys.includes("central-manager"));
assert.ok(migration.includes("ENABLE ROW LEVEL SECURITY"));assert.ok(migration.includes("REVOKE ALL"));assert.ok(migration.includes("ON CONFLICT(agent_key) DO NOTHING"));assert.ok(migration.includes("DEFAULT FALSE"));
assert.ok(!migration.includes("write_orders"));
assert.ok(!migration.includes("adjust_stock"));
assert.ok(registry.includes("read_order_summary"));
assert.ok(registry.includes("read_inventory_summary"));
assert.ok(registry.includes("draft_order_review"));
assert.ok(registry.includes("draft_stock_recommendation"));
assert.ok(route.includes('getAdminActor(req, "staff")'));assert.ok(route.includes("runtime_ready"));assert.ok(route.includes("requires_approval"));
assert.ok(route.includes("BEGIN"));assert.ok(route.includes("ROLLBACK"));assert.ok(route.includes("lado_agent_approvals"));
assert.ok(route.includes("action === \"review_task\""));assert.ok(route.includes('actor.role !== "owner"'));assert.ok(route.includes("executionStarted: false"));
assert.ok(ui.includes("Approval inbox"));
assert.ok(ui.includes("Verify code-first runtime"));
assert.ok(ui.includes("Enable agent"));assert.ok(ui.includes("Queue task for review"));assert.ok(ui.includes("Approve"));assert.ok(ui.includes("Reject"));
console.log("Lado AI control-plane contract tests passed: 16 unique agents, disabled-by-default, RLS/revokes, admin authorization and approval-first queue.");

const worker=await readFile(new URL("../src/app/api/internal/agents/process/route.ts",import.meta.url),"utf8");
const rules=await readFile(new URL("../src/lib/lado-agent-rules.ts",import.meta.url),"utf8");
assert.ok(worker.includes("evaluateLadoAgentTask"));
assert.ok(worker.includes("taskRequiresAi"));
assert.ok(worker.includes("requested_action='execute_task'"));
assert.ok(rules.includes("export function evaluateLadoAgentTask"));
assert.ok(rules.includes("case \"finance-analyst\""));
assert.ok(rules.includes("case \"quality-compliance\""));
assert.ok(rules.includes("export function taskRequiresAi"));
assert.ok(!rules.includes("/\\\\b"));
assert.ok(worker.includes("a.status='approved'"));
assert.ok(worker.includes("ag.enabled=TRUE AND ag.runtime_ready=TRUE"));
assert.ok(worker.includes("FOR UPDATE OF t SKIP LOCKED"));
assert.ok(worker.includes("MAX_ATTEMPTS = 3"));
assert.ok(worker.includes("MAX_PER_RUN = 1"));
assert.ok(worker.includes("maxDuration = 120"));
assert.ok(worker.includes("timeoutMs: 100_000"));
assert.ok(worker.includes("external_actions_taken: false"));
assert.ok(!worker.includes("sendNotification"));
assert.ok(!worker.includes("fetch("));
assert.ok(worker.includes("Never perform external actions"));
assert.ok(!worker.includes("isGeminiConfigured"));
assert.ok(worker.includes("replace(/^Bearer\\s+/i"));
assert.ok(worker.includes("BEGIN READ ONLY"));
assert.ok(worker.includes("allowlisted_read_only_database_snapshot"));
assert.ok(worker.includes("contains_customer_personal_data: false"));
assert.ok(worker.includes("read_only_business_snapshot"));
assert.ok(worker.includes("taskNeedsAi"));
assert.ok(worker.includes("requested_action='use_ai_tokens'"));
assert.ok(worker.includes("No provider request was made"));
assert.ok(worker.includes("deterministic_no_ai"));
assert.ok(worker.includes("Code-first execution: no model SDK, network request or token consumption"));
assert.ok(!worker.includes("isGeminiConfigured"));
assert.ok(route.includes("code-first runtime"));
assert.ok(!route.includes("GEMINI_API_KEY"));
assert.ok(ui.includes("zero AI tokens"));
assert.ok(ui.includes("AI token permission"));
assert.ok(worker.includes("task_outcomes_by_agent"));
assert.ok(worker.includes("THEN estimated_quantity::numeric ELSE 0 END"));
assert.ok(worker.includes("SELECT order_number,status,payment_method,payment_status,total_inr,created_at"));
assert.ok(!worker.includes("guest_email"));
assert.ok(!worker.includes("guest_phone"));
assert.ok(!worker.includes("shipping_address"));
assert.ok(worker.includes("BEGIN READ ONLY"));
assert.ok(worker.includes("approved"));
assert.ok(worker.includes("proposed_subtasks"));

assert.ok(worker.includes("INSERT INTO public.lado_agent_approvals"));



assert.ok(route.includes("verify_draft_runtime"));
assert.ok(route.includes("Deterministic self-check"));
assert.ok(!route.includes("GEMINI_API_KEY"));
assert.ok(!route.includes("generateGeminiStructured"));


assert.ok(ui.includes("task.result.draft"));
console.log("Lado agent safety contracts passed: deterministic no-token execution, separate per-task AI consent, approved tasks only, enabled/readiness gate, concurrency lock and no external actions.");
const gemini=await readFile(new URL("../src/lib/gemini.ts",import.meta.url),"utf8");
assert.ok(gemini.includes("max_output_tokens: Math.max(64, maxOutputTokens)"));
assert.ok(gemini.includes("retry-after"));
assert.ok(gemini.includes("timeout_ms: timeoutMs"));
assert.ok(gemini.includes('retries: { strategy: "none" }'));
assert.ok(gemini.includes("stream: false"));
assert.ok(gemini.includes("retryOptions: { attempts: 1 }"));
assert.ok(route.includes("maxDuration = 120"));

assert.ok(gemini.includes("getGeminiProviderStatus"));
assert.ok(gemini.includes('"status" in error'));
assert.ok(gemini.includes("Date.parse(String(raw))"));


assert.ok(gemini.includes("runGenerateContentFallback"));
assert.ok(gemini.includes("responseJsonSchema: params.schema"));
assert.ok(gemini.includes("responseMimeType: \"application/json\""));
assert.ok(gemini.includes("contentFallbackBudgetMs"));
assert.ok(gemini.includes("client.models.generateContent"));
console.log("Gemini transport resilience library remains covered independently; agent routes do not call it without explicit per-task consent.");
