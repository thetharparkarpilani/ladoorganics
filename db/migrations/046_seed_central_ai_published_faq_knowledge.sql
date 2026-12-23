-- Seed Central AI's owner-scoped knowledge vault from content already published to customers.
-- This copies existing FAQ facts only; it does not create or infer new business claims.
-- Idempotent: each source FAQ is identified by its stable ai_knowledge UUID.
DO $$
DECLARE
  v_owner_email text;
BEGIN
  IF to_regclass('public.ai_knowledge') IS NULL
     OR to_regclass('public.staff_accounts') IS NULL
     OR to_regclass('public.central_ai_knowledge_items') IS NULL THEN
    RAISE NOTICE 'Published FAQ knowledge seed skipped: a required table is unavailable.';
    RETURN;
  END IF;

  SELECT email
    INTO v_owner_email
  FROM public.staff_accounts
  WHERE role = 'owner' AND is_active = TRUE
  ORDER BY created_at
  LIMIT 1;

  IF v_owner_email IS NULL THEN
    RAISE NOTICE 'Published FAQ knowledge seed skipped: no active owner account exists.';
    RETURN;
  END IF;

  INSERT INTO public.central_ai_knowledge_items (
    owner_email,
    title,
    category,
    content,
    source_label,
    source_url,
    verification_status,
    verified_by,
    verified_at
  )
  SELECT
    v_owner_email,
    LEFT(k.title, 180),
    CASE
      WHEN k.category = 'store' THEN 'product'
      WHEN k.category IN ('policies', 'privacy', 'delivery', 'booking') THEN 'policy'
      WHEN k.category = 'support' THEN 'customer_support'
      WHEN k.category = 'traceability' THEN 'compliance'
      WHEN k.category IN ('website', 'calculators', 'library') THEN 'technical'
      ELSE 'business'
    END,
    LEFT(
      'Question patterns:' || E'\n' || k.question_patterns
      || E'\n\nApproved customer-facing answer:' || E'\n' || k.answer,
      20000
    ),
    'Existing published Lado Organics FAQ',
    'legacy-ai-knowledge:' || k.id::text,
    'verified',
    'system:published-faq-migration',
    NOW()
  FROM public.ai_knowledge k
  WHERE k.is_published = TRUE
    AND NOT EXISTS (
      SELECT 1
      FROM public.central_ai_knowledge_items existing
      WHERE existing.owner_email = v_owner_email
        AND existing.source_url = 'legacy-ai-knowledge:' || k.id::text
    );
END $$;
