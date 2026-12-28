-- 052: Autonomous AI Memory, Self-Training Q&A Cache, Edit Feedback, Quality Telemetry & Upgrade Proposals.
-- Mirrors migrations 049-051: RLS enabled with ZERO public/anon grants (server-side db pool only).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Self-training Web Lado AI Q&A cache (prevents wasting Gemini tokens on repeat/similar queries).
CREATE TABLE IF NOT EXISTS public.ai_qa_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'hi', 'ma')),
  question_hash TEXT NOT NULL,
  normalized_question TEXT NOT NULL CHECK (char_length(normalized_question) BETWEEN 2 AND 600),
  raw_question TEXT NOT NULL CHECK (char_length(raw_question) BETWEEN 2 AND 1000),
  answer_text TEXT NOT NULL CHECK (char_length(answer_text) BETWEEN 10 AND 4000),
  actions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_keys TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  answer_class TEXT NOT NULL DEFAULT 'evergreen' CHECK (answer_class IN ('evergreen', 'policy', 'price_adjacent')),
  source_provider TEXT NOT NULL DEFAULT 'gemini' CHECK (source_provider IN ('gemini', 'owner_verified')),
  confidence_score NUMERIC(4,3) NOT NULL DEFAULT 0.720 CHECK (confidence_score >= 0 AND confidence_score <= 1),
  hit_count INTEGER NOT NULL DEFAULT 0 CHECK (hit_count >= 0),
  positive_feedback INTEGER NOT NULL DEFAULT 0 CHECK (positive_feedback >= 0),
  negative_feedback INTEGER NOT NULL DEFAULT 0 CHECK (negative_feedback >= 0),
  verified_by_owner BOOLEAN NOT NULL DEFAULT FALSE,
  promoted_knowledge_id UUID REFERENCES public.ai_knowledge(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_hit_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (locale, question_hash)
);

CREATE INDEX IF NOT EXISTS ai_qa_cache_trgm_idx
  ON public.ai_qa_cache USING gin (normalized_question gin_trgm_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS ai_qa_cache_active_lookup_idx
  ON public.ai_qa_cache (locale, is_active, expires_at DESC);

CREATE INDEX IF NOT EXISTS ai_qa_cache_fts_idx
  ON public.ai_qa_cache USING gin (to_tsvector('simple', normalized_question))
  WHERE is_active = TRUE;

-- 2. Shared institutional memory (ECC continuous-learning-v2 atomic instinct model + unified-memory trust rule).
CREATE TABLE IF NOT EXISTS public.ai_memory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'agent')),
  agent_key TEXT,
  domain TEXT NOT NULL CHECK (domain IN (
    'brand_voice', 'farm_fact', 'seo_insight', 'agent_lesson',
    'owner_preference', 'campaign_result', 'workflow_sop'
  )),
  trigger_context TEXT NOT NULL DEFAULT '' CHECK (char_length(trigger_context) <= 300),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 5 AND 2000),
  evidence_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN (
    'owner_edit', 'executor_run', 'agent_outcome', 'analytics', 'manual', 'concierge_feedback'
  )),
  source_id TEXT,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.500 CHECK (confidence >= 0.1 AND confidence <= 1),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'archived')),
  superseded_by UUID REFERENCES public.ai_memory_items(id) ON DELETE SET NULL,
  owner_verified BOOLEAN NOT NULL DEFAULT FALSE,
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_memory_items_active_idx
  ON public.ai_memory_items (status, domain, confidence DESC, updated_at DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS ai_memory_items_agent_idx
  ON public.ai_memory_items (agent_key, status, confidence DESC)
  WHERE agent_key IS NOT NULL AND status = 'active';

-- 3. Owner edit-diff style feedback (learns the owner's real human writing voice).
CREATE TABLE IF NOT EXISTS public.ai_edit_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_kind TEXT NOT NULL CHECK (content_kind IN ('blog', 'community', 'social', 'email')),
  run_id UUID REFERENCES public.ai_tool_runs(id) ON DELETE SET NULL,
  ai_draft TEXT NOT NULL CHECK (char_length(ai_draft) <= 25000),
  owner_final TEXT NOT NULL CHECK (char_length(owner_final) <= 25000),
  diff_summary TEXT NOT NULL DEFAULT '' CHECK (char_length(diff_summary) <= 2000),
  extracted_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_edit_feedback_kind_idx
  ON public.ai_edit_feedback (content_kind, created_at DESC);

-- 4. AI quality, failover, circuit-breaker, human-voice, and token-savings telemetry.
CREATE TABLE IF NOT EXISTS public.ai_quality_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  surface TEXT NOT NULL CHECK (surface IN ('concierge', 'executor', 'agent', 'ultimate_ai', 'voice_guard')),
  provider_requested TEXT NOT NULL DEFAULT 'auto',
  provider_used TEXT NOT NULL,
  fallback_reason TEXT,
  cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
  tokens_used INTEGER NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
  tokens_saved_est INTEGER NOT NULL DEFAULT 0 CHECK (tokens_saved_est >= 0),
  human_voice_score INTEGER CHECK (human_voice_score IS NULL OR (human_voice_score >= 0 AND human_voice_score <= 100)),
  slop_hits_count INTEGER NOT NULL DEFAULT 0 CHECK (slop_hits_count >= 0),
  flagged_phrases JSONB NOT NULL DEFAULT '[]'::jsonb,
  self_eval_json JSONB,
  latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_quality_scores_surface_idx
  ON public.ai_quality_scores (surface, created_at DESC);

-- 5. Evidence-backed self-upgrade proposals (1-click owner approval — never auto-deploys code).
CREATE TABLE IF NOT EXISTS public.ai_upgrade_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_key TEXT NOT NULL DEFAULT 'central-ai',
  category TEXT NOT NULL CHECK (category IN (
    'knowledge_gap', 'prompt_tuning', 'cache_rule', 'workflow_automation', 'cost_saving', 'voice_rule'
  )),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 4 AND 180),
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  proposed_change TEXT NOT NULL CHECK (char_length(proposed_change) BETWEEN 5 AND 4000),
  expected_impact TEXT NOT NULL DEFAULT '' CHECK (char_length(expected_impact) <= 500),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'approved', 'dismissed', 'applied')),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_upgrade_proposals_status_idx
  ON public.ai_upgrade_proposals (status, created_at DESC);

-- Strict RLS & zero public/anon privileges (server-side db pool only).
ALTER TABLE public.ai_qa_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_memory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_edit_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_quality_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_upgrade_proposals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_qa_cache FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_memory_items FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_edit_feedback FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_quality_scores FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_upgrade_proposals FROM PUBLIC, anon, authenticated;
