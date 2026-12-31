-- 055: Deep upgrade schema alignment
-- 1. Add products.updated_at + trigger so sitemap.xml tracks real product edits.
-- 2. Ensure sponsorships_calf_name_check allows 'General Gau Seva' on fresh DBs.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

UPDATE public.products
   SET updated_at = COALESCE(updated_at, created_at, NOW())
 WHERE updated_at IS NULL;

ALTER TABLE public.products
  ALTER COLUMN updated_at SET DEFAULT NOW(),
  ALTER COLUMN updated_at SET NOT NULL;

CREATE OR REPLACE FUNCTION public.lado_set_products_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_set_updated_at ON public.products;
CREATE TRIGGER trg_products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.lado_set_products_updated_at();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.sponsorships'::regclass
       AND conname = 'sponsorships_calf_name_check'
  ) THEN
    ALTER TABLE public.sponsorships DROP CONSTRAINT sponsorships_calf_name_check;
  END IF;
  ALTER TABLE public.sponsorships
    ADD CONSTRAINT sponsorships_calf_name_check
    CHECK (calf_name IN ('General Gau Seva', 'Dholi Sheri', 'Tara', 'Roshni'));
END $$;
