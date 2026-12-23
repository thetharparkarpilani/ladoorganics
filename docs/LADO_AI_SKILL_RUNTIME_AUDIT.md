# Lado AI skill runtime coverage audit

This note distinguishes executable code paths from catalogue metadata and reference material. Counts must not be presented as equivalent.

## Current implementation in PR #158

| Layer | Count | What it means |
|---|---:|---|
| Native customer skill handlers | 8 | Implemented in `src/lib/lado-customer-skills.ts`; selected by the deterministic matcher and executed by `executeLadoCustomerSkill`. |
| Customer route-skill catalogue entries | 37 | Versioned metadata entries describing deterministic resolvers already present in the concierge route. These are not 37 independent handlers in the customer skill registry. |
| Agent deterministic workflows | 16 | One registered deterministic workflow per agent definition, evaluated by `evaluateLadoAgentTask`. The specialist logic is read-only and draft-oriented. |
| Reference skill guides | 23 | Existing `SKILL.md` instruction documents indexed for discovery. They are references, not executable code skills. |

The combined customer catalogue count is 45 (8 native handlers plus 37 route-resolver entries). Together with 16 agent workflow entries, the catalogue displays 61 entries. It is **not accurate** to describe these as 61 independent skill-handler implementations.

## Runtime boundaries

- Customer deterministic handlers run before external model fallback. Existing catalogue, FAQ, policy, cart and page-context resolvers remain implemented in the concierge route and are catalogued separately.
- The 16 agent workflows produce internal read-only reports, drafts, recommendations and missing-information lists. They do not send messages, publish content, change prices, refund, mutate inventory or deploy.
- Agent task execution currently remains gated by an exact, unexpired owner approval bound to the task payload. This is stricter than the requested policy where safe read-only work may run automatically; changing that safely requires aligning task creation, approval claims, policy evaluation and tests together.
- The 23 reference guides do not become executable simply by being indexed in Mission Control.
- The Supabase approval-function migration in this PR is a migration file only; it has not been applied to production.

## Required next engineering work

1. Bring the 37 existing concierge resolvers under a single explicit skill dispatch interface, or retain them as a clearly-labelled legacy resolver layer until migrated.
2. Add per-skill execution tests that call each handler/resolver with valid, invalid, ambiguous and hostile input; do not count metadata-only records as executable handlers.
3. Align agent task creation and worker claiming with the permission model: safe read-only reports can run under an explicit `allow` policy; customer communication, publishing, financial operations, permission changes and production changes require exact owner approval.
4. Keep all task execution read-only/draft-only until each external action has its own permission, approval fingerprint, audit event and integration-specific tests.
5. Report only verified operational integrations as active. A registry entry or dashboard card alone is not proof of an operational agent.

This document is an implementation-coverage correction, not a claim that the outstanding items above are complete.
