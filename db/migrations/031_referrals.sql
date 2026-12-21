-- Lado Organics Referral Tracking & User Referral Codes (Migration 031)
-- Default privileges from migration 028 automatically keep new tables revoked from anon and authenticated.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS referral_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code_upper
  ON public.users (upper(referral_code))
  WHERE referral_code IS NOT NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS referral_code TEXT;

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  referred_email TEXT,
  referred_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'credited', 'cancelled')),
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  credited_at TIMESTAMPTZ
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.referrals FROM anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_user_id
  ON public.referrals(referrer_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_referrals_referred_user_id
  ON public.referrals(referred_user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_unique_order_id
  ON public.referrals(order_id)
  WHERE order_id IS NOT NULL;
