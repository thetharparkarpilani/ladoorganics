import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [planner, migration, route, ui, page, roadmap] = await Promise.all([
  read("src/lib/central-ai-platform.ts"),
  read("db/migrations/042_central_ai_mission_control.sql"),
  read("src/app/api/admin/ai/control-plane/route.ts"),
  read("src/components/AdminAIMissionControl.tsx"),
  read("src/app/admin/ai/mission-control/page.tsx"),
  read("docs/CENTRAL_AI_ULTIMATE_ROADMAP.md"),
]);

assert.match(planner, /planCentralAIMission/);
assert.match(planner, /classifyCentralRisk/);
assert.match(planner, /missingInformation/);
assert.match(planner, /deterministic_plan_only/);
assert.match(planner, /requiresOwnerApproval/);
assert.match(migration, /central_ai_missions/);
assert.match(migration, /central_ai_mission_steps/);
assert.match(migration, /central_ai_knowledge_items/);
assert.match(migration, /central_ai_policy_rules/);
assert.match(migration, /central_ai_integrations/);
assert.match(migration, /central_ai_events/);
assert.match(migration, /central_ai_health_checks/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /REVOKE ALL PRIVILEGES/);
assert.match(route, /getAdminActor\(req, "staff"\)/);
assert.match(route, /planCentralAIMission/);
assert.match(route, /BEGIN/);
assert.match(route, /COMMIT/);
assert.match(route, /ROLLBACK/);
assert.match(route, /No work was executed/);
assert.match(ui, /Generate mission plan/);
assert.match(ui, /Integration readiness/);
assert.match(ui, /Execution boundaries/);
assert.match(ui, /No agent or external action was executed/);
assert.match(page, /AdminAIMissionControl/);
assert.match(roadmap, /Non-negotiable safety contract/);
assert.match(roadmap, /Acceptance gates/);
console.log("Central AI platform contracts passed.");
