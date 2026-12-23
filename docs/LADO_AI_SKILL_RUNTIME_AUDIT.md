# Lado AI skill runtime coverage audit

This note distinguishes executable code paths from catalogue metadata and reference material. Counts must not be presented as equivalent.

## Current implementation in PR #158

| Layer | Count | What it means |
|---|---:|---|
| Native customer skill handlers | 8 | Implemented in `src/lib/lado-customer-skills.ts`; selected by the deterministic matcher and executed by `executeLadoCustomerSkill`. |
| Native customer handler aliases | 13 | Social-profile and navigation catalogue IDs routed through the native social-profile and navigation handlers; not independent handler functions. |
| Native safe fallback entry | 1 | Maps to the native `safeSkillFailure` fallback; not an independent handler function. |
| Legacy concierge route-resolver entries | 23 | Deterministic catalogue, knowledge, cart and context resolver IDs. Their route branches now pass the selected ID through `dispatchLadoCustomerSkillResolver` before returning a result. |
| Customer route-skill catalogue entries | 37 | The 13 aliases + 1 fallback + 23 legacy route-resolver entries above. |
| Agent deterministic workflow handlers | 16 | One executable deterministic workflow per agent definition, evaluated by `evaluateLadoAgentTask`. The specialist logic is read-only and draft-oriented. |
| Executable registry handlers | 24 | The 8 native customer handlers plus 16 agent workflow handlers. The 23 legacy route-resolver paths are separate existing code paths; the 13 aliases and fallback do not inflate the handler count. |
| Reference skill guides | 23 | Existing `SKILL.md` instruction documents indexed for discovery. They are references, not executable code skills. |

The combined customer catalogue count is 45 (8 native handlers plus 37 route-skill entries). Together with 16 agent workflow entries, the catalogue displays 61 entries. The 23 legacy resolver IDs are now accepted by the common dispatch boundary and are covered by a per-ID dispatch contract test. Their business logic remains in the concierge route and existing domain helpers rather than being split into 23 separate handler modules; the 13 aliases and one fallback point to existing native logic. It is **not accurate** to describe these as 61 independent skill-handler implementations. Mission Control now labels the implementation layer and reports executable handlers separately from route-resolver catalogue entries.

## Runtime boundaries

- Native customer-skill context is validated before matching: public social destinations and farm-map links must be credential-free HTTPS URLs; social labels/metadata are bounded and reject control/markup characters; WhatsApp digits must be a plausible 8–15 digit number and match the displayed contact. Invalid or unsafe context fails closed without producing customer actions.
- Dedicated native customer behavior tests cover all eight native handlers and navigation destinations, supported locales, unknown intents, message-size boundaries, malformed context and hostile URL/contact metadata. The new retrieval contract suite tests verified FAQ matching for product, shipping, returns, payment, checkout and privacy topics; low-confidence and ambiguous matches fail closed, and the single-keyword fallback rejects multi-topic requests. The conversation contract suite covers greeting, capabilities, gratitude, goodbye, history-based continuation and page-aware responses across supported locales. The live-catalogue/cart helper module is split from database I/O and has unit coverage for active product listing, localized names, product/alias price lookup, ambiguity clarification, unavailable/malformed stock and prices, explicit add intent, pack selection, stock validation, safe catalogue formatting and published-content bounds. These tests are included in `test:all` and the blocking quality workflow.

- Native customer deterministic handlers run before external model fallback. Conversational intent, native customer handlers, live catalogue, verified FAQ, cart and keyword fallback all pass through `dispatchLadoCustomerSkillResolver`; the selected skill ID is validated against the registered catalogue before its local resolver result is returned.
- The dispatcher has no database, network or model dependency. It fails closed for unknown skill IDs and propagates resolver errors to the route's existing error boundary.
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

## Remaining operational and verification work

1. The legacy route-resolver surface now has focused pure-logic behavior coverage for verified FAQ/keyword retrieval, conversation intent, cart matching, live-catalogue formatting and published-content formatting. Database query execution and actual live catalogue/cart records still require environment-backed integration tests; the isolated helper tests use controlled fixtures. Website page-context and no-model fallback remain simple context/fallback adapters, not independent domain engines.
2. Verify actual database connectivity, `CRON_SECRET`, owner-enabled agent flags and runtime readiness in the deployed environment. A code registry entry is not evidence that a production agent is active.
3. No third-party carrier, social publishing, email/WhatsApp sending, payment/refund, accounting or CRM integration is activated by these deterministic handlers. The specialist workflows read the business snapshots supplied by the internal worker and produce drafts/reports only. For example, Shipping Manager does not yet call a carrier API.
4. Keep task execution read-only/draft-only until each external action has its own integration, least-privilege permission, exact approval fingerprint, audit event and integration-specific tests.
5. Apply migrations 045/046 only after owner review and explicit production approval. They are present in the PR and exercised in PostgreSQL integration tests; production Supabase has not been modified.
6. Merge and deploy only after all GitHub Actions checks pass and the owner explicitly approves the production release. The repository is connected to Vercel, so merging to `main` can trigger production deployment.

The PR therefore completes the common dispatch boundary and dispatch-contract coverage, but does not claim third-party integrations or production activation that have not been verified.
