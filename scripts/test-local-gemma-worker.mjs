import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  buildLocalGemmaOptions,
  buildLocalGemmaSchema,
  checkLocalBrandSafety,
  deriveWorkerDisplayStatus,
  isLoopbackRequestHost,
  resolveLoopbackOllamaUrl,
  stripExternalUrlsSimple,
} from "../src/lib/local-gemma.ts";

let passed = 0;
test("Local Gemma worker script passes the Node syntax check", () => {
  execFileSync(process.execPath, ["--check", "scripts/local-gemma-worker.mjs"], { stdio: "pipe" });
});

function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test("SSRF guard allows loopback hosts and blocks remote/metadata hosts", () => {
  assert.equal(resolveLoopbackOllamaUrl("http://127.0.0.1:11434"), "http://127.0.0.1:11434");
  assert.equal(resolveLoopbackOllamaUrl("http://localhost:11434/"), "http://localhost:11434");
  assert.equal(resolveLoopbackOllamaUrl("http://[::1]:11434"), "http://[::1]:11434");
  assert.throws(() => resolveLoopbackOllamaUrl("https://evil.example.com"));
  assert.throws(() => resolveLoopbackOllamaUrl("http://169.254.169.254/latest/meta-data"));
  assert.throws(() => resolveLoopbackOllamaUrl("http://192.168.1.10:11434"));
  assert.throws(() => resolveLoopbackOllamaUrl("file:///etc/passwd"));
});

test("CPU-safe laptop guardrails stay pinned (num_thread=2, num_ctx<=4096)", () => {
  for (const mode of ["web_research", "blog_post", "social_pack", "community_post", "mixed_campaign", "agent_draft"]) {
    const opts = buildLocalGemmaOptions(mode);
    assert.equal(opts.num_thread, 2, `${mode} must pin num_thread=2`);
    assert.ok(opts.num_ctx <= 4096, `${mode} must cap num_ctx <= 4096`);
    assert.ok(opts.num_predict >= 200 && opts.num_predict <= 2000, `${mode} num_predict out of range`);
  }
});

test("Structured JSON schemas exist for draft modes", () => {
  assert.ok(buildLocalGemmaSchema("blog_post")?.required?.includes("content_md"));
  assert.ok(buildLocalGemmaSchema("social_pack")?.required?.includes("items"));
  assert.ok(buildLocalGemmaSchema("community_post")?.required?.includes("content"));
  assert.ok(buildLocalGemmaSchema("agent_draft")?.required?.includes("recommendations"));
});

test("Worker heartbeat status treats stale or missing heartbeats as offline", () => {
  const now = Date.now();
  assert.equal(deriveWorkerDisplayStatus(null, now), "offline");
  assert.equal(deriveWorkerDisplayStatus({ status: "online", last_heartbeat_at: new Date(now - 5_000) }, now), "online");
  assert.equal(deriveWorkerDisplayStatus({ status: "busy", last_heartbeat_at: new Date(now - 10_000) }, now), "busy");
  assert.equal(deriveWorkerDisplayStatus({ status: "online", last_heartbeat_at: new Date(now - 60_000) }, now), "offline");
  assert.equal(deriveWorkerDisplayStatus({ status: "offline", last_heartbeat_at: new Date(now - 1_000) }, now), "offline");
});

test("Loopback request host guard rejects spoofed domains", () => {
  assert.equal(isLoopbackRequestHost("localhost:3000"), true);
  assert.equal(isLoopbackRequestHost("127.0.0.1:3000"), true);
  assert.equal(isLoopbackRequestHost("[::1]:3000"), true);
  assert.equal(isLoopbackRequestHost("ladoorganics.in"), false);
  assert.equal(isLoopbackRequestHost("localhost.evil.com"), false);
  assert.equal(isLoopbackRequestHost(null), false);
});

test("Brand safety flags medical claims and edible non-food wording; URLs stripped", () => {
  assert.ok(checkLocalBrandSafety("Our ghee cures diabetes fast!").length >= 1);
  assert.ok(checkLocalBrandSafety("You can eat Tharparkar dhoop daily").length >= 1);
  assert.equal(checkLocalBrandSafety("Traditional Bilona ghee churned from cultured A2 curd.").length, 0);
  const stripped = stripExternalUrlsSimple("Visit https://spam.example.com and wa.me/919999999999 or bit.ly/abc");
  assert.ok(!stripped.includes("https://spam.example.com"));
  assert.ok(!stripped.includes("wa.me"));
  assert.ok(!stripped.includes("bit.ly"));
});

