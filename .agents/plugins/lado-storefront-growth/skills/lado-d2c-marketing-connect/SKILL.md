---
name: lado-d2c-marketing-connect
description: Use when improving Lado Organics D2C conversion funnels, /connect share cards, referrals, coupons, Bhunga stay inquiry flows, Essentials Club retention, or WhatsApp and email outreach.
---

# Lado Organics D2C Growth, Connect Card & Lifecycle Messaging

Distilled for Lado Organics from `marketingskills`, `last30days-skill`, `remotion`, `Ghost`, and `sellbird` (without replacing the Next.js core app).

## Key Project Surfaces
- Conversion & referral flows: `src/app/connect/page.tsx`, `src/app/connect-card.png/route.tsx`, `src/components/ShareButton.tsx`, `src/app/api/referrals/me/route.ts`, `src/app/essentials-club/page.tsx`, `src/app/corporate/page.tsx`
- Community & lifecycle outbox: `src/app/community/page.tsx`, `src/app/api/internal/notifications/process/route.ts`, `src/components/AdminEmailTemplates.tsx`, `src/components/AdminNotificationCentre.tsx`

## Core Patterns
1. **Rich Brand Sharing (`/connect` & `ShareButton`):** Ensure social/WhatsApp shares include Lado Organics' visual connect card image + canonical `https://ladoorganics.in` URL rather than bare plain-text snippets.
2. **Honest Conversion Craft (`marketingskills`):**
   - Match copy directly to verifiable Pilani farm heritage (Bilona method, Tharparkar cows, handmade mud Bhungas, organic manure) without fake urgency timers or unverified health claims.
   - Surface promo incentives cleanly (`BRONZE5`, `SILVER10`, `PILANIPATRON` for members/referrals) and make WhatsApp enquiry prefill context accurate to each page (order, stay dates, Gau Seva calf).
3. **Outbox & Template Safety:** Keep transactional email templates editable in `/admin/communications`, escape all customer-supplied fields (`escapeHtml`), and rely on the notification worker (`/api/internal/notifications/process`) with `CRON_SECRET` rather than blocking checkout responses on SMTP retries.
4. **Sidecar Channels (Opt-In Only):** Keep external marketing tools (`remotion` promo video renders, `Ghost` editorial publication, `cal.diy` booking, `chatwoot` inbox, `twenty` CRM) decoupled as optional sidecars unless explicitly integrated by the Owner.

## Verification Checklist
- Confirm `/connect`, `/connect-card.png`, `/essentials-club`, and `/corporate` load HTTP `200` with truthful CTAs and working WhatsApp/email links.
- Verify `/admin/communications` loads and saves email templates with clean error handling.
