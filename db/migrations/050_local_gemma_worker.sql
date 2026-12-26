-- Migration 050: Local Gemma (Ollama) pull-queue worker for Lado Admin
-- Strictly server-side / worker-only access (RLS enabled, public roles revoked).
-- Zero tunnels or inbound ports required; laptop worker polls outbound over HTTPS.

ALTER TABLE public.ai_tool_runs
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'gemini'
    CHECK (provider IN ('gemini', 'local_gemma', 'hybrid_gemini_gemma'));

-- Allow async queued/running lifecycle states for local Gemma runs without
-- breaking existing completed/awaiting_approval/executed/rejected/failed rows.
ALTER TABLE public.ai_tool_runs
  DROP CONSTRAINT IF EXISTS ai_tool_runs_status_check;

ALTER TABLE public.ai_tool_runs
  ADD CONSTRAINT ai_tool_runs_status_check
    CHECK (status IN ('queued', 'running', 'completed', 'awaiting_approval', 'executed', 'rejected', 'failed'));

CREATE TABLE IF NOT EXISTS public.local_ai_workers (
  worker_id text PRIMARY KEY CHECK (char_length(worker_id) BETWEEN 2 AND 80),
  label text NOT NULL DEFAULT 'Laptop Gemma',
  model_name text NOT NULL DEFAULT 'gemma4:e4b',
  status text NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'busy', 'offline')),
  active_job_id uuid,
  last_heartbeat_at timestamptz NOT NULL DEFAULT NOW(),
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.local_ai_workers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.local_ai_workers FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.local_ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_kind text NOT NULL CHECK (job_kind IN ('executor', 'agent_task')),
  run_id uuid REFERENCES public.ai_tool_runs(id) ON DELETE CASCADE,
  agent_task_id uuid REFERENCES public.lado_agent_tasks(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('web_research', 'blog_post', 'social_pack', 'community_post', 'mixed_campaign', 'agent_draft')),
  provider_used text NOT NULL DEFAULT 'local_gemma' CHECK (provider_used IN ('local_gemma', 'hybrid_gemini_gemma')),
  prompt text NOT NULL DEFAULT '',
  context_text text NOT NULL DEFAULT '',
  citations_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_by text NOT NULL,
  worker_id text,
  claimed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CHECK (
    (job_kind = 'executor' AND run_id IS NOT NULL)
    OR (job_kind = 'agent_task' AND agent_task_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_local_ai_jobs_status_created
  ON public.local_ai_jobs (status, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_local_ai_jobs_run_id
  ON public.local_ai_jobs (run_id) WHERE run_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_local_ai_jobs_agent_task_id
  ON public.local_ai_jobs (agent_task_id) WHERE agent_task_id IS NOT NULL;

ALTER TABLE public.local_ai_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.local_ai_jobs FROM anon, authenticated;
