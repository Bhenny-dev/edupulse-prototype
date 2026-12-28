-- The remaining Dean and Program Coordinator pages read one compact projection
-- instead of every participation row. All reads stay SECURITY INVOKER, so the
-- same row-level policies apply to the ordinary and the adopted account.
CREATE INDEX IF NOT EXISTS edupulse_academic_events_recent_idx
 ON public.edupulse_academic_events (created_at DESC, id);

-- Staff screens count planned weeks; they never print the outline text.
CREATE FUNCTION edupulse_private.planned_weeks(outline jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(week.item->'week' ORDER BY week.position),'[]'::jsonb)
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(outline)='array' THEN outline ELSE '[]'::jsonb END) WITH ORDINALITY week(item,position)
 WHERE coalesce(week.item->>'ilos','') ~ '[^[:space:]]' AND jsonb_typeof(week.item->'contents')='array' AND week.item->'contents'<>'[]'::jsonb
$$;
REVOKE ALL ON FUNCTION edupulse_private.planned_weeks(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION edupulse_private.planned_weeks(jsonb) TO authenticated;

CREATE FUNCTION public.edupulse_management_records(scope text DEFAULT 'people') RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE projected jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean') THEN
  RAISE EXCEPTION 'Academic management required' USING ERRCODE='42501';
 END IF;
 IF scope IS NULL OR scope NOT IN ('people','rosters','performance') THEN
  RAISE EXCEPTION 'Unknown academic records scope' USING ERRCODE='22023';
 END IF;
 WITH recent AS (
  SELECT e.id,e.kind,e.title,e.detail,e.created_at FROM public.edupulse_academic_events e
  ORDER BY e.created_at DESC,e.id LIMIT 20
 ), events AS (
  SELECT * FROM recent
  UNION
  SELECT e.id,e.kind,e.title,e.detail,e.created_at FROM public.edupulse_academic_events e WHERE e.kind='import'
 )
 SELECT jsonb_build_object(
  'institutional',(SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'record_key',r.record_key,'updated_at',r.updated_at,
     'data',CASE
       WHEN r.kind='rosters' AND scope='people' THEN jsonb_strip_nulls(jsonb_build_object('Email',r.data->'Email','Block',r.data->'Block',
        'Name',r.data->'Name','StudentID',r.data->'StudentID','YearLevel',r.data->'YearLevel'))
       WHEN r.kind='loads' AND scope='performance' THEN r.data-'Students'-'SourceRows'-'Schedules'
       WHEN r.kind='loads' AND jsonb_typeof(r.data->'Students')='array' THEN r.data||jsonb_build_object('Students',(
        SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('Email',member.item->'Email','Name',member.item->'Name','StudentID',member.item->'StudentID'))
         ORDER BY member.position),'[]') FROM jsonb_array_elements(r.data->'Students') WITH ORDINALITY member(item,position)))
       ELSE r.data END) ORDER BY r.kind,r.record_key),'[]')
    FROM public.edupulse_institutional_records r WHERE scope<>'performance' OR r.kind IN ('loads','courses','course_terms')),
  'courses',(SELECT coalesce(jsonb_agg(jsonb_build_object(
     'id',c.id,'instructor_id',c.instructor_id,'syllabus_id',c.syllabus_id,'course_code',c.course_code,'course_title',c.course_title,
     'active',c.active,'source_revision',c.source_revision,'updated_at',c.updated_at,'syllabus_status',c.syllabus_status,
     'instructor_name',c.instructor_name,'block_info',c.block_info,'academic_year',c.academic_year,'semester',c.semester,
     'outline_weeks',CASE WHEN jsonb_typeof(c.outline)='array' THEN jsonb_array_length(c.outline) ELSE 0 END,
     'planned_weeks',edupulse_private.planned_weeks(c.outline)
    ) ORDER BY c.id),'[]') FROM public.edupulse_courses c),
  'enrollments',(SELECT coalesce(jsonb_agg(jsonb_build_object(
     'course_id',e.course_id,'student_email',e.student_email,'student_ref',e.student_ref,'display_name',e.display_name,
     'block_section',e.block_section,'suspended',e.suspended,'year_level',coalesce(nullif(e.year_level,0),s.year_level)
    ) ORDER BY e.course_id,e.student_email,e.block_section),'[]') FROM public.edupulse_enrollments e
    LEFT JOIN public.edupulse_students s ON s.active AND s.email=lower(btrim(e.student_email))),
  'publications',(SELECT coalesce(jsonb_agg(jsonb_build_object(
     'id',p.id,'course_id',p.course_id,'week',p.week,'type',p.type,'title',p.title,'source_version',p.source_version,'active',p.active,
     'release_at',p.release_at,'due_at',p.due_at,'delivery_mode',p.delivery_mode,
     'content',jsonb_strip_nulls(jsonb_build_object('submissionOnly',p.content->'submissionOnly'))
    ) ORDER BY p.id),'[]') FROM public.edupulse_publications p),
  'deliverySchedules',(SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.course_id,d.block_section),'[]') FROM public.edupulse_delivery_schedules d WHERE scope<>'performance'),
  'faculty',coalesce(to_jsonb(public.edupulse_faculty()),'[]'),
  'events',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.created_at DESC,v.id),'[]') FROM events v)
 ) INTO projected;
 RETURN projected;
