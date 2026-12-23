# Lado AI skill runtime coverage audit

This note distinguishes executable code paths from catalogue metadata and reference material. Counts must not be presented as equivalent.

## Current implementation in PR #158

| Layer | Count | What it means |
|---|---:|---|
| Native customer skill handlers | 8 | Implemented in `src/lib/lado-customer-skills.ts`; selected by the deterministic matcher and executed by `executeLadoCustomerSkill`. |
| Native customer handler aliases | 13 | Social-profile and navigation catalogue IDs routed through the native social-profile and navigation handlers; not independent handler functions. |
| Native safe fallback entry | 1 | Maps to the native `safeSkillFailure` fallback; not an independent handler function. |
| Legacy concierge route-resolver entries | 23 | Deterministic catalogue, knowledge, cart and context resolver IDs executed by existing concierge route branches, but not yet extracted behind the unified customer skill registry. |
| Customer route-skill catalogue entries | 37 | The 13 aliases + 1 fallback + 23 legacy route-resolver entries above. |
| Agent deterministic workflow handlers | 16 | One executable deterministic workflow per agent definition, evaluated by `evaluateLadoAgentTask`. The specialist logic is read-only and draft-oriented. |
| Executable registry handlers | 24 | The 8 native customer handlers plus 16 agent workflow handlers. The 23 legacy route-resolver paths are separate existing code paths; the 13 aliases and fallback do not inflate the handler count. |
| Reference skill guides | 23 | Existing `SKILL.md` instruction documents indexed for discovery. They are references, not executable code skills. |

The combined customer catalogue count is 45 (8 native handlers plus 37 route-skill entries). Together with 16 agent workflow entries, the catalogue displays 61 entries. The 23 legacy resolver paths execute in the existing concierge route but are not yet individually dispatched by the unified registry; the 13 aliases and one fallback point to existing native logic. It is **not accurate** to describe these as 61 independent skill-handler implementations. Mission Control now labels the implementation layer and reports executable handlers separately from route-resolver catalogue entries.

## Runtime boundaries

- Native customer deterministic handlers run before external model fallback. Existing catalogue, FAQ, policy, cart and page-context resolvers also execute in the concierge route and are catalogued separately.
- The 16 agent workflows produce internal read-only reports, drafts, recommendations and missing-information lists. They do not send messages, publish content, change prices, refund, mutate inventory or deploy.
- Routine read-only agent work can run without a per-task approval only when the task is positively allowlisted: the agent must be enabled and runtime-ready; the source and execution mode must match the deterministic scheduler or an owner-scoped plan-only mission; external actions must be disabled; and the persisted task/mission payload must match exactly.
- The worker revalidates the no-approval task snapshot and source immediately before executing the deterministic workflow. It also checks the explicit `read_only_business_data` policy. Missing/disabled/denying policy, changed payloads, untrusted sources or missing runtime readiness fail closed.
- Queueing or retrying an owner-scoped mission schedules the policy-gated worker when `CRON_SECRET` is configured. If dispatch credentials are unavailable, the API reports that work remains queued for the configured scheduler rather than claiming it ran.
- Mission steps marked for owner approval, and all high/critical mission steps, continue to require an unexpired exact owner approval. Manually created and delegated tasks remain approval-gated. Rejected, expired or altered approvals do not authorise execution.
- Mission queueing reclassifies the saved objective at execution time, raises mission/step risk to the highest applicable level, and refuses to queue stale stored steps when the current plan routes the objective to a different specialist. Community/social posting requests are routed to the social-media specialist as plan-only drafts and require owner approval.
- Customer communication, public publishing, financial operations, permissions/secrets and production changes are not enabled by this read-only runtime.
- PostgreSQL integration tests execute the worker's actual read-only claim and provenance queries against the migration test database, including tampered task payloads, external-action flags and mission approval flags.
- The 23 reference guides do not become executable simply by being indexed in Mission Control.
- Migration 046 copies only already-published customer FAQ records into the owner-scoped Central AI knowledge vault, marks the snapshot as verified with explicit migration provenance and a 180-day freshness expiry, refreshes on rerun, and marks unpublished/deleted source FAQs stale. The agent worker loads only verified items belonging to the active owner. The migration is included for review but has not been applied to production.

## Remaining engineering work

1. Bring the 37 existing concierge resolvers under a single explicit skill dispatch interface, or retain them as a clearly labelled legacy resolver layer until migrated.
2. Add direct per-resolver execution tests that call each legacy resolver with valid, invalid, ambiguous and hostile input; current coverage verifies the resolver mapping, route ordering and key end-to-end skill behaviors.
3. Keep all task execution read-only/draft-only until each external action has its own permission, approval fingerprint, audit event and integration-specific tests.
4. Report only verified operational integrations as active. A registry entry or dashboard card alone is not proof of an operational agent.

This document is an implementation-coverage correction, not a claim that the outstanding items above are complete.
