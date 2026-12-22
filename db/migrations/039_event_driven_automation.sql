-- 039: support payment and stock threshold event triggers.
ALTER TABLE public.automation_workflows DROP CONSTRAINT IF EXISTS automation_workflows_trigger_type_check;
ALTER TABLE public.automation_workflows ADD CONSTRAINT automation_workflows_trigger_type_check CHECK (trigger_type IN ('manual','daily','order_paid','stock_low'));
ALTER TABLE public.automation_workflows DROP CONSTRAINT IF EXISTS automation_workflows_metric_key_check;
ALTER TABLE public.automation_workflows ADD CONSTRAINT automation_workflows_metric_key_check CHECK (metric_key IN ('pending_orders','paid_orders_today','low_stock_variants','open_support_tickets','pending_agent_approvals','unapproved_batches'));
ALTER TABLE public.automation_runs DROP CONSTRAINT IF EXISTS automation_runs_trigger_source_check;
ALTER TABLE public.automation_runs ADD CONSTRAINT automation_runs_trigger_source_check CHECK (trigger_source IN ('manual','daily_scheduler','event_order_paid','event_stock_low'));
