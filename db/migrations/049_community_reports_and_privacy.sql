-- Migration 049: Community post abuse reporting & DPDP privacy support
-- Strictly server-side access (RLS enabled, public roles revoked).

CREATE TABLE IF NOT EXISTS public.community_post_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  reporter_user_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'scam', 'abuse', 'unsafe_claim', 'privacy', 'other')),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, reporter_user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_post_reports_post
  ON public.community_post_reports (post_id);

ALTER TABLE public.community_post_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.community_post_reports FROM anon, authenticated;

-- Optional retention cleanup reference (run periodically via Supabase cron/SQL):
-- DELETE FROM public.api_rate_limits WHERE updated_at < NOW() - INTERVAL '48 hours';
-- DELETE FROM public.ai_tool_runs WHERE created_at < NOW() - INTERVAL '90 days';
-- DELETE FROM public.notification_outbox WHERE status = 'sent' AND sent_at < NOW() - INTERVAL '60 days';
