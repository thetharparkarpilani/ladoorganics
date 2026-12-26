# Lado Organics — Security Incident Response & Retention Playbook

## 1. 5-Step Breach Response Playbook
1. **Contain (0–15 min):**
   - Enable **Vercel Attack Challenge Mode** (Project → Firewall).
   - If `/admin` or checkout is actively targeted, temporarily pause compromised integrations.
2. **Rotate Secrets (15–30 min):**
   - Rotate `ADMIN_ACCESS_TOKEN`, `CRON_SECRET`, `RATE_LIMIT_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `RESEND_API_KEY` in Vercel + respective dashboards.
3. **Revoke Sessions & Check Access:**
   - Sign out all active Supabase sessions and inspect `public.staff_accounts` for any unauthorized email or role.
4. **Investigate Evidence:**
   - Review Vercel runtime logs and query `public.audit_logs` for:
     - `ADMIN_BREAK_GLASS_TOKEN_USED`
     - `PAYMENT_AMOUNT_MISMATCH` / `PAYMENT_CURRENCY_MISMATCH`
     - `USER_DATA_ERASURE_REQUESTED`
5. **Recover & Notify:**
   - Restore a verified clean Supabase backup if data was tampered with, patch the root cause, and notify affected users/authorities as required under India's DPDP Act 2023.

## 2. Scheduled Retention Cleanup SQL (Safe — Preserves Financial Orders)
```sql
DELETE FROM public.api_rate_limits WHERE updated_at < NOW() - INTERVAL '48 hours';
DELETE FROM public.ai_tool_runs WHERE created_at < NOW() - INTERVAL '90 days';
DELETE FROM public.notification_outbox WHERE status = 'sent' AND sent_at < NOW() - INTERVAL '60 days';
```

## 3. Quarterly Security Drills
- Verify **2-Step Verification (Authenticator/Passkey)** is ON for Google, GitHub, Vercel, Supabase, GoDaddy, Razorpay, and Resend.
- Run a **scratch database restore** from your latest Supabase backup.
- Confirm `.github/workflows/security.yml` (Gitleaks + `npm audit`) is green on `main`.
- Check DMARC aggregate reports before switching `_dmarc` from `p=quarantine` to `p=reject`.
