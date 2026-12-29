-- 053: Autonomous Daily Agent Skills Registry (versioned, self-evolving by Central AI).
-- Mirrors migrations 049-052: RLS enabled with ZERO public/anon grants (server-side db pool only).

CREATE TABLE IF NOT EXISTS public.lado_agent_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_key TEXT NOT NULL,
  skill_key TEXT NOT NULL CHECK (skill_key ~ '^[a-z0-9][a-z0-9_-]{1,79}$'),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  content_md TEXT NOT NULL CHECK (char_length(content_md) BETWEEN 10 AND 8000),
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_keywords_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  source_provider TEXT NOT NULL DEFAULT 'self_mind' CHECK (source_provider IN ('local_gemma', 'gemini', 'self_mind', 'owner')),
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.720 CHECK (confidence >= 0.1 AND confidence <= 1),
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  last_evolved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agent_key, skill_key)
);

CREATE INDEX IF NOT EXISTS lado_agent_skills_active_idx
  ON public.lado_agent_skills (agent_key, status, version DESC, last_evolved_at DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS lado_agent_skills_evolved_idx
  ON public.lado_agent_skills (last_evolved_at DESC)
  WHERE status = 'active';

ALTER TABLE public.lado_agent_skills ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lado_agent_skills FROM PUBLIC, anon, authenticated;

-- Allow Tier 3 deterministic Personal Intelligence ('self_mind') fallback in ai_tool_runs.
ALTER TABLE public.ai_tool_runs DROP CONSTRAINT IF EXISTS ai_tool_runs_provider_check;
ALTER TABLE public.ai_tool_runs
  ADD CONSTRAINT ai_tool_runs_provider_check
  CHECK (provider IN ('gemini', 'local_gemma', 'hybrid_gemini_gemma', 'self_mind'));

-- Prevent duplicate daily autonomous High-SEO packs under concurrent cron/button triggers.
CREATE UNIQUE INDEX IF NOT EXISTS ai_tool_runs_daily_auto_seo_uniq
  ON public.ai_tool_runs ((input_json->>'daily_date_ist'))
  WHERE input_json->>'source' = 'daily-auto-seo'
    AND status IN ('queued', 'running', 'awaiting_approval', 'executed', 'completed');
