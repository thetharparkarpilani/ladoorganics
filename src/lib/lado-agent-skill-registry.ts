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
  implementation: "agent_workflow_handler";
  approvalGate: "task_policy_before_execution";
  aiProviderCalled: false;
  externalActionsEnabled: false;
  allowedActions: readonly string[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  errorHandling: string;
};

type LadoAgentSkillDefinition = LadoAgentSkillMetadata & {
  execute(input: AgentSkillInput): AgentSkillResult;
};

const agentSkillInputSchema = {
  type: "object",
  required: ["agentKey", "title", "instruction", "context"],
  properties: {
    agentKey: { type: "string", minLength: 1 },
    agentName: { type: "string" },
    title: { type: "string", minLength: 1, maxLength: 200 },
    instruction: { type: "string", minLength: 1, maxLength: 5000 },
    context: { type: "object" },
  },
};

const agentSkillOutputSchema = {
  type: "object",
  required: ["summary", "analysis", "draft", "recommendations", "missing_information", "proposed_subtasks"],
  properties: {
    summary: { type: "string" },
    analysis: { type: "string" },
    draft: { type: "string" },
    recommendations: { type: "array", items: { type: "string" } },
    missing_information: { type: "array", items: { type: "string" } },
    proposed_subtasks: { type: "array", items: { type: "object", required: ["agent_key", "title", "instruction"] } },
  },
};

const agentSkillErrorHandling = "Reject unknown agents and invalid task input; validate the deterministic result shape; propagate failures to the bounded worker retry policy; never call an external AI provider or perform external actions.";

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
    implementation: "agent_workflow_handler",
    approvalGate: "task_policy_before_execution",
    aiProviderCalled: false,
    externalActionsEnabled: false,
    allowedActions: [...agent.allowedActions],
    inputSchema: agentSkillInputSchema,
    outputSchema: agentSkillOutputSchema,
    errorHandling: agentSkillErrorHandling,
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
        implementation: skill.implementation,
        approvalGate: skill.approvalGate,
        aiProviderCalled: skill.aiProviderCalled,
        externalActionsEnabled: skill.externalActionsEnabled,
        allowedActions: [...skill.allowedActions],
        inputSchema: skill.inputSchema,
        outputSchema: skill.outputSchema,
        errorHandling: skill.errorHandling,
      }));
    },
    execute(input: AgentSkillInput) {
      const skill = byAgentKey.get(input.agentKey);
      if (!skill) throw new Error("No deterministic skill is registered for agent: " + input.agentKey);
      if (typeof input.title !== "string" || !input.title.trim() || input.title.length > 200 || typeof input.instruction !== "string" || !input.instruction.trim() || input.instruction.length > 5000 || !input.context || typeof input.context !== "object" || Array.isArray(input.context)) {
        throw new Error("Invalid input for deterministic agent skill: " + skill.id);
      }
      const result = skill.execute(input);
      if (!result || typeof result.summary !== "string" || typeof result.analysis !== "string" || typeof result.draft !== "string" || !Array.isArray(result.recommendations) || !result.recommendations.every((item) => typeof item === "string") || !Array.isArray(result.missing_information) || !result.missing_information.every((item) => typeof item === "string") || !Array.isArray(result.proposed_subtasks) || !result.proposed_subtasks.every((item) => item && typeof item.agent_key === "string" && typeof item.title === "string" && typeof item.instruction === "string")) {
        throw new Error("Invalid output from deterministic agent skill: " + skill.id);
      }
      return {
        skillId: skill.id,
        skillVersion: skill.version,
        executionMode: skill.executionMode,
        aiProviderCalled: false as const,
        externalActionsTaken: false as const,
        approvalGate: skill.approvalGate,
        result,
      };
    },
  };
}
