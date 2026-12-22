import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read=p=>readFile(new URL("../"+p,import.meta.url),"utf8");
const [migration,migration039,api,helper,automationUi,systemApi,systemUi,scheduler,shell,palette,verifyRoute,webhookRoute,ordersRoute]=await Promise.all([
 read("db/migrations/038_workflow_automation.sql"),read("db/migrations/039_event_driven_automation.sql"),read("src/app/api/admin/automations/route.ts"),read("src/lib/admin-automation.ts"),read("src/app/admin/automations/page.tsx"),read("src/app/api/admin/system/route.ts"),read("src/app/admin/system/page.tsx"),read("src/app/api/internal/agents/schedule/route.ts"),read("src/components/AdminShell.tsx"),read("src/components/AdminCommandPalette.tsx"),read("src/app/api/payments/verify/route.ts"),read("src/app/api/payments/webhook/route.ts"),read("src/app/api/orders/route.ts")
]);
assert.match(migration,/ENABLE ROW LEVEL SECURITY/g);assert.match(migration,/REVOKE ALL.*anon,authenticated/s);assert.match(migration,/idempotency_key TEXT UNIQUE/);assert.match(migration039,/order_paid/);assert.match(migration039,/stock_low/);
for(const metric of ["pending_orders","paid_orders_today","low_stock_variants","open_support_tickets","pending_agent_approvals","unapproved_batches"])assert.ok(helper.includes(metric));
assert.match(helper,/externalActionPerformed:false/);assert.match(helper,/automationConditionMatches/);assert.match(helper,/ON CONFLICT\(idempotency_key\) DO NOTHING/);
assert.match(api,/getAdminActor\(req,"operations"\)/);assert.match(api,/action==="set_enabled"/);assert.match(api,/action==="run"/);
assert.match(automationUi,/Save disabled workflow/);assert.match(automationUi,/Run now/);assert.match(automationUi,/Execution history/);
assert.match(systemApi,/SUPABASE_SERVICE_ROLE_KEY/);assert.match(systemApi,/secret values are never returned/i);assert.match(systemUi,/System Health/);
assert.match(helper,/triggerAutomationEvent/);assert.match(helper,/event_order_paid/);assert.match(helper,/event_stock_low/);assert.match(verifyRoute,/triggerAutomationEvent\("order_paid"/);assert.match(webhookRoute,/triggerAutomationEvent\("order_paid"/);assert.match(ordersRoute,/triggerAutomationEvent\("stock_low"/);assert.match(scheduler,/executeAutomationWorkflow/);assert.match(scheduler,/workflowRuns/);
assert.match(shell,/\/admin\/automations/);assert.match(shell,/\/admin\/system/);assert.match(palette,/\/admin\/automations/);assert.match(palette,/\/admin\/system/);
assert.doesNotMatch(helper,/fetch\(|sendNotification|razorpay|GEMINI_API_KEY/);
console.log("Roadmap phase contracts passed: RLS-protected workflows, allowlisted deterministic metrics, idempotent daily schedule, system diagnostics and admin navigation.");
