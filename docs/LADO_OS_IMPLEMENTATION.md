# Lado OS — Roadmap implementation

## Delivered workspaces
- Cinematic IDE shell, searchable grouped navigation, command palette, pinned favorites, recent-route history and authenticated universal search across orders, customers and products.
- 3D command centre with authenticated business snapshots and operational activity.
- Existing commerce, inventory, batches, suppliers, expenses, customer, support, communication, analytics, community, content, staff, knowledge and agent workspaces.
- Workflow Studio for deterministic manual/daily automation.
- System Health for safe runtime and integration diagnostics.

## Deterministic Workflow Studio
- Configure manual, daily, order-paid and stock-low rules against a strict metric allowlist: pending orders, paid orders today, low-stock variants, open support tickets, pending agent approvals and unapproved batches.
- Paid-order events are emitted after successful server-side payment verification or a valid Razorpay capture webhook. Stock-low evaluation is emitted after a committed order deducts inventory.
- Event runs are idempotent by workflow, event type and payment/order event ID, so duplicate gateway webhooks cannot duplicate workflow execution.
- Conditions support greater-than, greater-than-or-equal, less-than, less-than-or-equal and equality.
- Workflows start disabled; owner/manager must explicitly enable them.
- Allowed outcomes are internal owner-review alerts and report drafts, recorded in an execution history.
- Daily runs use the protected Vercel cron scheduler and an idempotency key based on workflow and India-local date.
- No customer communication, order mutation, inventory mutation, refund, payment, publishing, purchase or AI-provider call is performed by this engine.

## System Health
- Authenticated diagnostics check PostgreSQL reachability and presence of cron, SMTP, analytics, Supabase auth, payment and storage configuration.
- Secret values are never returned to the browser.
- Presence checks do not prove a provider has accepted a message, completed a payment or served an upload.

## Security
- Automation tables have RLS enabled and direct anon/authenticated access revoked.
- Reads and writes go through server routes guarded by admin capability checks.
- Universal search requires operations capability, uses parameterized queries and returns only a bounded set of order/customer/product records; it does not expose a public search endpoint.
- Metric SQL is selected from a closed allowlist; user input never becomes SQL.
- Workflow runs are persisted and audited.
- Workflows are disabled by default and outcomes are internal-only.

## Existing capabilities and honest integration boundaries
The repository already contains commerce operations, inventory ledger, batch traceability, suppliers, expenses, support, customer directory, communications, analytics, community moderation, content management, staff roles, knowledge base and agent approval queue. This release adds the missing automation builder and infrastructure visibility rather than creating duplicate placeholder screens.

Email, payments, storage and analytics are reported by configuration presence only. Provider acceptance must be tested separately. Supabase Realtime is not marked active: the admin dashboard currently uses authenticated polling until realtime publication, RLS and client subscription configuration are verified. The 3D centre is a CSS/isometric experience, not a WebGL simulation.
