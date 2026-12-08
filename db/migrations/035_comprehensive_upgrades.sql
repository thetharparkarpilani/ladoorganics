-- 035_comprehensive_upgrades.sql
-- Comprehensive upgrades: order coupons/gift-notes/razorpay columns, booking activities,
-- profile WhatsApp preference, and Essentials Club plan management columns.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS coupon_code TEXT NULL,
  ADD COLUMN IF NOT EXISTS discount_inr INTEGER NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  ADD COLUMN IF NOT EXISTS gift_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS gateway_order_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS gateway_payment_id TEXT NULL;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('cash_on_delivery', 'manual_upi', 'razorpay'));

CREATE INDEX IF NOT EXISTS idx_orders_coupon_code
  ON public.orders(coupon_code)
  WHERE coupon_code IS NOT NULL;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS selected_activities JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS guest_notes TEXT NULL;

ALTER TABLE public.customer_profiles
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.prelaunch_waitlist
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'skipped')),
  ADD COLUMN IF NOT EXISTS cadence_days INTEGER NULL CHECK (cadence_days IS NULL OR cadence_days IN (15, 30, 45, 60, 7, 14, 90)),
  ADD COLUMN IF NOT EXISTS next_reminder_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS notes TEXT NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
