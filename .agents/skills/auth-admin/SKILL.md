---
name: auth-admin
description: Diagnose and maintain Google OAuth, Supabase sessions, protected admin routes, roles and admin operations.
---

# Authentication and Admin

## Workflow
1. Trace the full sign-in lifecycle: provider configuration → OAuth redirect → callback exchange → cookie/session persistence → redirect target → protected route → server-side role check.
2. Inspect the current Supabase Auth configuration, callback URLs, site URL, allowed redirect URLs, Vercel environment scopes and cookie settings. Never expose secret values in logs or output.
3. Keep preview and production OAuth callback URLs and environment variables correctly separated.
4. Inspect `src/middleware.ts`, auth callback routes, server clients and every protected API route. Middleware session presence is not proof of an admin role.
5. Enforce active staff status, role and capability checks server-side for each sensitive action and data endpoint.
6. Validate session refresh, expiry, sign-out, revoked users, missing cookies, expired refresh tokens and network/provider errors.
7. Keep error messages useful but do not leak tokens, provider responses, internal stack traces or account existence.
8. Test with a normal customer, authorized admin and unauthorized user in a safe environment.
9. Verify admin navigation, loading states, sidebar scrolling, forms, table operations and mobile usability.

## Acceptance criteria
- Google sign-in completes and returns to the intended app route.
- Session persists securely and refreshes safely.
- Sign-out invalidates the local session.
- Unauthorized users cannot read or mutate admin data, including direct API calls.
- Admin operations work for authorized roles only.
- Preview auth does not accidentally redirect to production or use production-only secrets.
