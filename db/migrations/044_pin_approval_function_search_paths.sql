-- Pin search_path for approval fingerprint helpers.
-- These functions are not SECURITY DEFINER, but an explicit trusted path
-- prevents object-shadowing and clears Supabase's mutable-search-path warnings.
ALTER FUNCTION public.lado_agent_approval_fingerprint(
  text, text, text, text, text, text, text, jsonb, boolean
) SET search_path = pg_catalog, public, pg_temp;

ALTER FUNCTION public.set_lado_agent_approval_fingerprint()
  SET search_path = pg_catalog, public, pg_temp;
