-- 037: Product detail columns read by the catalogue, product page and agents
-- but not created by any earlier migration. No-op where they already exist.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sourcing_info TEXT,
  ADD COLUMN IF NOT EXISTS production_method TEXT,
  ADD COLUMN IF NOT EXISTS storage_instructions TEXT;
