-- ============================================================================
-- Migration: Remove confirmation and approval gate from tasks and demands
-- Tasks and contributions complete directly to 'completed' and trigger immediate
-- payout via fn_payout_activity().
-- ============================================================================

-- 1. Atomic task completion + payout RPC
CREATE OR REPLACE FUNCTION public.complete_activity(
  p_activity_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_activity RECORD;
  v_user_role TEXT;
  v_user_roles TEXT[];
  v_is_admin BOOLEAN;
  v_is_executor BOOLEAN;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, roles INTO v_user_role, v_user_roles
  FROM public.profiles
  WHERE id = v_user_id;

  v_is_admin := (v_user_role = 'admin') OR ('admin' = ANY(COALESCE(v_user_roles, '{}')));

  SELECT * INTO v_activity
  FROM public.activities
  WHERE id = p_activity_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  v_is_executor := (v_activity.worker_id = v_user_id)
    OR (v_user_id = ANY(COALESCE(v_activity.executor_ids, '{}')));

  IF NOT v_is_executor AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Only the executor of this task can complete it';
  END IF;

  IF v_activity.status != 'in_progress' THEN
    RAISE EXCEPTION 'This task is not in progress anymore';
  END IF;

  UPDATE public.activities
  SET status = 'completed', updated_at = NOW()
  WHERE id = p_activity_id;

  PERFORM public.fn_payout_activity(p_activity_id);

  RETURN jsonb_build_object(
    'success', TRUE,
    'activityId', p_activity_id,
    'status', 'completed'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_activity(UUID) TO authenticated, service_role;

-- 2. Direct completion + immediate payout on submit_activity (Register Work)
CREATE OR REPLACE FUNCTION public.submit_activity(
  p_title JSONB,
  p_description JSONB,
  p_reward_amount NUMERIC(15, 2),
  p_evidence_url TEXT,
  p_requester_id UUID DEFAULT NULL,
  p_validation_method validation_method DEFAULT 'community_consensus',
  p_urgency BOOLEAN DEFAULT FALSE,
  p_importance BOOLEAN DEFAULT FALSE,
  p_worker_id UUID DEFAULT NULL,
  p_executor_ids UUID[] DEFAULT '{}',
  p_category_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_id UUID;
  v_effective_executors UUID[];
BEGIN
  PERFORM public.fn_assert_can_name_beneficiary(auth.uid(), p_requester_id);

  IF array_length(p_executor_ids, 1) > 0 THEN
    v_effective_executors := p_executor_ids;
  ELSIF p_worker_id IS NOT NULL THEN
    v_effective_executors := ARRAY[p_worker_id];
  ELSE
    v_effective_executors := ARRAY[auth.uid()];
  END IF;

  INSERT INTO activities (
    title, description, reward_amount, type, requester_id, worker_id, executor_ids,
    status, validation_method, urgency, importance, category_id
  )
  VALUES (
    p_title, p_description, p_reward_amount, 'contribution'::activity_type, p_requester_id,
    v_effective_executors[1], v_effective_executors,
    'completed'::activity_status, p_validation_method, p_urgency, p_importance, p_category_id
  )
  RETURNING id INTO v_new_id;

  -- A member beneficiary must cover the reward for every executor; raises when unavailable
  -- and the whole transaction (activity included) is rolled back.
  IF p_requester_id IS NOT NULL THEN
    PERFORM public.reserve_surreais(
      v_new_id,
      p_requester_id,
      public.fn_required_reservation(p_reward_amount, v_effective_executors)
    );
  END IF;

  IF p_evidence_url IS NOT NULL AND btrim(p_evidence_url) <> '' THEN
    INSERT INTO activity_evidence (activity_id, worker_id, evidence_url)
    VALUES (v_new_id, v_effective_executors[1], p_evidence_url);
  END IF;

  PERFORM public.fn_payout_activity(v_new_id);

  RETURN v_new_id;
END;
$$;

-- 3. Finalize any legacy activities currently stuck in pending_validation
DO $$
DECLARE
  v_rec RECORD;
BEGIN
  FOR v_rec IN
    SELECT id
    FROM public.activities
    WHERE status = 'pending_validation'
    FOR UPDATE
  LOOP
    UPDATE public.activities
    SET status = 'completed', updated_at = NOW()
    WHERE id = v_rec.id;

    BEGIN
      PERFORM public.fn_payout_activity(v_rec.id);
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Skipping payout for legacy pending_validation activity %: %', v_rec.id, SQLERRM;
        PERFORM public.release_reservation(v_rec.id);
    END;
  END LOOP;
END;
$$;
