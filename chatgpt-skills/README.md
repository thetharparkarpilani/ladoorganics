# Lado Organics Skill Library — ChatGPT/Codex export

This folder documents the portable skill format. The canonical skills live in `.agents/skills/<skill-name>/SKILL.md`; each skill folder is self-contained and follows the Agent Skills `SKILL.md` frontmatter pattern.

## Exporting for ChatGPT

For each skill you want to upload:
1. Copy one complete skill folder from `.agents/skills/<skill-name>/` into a temporary folder.
2. Zip that folder so the ZIP contains the skill directory and its `SKILL.md` at the root of that directory (not a ZIP containing the entire repository).
3. In ChatGPT, open **Plugins → Skills → Add/Create → Upload from your computer** where that option is available.
4. Upload one skill ZIP at a time, review the generated skill and install it if ChatGPT offers the install action.
5. Start a new conversation and test it with a representative request. Keep the GitHub copy as the source of truth.

## Plan and workspace availability

OpenAI's current Help Center says ChatGPT Skills are available to eligible Business, Enterprise, Healthcare and Edu users, subject to workspace settings and product availability. OpenAI's public pricing page may show different feature availability by plan/surface. The definitive check is whether the **Skills** tab and upload flow actually appear in your signed-in account. This repository cannot activate account features or install skills into the model itself.

## Recommended install order

1. `spec-driven-development`
2. `agent-memory-codebase-intelligence`
3. `ui-design-system-motion`
4. `identity-authorization-review`
5. `seo-geo-content-research`
6. `marketing-growth-analytics`
7. `commerce-architecture-operations`
8. `customer-support-crm-sales`
9. `billing-pricing-revenue-ops`
10. `research-market-intelligence`
11. `video-motion-content`
12. `performance-accessibility-audit`
13. `integration-ai-cost-governance`
14. `reverse-engineering-feature-parity`

The eight existing Lado skills (homepage conversion, storefront commerce, brand assets, auth/admin, backend/database security, quality/release, SEO/accessibility/performance, and product compliance) are also portable and can be exported in the same way.

## Safety

Skills provide instructions; they do not grant access to GitHub, Supabase, Vercel, customer data or external accounts. Any connected app still requires explicit authorization. Keep actions such as sending, publishing, purchasing, refunds, stock/price changes, production deployment and destructive migrations behind owner approval.
