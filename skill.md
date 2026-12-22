# Lado Organics — Unified Skill Index

Use these reusable playbooks as operating procedures. The skills are designed to be portable across compatible Agent Skills environments (including Codex and eligible ChatGPT Skills workspaces) and are grounded in the Lado Organics repository.

## Existing Lado-specific skills

| Task | Skill |
|---|---|
| Homepage, brand experience, conversion and lead generation | `.agents/skills/homepage-conversion/SKILL.md` |
| Store, catalogue, product details and checkout | `.agents/skills/storefront-commerce/SKILL.md` |
| Logo, product photography and asset integrity | `.agents/skills/brand-assets-imagery/SKILL.md` |
| Admin, Google OAuth, sessions and roles | `.agents/skills/auth-admin/SKILL.md` |
| APIs, PostgreSQL, Supabase and security | `.agents/skills/backend-database-security/SKILL.md` |
| QA, browser testing, CI and release/deployment | `.agents/skills/quality-release/SKILL.md` |
| SEO, accessibility, performance and PWA | `.agents/skills/seo-accessibility-performance/SKILL.md` |
| Product copy, food/non-food separation and compliance | `.agents/skills/content-product-compliance/SKILL.md` |

## Expanded cross-functional skills

| Task | Skill |
|---|---|
| Specifications, plans, TDD and implementation discipline | `.agents/skills/spec-driven-development/SKILL.md` |
| Durable memory, architecture maps and session handoffs | `.agents/skills/agent-memory-codebase-intelligence/SKILL.md` |
| Design systems, premium UI and purposeful animation | `.agents/skills/ui-design-system-motion/SKILL.md` |
| Identity, authorization and privacy threat review | `.agents/skills/identity-authorization-review/SKILL.md` |
| Technical SEO, local SEO, GEO and content research | `.agents/skills/seo-geo-content-research/SKILL.md` |
| Marketing, copywriting, CRO and analytics | `.agents/skills/marketing-growth-analytics/SKILL.md` |
| Commerce architecture, orders and fulfilment | `.agents/skills/commerce-architecture-operations/SKILL.md` |
| Customer support, CRM, sales and scheduling | `.agents/skills/customer-support-crm-sales/SKILL.md` |
| Billing, pricing, payments and revenue operations | `.agents/skills/billing-pricing-revenue-ops/SKILL.md` |
| Market, competitor, open-source and trend research | `.agents/skills/research-market-intelligence/SKILL.md` |
| Video, motion graphics and branded content | `.agents/skills/video-motion-content/SKILL.md` |
| Whole-site performance and accessibility audit | `.agents/skills/performance-accessibility-audit/SKILL.md` |
| API integrations, model routing and AI cost governance | `.agents/skills/integration-ai-cost-governance/SKILL.md` |
| Authorized reverse engineering and feature analysis | `.agents/skills/reverse-engineering-feature-parity/SKILL.md` |

## Universal workflow

1. Read `AGENT.md`, `AGENTS.md`, `README.md`, this index and all relevant playbooks.
2. Inspect the current branch, open PRs, latest source and actual runtime before changing anything.
3. Write acceptance criteria, non-goals, dependencies and risks.
4. Prefer the smallest safe change; preserve existing working behaviour.
5. Add tests for positive, negative, boundary, authorization and failure cases.
6. Run relevant checks and verify the exact commit. For UI changes, inspect actual browser output at desktop and mobile sizes.
7. Keep external actions, customer-data mutations, prices, inventory, payments, refunds, publishing, outbound messages, production configuration and deployments behind explicit owner approval.
8. Report files, commit/PR, exact tests and outcomes, unverified areas, deployment status and remaining risks.

## Lado-wide invariants

- Preserve approved logo and original product packaging images byte-for-byte unless the owner explicitly requests a specific asset edit.
- Never invent product facts, certifications, FSSAI details, health benefits, prices, stock, reviews, contact data or business promises.
- Keep dairy/food and non-food activities distinct.
- Prefer deterministic code for routine agent checks; avoid unnecessary paid model/API calls.
- Enforce authorization on the server and in database policies; secrets remain server-side.
- A passing build is not proof of browser, OAuth, payment, database or admin correctness.
- Never claim an action was completed unless the corresponding system confirms it.

## Source provenance

The expanded skills are mapped to all 53 repositories from the supplied inventory in `docs/OPEN_SOURCE_SKILL_SOURCE_MAP.md`. The source map distinguishes actual workflow inspiration from comparison-only platforms and notes repository caveats. No upstream application was copied wholesale or added as a runtime dependency.
