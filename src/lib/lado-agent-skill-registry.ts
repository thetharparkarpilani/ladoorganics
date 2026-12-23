export type AgentSkillDefinitionSource = {
  key: string;
  name: string;
  description: string;
  domain: string;
  risk: string;
  allowedActions: readonly string[];
};

export type AgentSkillInput = {
  agentKey: string;
  agentName: string;
  title: string;
  instruction: string;
  context: Record<string, unknown>;
};

export type AgentSkillResult = {
  summary: string;
  analysis: string;
  draft: string;
  recommendations: string[];
  missing_information: string[];
  proposed_subtasks: Array<{ agent_key: string; title: string; instruction: string }>;
};

export type AgentSkillEvaluator = (input: AgentSkillInput) => AgentSkillResult;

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
  execute(input: AgentSkillInput): AgentSkillResult;
};

export function createLadoAgentSkillRegistry(
  agents: readonly AgentSkillDefinitionSource[],
  evaluator: AgentSkillEvaluator,
) {
  const definitions: LadoAgentSkillDefinition[] = agents.map((agent) => ({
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
    execute: (input) => evaluator({
      ...input,
      agentKey: agent.key,
      agentName: agent.name,
    }),
  }));
  const byAgentKey = new Map(definitions.map((skill) => [skill.agentKey, skill]));

  return {
    list(): LadoAgentSkillMetadata[] {
      return definitions.map((skill) => ({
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
    },
    execute(input: AgentSkillInput) {
      const skill = byAgentKey.get(input.agentKey);
      if (!skill) throw new Error("No deterministic skill is registered for agent: " + input.agentKey);
      return {
        skillId: skill.id,
        skillVersion: skill.version,
        executionMode: skill.executionMode,
        aiProviderCalled: false as const,
        externalActionsTaken: false as const,
        approvalGate: skill.approvalGate,
        result: skill.execute(input),
      };
    },
  };
}
