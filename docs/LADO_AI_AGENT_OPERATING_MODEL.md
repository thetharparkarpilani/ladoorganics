# Lado Central AI — operating model

## Registered system
The control plane registers 16 logical roles: one Central Manager and 15 specialist agents. They share a queue and execution engine; they are not 16 separately billed model processes.

## Code-first by default — zero AI tokens
- Routine monitoring, counting, validation, aggregate analysis, exception detection and checklist generation run in deterministic TypeScript using allowlisted, read-only database snapshots.
- The standard agent worker does not require a Gemini API key and does not call an AI provider for routine tasks.
- Each result records its execution mode, provider/model attribution and whether an AI provider was called.
- No agent may infer missing business facts. If a required data source is unavailable, the result identifies the missing evidence rather than inventing it.
- The worker processes one task per invocation, uses bounded retries, and claims only authorized tasks for enabled/runtime-ready agents.
- PostgreSQL row locking prevents duplicate task claims. Read queries run in read-only transactions with a bounded statement timeout.
- Customer names, emails, phone numbers, addresses, user IDs and payment identifiers are excluded from agent snapshots.
- Agents cannot change live orders, inventory, customer data, payments, supplier records or website content. They cannot send, publish, purchase, refund, change prices or deploy.

## Separate task approval from AI permission
- A task may be safe to execute deterministically while its optional AI enrichment remains blocked.
- Selecting Local Gemma creates a separate \`requested_action='use_ai_tokens'\` approval. It does not enqueue a model job.
- The owner must approve the exact AI permission separately from any \`execute_task\` approval. Both approvals are bound to the task payload fingerprint and rechecked by the local worker.
- Rejecting AI permission leaves a manual deterministic task unaffected. A scheduled content-only request is cancelled when its AI permission is rejected or expires.
- The local worker does not claim agent-task jobs unless a current, fingerprint-valid owner AI permission exists. High-risk tasks also need a valid execution approval.
- Each Local Gemma worker ID is claimed atomically; a second process with the same ID is refused. Jobs left running after a crashed worker are requeued after the worker lease is stale, and executor run status is restored consistently across retries and graceful shutdown.
- The Local Gemma worker requires a direct PostgreSQL `DATABASE_URL` in the uncommitted `.env.local-worker` file for transactional lease and approval enforcement. It refuses model execution through the Supabase CLI fallback because that mode cannot hold row locks across statements. Never commit the database URL.
- Approval to use a model is never approval to publish or perform an external action.

## Ultimate AI model consent
- Ultimate AI defaults to Local Gemma and the per-goal AI permission checkbox starts unchecked.
- With the checkbox unchecked, deterministic specialist work may run, but content generation/research is paused and no model or API is called.
- The permission is reset after each submitted goal. The owner must explicitly authorize the selected engine for each new goal.
- Selecting Local Gemma never silently falls back to a cloud provider. Cloud Gemini use is available only when the owner explicitly selects a cloud-capable engine and checks the per-goal permission.
- Local Gemma jobs are queued for the connected local worker. If that worker is offline, jobs wait; the UI displays worker heartbeat and queue status.

## Runtime readiness and scheduling
- Runtime verification is a local deterministic self-check and does not call Gemini.
- A random \`CRON_SECRET\` of at least 32 characters protects the worker endpoint.
- Vercel Cron runs the daily scheduler. It creates deterministic read-only checks for enabled agents and two draft-only requests: one SEO blog draft for Marketing and one community post for Social Media.
- Each daily blog/community request appears in the owner approval inbox as a separate Local Gemma permission request. The scheduler does not create a model job or call a provider. The owner approves each request before Local Gemma is queued.
- Daily content outputs remain task drafts for review. They are not written to Blog Studio, the Community page, or social platforms and are never auto-published.
- The owner can manually trigger **Queue daily checks & draft approvals** in Agent Control. The operation is idempotent for the UTC day and reports how many content approval requests it created or skipped.
- Vercel Cron runs only on production deployments; Preview can be tested through the owner-only manual trigger when \`CRON_SECRET\` is configured. Hobby Cron is not a 24/7 guarantee; missed runs are not guaranteed to be backfilled.
- All agents remain owner-controlled. Enabling an agent does not grant it permission to use AI or perform external actions.

## Rollout and validation
1. Keep the existing migration 036 tables and approval history; this code-first change does not require a schema migration.
2. Configure the server-side \`CRON_SECRET\`.
3. Verify the code-first runtime in the owner console; no AI key is needed for this check.
4. Enable only the agents intended for use.
5. Confirm the local Gemma worker is online before expecting approved local drafts to complete.
6. Run the daily scheduler and inspect the two content approval requests. Confirm no local model job exists before owner approval.
7. Approve a test AI permission and confirm the local worker checks both the permission fingerprint and any required execution approval. Reject another request and confirm it is not generated.
8. For Ultimate AI, submit one content goal with the checkbox off and confirm no model/API call occurs; then explicitly enable it for a separate test goal and inspect the provider audit.
9. Run typecheck, agent contract tests, lint, production build and the repository's security/migration checks before merging.

## Emergency controls
Pause an agent immediately on unexpected output, repeated failures, permission drift or unapproved external communication. Disable the Vercel Cron schedule and rotate \`CRON_SECRET\` if the worker endpoint is suspected to be exposed.
