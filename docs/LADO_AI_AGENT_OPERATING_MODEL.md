# Lado Central AI — operating model

## Registered system
The control plane registers 16 logical roles: one Central Manager and 15 specialist agents. They share a queue and execution engine; they are not 16 separately billed model processes.

## Code-first by default — zero AI tokens
- Routine monitoring, counting, validation, aggregate analysis, exception detection and checklist generation run in deterministic TypeScript using allowlisted, read-only database snapshots.
- The standard agent worker does not require a Gemini API key and does not call an AI provider for routine tasks.
- Each result records its execution mode and whether an AI provider was called.
- No agent may infer missing business facts. If a required data source is unavailable, the result identifies the missing evidence rather than inventing it.
- The worker processes one task per invocation, uses bounded retries, and claims only owner-approved tasks for enabled/runtime-ready agents.
- PostgreSQL row locking prevents duplicate task claims. Read queries run in read-only transactions with a bounded statement timeout.
- Customer names, emails, phone numbers, addresses, user IDs and payment identifiers are excluded from agent snapshots.
- Agents cannot change live orders, inventory, customer data, payments, supplier records or website content. They cannot send, publish, purchase, refund, change prices or deploy.

## AI is opt-in, per task
- Tasks involving original copy, creative concepts, translation, ambiguous free-text interpretation or other generative work pause before any provider request.
- The worker creates a separate approval with `requested_action='use_ai_tokens'` and marks the task `needs_approval`.
- The owner must approve that exact AI permission separately from the original task execution approval.
- Rejection cancels the task. Pending permission means zero provider requests and zero tokens.
- Only an approved, task-specific AI permission allows the Gemini gateway call. The provider key remains server-side.
- AI outputs remain drafts for owner review; approval to use AI is not approval to publish or perform an external action.
- No automatic provider fallback, alternate paid provider, or unapproved retry is permitted by this agent workflow.

## Runtime readiness and scheduling
- Runtime verification is a local deterministic self-check and does not call Gemini.
- A random `CRON_SECRET` of at least 32 characters protects the worker endpoint.
- The owner can click **Schedule daily checks now** in the admin console; the operation is idempotent for the UTC day and also dispatches any existing approved queue. Vercel Cron creates one daily read-only task per enabled agent and the bounded worker chain drains the approved queue. Vercel Cron runs only on production deployments; Preview can be tested through the owner-only manual trigger when `CRON_SECRET` is configured. Hobby Cron is not a 24/7 guarantee; missed runs are not guaranteed to be backfilled.
- All agents remain owner-controlled. Enabling an agent does not grant it permission to use AI or perform external actions.

## Rollout and validation
1. Keep the existing migration 036 tables and approval history; this code-first change does not require a schema migration.
2. Configure the server-side `CRON_SECRET`.
3. Verify the code-first runtime in the owner console; no AI key is needed for this check.
4. Enable only the agents intended for use.
5. Wait for the daily scheduler or queue a manual routine task. Scheduled checks are auto-approved only because the owner enabled that agent; confirm the result says `deterministic_no_ai` and `ai_provider_called=false`.
6. Queue a genuinely generative task. Confirm it pauses with a separate `use_ai_tokens` approval and makes no provider call.
7. Reject that approval and confirm no provider call occurs. For a positive test, explicitly approve a test task's AI permission and inspect its audit record.
8. Run typecheck, agent contract tests, lint, production build and the repository's security/migration checks before merging.

## Emergency controls
Pause an agent immediately on unexpected output, repeated failures, permission drift or unapproved external communication. Disable the Vercel Cron schedule and rotate `CRON_SECRET` if the worker endpoint is suspected to be exposed.
