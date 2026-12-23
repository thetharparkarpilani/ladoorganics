import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LADO_AGENT_DEFINITIONS } from "../src/lib/lado-agent-registry.ts";
import { createLadoAgentSkillRegistry } from "../src/lib/lado-agent-skill-registry.ts";
import { evaluateLadoAgentTask } from "../src/lib/lado-agent-rules.ts";

const registry = createLadoAgentSkillRegistry(LADO_AGENT_DEFINITIONS, evaluateLadoAgentTask);

const context = {
  agent_status: LADO_AGENT_DEFINITIONS.map((agent) => ({ agent_key: agent.key, enabled: true, runtime_ready: true })),
  task_status: [],
  order_status: [],
  inventory_summary: [],
  returns_status: [],
  batch_status: [],
  published_knowledge: [],
  published_catalogue: [],
  product_demand: [],
  opt_in_aggregates: [],
  content_titles: [],
  enquiries: [],
  fulfilment_aggregates: [],
  supplier_directory: [],
  financial_aggregates: [],
  batch_records: [],
  content_health: [],
};

test("every registered agent has one unique deterministic executable skill", () => {
  const skills = registry.list();
  assert.equal(skills.length, LADO_AGENT_DEFINITIONS.length);
  assert.equal(skills.length, 16);
  assert.equal(new Set(skills.map((skill) => skill.id)).size, skills.length);
  assert.deepEqual(skills.map((skill) => skill.agentKey).sort(), LADO_AGENT_DEFINITIONS.map((agent) => agent.key).sort());
  for (const skill of skills) {
    assert.equal(skill.executionMode, "deterministic_no_ai");
    assert.equal(skill.aiProviderCalled, false);
    assert.equal(skill.externalActionsEnabled, false);
    assert.equal(skill.approvalGate, "task_policy_before_execution");
    assert.equal(skill.version, 1);
    assert.ok(skill.allowedActions.length > 0);
  }
});

test("all sixteen agent skills execute through the deterministic rule engine", () => {
  for (const agent of LADO_AGENT_DEFINITIONS) {
    const execution = registry.execute({
      agentKey: agent.key,
      agentName: "untrusted supplied name",
      title: "Read-only health review",
      instruction: "Summarise current verified records and list missing information.",
      context,
    });
    assert.equal(execution.skillId, "agent." + agent.key + ".deterministic_workflow");
    assert.equal(execution.skillVersion, 1);
    assert.equal(execution.executionMode, "deterministic_no_ai");
    assert.equal(execution.aiProviderCalled, false);
    assert.equal(execution.externalActionsTaken, false);
    assert.equal(execution.approvalGate, "task_policy_before_execution");
    assert.ok(execution.result.summary.length > 0, agent.key);
    assert.ok(execution.result.analysis.length > 0, agent.key);
  }
});

test("unknown agents cannot execute through the skill runtime", () => {
  assert.throws(() => registry.execute({
    agentKey: "unregistered-agent",
    agentName: "Unknown",
    title: "Task",
    instruction: "Do work",
    context,
  }), /No deterministic skill is registered/);
});

test("agent skill registry contains no external model or network dependency", async () => {
  const source = await readFile(new URL("../src/lib/lado-agent-skill-registry.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /openai|gemini|api[_-]?key|fetch\s*\(/i);
});

test("Central AI exposes the executable agent and customer skill catalog", async () => {
  const controlPlane = await readFile(new URL("../src/app/api/admin/ai/control-plane/route.ts", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../src/components/AdminAIMissionControl.tsx", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/app/api/internal/agents/process/route.ts", import.meta.url), "utf8");

  assert.match(controlPlane, /LADO_CUSTOMER_SKILL_CATALOG/);
  assert.match(controlPlane, /skills: skillCatalog/);
  assert.match(controlPlane, /registeredSkills: skillCatalog\.length/);
  assert.match(dashboard, /Deterministic Skill Library/);
  assert.match(dashboard, /setSkills\(data\.skills \|\| \[\]\)/);
  assert.match(worker, /agentSkillRegistry\.execute/);
  assert.match(worker, /skill_id: skillExecution\.skillId/);
  assert.match(worker, /approval_gate: skillExecution\.approvalGate/);
  assert.ok(worker.indexOf("await evaluateTaskPolicy(task)") < worker.indexOf("agentSkillRegistry.execute"));
});
