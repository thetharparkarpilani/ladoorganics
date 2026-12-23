import test from "node:test";
import assert from "node:assert/strict";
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
