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
- Server-side worker policy lookup, fail-closed behavior, current approval revalidation, policy-denied task cancellation and audit activity.
- Static impact preview with affected-area estimates, explicit non-execution notice and rollback considerations.
- Database-backed health heartbeat and scheduled daily monitor for database, agent queue, workforce and integration registry, with deduplicated alert events.
- Integration readiness is explicitly reported from connection state; seeded providers are not claimed as connected.
- Mission planning is plan-only; it does not trigger agent execution or external side effects.
- The current Vercel Hobby project permits daily cron jobs only, so proactive scheduled checks run daily; higher-frequency schedules require a Vercel plan that supports them.

## Acceptance gates
1. TypeScript, lint, unit/contract and production build pass.
2. Migration applies cleanly and RLS/revokes are verified.
3. Owner/manager access boundaries are tested for every endpoint.
4. Approval replay, expiry, target mismatch and concurrent approval tests pass.
5. Every agent action has a registered capability and policy.
6. GitHub workflow is validated in a non-production branch before production credentials are enabled.
7. Every external integration has a real connection health check; no placeholder counts as connected.
8. Production rollout requires review of the PR, migration and deployment plan.
