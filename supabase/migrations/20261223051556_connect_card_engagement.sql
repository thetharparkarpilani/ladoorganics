-- 045: Consent-based, anonymous Connect Card engagement counters.
-- No names, emails, raw IPs, user agents, referrer URLs or free-form payloads are stored.
CREATE TABLE IF NOT EXISTS public.connect_card_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_name TEXT NOT NULL CHECK (event_name IN (
    'share_intent_open','social_profile_open','whatsapp_contact_open',
    'email_contact_open','farm_location_open','farm_tour_open',
    'contact_page_open','product_share_open'
  )),
  platform TEXT CHECK (platform IS NULL OR platform IN (
    'whatsapp','facebook','telegram','x','threads','pinterest','instagram',
    'youtube','email','native','copy_link','map','3d_farm','contact','product'
  )),
  product_slug TEXT CHECK (product_slug IS NULL OR product_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_connect_card_events_created_at ON public.connect_card_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_connect_card_events_channel_created ON public.connect_card_events (event_name, platform, created_at DESC);
ALTER TABLE public.connect_card_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.connect_card_events FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.connect_card_events IS 'Consent-gated anonymous aggregate Connect Card interactions; private to server-side analytics.';
COMMENT ON COLUMN public.connect_card_events.product_slug IS 'Optional validated public product slug; no customer or visitor identifier is stored.';
