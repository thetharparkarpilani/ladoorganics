---
name: lado-engineering-harness
description: Use when planning, coding, reviewing, debugging, testing, running CI checks, or deploying Lado Organics changes through the staging-to-main release workflow.
---

# Lado Organics Engineering Harness & Staging -> Live Release

Distilled for Lado Organics from `addyosmani-agent-skills`, `ECC`, `superpowers`, `mattpocock-skills`, `ponytail`, `graphify`, `spec-kit`, and `claude-code-best-practice`.

## Workflow & Repo Hygiene
1. **Before Coding (`lado-token-saver` / `ponytail` / `graphify`):** Load `lado-token-saver` first—query `graphify-out/graph.json` or `Select-String` call sites before reading files, read only `<= 120`-line slices, and reuse existing helpers (`db`, `enforceRateLimit`, `getAdminActor`, `sanitizeNextPath`).
2. **Staging-First Git Flow:**
   - Day-to-day commits target local & remote **`staging`** (`https://ladoorganics.vercel.app/`), never pushing untested work straight to **`main`** (`https://ladoorganics.in`).
   - Follow Conventional Commits with **no** `Co-Authored-By` trailer.
3. **Required Local Verification Gate (After Final Edit):**
   - `npm run typecheck`
   - `npm run lint`
   - `npm run test:lado-ai`
   - `npm run test:roadmap`
   - `npm run test:backend-security`
   - `npm run test:full-roadmap`
   - `npm run test:production-readiness`
   - `npm run build`
4. **Code Review & Live Verification (`ECC` / `addyosmani-agent-skills`):**
   - Run `code-reviewer` on `git diff` (especially auth, payments, SQL, and admin mutations) and resolve all HIGH/CRITICAL issues before commit.
   - Verify staging Vercel deployment state (`READY`) + GitHub Actions CI (`success`) + Vercel runtime errors (`get_runtime_errors` = `0`).
   - When verifying checkout live on the shared database, use a tagged COD test order and cancel it via `/admin/orders` right after verifying so stock and metrics stay exact.
5. **Production Promotion (`main`):** Only fast-forward `main` to `staging` after staging is verified and the Owner authorizes deploying to live `ladoorganics.in`.

## Exclusion Rule for `scratch/` Reference Repos
Only port patterns from reference repos in `C:\Users\aksai\.gemini\antigravity\scratch\` that fit Next.js 15 / React 19 / PostgreSQL. Ignore incompatible stacks (`astro`, `bagisto`, `medusa`, `saleor`, `erpnext`, `dyad`, `bolt.diy`, `JobSpy`, `remote-jobs`) unless explicitly requested.
