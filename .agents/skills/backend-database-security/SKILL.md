---
name: backend-database-security
description: Build and investigate Lado Organics APIs, Supabase/PostgreSQL schema, migrations, authorization, privacy and security controls.
---

# Backend, Database and Security

## Workflow
1. Identify API routes, callers, data model, migrations, database connection mode and environment scopes involved.
2. Inspect current schema and migration history before changing SQL. Prefer additive, reversible migrations; document any unavoidable data migration.
3. Use parameterized SQL and validate all input at trust boundaries.
4. Enforce authentication, role/capability authorization, ownership and tenant boundaries inside each server handler or database policy.
5. Review Supabase RLS policies and grants; test both permitted and denied access paths.
6. Keep service credentials and database passwords server-only. Do not log connection strings, tokens, personal data or secrets.
7. Use TLS and the correct database connection/pooler settings. Diagnose credential failures by checking the exact environment scope and database user; do not copy production credentials into preview as a shortcut.
8. Make writes idempotent where retries are possible. Use transactions for multi-step consistency.
9. Apply rate limiting, safe error handling, CSRF protections and security headers consistent with existing architecture.
10. Test migrations and API contracts against an isolated database. Never run destructive SQL against production as an exploratory step.

## Acceptance criteria
- Schema migration is documented and tested.
- API validates input and returns predictable status codes.
- Authentication and authorization are enforced server-side.
- RLS/grants protect direct database access where applicable.
- Secrets and personal data are not leaked.
- Preview and production database scopes are isolated.
- Failure and retry paths are safe.
