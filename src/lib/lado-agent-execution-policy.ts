export type AgentPolicyDecision = "allow" | "require_approval" | "deny";

export type AgentExecutionGateInput = {
  decision: AgentPolicyDecision;
  requiresApproval: boolean;
  ownerApprovalVerified: boolean;
  automaticReadOnlyAuthorized: boolean;
};

export type AgentExecutionGateResult = {
  allowed: boolean;
  approvalRequired: boolean;
  reason: string;
};

/**
 * Fail-closed execution gate shared by the agent worker and its unit tests.
 * A policy "allow" is not sufficient on its own: no-approval execution must
 * also be positively attested as an allowlisted read-only task by the worker's
 * database claim query. Explicit task approval requirements always win.
 */
export function evaluateAgentExecutionGate(input: AgentExecutionGateInput): AgentExecutionGateResult {
  if (input.decision === "deny") {
    return { allowed: false, approvalRequired: false, reason: "Central AI policy denied this task category." };
  }

  const approvalRequired = input.requiresApproval || input.decision === "require_approval";
  if (approvalRequired) {
    return input.ownerApprovalVerified
      ? { allowed: true, approvalRequired: true, reason: "A current exact-task owner approval was verified." }
      : { allowed: false, approvalRequired: true, reason: "A current owner approval bound to the exact task is required." };
  }

  if (!input.automaticReadOnlyAuthorized) {
    return { allowed: false, approvalRequired: false, reason: "Task is not verified as an allowlisted read-only workflow." };
  }

  return { allowed: true, approvalRequired: false, reason: "Allowlisted read-only workflow is permitted by Central AI policy." };
}
