import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyCentralRisk, maxCentralRisk, planCentralAIMission } from "../src/lib/central-ai-platform.ts";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [planner, migration, approvalMigration, route, ui, page, roadmap, shell, palette, worker, monitor, internalAuth, vercelConfig] = await Promise.all([
  read("src/lib/central-ai-platform.ts"),
  read("db/migrations/042_central_ai_mission_control.sql"),
  read("db/migrations/043_approval_action_fingerprints.sql"),
  read("src/app/api/admin/ai/control-plane/route.ts"),
  read("src/components/AdminAIMissionControl.tsx"),
  read("src/app/admin/ai/mission-control/page.tsx"),
  read("docs/CENTRAL_AI_ULTIMATE_ROADMAP.md"),
  read("src/components/AdminShell.tsx"),
  read("src/components/AdminCommandPalette.tsx"),
  read("src/app/api/internal/agents/process/route.ts"),
  read("src/app/api/internal/central-ai/monitor/route.ts"),
  read("src/lib/internal-auth.ts"),
  read("vercel.json"),
]);

assert.match(planner, /planCentralAIMission/);
assert.match(planner, /classifyCentralRisk/);
assert.match(planner, /missingInformation/);
assert.match(planner, /deterministic_plan_only/);
assert.match(planner, /static_preview/);
assert.match(planner, /rollbackConsiderations/);
assert.match(ui, /Static impact simulation/);
assert.match(ui, /Rollback considerations/);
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
assert.match(route, /central_ai_health_checks/);
assert.match(route, /jsonb_agg\(jsonb_build_object/);
assert.match(route, /AS steps/);
assert.ok(route.includes("save_knowledge"));
assert.ok(route.includes("verify_knowledge"));
assert.ok(route.includes("queue_mission"));
assert.ok(route.includes("retry_mission_step"));
assert.ok(route.includes("check_email_connection"));
assert.ok(route.includes("check_github_connection"));
assert.ok(route.includes("check_supabase_connection"));
assert.match(route, /authenticated_read_only_rest_query/);
assert.match(route, /data_changed: false/);
assert.match(route, /GITHUB_APP_PRIVATE_KEY/);
assert.match(route, /createSign\("RSA-SHA256"\)/);
assert.match(route, /pull_requests !== "write"/);
assert.match(route, /No repository changes were made/);
assert.match(route, /installation_and_repository_access/);
assert.match(route, /transporter\.verify\(\)/);
assert.match(route, /No email was sent/);
assert.match(route, /SMTP_HOST/);
assert.match(route, /connection_status='connected'/);
assert.match(route, /Only the owner can resume a blocked mission step/);
assert.match(route, /step.status !== "blocked"/);
assert.match(route, /central-ai-mission-recovery/);
assert.match(route, /Only the owner can queue a mission/);
assert.match(route, /execution_mode !== "plan_only"/);
assert.match(route, /runtime_ready !== true/);
assert.match(route, /mission.step_queued/);
assert.match(route, /separate owner approval/);
assert.match(route, /BEGIN/);
assert.match(route, /COMMIT/);
assert.match(route, /ROLLBACK/);
assert.ok(route.includes("verification_status='verified'"));
assert.match(route, /BEGIN/);
assert.match(route, /COMMIT/);
assert.match(route, /ROLLBACK/);
assert.match(route, /No work was executed/);
assert.match(worker, /evaluateTaskPolicy/);
assert.match(worker, /central_ai_policy_rules/);
assert.match(worker, /ownerApprovalVerified/);
assert.match(worker, /action_fingerprint=a.approved_fingerprint/);
assert.match(worker, /lado_agent_approval_fingerprint/);
assert.match(worker, /approval.payload_mismatch/);
assert.match(worker, /Approval integrity check failed/);
assert.match(worker, /const invalidated = await client.query/);
assert.match(approvalMigration, /lado_agent_approval_fingerprint/);
assert.match(approvalMigration, /approved_fingerprint/);
assert.match(approvalMigration, /BEFORE INSERT OR UPDATE/);
assert.match(approvalMigration, /Approval invalidated/);
assert.match(worker, /savePolicyBlock/);
assert.match(worker, /task.policy_blocked/);
assert.match(worker, /verified_business_knowledge/);
assert.match(worker, /Verified owner-approved knowledge matches/);
assert.match(worker, /verification_status='verified'/);
assert.match(worker, /external_actions_taken: false/);
assert.match(worker, /dependency_step.status<>'completed'/);
assert.match(worker, /unnest\(current_step.depends_on\)/);
assert.match(worker, /central_ai_mission_steps SET status='completed'/);
assert.match(worker, /mission.step_completed/);
assert.match(worker, /missionId/);
assert.match(worker, /status='blocked'/);
assert.match(monitor, /central_ai_health_checks/);
assert.match(monitor, /central_ai_events/);
assert.match(monitor, /stale_running/);
assert.match(monitor, /externalActionsTaken: false/);
assert.ok(monitor.includes("isAuthorizedCronRequest(req)"));
assert.ok(internalAuth.includes("/^Bearer\\s+(.+)$/i"));
assert.ok(internalAuth.includes("timingSafeEqual"));
assert.equal(JSON.parse(vercelConfig).crons.find((item) => item.path === "/api/internal/central-ai/monitor")?.schedule, "0 1 * * *");
assert.match(ui, /Generate mission plan/);
assert.match(ui, /queueMission/);
assert.match(ui, /Queue safe steps for approval/);
assert.match(ui, /evidence items/);
assert.match(ui, /mission.steps.map/);
assert.match(ui, /Open approval inbox/);
assert.match(ui, /retryMissionStep/);
assert.match(ui, /Retry for approval/);
assert.match(ui, /Integration readiness/);
assert.match(ui, /checkEmailConnection/);
assert.match(ui, /checkGitHubConnection/);
assert.match(ui, /checkSupabaseConnection/);
assert.match(ui, /Verify Supabase API/);
assert.match(ui, /Verify GitHub App permissions/);
assert.match(ui, /Verify SMTP \(no email sent\)/);
assert.match(ui, /KNOWLEDGE VAULT/);
assert.match(ui, /Save unverified knowledge/);
assert.match(ui, /Owner verification requires a source reference/);
assert.match(ui, /Execution boundaries/);
assert.match(ui, /LIVE TELEMETRY/);
assert.match(ui, /Control-plane health/);
assert.ok(ui.includes("/admin/automations"));
assert.ok(ui.includes("/admin/agents"));
assert.ok(ui.includes("/admin/system"));
assert.match(ui, /No agent or external action was executed/);
assert.match(page, /AdminAIMissionControl/);
assert.ok(shell.includes("/admin/ai/mission-control"));
assert.ok(palette.includes("/admin/ai/mission-control"));
assert.match(roadmap, /Non-negotiable safety contract/);
assert.match(roadmap, /Acceptance gates/);

const readOnlyPlan = planCentralAIMission("Audit the storefront checkout and report verified blockers");
assert.equal(readOnlyPlan.executionMode, "deterministic_plan_only");
assert.equal(readOnlyPlan.riskLevel, "medium");
assert.ok(readOnlyPlan.steps.length >= 2);
assert.ok(readOnlyPlan.steps.every((step) => step.executionMode === "plan_only"));
assert.equal(readOnlyPlan.simulation.externalSideEffects, false);
assert.ok(readOnlyPlan.simulation.affectedAreas.length > 0);
const customerPlan = planCentralAIMission("Send customer email about the order");
assert.equal(customerPlan.riskLevel, "high");
assert.ok(customerPlan.missingInformation.length > 0);
assert.ok(customerPlan.steps.some((step) => step.requiresOwnerApproval));
assert.equal(classifyCentralRisk("Refund payment for an order"), "critical");
assert.equal(classifyCentralRisk("Publish a social media campaign"), "high");
assert.equal(classifyCentralRisk("Read current stock levels"), "low");
assert.equal(classifyCentralRisk("Deploy the website to production"), "critical");
assert.equal(classifyCentralRisk("Edit production code"), "critical");
assert.equal(classifyCentralRisk("Merge the release into main"), "critical");
assert.equal(classifyCentralRisk("Change the product price"), "critical");
assert.equal(classifyCentralRisk("Send a customer WhatsApp message"), "high");
const codeChangePlan = planCentralAIMission("Implement a new developer workspace feature");
assert.ok(codeChangePlan.steps.some((step) => step.executionMode === "code_change" && step.requiresOwnerApproval));

const communityPostPlan = planCentralAIMission("Post a welcome post to the community page with logo");
assert.equal(communityPostPlan.riskLevel, "high");
assert.equal(communityPostPlan.missingInformation.length, 0);
assert.ok(communityPostPlan.steps.some((step) => step.agentKey === "social-media-manager" && step.requiresOwnerApproval && step.executionMode === "plan_only"));
assert.equal(classifyCentralRisk("Prepare a post-delivery follow-up report"), "medium");
assert.equal(maxCentralRisk("low", "high"), "high");
assert.equal(maxCentralRisk("high", "critical"), "critical");
assert.match(route, /planCentralAIMission\(mission\.objective\)/);
assert.match(route, /classifyCentralRisk\(step\.objective\)/);
assert.match(route, /maxCentralRisk\(missionRisk/);
assert.match(route, /replanRequired: true/);
assert.match(route, /plannedSteps\.length !== storedSteps\.length/);
console.log("Central AI platform contracts passed.");
