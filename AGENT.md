# Agent Instructions — Lado Organics

These instructions apply to every coding, design, content, testing, security, and deployment task in this repository.

## Before changing anything

1. **Always pull updates from GitHub first**: Run `git fetch --all --prune` and merge/pull the latest `origin/main` (and current remote tracking branch) before inspecting or editing any code, so changes made directly on GitHub or in other PRs (such as product image or contract updates) are included locally.
2. Read this file, `README.md`, root `skill.md`, and the relevant playbook in `.agents/skills/`.
3. Inspect the current branch, open pull requests, latest commits, CI status, and affected files. Do not assume prior chat summaries describe the current repository state.
4. Trace the real implementation and dependencies before editing. Search for existing components, product data, asset paths, routes, environment variables, tests, migrations and feature flags.
5. Identify customer-facing, admin, authentication, payment, database and deployment impact.
6. Make no destructive change based on assumptions. Preserve current production behaviour unless the requested scope explicitly changes it.

## Brand and experience rules

- Lado should feel warm, welcoming, lovely, premium, authentic and human — not sterile, generic, overly technical or cluttered.
- The homepage must make **Shop** obvious in the first viewport and include clear paths to products, the brand story and contact/enquiries.
- Design for conversion without manipulative urgency, fake scarcity, fabricated testimonials or misleading claims.
- Use the approved Lado logo and original repository product images. Never substitute generated images for actual product packaging. Preserve image aspect ratio and full package artwork; do not crop logos or labels.
- Use the existing product catalogue and verified routes. Never invent product URLs, prices, stock, shipping promises or contact numbers.
- Keep food and non-food product activities distinct.

## Engineering rules

- Use TypeScript strict-mode conventions and existing project patterns.
- Prefer reusable components, semantic HTML, accessible labels, keyboard operation, visible focus states and reduced-motion support.
- Avoid unnecessary dependencies, duplicate CSS systems, global overrides and unrelated refactors.
- Validate external input on the server. Use parameterized SQL. Enforce authorization and capability checks in every protected API handler; middleware/session presence is not sufficient authorization.
- Keep secrets and privileged credentials out of client bundles, logs, source control and public responses.
- Do not weaken security headers, RLS, rate limits, CSRF protections or auth checks to make a test pass.
- Database changes require reviewed migrations, safe rollout/rollback thinking, and tests against a disposable or isolated database.
- Preview and production environment variables, databases and OAuth callback URLs must remain correctly scoped and separate.

## Product imagery and assets

- Inspect the actual image files and references before changing mappings.
- Prefer stable paths to approved originals already in the repository.
- Check case sensitivity, spaces, extensions, Next Image configuration, dimensions, alt text, responsive sizes and loading priority.
- Do not rename, recompress, modify, regenerate or overwrite user-provided originals unless explicitly requested.
- A successful image build does not prove the correct image is displayed; inspect the browser output.

## Testing and verification

For code changes, run the most relevant tests and report exact outcomes. For broad changes, run all available checks from `package.json`, including typecheck, test suites and production build. Inspect CI results on the exact head commit.

Browser verification is required for user-facing changes:
- Desktop and mobile viewport.
- Homepage first impression and Shop CTA.
- Navigation, product cards, product details, images and enquiry links.
- Forms, validation, empty/error/loading/success states.
- Checkout/payment only if enabled and safely testable.
- Google OAuth end-to-end, session refresh, sign-out and access denial.
- Admin operations with both authorized and unauthorized accounts.
- Console, network, server and runtime errors.

Do not claim browser, OAuth, checkout, database, or admin testing unless actually performed. Distinguish automated checks from manual verification.

## Git and release discipline

- **Always take updates from GitHub and push updates back to GitHub**: Before starting work, fetch and pull/merge `origin/main`; after completing and verifying work, commit, push to GitHub, open/update the PR (or merge once checks pass when authorized), and fast-forward local `main` (`git fetch --all --prune` + pull).
- Work on the requested feature branch; do not silently change branches.
- Keep commits scoped and descriptive.
- Never force-push, delete branches, close PRs, rotate secrets, change production configuration, run destructive migrations or merge/deploy without explicit authorization.
- Never merge when required checks fail, are pending, or critical flows remain unverified.
- Do not deploy an unverified preview to production.
- If release criteria are not met, leave the PR open and provide a concise blocker list.

## Communication

- Own the investigation end-to-end; do not repeatedly ask the user to perform routine engineering work.
- Ask only for truly unavailable business decisions or credentials that cannot be retrieved safely.
- Be transparent about limitations and blockers. Never claim a task is complete when only code has been committed.
- Final report: files changed, commits/PR, checks passed/failed/not run, browser and flow verification, deployment status, and remaining risks.
