-- Migration 057: Audit log read indexes + pg_trgm search indexes for admin workspaces.
-- Safe and idempotent on Supabase Postgres 15/16.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created_at_desc
  ON public.audit_logs (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_order_number_trgm
  ON public.orders USING gin (order_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_orders_guest_email_trgm
  ON public.orders USING gin (guest_email gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_orders_guest_name_trgm
  ON public.orders USING gin (guest_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_name_en_trgm
  ON public.products USING gin (name_en gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_users_email_trgm
  ON public.users USING gin (email gin_trgm_ops);
