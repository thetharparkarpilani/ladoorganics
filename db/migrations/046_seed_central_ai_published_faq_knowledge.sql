-- Seed Central AI's owner-scoped knowledge vault from content already published to customers.
-- This copies existing FAQ facts only; it does not create or infer new business claims.
-- Re-running refreshes published snapshots, marks unpublished/deleted source records stale,
-- and is safe to execute repeatedly.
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

  UPDATE public.central_ai_knowledge_items existing
  SET verification_status = 'stale',
      updated_at = NOW()
  WHERE existing.owner_email = v_owner_email
    AND existing.source_label = 'Existing published Lado Organics FAQ'
    AND NOT EXISTS (
      SELECT 1
      FROM public.ai_knowledge k
      WHERE k.is_published = TRUE
        AND char_length(btrim(k.title)) >= 2
        AND char_length(btrim(k.answer)) > 0
        AND existing.source_url = 'legacy-ai-knowledge:' || k.id::text
    );

  WITH published_source AS (
    SELECT
      k.id,
      LEFT(k.title, 180) AS title,
      CASE
        WHEN k.category = 'store' THEN 'product'
        WHEN k.category IN ('policies', 'privacy', 'delivery', 'booking') THEN 'policy'
        WHEN k.category = 'support' THEN 'customer_support'
        WHEN k.category = 'traceability' THEN 'compliance'
        WHEN k.category IN ('website', 'calculators', 'library') THEN 'technical'
        ELSE 'business'
      END AS category,
      LEFT(
        'Question patterns:' || E'\n' || k.question_patterns
        || E'\n\nApproved customer-facing answer:' || E'\n' || k.answer,
        20000
      ) AS content,
      'legacy-ai-knowledge:' || k.id::text AS source_url
    FROM public.ai_knowledge k
    WHERE k.is_published = TRUE
      AND char_length(btrim(k.title)) >= 2
      AND char_length(btrim(k.answer)) > 0
  )
  UPDATE public.central_ai_knowledge_items existing
  SET title = source.title,
      category = source.category,
      content = source.content,
      verification_status = 'verified',
      verified_by = 'system:published-faq-migration',
      verified_at = NOW(),
      expires_at = NOW() + INTERVAL '180 days',
      updated_at = NOW()
  FROM published_source source
  WHERE existing.owner_email = v_owner_email
    AND existing.source_url = source.source_url
    AND existing.source_label = 'Existing published Lado Organics FAQ';

  WITH published_source AS (
    SELECT
      k.id,
      LEFT(k.title, 180) AS title,
      CASE
        WHEN k.category = 'store' THEN 'product'
        WHEN k.category IN ('policies', 'privacy', 'delivery', 'booking') THEN 'policy'
        WHEN k.category = 'support' THEN 'customer_support'
        WHEN k.category = 'traceability' THEN 'compliance'
        WHEN k.category IN ('website', 'calculators', 'library') THEN 'technical'
        ELSE 'business'
      END AS category,
      LEFT(
        'Question patterns:' || E'\n' || k.question_patterns
        || E'\n\nApproved customer-facing answer:' || E'\n' || k.answer,
        20000
      ) AS content,
      'legacy-ai-knowledge:' || k.id::text AS source_url
    FROM public.ai_knowledge k
    WHERE k.is_published = TRUE
      AND char_length(btrim(k.title)) >= 2
      AND char_length(btrim(k.answer)) > 0
  )
  INSERT INTO public.central_ai_knowledge_items (
    owner_email,
    title,
    category,
    content,
    source_label,
    source_url,
    verification_status,
    verified_by,
    verified_at,
    expires_at
  )
  SELECT
    v_owner_email,
    source.title,
    source.category,
    source.content,
    'Existing published Lado Organics FAQ',
    source.source_url,
    'verified',
    'system:published-faq-migration',
    NOW(),
    NOW() + INTERVAL '180 days'
  FROM published_source source
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.central_ai_knowledge_items existing
    WHERE existing.owner_email = v_owner_email
      AND existing.source_url = source.source_url
      AND existing.source_label = 'Existing published Lado Organics FAQ'
  );
END $$;
