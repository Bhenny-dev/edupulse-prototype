-- Keep Schedule on confirmed assignments while limiting the fields to meeting
-- provenance, classification and the compact inputs for shared notifications.
CREATE FUNCTION public.edupulse_management_schedule(selected_term text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean') THEN
  RAISE EXCEPTION 'Academic management required' USING ERRCODE='42501';
 END IF;
 IF selected_term IS NULL OR (selected_term NOT IN ('all','unspecified') AND
    selected_term !~ '^20[0-9]{2}-20[0-9]{2}\|(1st Semester|2nd Semester|Summer)$') THEN
  RAISE EXCEPTION 'Invalid academic term' USING ERRCODE='22023';
 END IF;

 WITH relevant AS MATERIALIZED (
   SELECT kind,record_key,data,updated_at,
    CASE WHEN coalesce(data->>'AcademicYear','')='' OR coalesce(data->>'Semester','')='' THEN 'unspecified'
         ELSE (data->>'AcademicYear')||'|'||CASE
          WHEN data->>'Semester' ~* '^(1|first)' THEN '1st Semester'
          WHEN data->>'Semester' ~* '^(2|second)' THEN '2nd Semester'
          WHEN data->>'Semester' ~* 'summer' THEN 'Summer'
          ELSE data->>'Semester'
         END
    END AS term
   FROM public.edupulse_institutional_records
   WHERE kind IN ('loads','courses','course_terms')
 ), projected AS (
   SELECT kind,record_key,updated_at,
    jsonb_build_object('CourseCode',data->'CourseCode','CourseTitle',data->'CourseTitle',
      'AcademicYear',data->'AcademicYear','Semester',data->'Semester','InstructorID',data->'InstructorID',
      'InstructorName',data->'InstructorName','LoadType',data->'LoadType','ParentLoadKey',data->'ParentLoadKey',
      'Block',data->'Block','ScheduleTime',data->'ScheduleTime','ScheduleDays',data->'ScheduleDays','Room',data->'Room',
      'Schedules',data->'Schedules','SourceRows',(
       SELECT coalesce(jsonb_agg(jsonb_build_object('subject_code',source.item->'subject_code',
        'days',source.item->'days','time',source.item->'time','room',source.item->'room') ORDER BY source.position),'[]')
       FROM jsonb_array_elements(CASE WHEN jsonb_typeof(data->'SourceRows')='array'
         THEN data->'SourceRows' ELSE '[]'::jsonb END) WITH ORDINALITY AS source(item,position)
      )) AS data
   FROM relevant WHERE kind='loads' AND (selected_term='all' OR term=selected_term)
   UNION ALL
   SELECT kind,record_key,updated_at,jsonb_build_object('CourseCode',data->'CourseCode','Classification',data->'Classification',
       'AcademicYear',data->'AcademicYear','Semester',data->'Semester')
   FROM relevant WHERE kind IN ('courses','course_terms') AND (selected_term='all' OR term IN ('unspecified',selected_term))
 ), term_choices AS (
   SELECT DISTINCT term FROM relevant WHERE kind IN ('loads','course_terms')
   UNION SELECT academic_year||'|'||CASE
      WHEN semester ~* '^(1|first)' THEN '1st Semester' WHEN semester ~* '^(2|second)' THEN '2nd Semester'
      WHEN semester ~* 'summer' THEN 'Summer' ELSE semester END
     FROM public.edupulse_courses WHERE academic_year<>'' AND semester<>''
 )
 SELECT jsonb_build_object(
  'institutional',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.kind,r.record_key),'[]') FROM projected r),
  'termChoices',(SELECT coalesce(jsonb_agg(term ORDER BY term),'[]') FROM term_choices),
  'managementAlerts',(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'course_code',c.course_code,'active',c.active,'hasPublication',
     EXISTS(SELECT 1 FROM public.edupulse_publications p WHERE p.course_id=c.id AND p.active)
   ) ORDER BY c.id),'[]') FROM public.edupulse_courses c)
 ) INTO result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.edupulse_management_schedule(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_management_schedule(text) TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.home','workspace.summary'$anchor$;
 branch text:=$anchor$WHEN 'academic.management.home' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN
  RAISE EXCEPTION 'Expected verified management projection dispatch not found';
 END IF;
 definition:=replace(definition,operations,$allowed$'academic.management.home','academic.management.schedule','workspace.summary'$allowed$);
 EXECUTE replace(definition,branch,$read$WHEN 'academic.management.schedule' THEN
  result:=public.edupulse_management_schedule(input->>'term');
 WHEN 'academic.management.home' THEN$read$);
END;
$migration$;
