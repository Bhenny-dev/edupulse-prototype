-- Keep upload-only assessments in the same publication and submission lifecycle.
DO $migration$
DECLARE
 definition text;
 question_branch text := $anchor$IF item.value->>'type'='assessment' THEN$anchor$;
 key_branch text := $anchor$IF item.value->>'type'='assessment' THEN INSERT INTO edupulse_private.assessment_keys$anchor$;
 attempt_guard text := $anchor$p.type<>'assessment' OR NOT p.active$anchor$;
 schedule_guard text := $anchor$IF item.value->>'deliveryMode' IS DISTINCT FROM 'block_schedule' THEN$anchor$;
BEGIN
 SELECT pg_get_functiondef('edupulse_private.project_workspace()'::regprocedure) INTO definition;
 IF strpos(definition,question_branch)=0 OR strpos(definition,key_branch)=0 THEN RAISE EXCEPTION 'Assessment projection does not match the expected version'; END IF;
 definition := replace(definition, question_branch, $branch$
 IF item.value->>'type'='assessment' AND public_content->'fileAssessment'='true'::jsonb THEN
   IF public_content->'submissionBin' IS DISTINCT FROM 'true'::jsonb
    OR public_content ? 'questions'
    OR jsonb_typeof(public_content->'attachments') IS DISTINCT FROM 'array'
    OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(public_content->'attachments') f
      WHERE split_part(f->>'path','/',1)=NEW.owner_id::text
        AND (f->>'name')<>'' AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='edupulse-teaching-files' AND o.name=f->>'path')
    ) THEN RAISE EXCEPTION 'An uploaded assessment requires an original file and a submission bin' USING ERRCODE='22023'; END IF;
 ELSIF item.value->>'type'='assessment' THEN$branch$);
 definition := replace(definition,key_branch,$branch$IF item.value->>'type'='assessment' AND public_content->'fileAssessment' IS DISTINCT FROM 'true'::jsonb THEN INSERT INTO edupulse_private.assessment_keys$branch$);
 EXECUTE definition;

 SELECT pg_get_functiondef('public.edupulse_assessment_command(jsonb)'::regprocedure) INTO definition;
 IF strpos(definition,attempt_guard)=0 THEN RAISE EXCEPTION 'Assessment command does not match the expected version'; END IF;
 EXECUTE replace(definition,attempt_guard,$branch$p.type<>'assessment' OR p.content->'fileAssessment'='true'::jsonb OR NOT p.active$branch$);

 SELECT pg_get_functiondef('edupulse_private.require_block_delivery_schedule()'::regprocedure) INTO definition;
 IF strpos(definition,schedule_guard)=0 THEN RAISE EXCEPTION 'Delivery validation does not match the expected version'; END IF;
 EXECUTE replace(definition,schedule_guard,$branch$
 IF item.value->>'deliveryMode'='manual' THEN
   IF nullif(item.value->>'releaseAt','') IS NULL THEN RAISE EXCEPTION 'Choose the item opening date and time' USING ERRCODE='22023'; END IF;
   PERFORM (item.value->>'releaseAt')::timestamptz;
   CONTINUE;
 END IF;
 IF item.value->>'deliveryMode' IS DISTINCT FROM 'block_schedule' THEN$branch$);
END $migration$;

CREATE FUNCTION public.edupulse_submission_participation()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(counts)), '[]'::jsonb)
 FROM (
   SELECT p.id AS publication_id, lower(btrim(e.block_section)) AS block, count(DISTINCT s.student_id) AS completed
   FROM public.edupulse_publications p
   JOIN public.edupulse_courses c ON c.id=p.course_id AND c.active AND c.instructor_id=p.instructor_id
   JOIN edupulse_private.topic_submissions s ON s.publication_id=p.id AND s.source_version=p.source_version
   JOIN auth.users u ON u.id=s.student_id
   JOIN public.edupulse_enrollments e ON e.course_id=c.id AND e.instructor_id=p.instructor_id
    AND e.student_email=lower(u.email) AND e.block_section=s.block_section AND NOT e.suspended
   WHERE p.active AND p.instructor_id=(SELECT auth.uid())
     AND (SELECT edupulse_private.academic_role())='instructor'
     AND p.type='assessment' AND p.content->'fileAssessment'='true'::jsonb
   GROUP BY p.id, lower(btrim(e.block_section))
 ) counts
$$;
REVOKE ALL ON FUNCTION public.edupulse_submission_participation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edupulse_submission_participation() TO authenticated;

CREATE FUNCTION public.edupulse_submission_receipts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('publication_id', s.publication_id, 'source_version', s.source_version)), '[]'::jsonb)
 FROM edupulse_private.topic_submissions s
 JOIN public.edupulse_publications p ON p.id=s.publication_id AND p.active AND p.source_version=s.source_version
 WHERE s.student_id=(SELECT auth.uid()) AND (SELECT edupulse_private.academic_role())='student'
   AND p.content->'fileAssessment'='true'::jsonb AND edupulse_private.has_active_enrollment(p.course_id)
$$;
REVOKE ALL ON FUNCTION public.edupulse_submission_receipts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edupulse_submission_receipts() TO authenticated;

DO $migration$
DECLARE
 definition text := pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 anchor text := $anchor$WHEN 'workspace.read' THEN$anchor$;
 allowed text := $anchor$'academic.read.page','workspace.read'$anchor$;
BEGIN
 IF strpos(definition,anchor)=0 OR strpos(definition,allowed)=0 THEN RAISE EXCEPTION 'Support gateway does not match the expected version'; END IF;
 definition:=replace(definition,allowed,allowed||$branch$,'submission_participation','submission_receipts'$branch$);
 EXECUTE replace(definition,anchor,$branch$WHEN 'submission_participation' THEN
  result:=public.edupulse_submission_participation();
 WHEN 'submission_receipts' THEN
  result:=public.edupulse_submission_receipts();
 $branch$||anchor);
END $migration$;