END;
$$;

-- Dean only: slim participation rows for the students shown on screen, so the
-- page keeps using one set of counting rules.
CREATE FUNCTION public.edupulse_management_student_records(selected_emails text[]) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE wanted text[];
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'')<>'dean' THEN
  RAISE EXCEPTION 'Dean account required for student assessment and reading records' USING ERRCODE='42501';
 END IF;
 SELECT array_agg(DISTINCT lower(btrim(value))) INTO wanted FROM unnest(selected_emails) value WHERE btrim(coalesce(value,''))<>'';
 IF coalesce(cardinality(wanted),0) NOT BETWEEN 1 AND 200 THEN
  RAISE EXCEPTION 'Choose 1 to 200 students' USING ERRCODE='22023';
 END IF;
 RETURN jsonb_build_object(
  'attempts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'publication_id',a.publication_id,'source_version',a.source_version,
     'student_email',a.student_email,'score',a.score,'max_score',a.max_score,'submitted_at',a.submitted_at,
     'grading_status',a.grading_status,'is_test',a.is_test) ORDER BY a.id),'[]')
    FROM public.edupulse_attempts a WHERE lower(a.student_email)=ANY(wanted)),
  'accesses',(SELECT coalesce(jsonb_agg(jsonb_build_object('publication_id',m.publication_id,'student_email',m.student_email,
     'first_opened_at',m.first_opened_at,'is_test',m.is_test) ORDER BY m.publication_id,m.student_id),'[]')
    FROM public.edupulse_material_access m WHERE lower(m.student_email)=ANY(wanted)));
END;
$$;

-- Dean only: the Performance page needs recorded scores and first opens, never
-- answers, reading positions or open sessions. Rows are grouped by publication
-- and written as arrays because field names would be most of the response:
-- attempts [source_version, student, score, max_score, submitted_at, grading_status, topic_scores, question_scores, is_test]
-- accesses [student, first_opened_at, is_test]
-- where student is a position in the students list (from 0).
CREATE FUNCTION public.edupulse_management_participation() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'')<>'dean' THEN
  RAISE EXCEPTION 'Dean account required for student assessment and reading records' USING ERRCODE='42501';
 END IF;
 RETURN (WITH people AS MATERIALIZED (
   SELECT address,row_number() OVER (ORDER BY address)-1 AS position FROM (
    SELECT coalesce(student_email,'') AS address FROM public.edupulse_attempts
    UNION SELECT coalesce(student_email,'') FROM public.edupulse_material_access) known
  ) SELECT jsonb_build_object(
  'students',(SELECT coalesce(jsonb_agg(address ORDER BY position),'[]') FROM people),
  'attempts',(SELECT coalesce(jsonb_object_agg(g.publication_id,g.entries),'{}') FROM (
    SELECT a.publication_id,jsonb_agg(jsonb_build_array(a.source_version,s.position,a.score,a.max_score,a.submitted_at,a.grading_status,
      a.topic_scores,a.question_scores,a.is_test) ORDER BY a.id) AS entries
    FROM public.edupulse_attempts a JOIN people s ON s.address=coalesce(a.student_email,'') GROUP BY a.publication_id) g),
  'accesses',(SELECT coalesce(jsonb_object_agg(g.publication_id,g.entries),'{}') FROM (
    SELECT m.publication_id,jsonb_agg(jsonb_build_array(s.position,m.first_opened_at,m.is_test) ORDER BY m.student_id) AS entries
    FROM public.edupulse_material_access m JOIN people s ON s.address=coalesce(m.student_email,'') GROUP BY m.publication_id) g),
  'questions',(SELECT coalesce(jsonb_object_agg(p.id,(SELECT coalesce(jsonb_agg(jsonb_build_object('text',q.item->'text','topic',q.item->'topic') ORDER BY q.position),'[]')
     FROM jsonb_array_elements(p.content->'questions') WITH ORDINALITY q(item,position))),'{}')
    FROM public.edupulse_publications p WHERE p.type='assessment' AND p.active AND jsonb_typeof(p.content->'questions')='array')
 ));
