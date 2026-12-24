# Lado Commerce, Supabase & Gemini AI Rules

- Always compute totals, coupons (`BRONZE5`, `SILVER10`, `PILANIPATRON`), and stock locks server-side inside SQL transactions (`FOR UPDATE`); restore stock and coupon redemptions cleanly on cancellation.
- Never reuse one `$N` placeholder across both `UUID` and `TEXT` columns in `inventory_movements` or `audit_logs`.
- Protect `/admin/**` via server-verified Supabase Auth email confirmation + `staff_accounts` / `ADMIN_OWNER_EMAILS`, and sanitize all `?next=` redirects via `sanitizeNextPath`.
- Enforce strict `RequestOptions` timeouts (`timeout_ms`) and grounded product slugs on Gemini API endpoints (`/api/concierge`, `/api/gemini/companion`).
