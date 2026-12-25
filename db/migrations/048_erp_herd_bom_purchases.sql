-- Migration 048: Native Lado Organics Farm ERP Modules
-- Adds Tharparkar Herd Registry, Daily Milk Yield Log, Bilona Batch Costing (BOM),
-- and Purchase & Supplier Ledger. Access is strictly server-side via admin APIs.

CREATE TABLE IF NOT EXISTS public.farm_cattle (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  breed TEXT NOT NULL DEFAULT 'Tharparkar',
  status TEXT NOT NULL DEFAULT 'lactating'
    CHECK (status IN ('lactating', 'dry', 'calf', 'retired')),
  birth_date DATE,
  health_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.farm_milk_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cattle_id UUID REFERENCES public.farm_cattle(id) ON DELETE SET NULL,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  session TEXT NOT NULL CHECK (session IN ('morning', 'evening')),
  yield_litres NUMERIC(8, 2) NOT NULL CHECK (yield_litres >= 0 AND yield_litres <= 1000),
  fat_percent NUMERIC(5, 2) CHECK (fat_percent IS NULL OR (fat_percent >= 0 AND fat_percent <= 20)),
  notes TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farm_milk_logs_date ON public.farm_milk_logs (log_date DESC);
CREATE INDEX IF NOT EXISTS idx_farm_milk_logs_cattle ON public.farm_milk_logs (cattle_id);

CREATE TABLE IF NOT EXISTS public.bilona_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_code TEXT NOT NULL UNIQUE,
  batch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  milk_litres NUMERIC(10, 2) NOT NULL CHECK (milk_litres > 0),
  ghee_litres NUMERIC(10, 2) NOT NULL CHECK (ghee_litres > 0),
  jar_count INTEGER NOT NULL CHECK (jar_count > 0),
  milk_cost_inr NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (milk_cost_inr >= 0),
  packaging_cost_inr NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (packaging_cost_inr >= 0),
  labour_fuel_cost_inr NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (labour_fuel_cost_inr >= 0),
  shipping_avg_inr NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_avg_inr >= 0),
  selling_price_per_jar_inr NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (selling_price_per_jar_inr >= 0),
  notes TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bilona_batches_date ON public.bilona_batches (batch_date DESC);

CREATE TABLE IF NOT EXISTS public.purchase_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('jars', 'labels', 'fodder', 'packaging', 'botanicals', 'other')),
  supplier_name TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'units',
  unit_cost_inr NUMERIC(12, 2) NOT NULL CHECK (unit_cost_inr >= 0),
  total_cost_inr NUMERIC(12, 2) NOT NULL CHECK (total_cost_inr >= 0),
  reorder_level NUMERIC(12, 2) CHECK (reorder_level IS NULL OR reorder_level >= 0),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  invoice_ref TEXT,
  purchased_at DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchase_ledger_date ON public.purchase_ledger (purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_ledger_status ON public.purchase_ledger (payment_status);

ALTER TABLE public.farm_cattle ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_milk_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bilona_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_ledger ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.farm_cattle FROM anon, authenticated;
REVOKE ALL ON TABLE public.farm_milk_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.bilona_batches FROM anon, authenticated;
REVOKE ALL ON TABLE public.purchase_ledger FROM anon, authenticated;
