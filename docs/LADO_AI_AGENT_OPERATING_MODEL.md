# Lado Central AI — operating model

## Registered system
The first release registers 16 logical agents: one Central Manager and 15 specialist agents. These are role definitions, not 16 separately billed model processes. A shared orchestrator should dispatch bounded tasks to specialist roles only when required.

## Safe initial state
- Every agent is seeded with enabled=false and runtime_ready=false.
- The initial admin console can inspect the registry, queue a task for review, and pause an enabled agent.
- Enabling an agent is rejected until its runtime readiness flag is set by a verified deployment process.
- The initial release deliberately has no task-execution worker. Queued tasks are records, not promises of autonomous execution.
- Every queued task requires approval before any future execution.
- Runtime credentials must remain server-side.

## Approval boundaries
Owner approval is required for refunds, payments, bank or payout changes, price changes, publishing campaigns or social posts, supplier purchase commitments, customer-data exports, deletion, production code changes and compliance claims. Routine internal reads and deterministic status checks may become autonomous after tests and least-privilege scopes are in place.

## Integration prerequisites
Before enabling a specialist, implement and test its explicit tool adapters, idempotency, retry policy, rate limits, audit events, consent checks, data minimisation, and failure escalation. Confirm provider credentials and account permissions for email, WhatsApp, payment, shipping, analytics and social platforms individually; a key being present does not prove an integration works.

## Rollout
1. Apply migration 036 to an isolated preview database and run the PostgreSQL migration integration test.
2. Verify admin access denial for non-owner/non-manager accounts.
3. Add the Central Manager model runtime and a strict tool allowlist.
4. Enable read-only order and inventory agents first.
5. Add draft-only customer and marketing agents; require approval for sending or publishing.
6. Add write-capable order and stock workflows only after idempotency and rollback tests.
7. Review audit logs and error rates before enabling any 24/7 schedule.

## Emergency controls
Pause an agent immediately on unexpected actions, repeated failures, permission drift or unapproved external communication. Disable the scheduler and revoke the affected provider credential if the incident cannot be contained through the admin console.
