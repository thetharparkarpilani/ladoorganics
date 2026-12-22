-- 043: Bind owner approvals to the exact task action, target and payload.
-- Existing approvals are backfilled; approved records retain a matching snapshot.
ALTER TABLE public.lado_agent_approvals
  ADD COLUMN IF NOT EXISTS action_fingerprint text,
  ADD COLUMN IF NOT EXISTS approved_fingerprint text;

CREATE OR REPLACE FUNCTION public.lado_agent_approval_fingerprint(
  p_action text,
  p_risk_level text,
  p_requested_by text,
  p_task_requested_by text,
  p_agent_key text,
  p_title text,
  p_instruction text,
  p_input jsonb,
  p_requires_approval boolean
) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT md5(concat_ws(chr(31),
    COALESCE(p_action,''), COALESCE(p_risk_level,''), COALESCE(p_requested_by,''),
    COALESCE(p_task_requested_by,''), COALESCE(p_agent_key,''), COALESCE(p_title,''),
    COALESCE(p_instruction,''), COALESCE(p_input,'{}'::jsonb)::text,
    COALESCE(p_requires_approval,false)::text
  ));
$$;

UPDATE public.lado_agent_approvals a
SET action_fingerprint = public.lado_agent_approval_fingerprint(
  a.requested_action,a.risk_level,a.requested_by,t.requested_by,t.assigned_agent_key,
  t.title,t.instruction,t.input,t.requires_approval
)
FROM public.lado_agent_tasks t
WHERE t.id=a.task_id AND a.action_fingerprint IS NULL;

UPDATE public.lado_agent_approvals
SET approved_fingerprint=action_fingerprint
WHERE status='approved' AND approved_fingerprint IS NULL AND action_fingerprint IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_lado_agent_approval_fingerprint()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  task_row record;
BEGIN
  SELECT requested_by,assigned_agent_key,title,instruction,input,requires_approval
  INTO task_row
  FROM public.lado_agent_tasks
  WHERE id=NEW.task_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approval task does not exist';
  END IF;

  IF TG_OP='INSERT' THEN
    NEW.action_fingerprint := public.lado_agent_approval_fingerprint(
      NEW.requested_action,NEW.risk_level,NEW.requested_by,task_row.requested_by,
      task_row.assigned_agent_key,task_row.title,task_row.instruction,task_row.input,
      task_row.requires_approval
    );
    NEW.approved_fingerprint := NULL;
  ELSE
    -- The request snapshot is immutable after creation.
    NEW.action_fingerprint := OLD.action_fingerprint;
    IF OLD.status='pending' AND NEW.status='approved' THEN
      NEW.approved_fingerprint := OLD.action_fingerprint;
    ELSIF NEW.status<>'approved' THEN
      NEW.approved_fingerprint := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lado_agent_approval_fingerprint_guard ON public.lado_agent_approvals;
CREATE TRIGGER lado_agent_approval_fingerprint_guard
BEFORE INSERT OR UPDATE OF status,task_id,requested_action,risk_level,requested_by
ON public.lado_agent_approvals
FOR EACH ROW EXECUTE FUNCTION public.set_lado_agent_approval_fingerprint();

-- Fail closed for historical rows whose task was unavailable during backfill.
UPDATE public.lado_agent_approvals
SET status='expired',
    review_note=COALESCE(review_note,'') || ' Approval invalidated: task fingerprint could not be established.',
    reviewed_by=COALESCE(reviewed_by,'system:approval-fingerprint-migration'),
    reviewed_at=NOW()
WHERE action_fingerprint IS NULL AND status IN ('pending','approved');

CREATE INDEX IF NOT EXISTS lado_agent_approvals_fingerprint_idx
ON public.lado_agent_approvals(task_id,status,action_fingerprint);

COMMENT ON COLUMN public.lado_agent_approvals.action_fingerprint IS 'Immutable digest of the exact requested action, risk, requester, task target and task payload at approval creation.';
COMMENT ON COLUMN public.lado_agent_approvals.approved_fingerprint IS 'Snapshot copied only when the owner approves; worker requires it to match the current task fingerprint.';
