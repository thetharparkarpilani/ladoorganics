-- 042: Central AI mission control, knowledge, policies, integration registry and operational telemetry.
-- Additive only: does not alter existing orders, payments, products, approvals or production content.

CREATE TABLE IF NOT EXISTS public.central_ai_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_email text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  objective text NOT NULL CHECK (char_length(objective) BETWEEN 3 AND 5000),
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','needs_information','needs_approval','in_progress','blocked','completed','cancelled')),
  risk_level text NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low','medium','high','critical')),
  plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  missing_information jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS central_ai_missions_owner_recent_idx ON public.central_ai_missions(owner_email, updated_at DESC);
CREATE INDEX IF NOT EXISTS central_ai_missions_status_idx ON public.central_ai_missions(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.central_ai_mission_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.central_ai_missions(id) ON DELETE CASCADE,
  step_order integer NOT NULL CHECK (step_order > 0),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 240),
  description text NOT NULL DEFAULT '',
  agent_key text,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','needs_information','needs_approval','queued','running','completed','blocked','skipped','cancelled')),
  risk_level text NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low','medium','high','critical')),
  requires_owner_approval boolean NOT NULL DEFAULT false,
  execution_mode text NOT NULL DEFAULT 'plan_only' CHECK (execution_mode IN ('plan_only','deterministic','external_action','code_change','production_change')),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  depends_on integer[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(mission_id, step_order)
);
CREATE INDEX IF NOT EXISTS central_ai_mission_steps_order_idx ON public.central_ai_mission_steps(mission_id, step_order);

CREATE TABLE IF NOT EXISTS public.central_ai_knowledge_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_email text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 180),
  category text NOT NULL DEFAULT 'business' CHECK (category IN ('business','product','policy','technical','customer_support','compliance','decision')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 20000),
  source_label text,
  source_url text,
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','verified','stale','rejected')),
  verified_by text,
  verified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS central_ai_knowledge_category_idx ON public.central_ai_knowledge_items(category, verification_status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.central_ai_policy_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  risk_level text NOT NULL CHECK (risk_level IN ('low','medium','high','critical')),
  decision text NOT NULL CHECK (decision IN ('allow','require_approval','deny')),
  enabled boolean NOT NULL DEFAULT true,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.central_ai_policy_rules(policy_key,title,description,risk_level,decision)
VALUES
 ('read_only_business_data','Read-only business data','Read permitted business aggregates and approved records.', 'low','allow'),
 ('draft_internal_content','Draft internal content','Prepare drafts and reports without publishing or sending.', 'medium','allow'),
 ('customer_communication','Customer communication','Sending email, WhatsApp or other customer messages requires explicit owner approval.', 'high','require_approval'),
 ('public_publishing','Public publishing','Publishing website or social content requires explicit owner approval.', 'high','require_approval'),
 ('catalogue_price_change','Catalogue and price changes','Any product price, availability or catalogue mutation requires explicit owner approval.', 'critical','require_approval'),
 ('payments_refunds','Payments and refunds','Money movement, refunds and payment reversals require explicit owner approval and provider-side verification.', 'critical','require_approval'),
 ('production_code_change','Production code changes','Code changes must be isolated, tested, reviewed and explicitly approved before merge or deployment.', 'critical','require_approval'),
 ('secrets_and_permissions','Secrets and permissions','Never expose secrets or grant agent privileges through chat.', 'critical','deny')
ON CONFLICT(policy_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.central_ai_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key text NOT NULL UNIQUE,
  display_name text NOT NULL,
  capability text NOT NULL,
  connection_status text NOT NULL DEFAULT 'not_configured' CHECK (connection_status IN ('not_configured','connected','degraded','disabled')),
  credential_reference text,
  last_checked_at timestamptz,
  last_error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.central_ai_integrations(provider_key,display_name,capability)
VALUES
 ('github','GitHub','Repository read/write, branches, pull requests and CI checks'),
 ('vercel','Vercel','Preview and production deployment verification'),
 ('supabase','Supabase','Database schema, migrations, queries and health'),
 ('email','Email provider','Draft and approved customer or operational email delivery'),
 ('whatsapp','WhatsApp provider','Draft and approved customer messaging'),
 ('analytics','Analytics','Traffic, conversion and campaign measurement'),
 ('shipping','Shipping provider','Shipment labels, tracking and fulfilment events'),
 ('payments','Payment provider','Payment status and approved refund workflows')
ON CONFLICT(provider_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.central_ai_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','error','critical')),
  source text NOT NULL,
  summary text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  acknowledged_at timestamptz,
  acknowledged_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS central_ai_events_recent_idx ON public.central_ai_events(created_at DESC, severity);

CREATE TABLE IF NOT EXISTS public.central_ai_health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  component_key text NOT NULL,
  status text NOT NULL CHECK (status IN ('healthy','degraded','down','unknown')),
  latency_ms integer CHECK (latency_ms IS NULL OR latency_ms >= 0),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS central_ai_health_recent_idx ON public.central_ai_health_checks(component_key, checked_at DESC);

ALTER TABLE public.central_ai_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_mission_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_knowledge_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_policy_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_ai_health_checks ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.central_ai_missions, public.central_ai_mission_steps,
 public.central_ai_knowledge_items, public.central_ai_policy_rules, public.central_ai_integrations,
 public.central_ai_events, public.central_ai_health_checks FROM anon, authenticated;

COMMENT ON TABLE public.central_ai_missions IS 'Owner-scoped business objectives with durable, inspectable deterministic plans.';
COMMENT ON TABLE public.central_ai_mission_steps IS 'Dependency-aware mission steps; plan_only until an approved executor is explicitly assigned.';
COMMENT ON TABLE public.central_ai_knowledge_items IS 'Structured business knowledge with source and verification lifecycle.';
COMMENT ON TABLE public.central_ai_policy_rules IS 'Server-enforced action policy catalogue for Central AI and specialist agents.';
COMMENT ON TABLE public.central_ai_integrations IS 'Non-secret integration connection registry; credentials remain in provider secret stores.';
COMMENT ON TABLE public.central_ai_events IS 'Operational alert and event history for Central AI Mission Control.';
COMMENT ON TABLE public.central_ai_health_checks IS 'Time-series health check results for connected Lado systems.';
