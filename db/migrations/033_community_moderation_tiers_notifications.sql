-- Phase 1 Upgrade: Community Pre-Moderation Queue, Loyalty Tiers & Coupons, Notifications & Web Push

-- 1. Pre-moderation status on community posts & comments
ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS moderation_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_by TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ NULL;

ALTER TABLE public.community_post_comments
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS moderated_by TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_community_posts_status_created
  ON public.community_posts(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_post_comments_post_status
  ON public.community_post_comments(post_id, status, created_at ASC);

-- 2. Loyalty Reward Coupons & Tiers
CREATE TABLE IF NOT EXISTS public.discount_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('percent', 'fixed_inr', 'free_sample')),
  discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  min_order_inr INTEGER NOT NULL DEFAULT 0 CHECK (min_order_inr >= 0),
  min_tier TEXT NOT NULL DEFAULT 'bronze' CHECK (min_tier IN ('bronze', 'silver', 'pilani_patron')),
  sample_item TEXT NULL,
  assigned_user_id UUID NULL REFERENCES public.users(id) ON DELETE CASCADE,
  max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.discount_coupons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  order_id UUID NULL REFERENCES public.orders(id) ON DELETE SET NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_discount_coupons_user
  ON public.discount_coupons(assigned_user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user
  ON public.coupon_redemptions(user_id, coupon_id);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_order
  ON public.coupon_redemptions(order_id);

INSERT INTO public.discount_coupons (code, title, reward_type, discount_value, min_order_inr, min_tier, sample_item, max_uses, is_active)
VALUES
  ('BRONZE5', 'Bronze Welcome Harvest — 5% Off', 'percent', 5, 1000, 'bronze', NULL, 500, TRUE),
  ('SILVER10', 'Silver Farm Friend — 10% Off', 'percent', 10, 2000, 'silver', NULL, 500, TRUE),
  ('PILANIPATRON', 'Pilani Patron — 12% Off + Complementary Dhoop Cones', 'free_sample', 12, 2500, 'pilani_patron', 'Tharparkar Dhoop Trial Pack', 500, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 3. Customer In-App Notifications & PWA Web Push Subscriptions
CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  user_agent TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_user_read
  ON public.customer_notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON public.push_subscriptions(user_id);

-- Enforce RLS & least-privilege table grants
ALTER TABLE public.discount_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.discount_coupons FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.coupon_redemptions FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.customer_notifications FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.push_subscriptions FROM anon, authenticated;
