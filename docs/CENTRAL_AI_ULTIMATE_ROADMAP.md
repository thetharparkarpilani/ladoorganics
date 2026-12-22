# Lado Organics Central AI — Ultimate Platform Roadmap

## Product objective
Central AI is the owner-controlled operating system for Lado Organics. It coordinates deterministic specialist workflows, maintains inspectable business context, plans missions, and executes only actions for which the system has verified permissions and current owner approval.

## Architecture
1. Owner command centre: chat, mission control, approvals, task history and policy visibility.
2. Orchestrator: deterministic intent routing, mission planning, dependency graph, risk classification and result verification.
3. Agent workforce: capability registry, least-privilege tools, queue leases, checkpoints, retries, cancellation and evidence capture.
4. Policy and approval engine: deny-by-default for side effects, approval bound to action + target + payload hash + expiry, server-side revalidation and immutable audit.
5. Knowledge plane: structured records with source, verification status, freshness and owner.
6. Execution plane: isolated deterministic jobs; GitHub branch/PR/CI workflow; provider APIs only after secure connection.
7. Observability: events, health snapshots, run metrics, dead-letter handling, alerting and recovery.
8. Integrations: credential references only; secrets stay in provider secret stores and are never rendered in the UI.

## Delivery stages
- Stage A — Durable control plane: mission and step storage, policy catalogue, integration registry, event history, health telemetry.
- Stage B — Mission planner: deterministic objective decomposition, dependencies, risk and missing-information checks.
- Stage C — Agent workforce: dynamic capability registry, parallel-safe scheduling, leases, retries, checkpoints and worker recovery.
- Stage D — Approval engine: chat approvals and granular, expiring approvals bound to exact action details.
- Stage E — Developer studio: GitHub authorization, isolated branches, source diffs, tests, PR review, CI monitoring and approved deploy verification.
- Stage F — Business operations: connected order, inventory, customer, marketing, finance and compliance workflows.
- Stage G — Automation studio: trigger-condition-action workflows, dry runs, idempotency and owner-visible schedules.
- Stage H — Proactive operations: website/API health, failed email detection, inventory alerts, SEO checks and exception summaries.
- Stage I — Knowledge and simulation: source-backed retrieval, freshness checks, scenario preview and change impact analysis.
- Stage J — Production hardening: RLS, role checks, secret handling, rate limits, audit, backups, restore drills, load tests and rollback.

## Non-negotiable safety contract
- Unknown facts are reported as unknown; never inferred as verified.
- No customer message, public publication, price/catalogue mutation, refund, payment action, production code edit, merge or deployment without explicit owner approval for the exact action.
- Approval is checked on the server immediately before execution and expires.
- A plan is not an execution. A queued task is not a completed task. A success message requires evidence.
- All external actions are idempotent, logged and recoverable where the provider supports it.
- Routine workflows use deterministic TypeScript, SQL and existing system tools. No external LLM API is required for normal operation.
- Provider credentials are configured only in secure environment/secret stores. Never ask the owner to paste secrets into chat.

## Current repository delivery in this branch
- Additive migration 042 for missions, mission steps, structured knowledge, policy rules, integration registry, system events and health-check history.
- Deterministic mission planner and risk classifier.
- Authenticated Mission Control API and UI, linked from the main chat, admin navigation and command palette.
- Owner-managed knowledge vault with source references, unverified-by-default records and owner-only verification; specialist workers retrieve only verified, non-expired records.
- Server-side worker policy lookup, fail-closed behavior, policy-denied task cancellation and audit activity.
- Migration 043 binds every approval to an immutable action fingerprint covering action, risk, requester, assigned agent, task title, instruction, JSON payload and approval requirement. Approval time snapshots the approved fingerprint; worker claim and execution both recompute it and reject any post-approval target or payload drift.
- Existing approval rows were backfilled and validated; rows without a recoverable fingerprint are expired fail-closed. A PostgreSQL integration test proves a task instruction changed after approval no longer matches its approved fingerprint.
- Owner-triggered SMTP verification performs a TLS-capable SMTP connection/authentication handshake with bounded timeouts, updates the integration registry and health events, and explicitly sends no email. Credentials remain in Vercel environment secrets.
- Owner-triggered GitHub App verification signs a short-lived RS256 app JWT, exchanges it for an installation token, checks access to the configured repository and verifies Contents: write, Pull requests: write and Actions: read permissions. The installation token is never persisted or returned, and the check performs no repository writes.
- Owner-triggered Supabase verification uses the server-side secret to run an authenticated read-only REST query against the Central AI mission table, records health telemetry and never changes business data.
- Static impact preview with affected-area estimates, explicit non-execution notice and rollback considerations.
- Database-backed health heartbeat and scheduled daily monitor for database, agent queue, workforce and integration registry, with deduplicated alert events.
- Integration readiness is explicitly reported from connection state; seeded providers are not claimed as connected.
- Owner-only mission queueing for eligible deterministic plan-only steps; each step becomes a separate pending owner approval in the existing Agent Workforce inbox. No task runs merely because a mission was queued.
- Mission step status and evidence are updated by the deterministic worker; failed or policy-blocked mission steps mark the mission blocked for owner recovery review.
- Mission Control displays per-step agent, execution mode, approval/execution state and recorded evidence.
- The current Vercel Hobby project permits daily cron jobs only, so proactive scheduled checks run daily; higher-frequency schedules require a Vercel plan that supports them.

