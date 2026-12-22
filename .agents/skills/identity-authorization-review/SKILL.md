---
name: identity-authorization-review
description: Threat-model and test authentication, authorization, session boundaries, privacy and identity flows in the Lado Organics platform.
---

# Identity and Authorization Review

## Procedure
1. Draw the trust boundaries: browser, middleware, route handler, server action, database, Supabase Auth, OAuth provider and third-party integrations.
2. Identify each actor and capability: anonymous visitor, customer, staff, admin and service process. Do not assume role names without checking the actual schema.
3. Trace login, callback, session refresh, logout, password/reset flows if present, account deletion and revoked-user behaviour.
4. For every protected operation, test direct API access as anonymous, ordinary user, wrong owner and authorized role.
5. Verify server-side authorization and database RLS/grants independently. A hidden button or middleware redirect is not authorization.
6. Validate input schema, output filtering, ownership checks, CSRF/origin controls, rate limits and safe error responses.
7. Review OAuth redirect allowlists, callback URLs, cookie flags, token lifetimes and preview/production separation.
8. Check for IDOR, privilege escalation, mass assignment, insecure direct object references, stale sessions and accidental PII exposure.
9. Add negative tests for denied actions and regression tests for legitimate actions.
10. Report evidence and residual risks. Never weaken controls to make tests pass.

## Guardrails
- Never print or commit secrets, tokens, session cookies, service-role keys or customer data.
- Use isolated test accounts and disposable data.
- Do not change live identity provider settings, production roles or customer accounts without explicit authorization.
- If no test credential/environment exists, mark the relevant check blocked, not passed.

## Reference projects
Authentication and security patterns reviewed from better-auth/better-auth, supabase/supabase and the Lado repository's own auth/admin playbooks.
