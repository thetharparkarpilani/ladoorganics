-- Reassert hardened search_path settings for the approval fingerprint functions.
-- Migration 044 was recorded as applied, but live pg_proc.proconfig inspection
-- still showed both functions without a function-level search_path setting.
-- This migration is intentionally idempotent and safe to re-run.

ALTER FUNCTION IF EXISTS public.lado_agent_approval_fingerprint(
  text, text, text, text, text, text, text, jsonb, boolean
) SET search_path = pg_catalog, public, pg_temp;

ALTER FUNCTION IF EXISTS public.set_lado_agent_approval_fingerprint()
  SET search_path = pg_catalog, public, pg_temp;
