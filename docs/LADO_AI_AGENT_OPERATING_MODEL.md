# Lado Central AI — operating model

## Registered system
The first release registers 16 logical agents: one Central Manager and 15 specialist agents. These are role definitions sharing one Gemini provider, not 16 separately billed model processes.

## Draft-only runtime now implemented
- `/api/internal/agents/process` is a server-side worker invoked by Vercel Cron.
- The worker claims only tasks with an unexpired owner approval, an enabled agent and a verified runtime.
- PostgreSQL `FOR UPDATE SKIP LOCKED` prevents two invocations claiming the same task.
- The worker is limited to a 10-second function duration and processes one task per invocation to fit the current Vercel Hobby plan; the model call is time-bounded to eight seconds.
- A task is limited to three attempts with exponential backoff and a stale-running lease recovery window.
- The worker uses the existing server-side Gemini integration to produce structured drafts.
- Results and activity events are committed transactionally and shown in the admin console.
- The Central Manager can read agent/business status summaries and create specialist subtask records from its structured plan. Every delegated subtask receives its own pending owner approval and cannot run until separately approved and its specialist agent is enabled.
- Each specialist has a fixed, allowlisted PostgreSQL read-only adapter for its domain (e.g. order status, stock summaries, published product knowledge, enquiry aggregates, batch records and financial aggregates). Queries run inside a `BEGIN READ ONLY` transaction and deliberately exclude customer names, emails, phone numbers, addresses, user IDs and payment identifiers.
- The worker cannot modify live orders, inventory, customer data, payments, supplier records or website content. It cannot send, publish, purchase, refund, change prices or deploy.
- All outputs are explicitly marked draft-only and require human review.

## Safe initial state
- Every agent is seeded with enabled=false and runtime_ready=false.
- Owner must verify the Gemini provider connection and cron configuration from the admin console before runtime_ready is set.
- Owner must separately enable each agent. Managers cannot verify runtime or enable agents.
- Every task requires a separate owner approval before the worker may generate a draft.
- Runtime credentials remain server-side. The worker endpoint requires a CRON_SECRET bearer token of at least 32 characters.

## Scheduler
Vercel Cron is configured at `/api/internal/agents/process` once daily (00:00 UTC). The current schedule is deliberately conservative and compatible with low-cost hosting tiers. More frequent schedules require confirming the hosting plan's cron limits and monitoring budget before changing it.

## Approval boundaries
Owner approval is required for refunds, payments, bank or payout changes, price changes, publishing campaigns or social posts, supplier purchase commitments, customer-data exports, deletion, production code changes and compliance claims. Those external action adapters are not implemented in this draft-only release.

## Integration prerequisites for broader autonomy
Before connecting a specialist to a live business system, implement and test its explicit least-privilege tool adapters, idempotency, retry policy, rate limits, audit events, consent checks, data minimisation and failure escalation. Confirm provider credentials and account permissions for email, WhatsApp, payment, shipping, analytics and social platforms individually. A key being present does not prove an integration works.

## Rollout
1. Apply migration 036 to an isolated preview database and run the PostgreSQL migration integration test.
2. Configure `GEMINI_API_KEY` and a random `CRON_SECRET` (at least 32 characters) in the intended Vercel environment.
3. Verify the draft runtime from the owner-only admin console.
4. Enable only the draft agents intended for use.
5. Queue a low-risk task, approve it as owner, wait for the scheduled worker and inspect the result/audit event.
6. Validate retry and stale-task recovery, then inspect the preview in a browser.
7. Add live business integrations only as separate reviewed work with individual permission scopes and approval gates.

## Emergency controls
Pause an agent immediately on unexpected output, repeated failures, permission drift or unapproved external communication. Disable the Vercel Cron schedule and rotate the CRON_SECRET if the worker endpoint is suspected to be exposed.
