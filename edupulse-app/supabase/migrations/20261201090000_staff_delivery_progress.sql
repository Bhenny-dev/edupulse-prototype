-- Management sees participation totals without receiving scores or learner activity rows.
CREATE FUNCTION edupulse_private.delivery_participation()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean') THEN
  RAISE EXCEPTION 'Current management account required' USING ERRCODE='42501';
 END IF;
 WITH roster AS (
  SELECT DISTINCT e.course_id, lower(btrim(e.block_section)) AS block, e.student_email
  FROM public.edupulse_enrollments e
  WHERE NOT e.suspended AND e.student_email <> ''
 ), active_items AS (
  SELECT p.id, p.course_id, p.source_version, p.type
  FROM public.edupulse_publications p JOIN public.edupulse_courses c ON c.id=p.course_id
  WHERE c.active AND p.active AND (p.release_at IS NULL OR p.release_at<=now())
    AND (p.type='assessment' OR (p.content->>'submissionOnly') IS DISTINCT FROM 'true')
 ), activity AS (
  SELECT p.id, coalesce(nullif(a.student_email,''), lower(u.email)) AS email
  FROM active_items p JOIN public.edupulse_attempts a ON a.publication_id=p.id AND a.source_version=p.source_version
  LEFT JOIN auth.users u ON u.id=a.student_id
  WHERE p.type='assessment' AND NOT a.is_test
  UNION
  SELECT p.id, coalesce(nullif(a.student_email,''), lower(u.email))
  FROM active_items p JOIN public.edupulse_material_access a ON a.publication_id=p.id
  LEFT JOIN auth.users u ON u.id=a.student_id
  WHERE p.type<>'assessment' AND NOT a.is_test
 ), counts AS (
  SELECT p.id AS publication_id, r.block, count(*) AS expected, count(a.email) AS completed
  FROM active_items p JOIN roster r ON r.course_id=p.course_id
  LEFT JOIN activity a ON a.id=p.id AND a.email=r.student_email
  GROUP BY p.id, r.block
 )
 SELECT coalesce(jsonb_agg(to_jsonb(counts)),'[]'::jsonb) INTO result FROM counts;
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION edupulse_private.delivery_participation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION edupulse_private.delivery_participation() TO authenticated;

CREATE FUNCTION public.edupulse_delivery_participation()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT edupulse_private.delivery_participation()
$$;
REVOKE ALL ON FUNCTION public.edupulse_delivery_participation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edupulse_delivery_participation() TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 anchor text:=$case$WHEN 'faculty' THEN result:=public.edupulse_faculty();$case$;
BEGIN
 IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Management support paging required'; END IF;
 EXECUTE replace(definition,anchor,anchor || $case$
   WHEN 'delivery_participation' THEN result:=edupulse_private.delivery_participation();$case$);
END $migration$;
