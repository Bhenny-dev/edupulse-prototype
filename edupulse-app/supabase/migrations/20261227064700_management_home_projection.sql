-- Management Home reads one term through the same RLS policies as the full records route.
CREATE FUNCTION public.edupulse_management_home(selected_term text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE projected jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean') THEN
  RAISE EXCEPTION 'Academic management required' USING ERRCODE='42501';
 END IF;
 IF selected_term IS NULL OR (selected_term NOT IN ('all','unspecified') AND
    selected_term !~ '^20[0-9]{2}-20[0-9]{2}\|(1st Semester|2nd Semester|Summer)$') THEN
  RAISE EXCEPTION 'Invalid academic term' USING ERRCODE='22023';
 END IF;
 WITH period_records AS MATERIALIZED (
  SELECT r.kind,r.record_key,r.data,r.updated_at,r.data->>'AcademicYear' AS year,
         r.data->>'Semester' AS semester
  FROM public.edupulse_institutional_records r
  WHERE r.kind IN ('loads','course_terms','courses','term_calendar')
 ),
 normalized AS MATERIALIZED (
  SELECT r.*, CASE WHEN coalesce(year,'')='' OR coalesce(semester,'')='' THEN 'unspecified'
   ELSE year||'|'||CASE WHEN semester ~* '^(1|first)' THEN '1st Semester'
    WHEN semester ~* '^(2|second)' THEN '2nd Semester'
    WHEN semester ~* 'summer' THEN 'Summer' ELSE semester END END AS term
  FROM period_records r
 ),
 loads AS MATERIALIZED (
  SELECT * FROM normalized WHERE kind='loads' AND (selected_term='all' OR term=selected_term)
 ),
 catalog AS (
  SELECT * FROM normalized r
  WHERE (r.kind='course_terms' AND (selected_term='all' OR r.term=selected_term))
     OR (r.kind='courses' AND (selected_term='all' OR (NOT EXISTS (
       SELECT 1 FROM normalized t WHERE t.kind='course_terms'
     ) AND CASE WHEN coalesce(r.year,'')='' OR coalesce(r.semester,'')=''
               THEN coalesce(nullif(r.year,''),'2026-2027')||'|'||coalesce(nullif(r.semester,''),'1st Semester')
               ELSE r.term END=selected_term)))
 ),
 course_candidates AS MATERIALIZED (
  SELECT c.id,c.instructor_id,c.syllabus_id,c.course_code,c.course_title,c.active,c.updated_at,
         c.source_revision,c.syllabus_status,c.outline,c.instructor_name,c.block_info,c.academic_year,c.semester,
         CASE WHEN c.semester ~* '^(1|first)' THEN '1st Semester'
              WHEN c.semester ~* '^(2|second)' THEN '2nd Semester'
              WHEN c.semester ~* 'summer' THEN 'Summer' ELSE c.semester END AS canonical_semester
  FROM public.edupulse_courses c
 ),
 courses AS MATERIALIZED (
  SELECT c.* FROM course_candidates c
  WHERE selected_term='all'
     OR (c.academic_year<>'' AND c.semester<>'' AND c.academic_year||'|'||c.canonical_semester=selected_term)
     OR ((c.academic_year='' OR c.semester='') AND (
       selected_term='2026-2027|1st Semester' OR EXISTS (
        SELECT 1 FROM loads l WHERE l.data->>'InstructorID'=c.instructor_id::text
          AND l.data->>'CourseCode'=c.course_code
       )
     ))
 ),
 members AS MATERIALIZED (
  SELECT e.course_id,e.instructor_id,e.student_email,e.student_ref,e.display_name,e.block_section,e.suspended
  FROM public.edupulse_enrollments e JOIN courses c ON c.id=e.course_id
 ),
 institutional AS (
  SELECT kind,record_key,data,updated_at FROM loads
  UNION ALL SELECT kind,record_key,data,updated_at FROM catalog
  UNION ALL
  SELECT r.kind,r.record_key,r.data,r.updated_at FROM public.edupulse_institutional_records r
  WHERE r.kind='rosters' AND EXISTS (
   SELECT 1 FROM members m WHERE m.student_email=lower(btrim(r.data->>'Email'))
    AND btrim(m.block_section)=btrim(r.data->>'Block')
  )
  UNION ALL SELECT kind,record_key,data,updated_at FROM normalized
    WHERE kind='term_calendar' AND (selected_term='all' OR term=selected_term)
 ),
 term_choices AS (
  SELECT DISTINCT term FROM normalized WHERE kind IN ('loads','course_terms')
  UNION SELECT DISTINCT academic_year||'|'||canonical_semester FROM course_candidates
    WHERE academic_year<>'' AND semester<>''
 )
 SELECT jsonb_build_object(
   'institutional',(SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.kind,i.record_key),'[]') FROM institutional i),
   'courses',(SELECT coalesce(jsonb_agg(to_jsonb(c)-'canonical_semester' ORDER BY c.id),'[]') FROM courses c),
   'enrollments',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.course_id,e.student_email,e.block_section),'[]') FROM members e),
   'publications',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'course_id',p.course_id,'week',p.week,'active',p.active,'release_at',p.release_at,'delivery_mode',p.delivery_mode
    ) ORDER BY p.id),'[]') FROM public.edupulse_publications p JOIN courses c ON p.course_id=c.id WHERE p.active),
   'deliverySchedules',(SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.course_id,s.block_section),'[]')
     FROM public.edupulse_delivery_schedules s JOIN courses c ON s.course_id=c.id),
   'blockChoices',(SELECT coalesce(jsonb_agg(block ORDER BY block),'[]') FROM (
     SELECT DISTINCT btrim(data->>'Block') AS block FROM public.edupulse_institutional_records
     WHERE kind='rosters' AND nullif(btrim(data->>'Block'),'') IS NOT NULL
   ) names),
   'managementAlerts',(SELECT coalesce(jsonb_agg(jsonb_build_object(
     'id',c.id,'course_code',c.course_code,'active',c.active,'hasPublication',EXISTS (
       SELECT 1 FROM public.edupulse_publications p WHERE p.course_id=c.id AND p.active
     )) ORDER BY c.id),'[]') FROM course_candidates c),
   'termChoices',(SELECT coalesce(jsonb_agg(term ORDER BY term),'[]') FROM term_choices)
 ) INTO projected;
 RETURN projected;
END;
$$;
REVOKE ALL ON FUNCTION public.edupulse_management_home(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_management_home(text) TO authenticated;

-- The verified support gateway calls the same invoker query after adopting the
-- current subject's claims. Keep the actor's existing read and write paths.
DO $migration$
DECLARE definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 allow_anchor text:=$a$'academic.read.page','workspace.read'$a$;
 read_anchor text:=$a$ WHEN 'academic.read.page' THEN$a$;
BEGIN
 IF strpos(definition,allow_anchor)=0 OR strpos(definition,read_anchor)=0 THEN
  RAISE EXCEPTION 'Review management projection support gateway anchors';
 END IF;
 definition:=replace(definition,allow_anchor,$a$'academic.read.page','academic.management.home','workspace.read'$a$);
 definition:=replace(definition,read_anchor,$a$ WHEN 'academic.management.home' THEN
   result:=public.edupulse_management_home(input->>'term');
 WHEN 'academic.read.page' THEN$a$);
 EXECUTE definition;
END $migration$;
