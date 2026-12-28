-- Instructor Home reads the classes and the responses that wait for marking.
-- Student activity is read for the class that is open. Both functions run as
-- the caller, so row-level policies stay in force.
CREATE FUNCTION public.edupulse_instructor_records() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE projected jsonb; classroom jsonb; participation jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'')<>'instructor' THEN
  RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501';
 END IF;
 -- Class codes, announcements and submission counts are additive: a failure leaves the academic records readable.
 BEGIN
  SELECT jsonb_build_object('classCodes',coalesce(codes->'codes','[]'),'classJoins',coalesce(codes->'joins','[]'),
   'announcements',coalesce(public.edupulse_class_announcements(),'[]')) INTO classroom FROM (SELECT public.edupulse_class_codes() AS codes) c;
 EXCEPTION WHEN OTHERS THEN
  classroom:=jsonb_build_object('classCodes','[]'::jsonb,'classJoins','[]'::jsonb,'announcements','[]'::jsonb,
   'classroomError','Class codes and announcements could not be loaded. Retry when connected.');
 END;
 BEGIN participation:=public.edupulse_submission_participation(); EXCEPTION WHEN OTHERS THEN participation:=NULL; END;
 WITH recent AS (
  SELECT e.id,e.kind,e.title,e.detail,e.created_at FROM public.edupulse_academic_events e ORDER BY e.created_at DESC,e.id LIMIT 20
 ), latest AS (
  -- The same rule as the page: the last attempt on the current published version counts.
  SELECT DISTINCT ON (a.publication_id,coalesce(nullif(a.student_email,''),a.student_id::text)) a.id,a.publication_id,a.source_version,a.student_id,
   a.student_email,a.score,a.max_score,a.submitted_at,a.attempt_no,a.grading_status,a.is_test,a.admin_actor_id
  FROM public.edupulse_attempts a JOIN public.edupulse_publications p ON p.id=a.publication_id AND p.active AND p.source_version=a.source_version
  ORDER BY a.publication_id,coalesce(nullif(a.student_email,''),a.student_id::text),a.submitted_at DESC,a.id DESC
 )
 SELECT jsonb_build_object(
  'courses',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id),'[]') FROM public.edupulse_courses c),
  'publications',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]') FROM public.edupulse_publications p),
  'enrollments',(SELECT coalesce(jsonb_agg(to_jsonb(e)||jsonb_build_object('year_level',coalesce(nullif(e.year_level,0),s.year_level))
     ORDER BY e.course_id,e.student_email,e.block_section),'[]') FROM public.edupulse_enrollments e
    LEFT JOIN public.edupulse_students s ON s.active AND s.email=lower(btrim(e.student_email))),
  'deliverySchedules',(SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.course_id,d.block_section),'[]') FROM public.edupulse_delivery_schedules d),
  'institutional',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.kind,r.record_key),'[]') FROM public.edupulse_institutional_records r),
  'notices',(SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC,n.id),'[]') FROM public.edupulse_notices n),
  'events',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.created_at DESC,v.id),'[]') FROM recent v),
  'attempts',(SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id),'[]') FROM latest l WHERE l.grading_status='pending_review'),
  'submissionParticipation',participation
 )||classroom INTO projected;
 RETURN projected;
END;
$$;

CREATE FUNCTION public.edupulse_instructor_class(selected_courses text[]) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE items text[];
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'')<>'instructor' THEN
  RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501';
 END IF;
 IF selected_courses IS NULL OR cardinality(selected_courses) NOT BETWEEN 1 AND 50 THEN
  RAISE EXCEPTION 'Choose 1 to 50 courses' USING ERRCODE='22023';
 END IF;
 SELECT coalesce(array_agg(p.id),'{}') INTO items FROM public.edupulse_publications p WHERE p.course_id=ANY(selected_courses);
 RETURN jsonb_build_object(
  'attempts',(SELECT coalesce(jsonb_agg(to_jsonb(a)-'instructor_id' ORDER BY a.id),'[]') FROM public.edupulse_attempts a WHERE a.publication_id=ANY(items)),
  'accesses',(SELECT coalesce(jsonb_agg(to_jsonb(m)-'instructor_id' ORDER BY m.publication_id,m.student_id),'[]') FROM public.edupulse_material_access m WHERE m.publication_id=ANY(items)),
  'reading',(SELECT coalesce(jsonb_agg(to_jsonb(r)-'instructor_id' ORDER BY r.publication_id,r.student_id,r.source_version),'[]') FROM public.edupulse_material_progress r WHERE r.publication_id=ANY(items)),
  -- A session matters to the instructor until its attempt is submitted.
  'sessions',(SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.id),'[]') FROM public.edupulse_assessment_sessions s WHERE s.publication_id=ANY(items)
    AND NOT EXISTS (SELECT 1 FROM public.edupulse_attempts a WHERE a.publication_id=s.publication_id AND a.student_id=s.student_id
     AND a.source_version=s.source_version AND a.attempt_no=s.attempt_no)));
END;
$$;

REVOKE ALL ON FUNCTION public.edupulse_instructor_records(),public.edupulse_instructor_class(text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_instructor_records(),public.edupulse_instructor_class(text[]) TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.records',$anchor$;
 branch text:=$anchor$WHEN 'academic.management.records' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN RAISE EXCEPTION 'Expected verified management dispatch not found'; END IF;
 definition:=replace(definition,operations,$ops$'academic.instructor.records','academic.instructor.class','academic.management.records',$ops$);
 EXECUTE replace(definition,branch,$body$WHEN 'academic.instructor.records' THEN
  result:=public.edupulse_instructor_records();
 WHEN 'academic.instructor.class' THEN
  result:=public.edupulse_instructor_class(ARRAY(SELECT jsonb_array_elements_text(input->'courses')));
 WHEN 'academic.management.records' THEN$body$);
END;
$migration$;
