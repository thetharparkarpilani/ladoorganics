-- Migration 051: Default autonomous monitoring workflows (safe alerts & draft reports only)
-- Idempotent via WHERE NOT EXISTS on workflow name. Zero external actions performed.

INSERT INTO public.automation_workflows (name, description, trigger_type, metric_key, operator, threshold, action_type, enabled, created_by)
SELECT v.name, v.description, v.trigger_type, v.metric_key, v.operator, v.threshold, v.action_type, TRUE, 'system:default-automation'
FROM (
  VALUES
    ('Daily low-stock alert', 'Flags active product variants at 5 units or fewer for replenishment review.', 'daily', 'low_stock_variants', 'gte', 1::numeric, 'create_owner_alert'),
    ('Instant stock-low alert', 'Raises an owner alert immediately when an order leaves any variant at 5 units or fewer.', 'stock_low', 'low_stock_variants', 'gte', 1::numeric, 'create_owner_alert'),
    ('Daily pending orders alert', 'Flags orders awaiting confirmation so dispatch is not delayed.', 'daily', 'pending_orders', 'gte', 1::numeric, 'create_owner_alert'),
    ('Daily paid orders summary', 'Creates an internal daily snapshot whenever paid orders are recorded.', 'daily', 'paid_orders_today', 'gte', 1::numeric, 'draft_report'),
    ('Daily unapproved batch alert', 'Reminds the owner to review and approve pending product batches before dispatch.', 'daily', 'unapproved_batches', 'gte', 1::numeric, 'create_owner_alert'),
    ('Daily pending approvals alert', 'Reminds the owner when specialist agent tasks are waiting for approval.', 'daily', 'pending_agent_approvals', 'gte', 1::numeric, 'create_owner_alert')
) AS v(name, description, trigger_type, metric_key, operator, threshold, action_type)
WHERE NOT EXISTS (
  SELECT 1 FROM public.automation_workflows w WHERE w.name = v.name
);
