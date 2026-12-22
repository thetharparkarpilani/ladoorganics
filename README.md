# Lado Organics

Lado Organics is a Next.js storefront and business operations platform for the Lado Organics brand in Pilani, Rajasthan. The experience should communicate warmth, care, heritage and trust while making it easy for customers to discover products, shop, and contact the team.

> Brand promise: **Lado Love Pure**. Keep the experience welcoming, honest, human and rooted in the Tharparkar heritage.

## Product principles

- **Welcome first, shop clearly:** the homepage introduces the brand and gives customers a prominent route to the shop immediately.
- **Lead generation:** make product enquiries, WhatsApp/contact, bulk enquiries and customer support discoverable. Never fabricate contact details.
- **Authentic assets:** use the original approved logo and original product photographs from this repository. Do not redraw, regenerate, crop away, recolour, distort, or replace approved packaging artwork without explicit approval.
- **Truthful claims:** do not invent certifications, health benefits, sourcing, ingredients, availability, prices, customer reviews or production claims.
- **Mobile-first quality:** every important customer and admin flow must work on mobile and desktop.
- **Secure by default:** server-side authorization for protected operations; secrets stay server-side.

## Technology

- Next.js 15.5, React 19, TypeScript (strict mode)
- PostgreSQL / Supabase Auth and database
- Vercel deployment
- Razorpay integration is optional; do not assume it is enabled
- Existing scripts are defined in `package.json`

## Local development

1. Install Node.js compatible with the lockfile and project dependencies.
2. Install dependencies using the repository's package manager and lockfile.
3. Copy `.env.example` to `.env.local` and fill only the variables needed for the task.
4. Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

Never commit `.env.local`, secrets, service-role keys, database passwords, OAuth secrets, or customer data.

## Quality checks

Run the relevant checks for the change. For a broad release, run:

```bash
npm run typecheck
npm run test:lado-ai
npm run test:roadmap
npm run test:backend-security
npm run test:full-roadmap
npm run test:db-migrations
npm run test:production-readiness
npm run build
```

The scripts are not substitutes for browser testing. Verify real user journeys on the deployed preview, including mobile and desktop layouts, product images, shop navigation, contact/enquiry links, checkout where enabled, Google sign-in, and authorized admin operations.

## Environment configuration

See `.env.example` for the documented variable names. Configure values in local environment files or the correct Vercel environment scope. Keep preview and production credentials isolated. Do not copy production database credentials into preview to silence a preview error.

## Lado Central AI

The 16-agent control plane, approval inbox, audit trail and code-first operating model are documented in [docs/LADO_AI_AGENT_OPERATING_MODEL.md](docs/LADO_AI_AGENT_OPERATING_MODEL.md). Agent registration and task tables are defined in `db/migrations/036_lado_autonomous_agents.sql`. Routine monitoring and checks use deterministic TypeScript and allowlisted read-only snapshots with zero AI tokens. The daily scheduler creates safe read-only checks for owner-enabled agents; owners can also trigger the idempotent daily checks from the admin console, and the worker drains approved work in bounded invocations. Generative tasks require a separate owner approval for that exact task before a single Gemini request can be called. The worker cannot send, publish, purchase, refund, mutate stock or deploy. Migration 036 must already be applied to the intended database before using the console. Configure `GEMINI_API_KEY` and a random `CRON_SECRET` (at least 32 characters) server-side, then verify the draft runtime as owner.

## Architecture and task guidance

- `AGENT.md` and `AGENTS.md`: repository-wide rules for coding agents.
- `skill.md`: index of task playbooks.
- `.agents/skills/*/SKILL.md`: detailed workflows for recurring task areas.
- `supabase/migrations`: database schema changes; migrations must be reviewed and tested.
- `src/middleware.ts`: session refresh and route-level session handling. API handlers must still enforce their own authorization.
- `next.config.ts`: image and security-header configuration.

## Release policy

Work on a feature branch and use a pull request. Do not push unreviewed changes straight to `main`. Do not merge or deploy merely because a build passes. Confirm all required CI checks, inspect the preview in a browser, validate the critical customer and admin flows, review environment configuration, and check that no production secrets or data are exposed. If a required check cannot be performed, report it clearly and leave the release unmerged.

## Product categories and content boundaries

Lado's catalogue may include dairy/food products (such as A2 Bilona Ghee and milk) and separate non-food products (such as dhoop and vermicompost). Keep food and non-food categories, claims, handling guidance and regulatory descriptions distinct. Do not describe non-food products as food or include them in food-safety claims.

## Working agreement

Read `AGENT.md` and the relevant skill playbook before changing code. Inspect existing implementation and assets first. Prefer small, coherent changes with tests. Preserve existing working behaviour unless the task explicitly changes it. Explain what changed, what was tested, what remains unverified, and provide the relevant PR/preview links.
