import { LADO_AGENT_DEFINITIONS } from "@/lib/lado-agent-registry";
import { evaluateLadoAgentTask, type AgentTaskInput, type AgentTaskResult } from "@/lib/lado-agent-rules";

export type LadoAgentSkillMetadata = {
  id: string;
  agentKey: string;
  name: string;
  description: string;
  domain: string;
  risk: string;
  version: number;
  executionMode: "deterministic_no_ai";
  approvalGate: "task_policy_before_execution";
  aiProviderCalled: false;
  externalActionsEnabled: false;
  allowedActions: readonly string[];
};

type LadoAgentSkillDefinition = LadoAgentSkillMetadata & {
  execute(input: AgentTaskInput): AgentTaskResult;
};

const definitions: LadoAgentSkillDefinition[] = LADO_AGENT_DEFINITIONS.map((agent) => ({
  id: "agent." + agent.key + ".deterministic_workflow",
  agentKey: agent.key,
  name: agent.name + " deterministic workflow",
  description: agent.description,
  domain: agent.domain,
  risk: agent.risk,
  version: 1,
  executionMode: "deterministic_no_ai",
  approvalGate: "task_policy_before_execution",
  aiProviderCalled: false,
  externalActionsEnabled: false,
  allowedActions: [...agent.allowedActions],
  execute: (input) => evaluateLadoAgentTask({
    ...input,
    agentKey: agent.key,
    agentName: agent.name,
  }),
}));

const byAgentKey = new Map(definitions.map((skill) => [skill.agentKey, skill]));

export const LADO_AGENT_SKILL_CATALOG: readonly LadoAgentSkillMetadata[] = definitions.map((skill) => ({
  id: skill.id,
  agentKey: skill.agentKey,
  name: skill.name,
  description: skill.description,
  domain: skill.domain,
  risk: skill.risk,
  version: skill.version,
  executionMode: skill.executionMode,
  approvalGate: skill.approvalGate,
  aiProviderCalled: skill.aiProviderCalled,
  externalActionsEnabled: skill.externalActionsEnabled,
  allowedActions: [...skill.allowedActions],
}));

export function listLadoAgentSkills(): LadoAgentSkillMetadata[] {
  return LADO_AGENT_SKILL_CATALOG.map((skill) => ({ ...skill, allowedActions: [...skill.allowedActions] }));
}

export function executeLadoAgentSkill(input: AgentTaskInput): {
  skillId: string;
  skillVersion: number;
  executionMode: "deterministic_no_ai";
  aiProviderCalled: false;
  externalActionsTaken: false;
  approvalGate: "task_policy_before_execution";
  result: AgentTaskResult;
} {
  const skill = byAgentKey.get(input.agentKey);
  if (!skill) throw new Error("No deterministic skill is registered for agent: " + input.agentKey);

  return {
    skillId: skill.id,
    skillVersion: skill.version,
    executionMode: skill.executionMode,
    aiProviderCalled: false,
    externalActionsTaken: false,
    approvalGate: skill.approvalGate,
    result: skill.execute(input),
  };
}
