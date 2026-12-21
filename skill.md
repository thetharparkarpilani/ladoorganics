# Lado Organics — Task Skill Index

Use these playbooks as task-specific operating procedures. Read the relevant skill before starting work; read more than one when a task crosses domains.

| Task area | Playbook |
|---|---|
| Homepage, brand experience, conversion and lead generation | `.agents/skills/homepage-conversion/SKILL.md` |
| Store, catalogue, product details and checkout | `.agents/skills/storefront-commerce/SKILL.md` |
| Logo, product photography and asset integrity | `.agents/skills/brand-assets-imagery/SKILL.md` |
| Admin, Google OAuth, sessions and roles | `.agents/skills/auth-admin/SKILL.md` |
| APIs, PostgreSQL, Supabase and security | `.agents/skills/backend-database-security/SKILL.md` |
| QA, browser testing, CI and release/deployment | `.agents/skills/quality-release/SKILL.md` |
| SEO, accessibility, performance and PWA | `.agents/skills/seo-accessibility-performance/SKILL.md` |
| Product copy, food/non-food separation and compliance | `.agents/skills/content-product-compliance/SKILL.md` |

## How to use the skills

1. Classify the request and identify affected routes, components, data, assets, integrations and environments.
2. Read the primary playbook and every cross-cutting playbook that applies.
3. Inspect existing implementation before proposing architecture or changing code.
4. Write down acceptance criteria and regression risks.
5. Implement in a feature branch with focused commits.
6. Add or update automated tests. For UI changes, verify the actual browser at mobile and desktop sizes.
7. Review CI on the exact commit and check the deployed preview where available.
8. Report completed work separately from unverified work. Do not merge or deploy unless release gates pass and the user has authorized it.

## Universal definition of done

- Requested behaviour exists and works in the real application.
- Brand, content, product and image facts are accurate.
- Mobile and desktop are usable; accessibility basics are met.
- Security and privacy boundaries remain intact.
- Relevant automated checks pass.
- Relevant real-browser and end-to-end flows are verified.
- No unexplained console/runtime errors or regressions remain.
- PR, preview and production state are accurately reported.
