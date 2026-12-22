-- 038: deterministic, owner-controlled workflow automation and execution history.
CREATE TABLE IF NOT EXISTS public.automation_workflows (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 120),
 description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
 trigger_type TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_type IN ('manual','daily')),
 metric_key TEXT NOT NULL CHECK (metric_key IN ('pending_orders','low_stock_variants','open_support_tickets','pending_agent_approvals','unapproved_batches')),
 operator TEXT NOT NULL DEFAULT 'gt' CHECK (operator IN ('gt','gte','lt','lte','eq')),
 threshold NUMERIC NOT NULL DEFAULT 0 CHECK (threshold >= 0),
 action_type TEXT NOT NULL CHECK (action_type IN ('create_owner_alert','draft_report')),
 enabled BOOLEAN NOT NULL DEFAULT FALSE,
 created_by TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS automation_workflows_enabled_trigger_idx ON public.automation_workflows(enabled,trigger_type) WHERE enabled=TRUE;
CREATE TABLE IF NOT EXISTS public.automation_runs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 workflow_id UUID NOT NULL REFERENCES public.automation_workflows(id) ON DELETE CASCADE,
 status TEXT NOT NULL CHECK (status IN ('running','completed','skipped','failed')),
 trigger_source TEXT NOT NULL CHECK (trigger_source IN ('manual','daily_scheduler')),
 idempotency_key TEXT UNIQUE,
 metric_value NUMERIC,
 result JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(result)='object'),
 error_message TEXT,
 started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS automation_runs_recent_idx ON public.automation_runs(started_at DESC);
CREATE INDEX IF NOT EXISTS automation_runs_workflow_idx ON public.automation_runs(workflow_id,started_at DESC);
ALTER TABLE public.automation_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.automation_workflows,public.automation_runs FROM anon,authenticated;
