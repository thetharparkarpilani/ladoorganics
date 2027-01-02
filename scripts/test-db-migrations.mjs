import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for migration tests.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const run = (sql, params) => pool.query(sql, params);

try {
  await run("CREATE EXTENSION IF NOT EXISTS pgcrypto");
  await run("DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$");
  await run("DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$");
  await run("CREATE SCHEMA IF NOT EXISTS auth");
  await run("GRANT USAGE ON SCHEMA auth TO anon, authenticated");
  await run("CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$");
  await run("CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$");

  await run("CREATE TABLE public.customer_profiles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), auth_user_id uuid NOT NULL, email text NOT NULL)");
  await run("ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY");
  await run("CREATE TABLE public.bhunga_bookings (user_id uuid)");
  await run("CREATE TABLE public.bookings (user_id uuid)");
  await run("CREATE TABLE public.business_expenses (supplier_id uuid)");
  await run("CREATE TABLE public.inventory_movements (batch_id uuid, supplier_id uuid)");
  await run("CREATE TABLE public.reviews (user_id uuid)");
  await run("CREATE TABLE public.sponsorships (cow_id uuid)");
  await run("CREATE TABLE public.support_tickets (customer_user_id uuid)");
  await run("CREATE TABLE public.products (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE NOT NULL, name_en text NOT NULL, description_en text NOT NULL, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now())");
  await run("CREATE FUNCTION public.get_my_customer_orders() RETURNS TABLE(order_id uuid) LANGUAGE sql SECURITY DEFINER AS $$ SELECT NULL::uuid WHERE false $$");
  await run("GRANT EXECUTE ON FUNCTION public.get_my_customer_orders() TO authenticated");

  const migration028 = await readFile(new URL("../db/migrations/028_backend_security_and_indexes.sql", import.meta.url), "utf8");
  const migration029 = await readFile(new URL("../db/migrations/029_catalogue_taxonomy_and_notification_outbox.sql", import.meta.url), "utf8");
  const migration036 = await readFile(new URL("../db/migrations/036_lado_autonomous_agents.sql", import.meta.url), "utf8");
  await run(migration028);
  await run(migration029);
  await run(migration036);
  const migration038 = await readFile(new URL("../db/migrations/038_workflow_automation.sql", import.meta.url), "utf8");
  await run(migration038);
  const migration039 = await readFile(new URL("../db/migrations/039_event_driven_automation.sql", import.meta.url), "utf8");
  await run(migration039);
  const migration042 = await readFile(new URL("../db/migrations/042_central_ai_mission_control.sql", import.meta.url), "utf8");
  await run(migration042);
  const migration043 = await readFile(new URL("../db/migrations/043_approval_action_fingerprints.sql", import.meta.url), "utf8");
  await run(migration043);
  const migration044 = await readFile(new URL("../db/migrations/044_pin_approval_function_search_paths.sql", import.meta.url), "utf8");
  await run(migration044);
  const migration045Approval = await readFile(new URL("../db/migrations/045_reassert_approval_function_search_paths.sql", import.meta.url), "utf8");
  await run(migration045Approval);
  const migration056 = await readFile(new URL("../db/migrations/056_expand_agents_to_24.sql", import.meta.url), "utf8");
  await run(migration056);
  // Idempotency check
  await run(migration056);

  await run("CREATE TABLE IF NOT EXISTS public.staff_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text NOT NULL,role text NOT NULL,is_active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
  await run("INSERT INTO public.staff_accounts(email,role,is_active) VALUES('owner@example.com','owner',TRUE)");
  await run("CREATE TABLE IF NOT EXISTS public.ai_knowledge (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),category text NOT NULL DEFAULT 'general',title text NOT NULL,question_patterns text NOT NULL,answer text NOT NULL,is_published boolean NOT NULL DEFAULT true,sort_order integer NOT NULL DEFAULT 100,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
  const publishedFaq = await run("INSERT INTO public.ai_knowledge(category,title,question_patterns,answer,is_published) VALUES('support','Published FAQ test','where can I get help','Contact the Lado Organics support team.',TRUE) RETURNING id::text");
  await run("INSERT INTO public.ai_knowledge(category,title,question_patterns,answer,is_published) VALUES('support','Unpublished FAQ test','hidden test','This must not enter verified knowledge.',FALSE)");
  const migration046 = await readFile(new URL("../db/migrations/046_seed_central_ai_published_faq_knowledge.sql", import.meta.url), "utf8");
  await run(migration046);
  const seededFaq = await run("SELECT owner_email,category,title,content,source_url,verification_status,verified_by,expires_at FROM public.central_ai_knowledge_items WHERE source_url=$1", ["legacy-ai-knowledge:" + publishedFaq.rows[0].id]);
  assert.equal(seededFaq.rows.length, 1);
  assert.equal(seededFaq.rows[0].owner_email, "owner@example.com");
  assert.equal(seededFaq.rows[0].category, "customer_support");
  assert.equal(seededFaq.rows[0].verification_status, "verified");
  assert.equal(seededFaq.rows[0].verified_by, "system:published-faq-migration");
  assert.ok(seededFaq.rows[0].expires_at, "Migrated FAQ knowledge must have a freshness expiry.");
  assert.match(seededFaq.rows[0].content, /where can I get help/);
  assert.match(seededFaq.rows[0].content, /Contact the Lado Organics support team/);
  await run(migration046);
  const idempotentFaqCount = await run("SELECT count(*)::int AS count FROM public.central_ai_knowledge_items WHERE source_url=$1", ["legacy-ai-knowledge:" + publishedFaq.rows[0].id]);
  assert.equal(idempotentFaqCount.rows[0].count, 1, "Published FAQ seeding must be idempotent.");

  await run("INSERT INTO public.central_ai_knowledge_items(owner_email,title,category,content,source_label,verification_status) VALUES('other-owner@example.com','Other owner private fact','business','Private fact for a different owner.','test fixture','verified')");
  const knowledgeWorkerSource = await readFile(new URL("../src/lib/agent-queue-worker.ts", import.meta.url), "utf8");
  const knowledgeQueryMatch = knowledgeWorkerSource.match(/await read\("verified_business_knowledge", "([^"]+)"\)/);
  assert.ok(knowledgeQueryMatch, "Agent context must query verified owner-scoped knowledge.");
  const verifiedKnowledgeContext = await run(knowledgeQueryMatch[1]);
  assert.equal(verifiedKnowledgeContext.rows.length, 1);
  assert.equal(verifiedKnowledgeContext.rows[0].title, "Published FAQ test");
  await run("UPDATE public.ai_knowledge SET is_published=FALSE WHERE id=$1::uuid", [publishedFaq.rows[0].id]);
  await run(migration046);
  const staleFaq = await run("SELECT verification_status FROM public.central_ai_knowledge_items WHERE source_url=$1", ["legacy-ai-knowledge:" + publishedFaq.rows[0].id]);
  assert.equal(staleFaq.rows[0].verification_status, "stale", "Unpublished source FAQs must be removed from verified agent context.");
  const staleKnowledgeContext = await run(knowledgeQueryMatch[1]);
  assert.equal(staleKnowledgeContext.rows.length, 0);
  const connectCardMigration = await readFile(new URL("../supabase/migrations/20261223051556_connect_card_engagement.sql", import.meta.url), "utf8");
  await run(connectCardMigration);
  const connectEventAccess = await run(`SELECT c.relrowsecurity AS rls,
    has_table_privilege('anon','public.connect_card_events','SELECT') AS anon_select,
    has_table_privilege('authenticated','public.connect_card_events','INSERT') AS auth_insert
    FROM pg_class c WHERE c.oid='public.connect_card_events'::regclass`);
  assert.deepEqual(connectEventAccess.rows[0], { rls: true, anon_select: false, auth_insert: false });
  const connectEventChecks = await run("SELECT conname FROM pg_constraint WHERE conrelid='public.connect_card_events'::regclass AND contype='c'");
  assert.ok(connectEventChecks.rows.length >= 2, "Connect Card events must have event/platform/slug validation constraints");
  const probeTask = await run("INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,requested_by,input) VALUES('central-manager','Fingerprint probe','Read-only fingerprint test','migration-test',$1::jsonb) RETURNING id::text", [JSON.stringify({ source: "migration-test", target: "before" })]);
  const probeTaskId = probeTask.rows[0].id;
  await run("INSERT INTO public.lado_agent_approvals(task_id,requested_action,risk_level,requested_by) VALUES($1::uuid,'execute_task','low','migration-test')", [probeTaskId]);
  const pendingFingerprint = await run("SELECT action_fingerprint,approved_fingerprint FROM public.lado_agent_approvals WHERE task_id=$1::uuid", [probeTaskId]);
  assert.ok(pendingFingerprint.rows[0].action_fingerprint);
  assert.equal(pendingFingerprint.rows[0].approved_fingerprint, null);
  await run("UPDATE public.lado_agent_approvals SET status='approved' WHERE task_id=$1::uuid", [probeTaskId]);
  const approvedFingerprint = await run("SELECT action_fingerprint=approved_fingerprint AS bound FROM public.lado_agent_approvals WHERE task_id=$1::uuid", [probeTaskId]);
  assert.equal(approvedFingerprint.rows[0].bound, true);
  await run("UPDATE public.lado_agent_tasks SET instruction='Changed after owner approval' WHERE id=$1::uuid", [probeTaskId]);
  const driftProbe = await run("SELECT a.action_fingerprint=public.lado_agent_approval_fingerprint(a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,t.title,t.instruction,t.input,t.requires_approval) AS still_valid FROM public.lado_agent_approvals a JOIN public.lado_agent_tasks t ON t.id=a.task_id WHERE t.id=$1::uuid", [probeTaskId]);
  assert.equal(driftProbe.rows[0].still_valid, false);
  const centralAiTables = await run("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1::text[])", [[
    "central_ai_missions", "central_ai_mission_steps", "central_ai_knowledge_items",
    "central_ai_policy_rules", "central_ai_integrations", "central_ai_events", "central_ai_health_checks"
  ]]);
  assert.equal(centralAiTables.rows.length, 7);
  const centralAiAccess = await run("SELECT c.relname,c.relrowsecurity AS rls,has_table_privilege('authenticated',c.oid,'SELECT') AS auth_select,has_table_privilege('anon',c.oid,'INSERT') AS anon_insert FROM pg_class c WHERE c.oid = ANY(ARRAY['public.central_ai_missions'::regclass,'public.central_ai_mission_steps'::regclass,'public.central_ai_knowledge_items'::regclass,'public.central_ai_policy_rules'::regclass,'public.central_ai_integrations'::regclass,'public.central_ai_events'::regclass,'public.central_ai_health_checks'::regclass])");
  assert.equal(centralAiAccess.rows.length, 7);
  assert.ok(centralAiAccess.rows.every((row) => row.rls === true && row.auth_select === false && row.anon_insert === false));
  const seededPolicies = await run("SELECT COUNT(*)::int AS total FROM public.central_ai_policy_rules");
  assert.equal(seededPolicies.rows[0].total, 8);
  const seededIntegrations = await run("SELECT COUNT(*)::int AS total FROM public.central_ai_integrations WHERE connection_status='not_configured'");
  assert.equal(seededIntegrations.rows[0].total, 8);
  const eventTriggerConstraints = await run("SELECT COUNT(*)::int AS total FROM pg_constraint WHERE conname IN ('automation_workflows_trigger_type_check','automation_workflows_metric_key_check','automation_runs_trigger_source_check')");
  assert.equal(eventTriggerConstraints.rows[0].total, 3);
  const agentRegistry = await run("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE enabled)::int AS enabled, COUNT(*) FILTER (WHERE runtime_ready)::int AS runtime_ready FROM public.lado_agents");
  assert.deepEqual(agentRegistry.rows[0], { total: 24, enabled: 0, runtime_ready: 0 });
  const agentCapabilities = await run("SELECT agent_key,allowed_actions FROM public.lado_agents ORDER BY agent_key");
  assert.equal(agentCapabilities.rows.length, 24);
  assert.ok(agentCapabilities.rows.every((agent) =>
    Array.isArray(agent.allowed_actions) && agent.allowed_actions.length > 0 &&
    agent.allowed_actions.every((action) => action.startsWith("read_") || action.startsWith("draft_") || action.startsWith("suggest_"))
  ));
  const agentAccess = await run("SELECT c.relrowsecurity AS rls, has_table_privilege('authenticated','public.lado_agents','SELECT') AS auth_select, has_table_privilege('anon','public.lado_agent_tasks','INSERT') AS anon_insert FROM pg_class c WHERE c.oid='public.lado_agents'::regclass");
  assert.deepEqual(agentAccess.rows[0], { rls: true, auth_select: false, anon_insert: false });

  // Execute the exact read-only provenance query used by the live agent worker.
  const workerSource = await readFile(new URL("../src/lib/agent-queue-worker.ts", import.meta.url), "utf8");
  const workerQueryStart = workerSource.indexOf("const readOnlyAuthorization = await db.query(");
  const workerTemplateStart = workerSource.indexOf("\`", workerQueryStart);
  const workerTemplateEnd = workerSource.indexOf("\`", workerTemplateStart + 1);
  assert.ok(workerQueryStart >= 0 && workerTemplateStart >= 0 && workerTemplateEnd > workerTemplateStart);
  const readOnlyAuthorizationSql = workerSource.slice(workerTemplateStart + 1, workerTemplateEnd);
  await run("UPDATE public.lado_agents SET enabled=TRUE,runtime_ready=TRUE WHERE agent_key='central-manager'");

  const claimQueryStart = workerSource.indexOf("const result = await client.query(", workerQueryStart);
  const claimTemplateStart = workerSource.indexOf("\`", claimQueryStart);
  const claimTemplateEnd = workerSource.indexOf("\`", claimTemplateStart + 1);
  assert.ok(claimQueryStart >= 0 && claimTemplateStart >= 0 && claimTemplateEnd > claimTemplateStart);
  const workerClaimSql = workerSource.slice(claimTemplateStart + 1, claimTemplateEnd);
  const claimProbeInput = { source: "daily-enabled-agent-schedule", execution_mode: "deterministic_no_ai", external_actions_enabled: false };
  const claimProbe = await run(
    "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES('central-manager','Worker claim probe','Read only worker claim probe','queued',FALSE,'system:enabled-agent-schedule',$1::jsonb) RETURNING id::text",
    [JSON.stringify(claimProbeInput)]
  );
  const claimedReadOnlyTask = await run(workerClaimSql, [3, 1]);
  assert.equal(claimedReadOnlyTask.rows.length, 1, "Worker claim query must claim a valid allowlisted read-only task.");
  assert.equal(claimedReadOnlyTask.rows[0].id, claimProbe.rows[0].id);
  assert.equal(claimedReadOnlyTask.rows[0].requires_approval, false);
  assert.equal(claimedReadOnlyTask.rows[0].automatic_read_only_authorized, true);

  const dailyTaskInput = { source: "daily-enabled-agent-schedule", execution_mode: "deterministic_no_ai", external_actions_enabled: false };
  const dailyTask = await run(
    "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES('central-manager','Daily read-only probe','Read only verified aggregates','running',FALSE,'system:enabled-agent-schedule',$1::jsonb) RETURNING id::text",
    [JSON.stringify(dailyTaskInput)]
  );
  const dailyAuthorization = await run(readOnlyAuthorizationSql, [
    dailyTask.rows[0].id, "central-manager", "Daily read-only probe", "Read only verified aggregates", JSON.stringify(dailyTaskInput)
  ]);
  assert.equal(dailyAuthorization.rows.length, 1, "Owner-enabled daily read-only work should pass provenance verification.");
  await run("UPDATE public.lado_agent_tasks SET instruction='Tampered task instruction' WHERE id=$1::uuid", [dailyTask.rows[0].id]);
  const tamperedDailyAuthorization = await run(readOnlyAuthorizationSql, [
    dailyTask.rows[0].id, "central-manager", "Daily read-only probe", "Read only verified aggregates", JSON.stringify(dailyTaskInput)
  ]);
  assert.equal(tamperedDailyAuthorization.rows.length, 0, "A task changed after claim must fail provenance verification.");
  const externalActionInput = { ...dailyTaskInput, external_actions_enabled: true };
  await run("UPDATE public.lado_agent_tasks SET instruction='Read only verified aggregates',input=$2::jsonb WHERE id=$1::uuid", [
    dailyTask.rows[0].id, JSON.stringify(externalActionInput)
  ]);
  const externalActionAuthorization = await run(readOnlyAuthorizationSql, [
    dailyTask.rows[0].id, "central-manager", "Daily read-only probe", "Read only verified aggregates", JSON.stringify(externalActionInput)
  ]);
  assert.equal(externalActionAuthorization.rows.length, 0, "A task that enables external actions must not use the read-only bypass.");

  const mission = await run(
    "INSERT INTO public.central_ai_missions(owner_email,title,objective,status,risk_level,plan,missing_information) VALUES('owner@example.com','Read-only mission probe','Review approved business aggregates','in_progress','medium','{}'::jsonb,'[]'::jsonb) RETURNING id::text"
  );
  const missionStep = await run(
    "INSERT INTO public.central_ai_mission_steps(mission_id,step_order,title,description,agent_key,status,risk_level,requires_owner_approval,execution_mode,depends_on) VALUES($1::uuid,1,'Review aggregate orders','Review aggregate orders','central-manager','queued','medium',FALSE,'plan_only','{}'::int[]) RETURNING id::text",
    [mission.rows[0].id]
  );
  const missionTaskInput = {
    source: "central-ai-mission",
    mission_id: mission.rows[0].id,
    mission_step_id: missionStep.rows[0].id,
    execution_mode: "deterministic_draft_only",
    external_actions_enabled: false,
  };
  const missionTask = await run(
    "INSERT INTO public.lado_agent_tasks(assigned_agent_key,title,instruction,status,requires_approval,requested_by,input) VALUES('central-manager','Review aggregate orders','Review aggregate orders','running',FALSE,'owner@example.com',$1::jsonb) RETURNING id::text",
    [JSON.stringify(missionTaskInput)]
  );
  const missionAuthorization = await run(readOnlyAuthorizationSql, [
    missionTask.rows[0].id, "central-manager", "Review aggregate orders", "Review aggregate orders", JSON.stringify(missionTaskInput)
  ]);
  assert.equal(missionAuthorization.rows.length, 1, "An owner-scoped, low/medium-risk plan-only mission step may run under allow policy.");
  await run("UPDATE public.central_ai_mission_steps SET requires_owner_approval=TRUE WHERE id=$1::uuid", [missionStep.rows[0].id]);
  const approvalRequiredMission = await run(readOnlyAuthorizationSql, [
    missionTask.rows[0].id, "central-manager", "Review aggregate orders", "Review aggregate orders", JSON.stringify(missionTaskInput)
  ]);
  assert.equal(approvalRequiredMission.rows.length, 0, "A mission step marked for owner approval cannot use the read-only bypass.");

  const approvalFunctionSearchPaths = await run(
    "SELECT proname,proconfig FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=ANY($1::text[])",
    [["lado_agent_approval_fingerprint", "set_lado_agent_approval_fingerprint"]]
  );
  assert.equal(approvalFunctionSearchPaths.rows.length, 2);
  assert.ok(approvalFunctionSearchPaths.rows.every((row) =>
    Array.isArray(row.proconfig) && row.proconfig.some((setting) =>
      String(setting).replace(/\s+/g, "") === "search_path=pg_catalog,public,pg_temp"
    )
  ), "Approval fingerprint functions must retain their pinned function-level search_path.");

  const workflowAccess = await run("SELECT c.relrowsecurity AS rls, has_table_privilege('authenticated','public.automation_workflows','SELECT') AS auth_select, has_table_privilege('anon','public.automation_runs','INSERT') AS anon_insert FROM pg_class c WHERE c.oid='public.automation_workflows'::regclass");
  assert.deepEqual(workflowAccess.rows[0], { rls: true, auth_select: false, anon_insert: false });

  const privileges = await run("SELECT " +
    "has_table_privilege('authenticated','public.customer_profiles','SELECT') AS profile_select, " +
    "has_table_privilege('authenticated','public.customer_profiles','INSERT') AS profile_insert, " +
    "has_table_privilege('authenticated','public.customer_profiles','UPDATE') AS profile_update, " +
    "has_table_privilege('authenticated','public.customer_profiles','TRUNCATE') AS profile_truncate, " +
    "has_table_privilege('authenticated','public.products','SELECT') AS product_select, " +
    "has_table_privilege('anon','public.products','SELECT') AS anon_product_select, " +
    "has_function_privilege('authenticated','public.get_my_customer_orders()','EXECUTE') AS rpc_execute");
  assert.deepEqual(privileges.rows[0], {
    profile_select: true, profile_insert: true, profile_update: true,
    profile_truncate: false, product_select: false, anon_product_select: false, rpc_execute: false
  });

  const policies = await run("SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='customer_profiles'");
  assert.equal(policies.rows.length, 3);
  const indexes = await run("SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname = ANY($1::text[])", [[
    "idx_bhunga_bookings_user_id", "idx_bookings_user_id", "idx_business_expenses_supplier_id",
    "idx_inventory_movements_batch_id", "idx_inventory_movements_supplier_id", "idx_reviews_user_id",
    "idx_sponsorships_cow_id", "idx_support_tickets_customer_user_id", "idx_notification_outbox_due"
  ]]);
  assert.equal(indexes.rows.length, 9);

  const outbox = await run("SELECT c.relrowsecurity AS rls, has_table_privilege('authenticated','public.notification_outbox','SELECT') AS auth_select FROM pg_class c WHERE c.oid='public.notification_outbox'::regclass");
  assert.deepEqual(outbox.rows[0], { rls: true, auth_select: false });
  await run("CREATE TABLE public.future_privilege_probe (id integer)");
  const future = await run("SELECT has_table_privilege('authenticated','public.future_privilege_probe','SELECT') AS can_select");
  assert.equal(future.rows[0].can_select, false);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE authenticated");
    const ownerId = "11111111-1111-4111-8111-111111111111";
    await client.query("SELECT set_config('request.jwt.claim.sub',$1,true)", [ownerId]);
    await client.query("SELECT set_config('request.jwt.claims',$1,true)", [JSON.stringify({ email: "owner@example.com" })]);
    await client.query("INSERT INTO public.customer_profiles(auth_user_id,email) VALUES($1,$2)", [ownerId, "owner@example.com"]);
    const own = await client.query("SELECT email FROM public.customer_profiles");
    assert.equal(own.rows.length, 1);
    await assert.rejects(
      client.query("INSERT INTO public.customer_profiles(auth_user_id,email) VALUES($1,$2)", ["22222222-2222-4222-8222-222222222222", "other@example.com"]),
      /row-level security|policy/i
    );
    await client.query("ROLLBACK");
  } finally { client.release(); }

  console.log("PostgreSQL migration integration tests passed: grants, RLS, approval fingerprints, post-approval payload drift rejection, private Connect Card event ledger, and schema constraints.");
} finally { await pool.end(); }
