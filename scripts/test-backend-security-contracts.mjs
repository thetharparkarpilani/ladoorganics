import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [migration, profileRoute, customerOrders, adminAuth, rateLimit, orders, webhook, webhookSignature, approvalSearchPathMigration] = await Promise.all([
  read("db/migrations/028_backend_security_and_indexes.sql"),
  read("src/app/api/dashboard/profile/route.ts"),
  read("src/app/api/dashboard/orders/route.ts"),
  read("src/lib/admin-auth.ts"),
  read("src/lib/rate-limit.ts"),
  read("src/app/api/orders/route.ts"),
  read("src/app/api/payments/webhook/route.ts"),
  read("src/lib/razorpay-webhook-signature.ts"),
  read("db/migrations/045_reassert_approval_function_search_paths.sql"),
]);

// Approval fingerprint helpers keep their function-level search_path hardened.
assert.match(approvalSearchPathMigration, /ALTER FUNCTION IF EXISTS public\.lado_agent_approval_fingerprint/i);
assert.match(approvalSearchPathMigration, /ALTER FUNCTION IF EXISTS public\.set_lado_agent_approval_fingerprint/i);
assert.equal((approvalSearchPathMigration.match(/SET search_path = pg_catalog, public, pg_temp/gi) || []).length, 2);

// Only the authenticated profile endpoint retains direct Data API privileges.
assert.match(migration, /REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated/i);
assert.match(migration, /GRANT SELECT, INSERT, UPDATE ON TABLE public\.customer_profiles TO authenticated/i);
assert.match(migration, /REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated/i);
assert.match(migration, /REVOKE ALL PRIVILEGES ON FUNCTION public\.get_my_customer_orders\(\)\s+FROM PUBLIC, anon, authenticated/i);
assert.match(migration, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE ALL ON TABLES FROM anon, authenticated/i);

// Profile access remains JWT-authenticated and owner-scoped by RLS.
assert.match(profileRoute, /Authorization: `Bearer \$\{accessToken\}`/);
assert.match(profileRoute, /rest\/v1\/customer_profiles/);
assert.match(migration, /USING \(\(SELECT auth\.uid\(\)\) = auth_user_id\)/i);
assert.equal(migration.split("lower(email) = lower((SELECT auth.jwt() ->> 'email'))").length - 1, 2);

// The public customer order route derives identity from the validated session;
// it does not accept a caller-supplied email or depend on a public RPC.
assert.match(customerOrders, /getCustomerIdentity\(req\)/);
assert.match(customerOrders, /WHERE o\.user_id = \$1::uuid/);
assert.doesNotMatch(customerOrders, /searchParams\.get\(["']email["']\)/i);

// Existing backend safety contracts must remain intact.
assert.match(adminAuth, /getAdminActor/);
assert.match(adminAuth, /hasAdminCapability/);
assert.match(rateLimit, /createHmac\("sha256"/);
assert.match(rateLimit, /status: 503/);
assert.match(orders, /idempotency-key/i);
assert.match(orders, /FOR UPDATE OF pv/);
assert.match(webhook, /verifyRazorpayWebhookSignature/);
assert.match(webhookSignature, /timingSafeEqual/);

// Every foreign key flagged by the live database advisor is covered.
for (const indexName of [
  "idx_bhunga_bookings_user_id",
  "idx_bookings_user_id",
  "idx_business_expenses_supplier_id",
  "idx_inventory_movements_batch_id",
  "idx_inventory_movements_supplier_id",
  "idx_reviews_user_id",
  "idx_sponsorships_cow_id",
  "idx_support_tickets_customer_user_id",
]) {
  assert.match(migration, new RegExp(`CREATE INDEX IF NOT EXISTS ${indexName}`, "i"));
}

// Bug-review regressions (2026-12): keep these fixes from silently reverting.
const [middlewareSrc, customerAuth, records, worker, cart, checkoutClient] = await Promise.all([
  read("src/middleware.ts"),
  read("src/lib/customer-auth.ts"),
  read("src/app/api/admin/records/route.ts"),
  read("src/app/api/internal/notifications/process/route.ts"),
  read("src/context/CartContext.tsx"),
  read("src/components/ManualCheckout.tsx"),
]);
// A transient Supabase failure must not clear the customer's session cookies.
assert.match(middlewareSrc, /transientFailure/);
// Webhook never swallows a mismatched or non-payable capture silently.
assert.match(webhook, /PAYMENT_AMOUNT_MISMATCH/);
assert.match(webhook, /PAYMENT_CAPTURED_ORDER_NOT_PAYABLE/);
// Stock rows are locked in a stable order so concurrent checkouts cannot deadlock.
assert.match(orders, /ORDER BY pv\.sku\s+FOR UPDATE OF pv/);
// Fire-and-forget pushes must be registered with waitUntil on serverless.
assert.doesNotMatch(orders, /void sendCustomerWebPush/);
assert.doesNotMatch(records, /void sendCustomerWebPush/);
// Customer identity requires a verified email and a bounded Supabase call.
assert.match(customerAuth, /AbortSignal\.timeout/);
assert.match(customerAuth, /email_confirmed_at/);
// Only owner/manager may modify an already-published traceability batch.
assert.match(records, /already published\. Only the owner or a manager can change it/);
assert.match(records, /UUID_PATTERN\.test\(id\) \|\| !BOOKING_STATUSES/);
// The notification worker drains a useful batch, retires stuck rows and keeps subjects as plain text.
assert.match(worker, /LIMIT 25/);
assert.match(worker, /Worker stopped during the final delivery attempt/);
assert.match(worker, /renderSubject/);
// Cart ceiling matches the order API limit; Razorpay checkout verifies on the server.
assert.match(cart, /MAX_UNITS_PER_ITEM = 20/);
assert.match(checkoutClient, /\/api\/payments\/verify/);

console.log("Backend security contracts passed: least-privilege grants, profile RLS, private order history, admin authorization, rate limits, checkout idempotency, webhook signatures and FK indexes.");
