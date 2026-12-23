import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LADO_AGENT_DEFINITIONS } from "../src/lib/lado-agent-registry.ts";
import { createLadoAgentSkillRegistry } from "../src/lib/lado-agent-skill-registry.ts";
import { evaluateLadoAgentTask } from "../src/lib/lado-agent-rules.ts";
import { LADO_CUSTOMER_SKILL_CATALOG } from "../src/lib/lado-customer-skills.ts";
import { LADO_REFERENCE_SKILL_GUIDES } from "../src/lib/lado-reference-skill-guides.ts";

const registry = createLadoAgentSkillRegistry(LADO_AGENT_DEFINITIONS, evaluateLadoAgentTask);

const context = {
  agent_status: [{ agent_key: "central-manager", enabled: true, runtime_ready: true }, { agent_key: "order-manager", enabled: false, runtime_ready: true }],
  task_status: [{ status: "queued", count: 2 }, { status: "failed", count: 1 }],
  order_status: [{ status: "pending_confirmation", count: 3 }],
  recent_orders: [{ order_number: "LO-TEST-001", status: "pending_confirmation", payment_method: "COD", total_inr: 1000, created_at: "2026-12-18T00:00:00Z" }],
  inventory: [{ slug: "ghee", name_en: "A2 Ghee", label: "500g", sku: "GHEE-500", stock_qty: 2, price_inr: 1200 }],
  published_knowledge: [{ category: "shipping", title: "Shipping policy", question_patterns: "shipping | delivery policy", answer: "Approved shipping policy." }],
  published_products: [{ name_en: "A2 Ghee", production_method: "Bilona" }],
  contact_consent_aggregates: [{ whatsapp_opt_in: true, customer_count: 5 }, { whatsapp_opt_in: false, customer_count: 2 }],
  waitlist_status_aggregates: [{ status: "active", entry_count: 4 }],
  weekly_order_aggregates: [{ week: "2026-12-14", order_count: 4, order_total_inr: 4000 }],
  popular_order_items: [{ item_title: "A2 Ghee", quantity_ordered: 5 }],
  published_site_content: [{ content_key: "about", title: "About" }],
  public_catalogue: [{ slug: "ghee", description_en: "A short description" }],
  published_content_titles: [{ content_key: "about", title: "About" }],
  b2b_enquiry_aggregates: [{ status: "open", enquiry_count: 2, requested_quantity: 20 }],
  corporate_enquiry_aggregates: [{ status: "open", enquiry_count: 1 }],
  catalogue: [{ slug: "ghee", sku: "GHEE-500", description_en: "", production_method: "Bilona", storage_instructions: "Cool and dry", stock_qty: 2, price_inr: 1200 }],
  fulfilment_status: [{ status: "processing", order_count: 2 }],
  payment_status: [{ payment_status: "paid", order_count: 2 }],
  return_reason_aggregates: [{ status: "requested", reason: "damaged", request_count: 1 }],
  supplier_directory: [{ name: "Supplier A", category: "Packaging", is_active: true }],
  monthly_order_totals: [{ month: "2026-12-01", order_count: 4, order_total_inr: 4000 }],
  refund_totals: [{ refund_method: "gateway", refunded_inr: 100, refund_count: 1 }],
  expense_totals: [{ category: "Packaging", expense_inr: 200, expense_count: 1 }],
  batch_records: [{ batch_code: "B-1", product_slug: "ghee", is_approved: false, lab_report_url: null, best_before_date: "2026-01-01" }],
  published_content_health: [{ content_key: "about", title: "About", updated_at: "2026-01-01" }],
  catalogue_health: [{ active_products: 4, total_products: 5 }],
};

test("every registered agent has one unique deterministic executable skill", () => {
  const skills = registry.list();
  assert.equal(skills.length, LADO_AGENT_DEFINITIONS.length);
  assert.equal(skills.length, 16);
  assert.equal(skills.length + LADO_CUSTOMER_SKILL_CATALOG.length, 61);
  assert.equal(new Set(skills.map((skill) => skill.id)).size, skills.length);
  assert.deepEqual(skills.map((skill) => skill.agentKey).sort(), LADO_AGENT_DEFINITIONS.map((agent) => agent.key).sort());
  for (const skill of skills) {
    assert.equal(skill.executionMode, "deterministic_no_ai");
    assert.equal(skill.implementation, "agent_workflow_handler");
    assert.equal(skill.aiProviderCalled, false);
    assert.equal(skill.externalActionsEnabled, false);
    assert.equal(skill.approvalGate, "task_policy_before_execution");
    assert.equal(skill.version, 1);
    assert.ok(skill.allowedActions.length > 0);
    assert.equal(skill.inputSchema.type, "object");
    assert.equal(skill.outputSchema.type, "object");
    assert.ok(skill.errorHandling.length > 0);
  }
});

test("all existing repository skill guides are registered as reference-only and mapped to real agents", () => {
  const knownAgents = new Set(LADO_AGENT_DEFINITIONS.map((agent) => agent.key));
  assert.equal(LADO_REFERENCE_SKILL_GUIDES.length, 23);
  for (const guide of LADO_REFERENCE_SKILL_GUIDES) {
    assert.equal(guide.executionMode, "instruction_reference");
    assert.equal(guide.referenceOnly, true);
    assert.equal(guide.modelRequiredForListing, false);
    assert.ok(guide.sourcePath.endsWith("SKILL.md"));
    assert.ok(guide.sourceUrl.startsWith("https://github.com/thetharparkarpilani/ladoorganics/blob/main/"));
    assert.ok(guide.targetAgents.length > 0);
    for (const agentKey of guide.targetAgents) assert.ok(knownAgents.has(agentKey), agentKey);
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

test("agent skill runtime rejects malformed input before evaluating a workflow", () => {
  assert.throws(() => registry.execute({
    agentKey: "central-manager",
    agentName: "Central AI Manager",
    title: " ",
    instruction: "Read the business records",
    context,
  }), /Invalid input for deterministic agent skill/);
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
  assert.match(controlPlane, /referenceSkills: LADO_REFERENCE_SKILL_GUIDES/);
  assert.match(dashboard, /Deterministic Skill Library/);
  assert.match(dashboard, /Reference Skill Guides/);
  assert.match(dashboard, /Input \/ output contract/);
  assert.match(dashboard, /setSkills\(data\.skills \|\| \[\]\)/);
  assert.match(worker, /agentSkillRegistry\.execute/);
  assert.match(worker, /skill_id: skillExecution\.skillId/);
  assert.match(worker, /approval_gate: skillExecution\.approvalGate/);
  assert.ok(worker.indexOf("await evaluateTaskPolicy(task)") < worker.indexOf("agentSkillRegistry.execute"));
});
