-- 041: Retire external AI-token approval gates. All specialist workers now use deterministic local rules.
UPDATE public.lado_agent_approvals
SET status='rejected',
    reviewed_by='system:zero_token_runtime',
    review_note='External model-provider execution was disabled; deterministic local workflow is used instead.',
    reviewed_at=NOW()
WHERE requested_action='use_ai_tokens' AND status='pending';

UPDATE public.lado_agent_tasks t
SET status='queued', attempts=0, last_error=NULL, updated_at=NOW()
WHERE t.status='needs_approval'
  AND EXISTS (
    SELECT 1 FROM public.lado_agent_approvals a
    WHERE a.task_id=t.id AND a.requested_action='execute_task'
      AND a.status='approved' AND a.expires_at>NOW()
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.lado_agent_approvals a
    WHERE a.task_id=t.id AND a.requested_action='execute_task'
      AND a.status IN ('rejected','expired')
  );

INSERT INTO public.lado_agent_activity(agent_key,event_type,summary,details,actor)
VALUES('central-manager','runtime.zero_token_enabled',
'Agent workers now use deterministic local workflows only; external AI-provider calls are disabled.',
'{"ai_provider_called":false,"token_use":0,"execution_mode":"deterministic_no_ai"}'::jsonb,
'system:migration_041');
