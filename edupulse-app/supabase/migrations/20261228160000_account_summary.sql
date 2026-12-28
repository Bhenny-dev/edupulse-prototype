-- Pulse questions about an account's courses, class lists or results read these facts instead of every record.
-- The caller's row-level policies decide what is counted, exactly as in the complete read.
CREATE FUNCTION public.edupulse_account_summary(outlines boolean DEFAULT false, roster_question text DEFAULT NULL, results boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO '' AS $$
BEGIN
  IF coalesce(edupulse_private.academic_role(),'') NOT IN ('instructor','dean','associate_dean','admin') THEN RAISE EXCEPTION 'Academic account required' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object(
    'totals',jsonb_build_object('courses',(SELECT count(*) FROM public.edupulse_courses),'publications',(SELECT count(*) FROM public.edupulse_publications),
      'attempts',CASE WHEN edupulse_private.academic_role()='associate_dean' THEN 0 ELSE (SELECT count(*) FROM public.edupulse_attempts) END,
      'accesses',CASE WHEN edupulse_private.academic_role()='associate_dean' THEN 0 ELSE (SELECT count(*) FROM public.edupulse_material_access) END),
    'courses',(SELECT coalesce(jsonb_agg(jsonb_build_object('course_code',c.course_code,'course_title',c.course_title,'active',c.active,'instructor_name',c.instructor_name,
        'students',(SELECT count(DISTINCT e.student_email) FROM public.edupulse_enrollments e WHERE e.course_id=c.id),
        'items',(SELECT count(*) FROM public.edupulse_publications p WHERE p.course_id=c.id))
        ||CASE WHEN outlines AND jsonb_typeof(c.outline)='array' THEN jsonb_build_object('outline',(SELECT coalesce(jsonb_agg(jsonb_build_object('week',w.value->'week','contents',w.value->'contents') ORDER BY w.ordinality),'[]')
          FROM jsonb_array_elements(c.outline) WITH ORDINALITY w WHERE w.ordinality<=18)) ELSE '{}' END ORDER BY c.id),'[]')
      FROM (SELECT * FROM public.edupulse_courses ORDER BY id LIMIT 12) c),
    'roster',CASE WHEN roster_question IS NULL THEN '[]' ELSE (SELECT coalesce(jsonb_agg(to_jsonb(r)-'course_id'-'student_email' ORDER BY r.course_id,r.student_email,r.block_section),'[]') FROM (
      SELECT e.course_id,e.student_email,e.display_name,e.student_ref,e.block_section,c.course_code
      FROM public.edupulse_enrollments e LEFT JOIN public.edupulse_courses c ON c.id=e.course_id
      WHERE roster_question !~ '\m[A-Z]{2,}\s?\d{2,}\M' OR strpos(roster_question,c.course_code)>0
      ORDER BY e.course_id,e.student_email,e.block_section LIMIT 30) r) END,
    'results',CASE WHEN NOT results OR edupulse_private.academic_role()='associate_dean' THEN NULL ELSE (
      WITH latest AS (
        SELECT DISTINCT ON (a.publication_id,a.student_id,a.source_version) a.id,a.publication_id,a.student_email,a.source_version,a.is_test,a.grading_status,a.score,a.max_score,a.attempt_no,a.submitted_at
        FROM public.edupulse_attempts a ORDER BY a.publication_id,a.student_id,a.source_version,a.submitted_at DESC,a.id
      ), recent AS (SELECT * FROM latest ORDER BY submitted_at DESC,id LIMIT 10)
      SELECT jsonb_build_object('total',(SELECT count(*) FROM latest),'recent',coalesce(jsonb_agg(jsonb_build_object('title',p.title,'is_test',r.is_test,'grading_status',r.grading_status,'score',r.score,'max_score',r.max_score,
        'attempt_no',r.attempt_no,'submitted_at',r.submitted_at,'learner',(SELECT e.display_name FROM public.edupulse_enrollments e WHERE e.student_email=r.student_email ORDER BY e.course_id,e.block_section LIMIT 1))
        ORDER BY r.submitted_at DESC,r.id),'[]'))
      FROM recent r JOIN public.edupulse_publications p ON p.id=r.publication_id AND p.source_version=r.source_version) END);
END $$;
REVOKE ALL ON FUNCTION public.edupulse_account_summary(boolean,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edupulse_account_summary(boolean,text,boolean) TO authenticated;

DO $$
DECLARE definition text:=replace(pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure),E'\r',''); part text[];
BEGIN
  FOREACH part SLICE 1 IN ARRAY ARRAY[
    ['''workspace.save'',''workspace.patch'',''academic.command'',''students.read''','''workspace.save'',''workspace.patch'',''account.summary'',''academic.command'',''students.read'''],
    [E' WHEN ''workspace.save'' THEN\n',E' WHEN ''account.summary'' THEN\n  result:=public.edupulse_account_summary(coalesce((input->>''outlines'')::boolean,false),input->>''roster_question'',coalesce((input->>''results'')::boolean,false));\n WHEN ''workspace.save'' THEN\n']
  ] LOOP
    IF array_length(string_to_array(definition,part[1]),1)<>2 THEN RAISE EXCEPTION 'Unexpected support gateway near: %',part[1]; END IF;
    definition:=replace(definition,part[1],part[2]);
  END LOOP;
  EXECUTE definition;
END $$;