## Acceptance gates
1. TypeScript, lint, unit/contract and production build pass.
2. Migration applies cleanly and RLS/revokes are verified.
3. Owner/manager access boundaries are tested for every endpoint.
4. Approval records are now bound to an immutable action/target/payload fingerprint and checked during worker claim and execution. Remaining hardening: add concurrent-approval and replay integration tests for every legacy approval entry point.
5. Every agent action has a registered capability and policy.
6. GitHub App authorization is configured in the application runtime and its workflow is validated in a non-production branch before production credentials are enabled.
7. Every external integration has a real connection health check; no placeholder counts as connected.
8. Production rollout requires review of the PR, migration and deployment plan.


## Remaining external dependencies and unfinished stages
- The connected GitHub connector installation grants this assistant repository access; it does not provide an application credential that the deployed Lado runtime can use. The Vercel project has no GitHub App runtime credentials. The owner must create/install a GitHub App and securely configure `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, and `GITHUB_APP_PRIVATE_KEY` (optionally `GITHUB_REPOSITORY`). Then use Mission Control → Integration readiness → Verify GitHub App permissions. Only after a successful check should the isolated branch/PR/CI workflow be enabled.
- SMTP settings exist in Vercel, but the email integration registry has no validated health-check handshake or owner-approved send workflow. Do not mark it connected based only on environment variable presence.
- WhatsApp, payment, shipping and analytics provider integrations remain not configured until their respective provider authorization and live health checks are implemented.
- The mission queue currently supports deterministic plan-only specialist tasks and sends them to the existing owner approval inbox. Code changes, production changes, publishing, customer communication, catalogue mutations and money movement remain blocked from this mission executor.
- The current mission planner uses deterministic keyword decomposition and is not an unrestricted natural-language reasoning engine. It must continue to report missing information rather than inventing details.
- Mission execution recovery currently marks failed/policy-blocked steps for review; automatic safe compensation, checkpoint replay and complete dependency-aware resumption remain future work.
- Approval records still need canonical payload fingerprints and target binding across all task-creation and approval entry points before any side-effect executor is enabled.
- Scheduled monitoring remains daily on the connected Vercel Hobby plan.


## Approval integrity update (migration 043)
- `lado_agent_approvals.action_fingerprint` is set by a database trigger at approval-request creation and is immutable thereafter.
- `approved_fingerprint` is set by the trigger only on the pending-to-approved transition.
- The fingerprint binds action, risk level, approval requester, task requester, agent target, task title, instruction, JSON input and `requires_approval`.
- The worker requires the approved fingerprint to equal both the stored request fingerprint and the recomputed live task fingerprint at claim time and immediately before execution.
- Existing production rows: 30/30 fingerprinted; 30/30 approved rows carry a matching approval snapshot; 0 active approvals lack fingerprints.
- The SMTP connection test validates transport/auth only. It never sends a test email and cannot be interpreted as permission to send customer communications.


## Runtime integration setup
### GitHub App
Create a GitHub App for the Lado Organics repository and install it only on `thetharparkarpilani/ladoorganics`. Grant:
- Contents: Read and write
- Pull requests: Read and write
- Actions: Read-only
- Metadata: Read-only (GitHub requires this baseline)

Configure the following as encrypted Vercel Production environment variables; never paste private keys into chat or commit them:
- `GITHUB_APP_ID`
- `GITHUB_APP_INSTALLATION_ID`
- `GITHUB_APP_PRIVATE_KEY` (PEM private key; multiline or literal `\\n` supported)
- Optional `GITHUB_REPOSITORY=thetharparkarpilani/ladoorganics`

Mission Control's GitHub verification mints a short-lived installation token in memory, checks repository access and permissions, then discards the token. It does not create branches, commits, pull requests or deployments.


### Supabase runtime verification
Mission Control → Integration readiness → Verify Supabase API performs a single authenticated read-only request to `central_ai_missions`. It uses `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) and the server-only `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`). The key is never returned to the browser or stored in integration metadata.