END;
$$;

REVOKE ALL ON FUNCTION public.edupulse_management_records(text),public.edupulse_management_student_records(text[]),
 public.edupulse_management_participation() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_management_records(text),public.edupulse_management_student_records(text[]),
 public.edupulse_management_participation() TO authenticated;

-- Home gets the same trimming on request. The default keeps the earlier
-- response for a browser tab or server that still runs the previous release.
DO $migration$
DECLARE definition text:=pg_get_functiondef('public.edupulse_management_home(text)'::regprocedure);
 anchors text[]:=ARRAY['edupulse_management_home(selected_term text)',
  $a$SELECT r.kind,r.record_key,r.data,r.updated_at FROM public.edupulse_institutional_records r$a$,
  $a$to_jsonb(c)-'canonical_semester' ORDER BY c.id$a$,
  $a$to_jsonb(e) ORDER BY e.course_id$a$];
 anchor text;
BEGIN
 FOREACH anchor IN ARRAY anchors LOOP
  IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Expected management Home projection not found: %',anchor; END IF;
 END LOOP;
 definition:=replace(definition,anchors[1],'edupulse_management_home(selected_term text, compact boolean DEFAULT false)');
 definition:=replace(definition,anchors[2],$b$SELECT r.kind,r.record_key,CASE WHEN compact THEN jsonb_strip_nulls(jsonb_build_object('Email',r.data->'Email','Block',r.data->'Block',
    'Name',r.data->'Name','StudentID',r.data->'StudentID','YearLevel',r.data->'YearLevel')) ELSE r.data END,r.updated_at FROM public.edupulse_institutional_records r$b$);
 definition:=replace(definition,anchors[3],$b$CASE WHEN compact THEN to_jsonb(c)-'canonical_semester'-'outline'||jsonb_build_object(
     'outline_weeks',CASE WHEN jsonb_typeof(c.outline)='array' THEN jsonb_array_length(c.outline) ELSE 0 END,
     'planned_weeks',edupulse_private.planned_weeks(c.outline)) ELSE to_jsonb(c)-'canonical_semester' END ORDER BY c.id$b$);
 definition:=replace(definition,anchors[4],$b$CASE WHEN compact THEN to_jsonb(e)-'instructor_id' ELSE to_jsonb(e) END ORDER BY e.course_id$b$);
 DROP FUNCTION public.edupulse_management_home(text);
 EXECUTE definition;
END;
$migration$;
REVOKE ALL ON FUNCTION public.edupulse_management_home(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_management_home(text,boolean) TO authenticated;

-- The verified support gateway adopts the selected account before each call.
DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.delivery','academic.student.course-labels'$anchor$;
 branch text:=$anchor$WHEN 'academic.management.delivery' THEN$anchor$;
 home text:=$anchor$public.edupulse_management_home(input->>'term')$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 OR strpos(definition,home)=0 THEN
  RAISE EXCEPTION 'Expected verified management dispatch not found';
 END IF;
 definition:=replace(definition,operations,$ops$'academic.management.delivery','academic.management.records','academic.management.student-records','academic.management.participation','academic.student.course-labels'$ops$);
 definition:=replace(definition,home,$home$public.edupulse_management_home(input->>'term',coalesce((input->>'compact')::boolean,false))$home$);
 EXECUTE replace(definition,branch,$body$WHEN 'academic.management.records' THEN
  result:=public.edupulse_management_records(coalesce(input->>'scope','people'));
 WHEN 'academic.management.student-records' THEN
  result:=public.edupulse_management_student_records(ARRAY(SELECT jsonb_array_elements_text(input->'emails')));
 WHEN 'academic.management.participation' THEN
  result:=public.edupulse_management_participation();
 WHEN 'academic.management.delivery' THEN$body$);
END;
$migration$;
