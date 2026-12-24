---
name: lado-supabase-migration-safety
description: Use when writing SQL migrations, auditing Supabase RLS or Data API grants, configuring preview vs production DB envs, or modifying Google OAuth, Magic Link PKCE, or admin access controls.
---

# Lado Organics Supabase, Migrations & Auth Security

Distilled for Lado Organics from `supabase`, `better-auth`, `ECC`, and `addyosmani-agent-skills`.

## Key Project Surfaces
- Schema & security migrations: `db/migrations/001_foundation.sql` through `db/migrations/035_comprehensive_upgrades.sql` (especially `017_staff_accounts.sql`, `023_enable_rls_and_revoke_anon.sql`, `028_backend_security_and_indexes.sql`)
- Auth & admin boundaries: `src/middleware.ts`, `src/lib/admin-auth.ts`, `src/lib/customer-auth.ts`, `src/lib/auth-redirect.ts`, `src/app/api/admin/session/route.ts`, `src/app/api/admin/staff/route.ts`
- Browser OAuth & Magic Link: `src/components/AuthModal.tsx`, `src/components/EmailMagicLinkForm.tsx`, `src/app/auth/callback/page.tsx`, `src/app/api/auth/google/exchange/route.ts`

## Core Patterns
1. **Least-Privilege Data API Grants (`028`):** Next.js serves as the trusted backend data layer. Keep `REVOKE ALL ON ALL TABLES/SEQUENCES` from `anon, authenticated`, leaving only narrow `auth.uid()` RLS-protected grants (e.g. `customer_profiles`) for `authenticated`. Add FK indexes for every relational join column.
2. **Additive, Reproducible Migrations (`supabase`):** Never run destructive exploration SQL on live databases. Author additive `.sql` files in `db/migrations/`, inspect prior column types before adding queries, and update contract assertions if policies change.
3. **Server-Side Admin Authorization:**
   - Verify `lado_sb_access` against `${NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user` with strict `AbortSignal.timeout(...)` and require server-managed email confirmation (`email_confirmed_at || confirmed_at`, never untrusted `user_metadata.email_verified`).
   - Check active `staff_accounts` role (`ORDER BY is_active ASC`) and `ADMIN_OWNER_EMAILS` server-side; block non-owner staff endpoints (`/api/admin/staff`) from disabling or demoting configured owners.
4. **PKCE & Open-Redirect Safety:**
   - Pass all `?next=` values through `sanitizeNextPath` (`src/lib/auth-redirect.ts`) to block backslashes, control characters, protocol-relative URLs, cross-origin targets, and `/login` or `/auth/callback` loops.
   - Keep Google OAuth PKCE in `sessionStorage`, use `localStorage` only for cross-tab magic links, and clear both unconditionally in a `finally` block on `/auth/callback`.

## Verification Checklist
- Run `npm run test:backend-security` and `npm run test:production-readiness`.
- Never log `DATABASE_URL`, tokens, or PII; verify Vercel `preview` vs `production` env scopes match their intended Supabase targets.
