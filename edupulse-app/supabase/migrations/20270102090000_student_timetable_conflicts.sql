-- No student and no block section may have two classes at the same time (T28.39).
-- The rule stands beside the instructor rule on the class record, which every path writes: workbook import,
-- Dean block, class list upload, class code, meeting edit and instructor roster changes.

CREATE FUNCTION edupulse_private.class_students(load jsonb) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(array_agg(DISTINCT identity ORDER BY identity) FILTER (WHERE identity IS NOT NULL),'{}') FROM (
  SELECT coalesce(nullif(lower(btrim(student->>'Email')),''),nullif(btrim(student->>'StudentID'),'')) AS identity
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(load->'Students')='array' THEN load->'Students' ELSE '[]'::jsonb END) student) listed
$$;

CREATE FUNCTION edupulse_private.prevent_student_timetable_conflict() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE year text:=coalesce(nullif(NEW.data->>'AcademicYear',''),'2026-2027');
 term text:=edupulse_private.canonical_semester(coalesce(nullif(NEW.data->>'Semester',''),'1st Semester'));
 members text[]; block text; before_data jsonb:='{}'; before_members text[]:='{}'; before_block text; previous_key text;
 conflict record; names text[];
BEGIN
 IF NEW.data->>'LoadType'='course' OR coalesce(NEW.data->>'Status','') ~* '^(inactive|suspended|withdrawn|deleted)$' THEN RETURN NEW; END IF;
 members:=edupulse_private.class_students(NEW.data);
 -- A full section name such as BSIT-1-1 is one group of students. A letter such as A repeats in every year level.
 block:=CASE WHEN NEW.data->>'Block' ~ '^[A-Z]{2,}-[0-9]+(-[0-9]+)?$' THEN NEW.data->>'Block' END;
 IF cardinality(members)=0 AND block IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  previous_key:=OLD.record_key;
  IF OLD.kind='loads' AND OLD.data->>'LoadType' IS DISTINCT FROM 'course'
   AND coalesce(nullif(OLD.data->>'AcademicYear',''),'2026-2027')=year
   AND edupulse_private.canonical_semester(coalesce(nullif(OLD.data->>'Semester',''),'1st Semester'))=term
   AND coalesce(OLD.data->>'Status','') !~* '^(inactive|suspended|withdrawn|deleted)$' THEN
   before_data:=OLD.data; before_members:=edupulse_private.class_students(OLD.data); before_block:=OLD.data->>'Block';
   -- Nothing that can create a clash changed.
   IF ROW(NEW.data->>'Block',NEW.data->>'ScheduleDays',NEW.data->>'ScheduleTime',NEW.data->'Schedules')
    IS NOT DISTINCT FROM ROW(OLD.data->>'Block',OLD.data->>'ScheduleDays',OLD.data->>'ScheduleTime',OLD.data->'Schedules')
    AND members<@before_members THEN RETURN NEW; END IF;
  END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(NEW.data) slot CROSS JOIN LATERAL edupulse_private.timetable_meetings(slot.days,slot.hours)) THEN RETURN NEW; END IF;

 PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|','student-timetable',year,term),0));
 WITH proposed AS MATERIALIZED (
  SELECT m.weekday,m.period,EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(before_data) prior
     CROSS JOIN LATERAL edupulse_private.timetable_meetings(prior.days,prior.hours) saved
     WHERE saved.weekday=m.weekday AND saved.period=m.period) AS saved
  FROM edupulse_private.timetable_inputs(NEW.data) slot CROSS JOIN LATERAL edupulse_private.timetable_meetings(slot.days,slot.hours) m
 ), others AS MATERIALIZED (
  SELECT r.record_key,r.data,ARRAY(SELECT unnest(members) INTERSECT SELECT unnest(edupulse_private.class_students(r.data))) AS shared,
   block IS NOT NULL AND r.data->>'Block'=block AS same_block
  FROM public.edupulse_institutional_records r
  WHERE r.kind='loads' AND r.record_key<>NEW.record_key AND r.record_key IS DISTINCT FROM previous_key
   AND r.data->>'LoadType' IS DISTINCT FROM 'course'
   -- Two blocks of one course never share a student; a move between them changes both lists in one statement.
   AND r.data->>'CourseCode' IS DISTINCT FROM NEW.data->>'CourseCode'
   AND coalesce(nullif(r.data->>'AcademicYear',''),'2026-2027')=year
   AND edupulse_private.canonical_semester(coalesce(nullif(r.data->>'Semester',''),'1st Semester'))=term
   AND coalesce(r.data->>'Status','') !~* '^(inactive|suspended|withdrawn|deleted)$'
 ), clashes AS (
  -- A clash recorded before this change does not stop an unrelated save.
  SELECT o.record_key,o.data->>'CourseCode' AS course,o.data->>'Block' AS other_block,existing.weekday,existing.period,
   CASE WHEN p.saved THEN ARRAY(SELECT unnest(o.shared) EXCEPT SELECT unnest(before_members)) ELSE o.shared END AS students,
   o.same_block AND NOT (p.saved AND before_block IS NOT DISTINCT FROM block) AS same_block
  FROM others o CROSS JOIN LATERAL edupulse_private.timetable_inputs(o.data) input
  CROSS JOIN LATERAL edupulse_private.timetable_meetings(input.days,input.hours) existing
  JOIN proposed p ON p.weekday=existing.weekday AND p.period && existing.period
  WHERE cardinality(o.shared)>0 OR o.same_block
 )
 SELECT * INTO conflict FROM clashes WHERE same_block OR cardinality(students)>0
 ORDER BY same_block DESC,cardinality(students) DESC,weekday,lower(period),record_key LIMIT 1;
 IF FOUND THEN
  SELECT array_agg(label ORDER BY label) INTO names FROM (
   SELECT DISTINCT coalesce(nullif(btrim(student->>'StudentID'),''),student->>'Email') AS label
   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(NEW.data->'Students')='array' THEN NEW.data->'Students' ELSE '[]'::jsonb END) student
   WHERE coalesce(nullif(lower(btrim(student->>'Email')),''),nullif(btrim(student->>'StudentID'),''))=ANY(conflict.students)) listed;
  RAISE EXCEPTION 'Schedule conflict. % already % % on % from % to %. Choose a different time or block.',
   CASE WHEN conflict.same_block THEN 'Block '||block
    WHEN cardinality(names)=1 THEN 'Student '||names[1]
    ELSE cardinality(names)||' students ('||array_to_string(names[1:5],', ')||CASE WHEN cardinality(names)>5 THEN ' and '||(cardinality(names)-5)||' more' ELSE '' END||')' END,
   CASE WHEN conflict.same_block OR cardinality(names)=1 THEN 'has' ELSE 'have' END,
   concat_ws(' ',conflict.course,nullif(conflict.other_block,'')),
   (ARRAY['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])[conflict.weekday],
   to_char(time '00:00'+lower(conflict.period)*interval '1 minute','FMHH12:MI AM'),
   to_char(time '00:00'+upper(conflict.period)*interval '1 minute','FMHH12:MI AM') USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_student_timetable BEFORE INSERT OR UPDATE OF data ON public.edupulse_institutional_records
 FOR EACH ROW WHEN (NEW.kind='loads') EXECUTE FUNCTION edupulse_private.prevent_student_timetable_conflict();

-- An instructor's own roster change (move, removal, Pulse class list) updates the class records too, so the rule
-- and the Dean's class lists always read the current students.
CREATE FUNCTION edupulse_private.project_class_lists() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS DISTINCT FROM NEW.owner_id OR edupulse_private.save_changes_only(NEW.owner_id,'rosters') THEN RETURN NULL; END IF;
 WITH lists AS MATERIALIZED (
  SELECT concat_ws('|',r->>'courseCode',r->>'blockSection',edupulse_private.canonical_semester(coalesce(r->>'semester','1st Semester')),coalesce(r->>'academicYear','2026-2027')) AS load_key,
   coalesce(jsonb_agg(student) FILTER (WHERE student IS NOT NULL),'[]') AS students
  FROM jsonb_array_elements(coalesce(NEW.data->'registrations','[]')) r
  LEFT JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r->'students')='array' THEN r->'students' ELSE '[]'::jsonb END) student ON true
  WHERE r->>'status'='active' GROUP BY 1
 )
 UPDATE public.edupulse_institutional_records l SET data=l.data||jsonb_build_object('Students',lists.students)
 FROM lists WHERE l.kind='loads' AND l.record_key=lists.load_key AND l.data->>'LoadType'='class' AND l.data->>'InstructorID'=NEW.owner_id::text
  AND edupulse_private.editable_course_term(l.data->>'AcademicYear',l.data->>'Semester')
  AND edupulse_private.class_students(l.data) IS DISTINCT FROM edupulse_private.class_students(jsonb_build_object('Students',lists.students));
 RETURN NULL;
END $$;
CREATE TRIGGER zz_edupulse_class_lists AFTER INSERT OR UPDATE ON public.edupulse_workspaces
 FOR EACH ROW EXECUTE FUNCTION edupulse_private.project_class_lists();

REVOKE ALL ON FUNCTION edupulse_private.class_students(jsonb),edupulse_private.prevent_student_timetable_conflict(),
 edupulse_private.project_class_lists() FROM PUBLIC,anon,authenticated;
