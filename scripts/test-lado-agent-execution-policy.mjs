import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluateAgentExecutionGate } from "../src/lib/lado-agent-execution-policy.ts";

const base = {
  decision: "allow",
  requiresApproval: false,
  ownerApprovalVerified: false,
  automaticReadOnlyAuthorized: true,
};

test("explicitly allowlisted read-only tasks run without owner approval", () => {
  const result = evaluateAgentExecutionGate(base);
  assert.equal(result.allowed, true);
  assert.equal(result.approvalRequired, false);
});

test("unverified no-approval tasks fail closed even when policy says allow", () => {
  const result = evaluateAgentExecutionGate({ ...base, automaticReadOnlyAuthorized: false });
  assert.equal(result.allowed, false);
});

test("a task-level approval requirement cannot be bypassed by an allow policy", () => {
  const result = evaluateAgentExecutionGate({ ...base, requiresApproval: true });
  assert.equal(result.allowed, false);
  assert.equal(result.approvalRequired, true);
});

test("a policy requiring approval cannot be bypassed by a no-approval task", () => {
  const result = evaluateAgentExecutionGate({ ...base, decision: "require_approval" });
  assert.equal(result.allowed, false);
  assert.equal(result.approvalRequired, true);
});

test("exact owner approval permits tasks whose policy requires approval", () => {
  const result = evaluateAgentExecutionGate({
    ...base,
    decision: "require_approval",
    ownerApprovalVerified: true,
  });
  assert.equal(result.allowed, true);
  assert.equal(result.approvalRequired, true);
});

test("deny policy blocks even when an owner approval exists", () => {
  const result = evaluateAgentExecutionGate({
    ...base,
    decision: "deny",
    requiresApproval: true,
    ownerApprovalVerified: true,
  });
  assert.equal(result.allowed, false);
});

test("read-only authorization does not override a required task approval", () => {
  const result = evaluateAgentExecutionGate({
    ...base,
    requiresApproval: true,
    automaticReadOnlyAuthorized: true,
    ownerApprovalVerified: false,
  });
  assert.equal(result.allowed, false);
});

test("worker only bypasses per-task approval for explicit read-only allowlisted sources", async () => {
  const worker = await readFile(new URL("../src/app/api/internal/agents/process/route.ts", import.meta.url), "utf8");
  assert.match(worker, /read_only_business_data/);
  assert.match(worker, /t\.requires_approval=TRUE/);
  assert.match(worker, /t\.requires_approval=FALSE/);
  assert.match(worker, /daily-enabled-agent-schedule/);
  assert.match(worker, /central-ai-mission-recovery/);
  assert.match(worker, /s\.requires_owner_approval=FALSE/);
  assert.match(worker, /s\.execution_mode='plan_only'/);
  assert.match(worker, /s\.risk_level IN \('low','medium'\)/);
  assert.match(worker, /external_actions_enabled'='false/);
  assert.match(worker, /automatic_read_only_authorized/);
  assert.match(worker, /t\.status='running' AND t\.requires_approval=FALSE/);
  assert.match(worker, /Expired AI permission stops only the model job; it must not cancel the deterministic task/);
  assert.match(worker, /UPDATE public\.local_ai_jobs j SET status=\x27cancelled\x27[\s\S]*requested_action=\x27use_ai_tokens\x27 AND a\.status=\x27expired\x27/);
  assert.doesNotMatch(worker, /AI permission expired before use\. Create a new task and request fresh owner permission/);
  assert.match(worker, /t\.assigned_agent_key=\$2 AND t\.title=\$3 AND t\.instruction=\$4 AND t\.input=\$5::jsonb/);
});

test("daily scheduler requests model permission without manufacturing task-execution approval", async () => {
  const scheduler = await readFile(new URL("../src/app/api/internal/agents/schedule/route.ts", import.meta.url), "utf8");
  assert.match(scheduler, /INSERT INTO public\.lado_agent_approvals\(task_id,requested_action,risk_level,requested_by\) VALUES\(\$1::uuid,'use_ai_tokens','low','system:daily-content-draft-schedule'\)/);
  assert.match(scheduler, /INSERT INTO public\.lado_agent_tasks\(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input\) VALUES\(\$1,\$2,\$3,'queued',FALSE,'system:daily-content-draft-schedule'/);
  assert.doesNotMatch(scheduler, /VALUES\(\$1::uuid,'execute_task'/);
  assert.match(scheduler, /model_permission_required:\s*true/);
  assert.match(scheduler, /ai_provider_called:false/);
  assert.match(scheduler, /external_actions_enabled:false/);
  assert.match(scheduler, /Do not create or publish a blog record/);
  assert.match(scheduler, /Do not publish to the Community page or any social platform/);
});

test("agent console displays friendly provider and model labels", async () => {
  const consoleSource = await readFile(new URL("../src/components/AdminAgentConsole.tsx", import.meta.url), "utf8");
  assert.match(consoleSource, /Local Gemma \(\$\{model \|\| "gemma4:e4b"\}\)/);
  assert.match(consoleSource, /Self-Mind \(deterministic\)/);
  assert.match(consoleSource, /providerLabel\(task\.result\.ai_provider, task\.result\.ai_model\)/);
});

test("Central AI chat distinguishes Local Gemma permission from task execution approvals", async () => {
  const route = await readFile(new URL("../src/app/api/admin/ai/route.ts", import.meta.url), "utf8");
  assert.match(route, /\(AI\|model\|Local Gemma\)/);
  assert.match(route, /approvalCommand\[2\] \? "use_ai_tokens" : "execute_task"/);
  assert.match(route, /a\.requested_action=\$2/);
  assert.match(route, /FOR UPDATE OF a,t/, "Approval review must lock both approval and task payload rows");
  assert.match(route, /\$3='rejected' OR a\.action_fingerprint=/);
});

test("mission queue derives approval from the persisted owner-approval flag", async () => {
  const controlPlane = await readFile(new URL("../src/app/api/admin/ai/control-plane/route.ts", import.meta.url), "utf8");
  const platform = await readFile(new URL("../src/lib/central-ai-platform.ts", import.meta.url), "utf8");
  assert.match(controlPlane, /s\.requires_owner_approval/);
  assert.match(controlPlane, /VALUES\(\$1,\$2,\$3,'queued',\$4,\$5,\$6::jsonb\)/);
  assert.match(controlPlane, /if \(requiresOwnerApproval\)/);
  assert.match(controlPlane, /approvalStatus: requiresOwnerApproval \? "pending" : "not_required"/);
  assert.match(platform, /requiresOwnerApproval: risk === "high" \|\| risk === "critical"/);
  assert.match(controlPlane, /function scheduleMissionWorker/);
  assert.ok(controlPlane.includes("after(async () =>"));
  assert.match(controlPlane, /dispatchScheduled/);
});
