-- 034: Reconcile opening stock balances without changing live quantities.
-- Existing sale movements are historical; reconstruct the opening quantity so
-- opening balance + all recorded movements equals the current variant stock.
WITH movement_totals AS (
  SELECT product_variant_id,
         COALESCE(SUM(quantity_delta), 0)::integer AS net_delta,
         MIN(created_at) AS first_movement_at
    FROM public.inventory_movements
   GROUP BY product_variant_id
)
INSERT INTO public.inventory_movements (
  product_variant_id, movement_type, quantity_delta, note, created_by, created_at
)
SELECT pv.id,
       'opening_balance',
       pv.stock_qty - COALESCE(mt.net_delta, 0),
       'Reconciled opening balance from live stock and recorded historical movements',
       'migration_034',
       COALESCE(mt.first_movement_at - INTERVAL '1 second', NOW())
  FROM public.product_variants pv
  LEFT JOIN movement_totals mt ON mt.product_variant_id = pv.id
 WHERE pv.stock_qty - COALESCE(mt.net_delta, 0) <> 0
   AND NOT EXISTS (
     SELECT 1
       FROM public.inventory_movements existing
      WHERE existing.product_variant_id = pv.id
        AND existing.movement_type = 'opening_balance'
   );

-- Make the email claim check an explicit initPlan as recommended by Supabase.
DROP POLICY IF EXISTS "Customers can create their own profile" ON public.customer_profiles;
CREATE POLICY "Customers can create their own profile"
  ON public.customer_profiles FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = auth_user_id
    AND lower(email) = lower(((SELECT auth.jwt()) ->> 'email'))
  );

DROP POLICY IF EXISTS "Customers can update their own profile" ON public.customer_profiles;
CREATE POLICY "Customers can update their own profile"
  ON public.customer_profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = auth_user_id)
  WITH CHECK (
    (SELECT auth.uid()) = auth_user_id
    AND lower(email) = lower(((SELECT auth.jwt()) ->> 'email'))
  );
