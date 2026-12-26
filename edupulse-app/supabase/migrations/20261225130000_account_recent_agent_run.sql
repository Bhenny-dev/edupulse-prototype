-- Expose only the signed-in account's most recent privacy-safe agent report.
-- Prompts, answers, source excerpts and provider credentials are not in this table.
CREATE INDEX IF NOT EXISTS edupulse_agent_runs_actor_recent_idx
  ON public.edupulse_agent_runs (actor_id, occurred_at DESC, id DESC);

CREATE FUNCTION edupulse_private.my_recent_agent_run()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', id,
    'workflow', workflow,
    'outcome', outcome,
    'agents', agents,
    'checkedAt', occurred_at
  )
  FROM public.edupulse_agent_runs
  WHERE actor_id = (SELECT auth.uid())
  ORDER BY occurred_at DESC, id DESC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION edupulse_private.my_recent_agent_run() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION edupulse_private.my_recent_agent_run() TO authenticated;

CREATE FUNCTION public.edupulse_my_recent_agent_run()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT edupulse_private.my_recent_agent_run();
$$;
REVOKE ALL ON FUNCTION public.edupulse_my_recent_agent_run() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edupulse_my_recent_agent_run() TO authenticated;
