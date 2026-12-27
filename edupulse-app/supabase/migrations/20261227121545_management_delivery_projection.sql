-- Keep the verified participation rules in one implementation. Constrain both
-- roster and activity inputs before aggregation when the caller has selected courses.
DO $migration$
DECLARE
 definition text:=pg_get_functiondef('edupulse_private.delivery_participation()'::regprocedure);
 roster_where text:=$where$WHERE NOT e.suspended AND e.student_email <> ''$where$;
 item_where text:=$where$WHERE c.active AND p.active$where$;
BEGIN
 IF strpos(definition,'edupulse_private.delivery_participation()')=0 OR
    strpos(definition,roster_where)=0 OR strpos(definition,item_where)=0 THEN
  RAISE EXCEPTION 'Expected staff delivery participation definition not found';
 END IF;
 definition:=replace(definition,'edupulse_private.delivery_participation()',
   'edupulse_private.delivery_participation(selected_course_ids text[])');
 definition:=replace(definition,roster_where,roster_where||
   ' AND (selected_course_ids IS NULL OR e.course_id=ANY(selected_course_ids))');
 definition:=replace(definition,item_where,item_where||
   ' AND (selected_course_ids IS NULL OR c.id=ANY(selected_course_ids))');
 EXECUTE definition;
END;
$migration$;

-- Match the established year-level enrichment without equating the
-- institution's placement block with the teaching section of an enrollment.
DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_management_home(text)'::regprocedure);
 anchor text:=$members$e.student_ref,e.display_name,e.block_section,e.suspended
  FROM public.edupulse_enrollments e JOIN courses c ON c.id=e.course_id$members$;
BEGIN
 IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Expected Home enrollment projection not found'; END IF;
 EXECUTE replace(definition,anchor,$members$e.student_ref,e.display_name,e.block_section,e.suspended,s.year_level
  FROM public.edupulse_enrollments e JOIN courses c ON c.id=e.course_id
  LEFT JOIN public.edupulse_students s ON s.active AND s.email=lower(btrim(e.student_email))$members$);
END;
$migration$;
REVOKE ALL ON FUNCTION edupulse_private.delivery_participation(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION edupulse_private.delivery_participation(text[]) TO authenticated;

CREATE OR REPLACE FUNCTION edupulse_private.delivery_participation()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT edupulse_private.delivery_participation(NULL::text[])
$$;

CREATE FUNCTION public.edupulse_management_delivery(selected_term text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE schedule jsonb; result jsonb;
BEGIN
 -- Also verifies the current ordinary or adopted management account.
 schedule:=public.edupulse_management_schedule(selected_term);
 WITH loads AS MATERIALIZED (
  SELECT r.item || jsonb_build_object('data',(r.item->'data')||jsonb_build_object(
    'TeachingSyllabusID',original.data->'TeachingSyllabusID','Status',original.data->'Status')) AS item
  FROM jsonb_array_elements(schedule->'institutional') r(item)
  JOIN public.edupulse_institutional_records original ON original.kind='loads' AND original.record_key=r.item->>'record_key'
  WHERE r.item->>'kind'='loads'
 ), courses AS MATERIALIZED (
  SELECT c.id,c.instructor_id,c.syllabus_id,c.course_code,c.course_title,c.active,c.updated_at,c.academic_year,c.semester
  FROM public.edupulse_courses c
  WHERE selected_term='all'
     OR (c.academic_year<>'' AND c.semester<>'' AND c.academic_year||'|'||CASE
       WHEN c.semester ~* '^(1|first)' THEN '1st Semester'
       WHEN c.semester ~* '^(2|second)' THEN '2nd Semester'
       WHEN c.semester ~* 'summer' THEN 'Summer' ELSE c.semester END=selected_term)
     OR ((c.academic_year='' OR c.semester='') AND (
       selected_term='2026-2027|1st Semester' OR EXISTS (
        SELECT 1 FROM loads l WHERE l.item->'data'->>'InstructorID'=c.instructor_id::text
          AND l.item->'data'->>'CourseCode'=c.course_code
       )))
 ), period_calendar AS (
  SELECT r.kind,r.record_key,r.data,r.updated_at
  FROM public.edupulse_institutional_records r
  WHERE r.kind='term_calendar' AND (selected_term='all' OR
    r.record_key=split_part(selected_term,'|',2)||'|'||split_part(selected_term,'|',1))
 )
 SELECT schedule || jsonb_build_object(
   'institutional',(SELECT coalesce(jsonb_agg(item ORDER BY item->>'kind',item->>'record_key'),'[]') FROM (
     SELECT item FROM loads UNION ALL SELECT to_jsonb(c) FROM period_calendar c
   ) relevant),
   'courses',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id),'[]') FROM courses c),
   'publications',(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'course_id',p.course_id,'type',p.type,'week',p.week,'active',p.active,'release_at',p.release_at,
    'delivery_mode',p.delivery_mode,'content',jsonb_build_object('submissionOnly',p.content->'submissionOnly')
   ) ORDER BY p.id),'[]') FROM public.edupulse_publications p JOIN courses c ON p.course_id=c.id WHERE p.active),
   'deliverySchedules',(SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.course_id,s.block_section),'[]')
     FROM public.edupulse_delivery_schedules s JOIN courses c ON s.course_id=c.id),
   'deliveryParticipation',edupulse_private.delivery_participation(ARRAY(SELECT id FROM courses))
 ) INTO result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.edupulse_management_delivery(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_management_delivery(text) TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.schedule','workspace.summary'$anchor$;
 branch text:=$anchor$WHEN 'academic.management.schedule' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN
  RAISE EXCEPTION 'Expected verified management schedule dispatch not found';
 END IF;
 definition:=replace(definition,operations,$ops$'academic.management.schedule','academic.management.delivery','workspace.summary'$ops$);
 EXECUTE replace(definition,branch,$body$WHEN 'academic.management.delivery' THEN
  result:=public.edupulse_management_delivery(input->>'term');
 WHEN 'academic.management.schedule' THEN$body$);
END;
$migration$;
