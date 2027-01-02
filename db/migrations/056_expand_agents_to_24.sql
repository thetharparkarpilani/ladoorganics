-- Migration 056: Expand Lado autonomous agents from 16 to 24 read-only specialists.
-- Keeps default enabled=FALSE, runtime_ready=FALSE (matching migration 036 safety contract).
-- All allowed_actions are strictly read_* or draft_* JSONB arrays (zero external/write actions).

INSERT INTO public.lado_agents (agent_key, name, description, agent_type, domain, risk_level, enabled, runtime_ready, allowed_actions)
VALUES
  ('herd-erp-manager', 'Herd & Milk Yield Manager', 'Tracks Tharparkar cattle health status, 7-day milk yield trends, fat percentages, and Bilona jar unit economics.', 'worker', 'operations', 'low', FALSE, FALSE, '["read_herd_summary","read_milk_logs","read_bilona_batches","draft_erp_recap"]'::jsonb),
  ('blog-editorial-manager', 'Blog & Editorial Manager', 'Audits blog drafts, published articles, SEO metadata, FAQs, citations, and AI editorial tool run health.', 'worker', 'growth', 'medium', FALSE, FALSE, '["read_blog_pipeline","read_editorial_runs","draft_editorial_audit"]'::jsonb),
  ('community-moderator', 'Community Steward', 'Monitors pending community posts, comments, abuse reports, and unapproved product reviews without exposing member PII.', 'worker', 'customer-care', 'medium', FALSE, FALSE, '["read_community_aggregates","read_review_aggregates","draft_moderation_digest"]'::jsonb),
  ('stays-hospitality-manager', 'Bhunga Stays Manager', 'Reviews farm stay reservations, upcoming check-ins, expiring holds, and guest counts without loading personal contact details.', 'worker', 'operations', 'medium', FALSE, FALSE, '["read_booking_aggregates","draft_hospitality_brief"]'::jsonb),
  ('gau-seva-steward', 'Gau Seva Steward', 'Tracks sponsorable Tharparkar cow profiles, active Gau Seva sponsorships, plan totals, and unallocated pledges.', 'worker', 'customer-care', 'medium', FALSE, FALSE, '["read_gau_seva_aggregates","draft_seva_summary"]'::jsonb),
  ('loyalty-growth-manager', 'Rewards & Coupons Manager', 'Checks active discount coupons, expiry/cap risks, referral pipeline conversion, and loyalty points ledger balance.', 'worker', 'growth', 'medium', FALSE, FALSE, '["read_coupon_aggregates","read_referral_aggregates","read_loyalty_aggregates","draft_retention_brief"]'::jsonb),
  ('knowledge-librarian', 'Knowledge & Workflow Librarian', 'Audits Knowledge Hub docs, n8n-style workflows, active evolved skills, memory instincts, and QA cache hit efficiency.', 'worker', 'engineering', 'low', FALSE, FALSE, '["read_knowledge_inventory","read_skill_inventory","read_qa_cache_stats","draft_knowledge_audit"]'::jsonb),
  ('security-audit-monitor', 'Security & Delivery Monitor', 'Monitors notification outbox retries/failures, unacknowledged Central AI events, automation runs, audit actions, and upgrade proposals.', 'worker', 'engineering', 'high', FALSE, FALSE, '["read_outbox_aggregates","read_audit_aggregates","read_event_aggregates","draft_security_digest"]'::jsonb)
ON CONFLICT (agent_key) DO NOTHING;