test("Security contracts on migration 050, worker, and API routes", () => {
  const sql = readFileSync("db/migrations/050_local_gemma_worker.sql", "utf8");
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.local_ai_workers FROM anon, authenticated/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.local_ai_jobs FROM anon, authenticated/);

  const worker = readFileSync("scripts/local-gemma-worker.mjs", "utf8");
  assert.match(worker, /think:\s*false/);
  assert.match(worker, /lado_agent_approval_fingerprint/);
  assert.match(worker, /requested_action='use_ai_tokens'/, "Local model jobs require a separate approved AI permission");
  assert.match(worker, /ai_permission_open/, "Local worker must enforce AI permission independently of task execution approval");
  assert.match(worker, /task.status === "cancelled" \|\| task.status === "failed"/, "Local Gemma must not process cancelled or failed tasks");
  assert.match(worker, /status=\x27cancelled\x27,last_error=\$2/, "Local Gemma must cancel jobs when their approval gate closes after claim");
  assert.match(worker, /ai\.action_fingerprint=ai\.approved_fingerprint/, "Local AI permission approval must be bound to the exact task payload");
  assert.ok(worker.includes("input_json->>'allow_model_use'='true'"), "Executor jobs must carry explicit per-goal model permission");
  const claimNextJob = worker.match(/async function claimNextJob\(\) \{([\s\S]*?)\r?\n\}\r?\n\r?\nasync function processExecutorJob/);
  assert.ok(claimNextJob, "Local Gemma claim function must remain inspectable");
  assert.match(claimNextJob[1], /CROSS JOIN public\.local_ai_workers w0[\s\S]*?w0\.metadata_json->>'lease_token' = \$3[\s\S]*?FOR SHARE OF w0/, "The job claim transaction must lock the current worker lease row before claiming a job");
  assert.match(worker, /FOR UPDATE OF j SKIP LOCKED/);
  assert.match(worker, /Number\(job\.attempts \|\| 0\) \+ 1 >= MAX_ATTEMPTS/, "Local Gemma retry exhaustion must account for the claim increment");
  assert.match(worker, /status='failed',last_error=\$2/, "Terminal Local Gemma agent failures must close the linked task");
  assert.match(worker, /recoverStaleLocalJobs/, "Local Gemma worker must recover jobs abandoned by a stale worker heartbeat");
  assert.match(worker, /Number\(job\.attempts \|\| 0\) >= MAX_ATTEMPTS/, "Stale jobs at the retry limit must fail instead of remaining queued forever");
  assert.match(worker, /Another process already owns worker ID/, "Local Gemma worker must prevent duplicate processes for the same worker ID");
  assert.match(worker, /metadata_json->>\x27lease_token\x27 = EXCLUDED\.metadata_json->>\x27lease_token\x27/, "A stale process must not overwrite a newer worker lease heartbeat");
  assert.match(worker, /const PROCESS_LEASE_TOKEN = randomBytes\(24\)\.toString\("hex"\)/, "Each process must own a unique lease token even when operating-system PIDs collide");
  assert.match(worker, /if \(!USE_DIRECT_PG\)[\s\S]*direct DATABASE_URL is required for atomic worker leases and approval transactions/, "Worker must refuse the non-transactional Supabase CLI fallback for model execution");
  assert.match(worker, /async function assertWorkerLease/, "Every claim and result write must validate the current worker lease");
  assert.match(worker, /await assertWorkerLease\(client\);/, "Workers must validate ownership before claiming a job");
  assert.match(worker, /await assertWorkerLease\(client, job\.id\);/, "Workers must validate ownership before persisting generated drafts");
  assert.match(worker, /await assertWorkerLease\(ownershipClient, job\.id\)/, "Executor jobs must verify ownership before model generation");
  assert.match(worker, /FOR SHARE OF w/, "A worker lease must remain locked for the duration of a final-write transaction");
  assert.match(worker, /const ownedJob = await client\.query\([\s\S]*?Local Gemma executor job ownership changed before draft persistence/, "Executor writes must lock and verify the running job row");
  assert.match(worker, /Local Gemma agent job ownership changed before draft persistence/, "Agent draft writes must lock and verify the running job row");
  assert.match(worker, /SELECT id,status,input_json->>\x27allow_model_use\x27 AS allow_model_use FROM public\.ai_tool_runs WHERE id=\$1::uuid FOR UPDATE/, "Executor model permission must be revalidated under lock immediately before draft persistence");
  assert.match(worker, /authorizedRun\.status !== "running" \|\| authorizedRun\.allow_model_use !== "true"/, "Cancelled or no-longer-authorized executor runs must not persist generated drafts");
  assert.match(worker, /await assertWorkerLease\(clientCheck, job\.id\)/, "Agent tasks must verify ownership before model generation");
  assert.match(worker, /worker lease lost; stopping this process/, "A process whose heartbeat is rejected must stop claiming work");
  assert.match(worker, /w\.metadata_json->>'lease_token' = \$5/, "A stale worker must not mark a replacement worker's job failed");
  assert.match(worker, /if \(!updated\.rows\[0\]\) \{[^}]*?ROLLBACK[^}]*?return;/, "A stale worker must not update task or run state after losing its job lease");
  assert.match(worker, /async function markJobFailed[\s\S]*?await client\.query\("BEGIN"\)[\s\S]*?await assertWorkerLease\(client, job\.id\)/, "Failure recovery must hold the current process lease before changing linked state");
  assert.match(worker, /SET status=\x27queued\x27,updated_at=NOW\(\) WHERE id=\$1::uuid AND status=\x27running\x27/, "Retryable failures and stale recovery must return linked agent tasks to queued state");
  assert.match(worker, /async function markJobFailed[\s\S]*?await client\.query\("BEGIN"\)[\s\S]*?await client\.query\("COMMIT"\)/, "Job and linked run/task failure state must update atomically");
  assert.match(worker, /clock_timestamp\(\)/, "Approval expiry must be checked against wall-clock time during a transaction");
  assert.match(worker, /SELECT id FROM public\.lado_agent_approvals WHERE task_id=\$1::uuid AND requested_action IN \('execute_task','use_ai_tokens'\) FOR UPDATE/, "Approvals must be locked while the final gate is revalidated");
  assert.match(worker, /const finalGate = await checkAgentTaskGate\(client, job\.agent_task_id\)/, "The task and AI permission must be revalidated before draft persistence");
  assert.match(worker, /const currentGate = await checkAgentTaskGate\(gateClient, job\.agent_task_id\)/, "Preflight approval changes must be revalidated inside a transaction");
  assert.match(worker, /const cancelled = await gateClient\.query\([\s\S]*?gateClient\.query\("COMMIT"\)/, "Preflight job cancellation and task-state reconciliation must be atomic");
  assert.match(worker, /j\.worker_id = \$2[\s\S]*metadata_json->>'lease_token' = \$3/, "Graceful shutdown must not reset another process's claimed job");
  assert.match(worker, /status='needs_approval'/, "A task whose required execution approval expires must leave the queued/running state");
  assert.match(worker, /deterministic queue/, "Loss of AI permission alone must preserve the deterministic task path");
  assert.match(worker, /status=\x27queued\x27,updated_at=NOW\(\) WHERE id=\$1::uuid AND status=\x27running\x27/, "Expired AI permission must return an interrupted task to the deterministic queue even when execution approval is still required");
  assert.match(worker, /last_heartbeat_at<NOW\(\)-INTERVAL '90 seconds' RETURNING worker_id/, "Worker lease may only be claimed when the previous heartbeat is stale or offline");
  assert.match(worker, /last_heartbeat_at<NOW\(\)-INTERVAL '90 seconds'/, "Stale job recovery must require an expired worker heartbeat");

  const missionUi = readFileSync("src/components/AdminUltimateAI.tsx", "utf8");
  assert.match(missionUi, /if \(preset && !allowModelUse\) \{\s*if \(!goal\.trim\(\)\) setGoal\(text\);/, "Loading a starter must preserve an existing unsent goal");

  const processRoute = readFileSync("src/app/api/internal/agents/process/route.ts", "utf8");
  assert.match(processRoute, /current_ai\.status IN \('pending','approved'\) AND current_ai\.expires_at>NOW\(\)/, "Expired AI permissions must not cancel jobs when a newer valid permission exists");

  const localRoute = readFileSync("src/app/api/admin/ai/local/route.ts", "utf8");
  assert.match(localRoute, /actor\.role !== "owner"/);
  assert.match(localRoute, /enforceRateLimit/);

  const nextConfig = readFileSync("next.config.ts", "utf8");
  assert.doesNotMatch(nextConfig, /127\.0\.0\.1:11434|localhost:11434/);
});

console.log(`\nLocal Gemma integration checks: ${passed}/7 passed.`);
