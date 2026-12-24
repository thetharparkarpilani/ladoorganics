---
name: lado-spec-planner
description: Use when scoping a new Lado Organics feature, database change, admin workflow, or multi-file refactor before writing code.
---

# Lado Organics Spec & Plan Breakdown (`spec-kit` + `addyosmani-agent-skills`)

## Planning Checklist
1. **Context Slice First (`lado-token-saver`):** Identify impacted routes, components, and `db/migrations/` files via `graphify-out/graph.json` or targeted `Select-String` queries—never scan unrelated folders or `scratch/` non-Next.js repos.
2. **Owner & Architecture Gates:**
   - Separate what needs Owner approval (prices, promo tiers, cancellations/refunds, `staff_accounts`, DNS, `main` release) from internal engineering work.
   - Check existing helpers (`db`, `getAdminActor`, `getCustomerIdentity`, `enforceRateLimit`, `sanitizeNextPath`) so new logic plugs cleanly into current contracts.
3. **Short Implementable Spec:**
   - **Goal & Non-Goals:** State exact user/admin outcome and explicitly exclude out-of-scope edits.
   - **Touchpoints:** Exact `src/` routes, client components, and additive `db/migrations/` needed.
   - **Edge Cases & Rollback:** Empty states, unauthenticated paths, preview vs production scoping, and test data cleanup (e.g., cancelling any QA test order).
   - **Acceptance Criteria:** Exact commands (`typecheck`, `lint`, contract suites, `build`) and live staging route verification steps.
