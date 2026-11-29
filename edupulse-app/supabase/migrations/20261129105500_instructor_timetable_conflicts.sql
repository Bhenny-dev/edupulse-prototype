-- Protect recurring teaching meetings at the shared load write boundary.
CREATE FUNCTION edupulse_private.timetable_days(value text) RETURNS integer[]
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE rest text:=upper(regexp_replace(coalesce(value,''),'[[:space:]/,;&]+','','g'));
 days integer[]:='{}'; token text; day integer;
BEGIN
 WHILE rest<>'' LOOP
  token:=(regexp_match(rest,'^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY|MON|TUE|WED|THU|FRI|SAT|SUN|TH|SA|SU|M|T|W|F|S)'))[1];
  IF token IS NULL THEN RETURN '{}'; END IF;
  day:=CASE WHEN token LIKE 'M%' THEN 1 WHEN token LIKE 'TH%' THEN 4 WHEN token LIKE 'T%' THEN 2
    WHEN token LIKE 'W%' THEN 3 WHEN token LIKE 'F%' THEN 5 WHEN token LIKE 'SU%' THEN 7 ELSE 6 END;
  IF day=ANY(days) THEN RETURN '{}'; END IF;
  days:=days||day;
  rest:=substr(rest,length(token)+1);
 END LOOP;
 RETURN days;
END $$;

CREATE FUNCTION edupulse_private.timetable_period(value text) RETURNS int4range
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE parts text[]:=regexp_match(btrim(translate(upper(value),'‐‑‒–—―−±','--------')),
 '^(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)?\s*-\s*(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)?$');
 h1 integer; h2 integer; starts integer; ends integer;
BEGIN
 IF parts IS NULL THEN RETURN NULL; END IF;
 h1:=parts[1]::int; h2:=parts[4]::int;
 IF h1>23 OR h2>23 OR parts[2]::int>59 OR parts[5]::int>59
  OR (parts[3] IS NOT NULL AND h1 NOT BETWEEN 1 AND 12) OR (parts[6] IS NOT NULL AND h2 NOT BETWEEN 1 AND 12) THEN RETURN NULL; END IF;
 -- Without AM/PM the printed timetable treats 1:00 to 6:59 as afternoon.
 starts:=(CASE WHEN parts[3] IS NOT NULL THEN h1%12+CASE parts[3] WHEN 'PM' THEN 12 ELSE 0 END WHEN h1 BETWEEN 1 AND 6 THEN h1+12 ELSE h1 END)*60+parts[2]::int;
 ends:=(CASE WHEN parts[6] IS NOT NULL THEN h2%12+CASE parts[6] WHEN 'PM' THEN 12 ELSE 0 END WHEN h2 BETWEEN 1 AND 6 THEN h2+12 ELSE h2 END)*60+parts[5]::int;
 IF ends<starts AND parts[6] IS NULL AND ends<720 THEN ends:=ends+720; END IF;
 IF ends<=starts OR ends-starts>720 THEN RETURN NULL; END IF;
 RETURN int4range(starts,ends,'[)');
END $$;

CREATE FUNCTION edupulse_private.timetable_inputs(load jsonb) RETURNS TABLE(days text, hours text)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT btrim(coalesce(slot->>'days','')),btrim(coalesce(slot->>'time',''))
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(load->'Schedules')='array' THEN coalesce(nullif(load->'Schedules','[]'),jsonb_build_array(jsonb_build_object('days',load->>'ScheduleDays','time',load->>'ScheduleTime')))
 ELSE jsonb_build_array(jsonb_build_object('days',load->>'ScheduleDays','time',load->>'ScheduleTime')) END) slot
$$;

CREATE FUNCTION edupulse_private.timetable_meetings(days text,hours text) RETURNS TABLE(weekday integer,period int4range)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH shape AS (SELECT edupulse_private.timetable_days(days) AS weekdays,regexp_split_to_array(hours,'\s*/\s*') AS hours),
 slots AS (SELECT weekdays,hours,cardinality(weekdays) AS d,cardinality(hours) AS h FROM shape),
 parsed AS (SELECT day AS weekday,edupulse_private.timetable_period(value) AS period
   FROM slots CROSS JOIN LATERAL unnest(weekdays) WITH ORDINALITY AS days(day,n)
   CROSS JOIN LATERAL unnest(hours) WITH ORDINALITY AS times(value,n)
   WHERE d=1 OR h=1 OR (d=h AND days.n=times.n))
 SELECT weekday,period FROM parsed WHERE period IS NOT NULL
$$;

CREATE FUNCTION edupulse_private.prevent_instructor_timetable_conflict() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE teacher text:=nullif(NEW.data->>'InstructorID','');
 year text:=coalesce(nullif(NEW.data->>'AcademicYear',''),'2026-2027');
 term text:=edupulse_private.canonical_semester(coalesce(nullif(NEW.data->>'Semester',''),'1st Semester'));
 before_data jsonb:='{}'; before_bookings jsonb:='{}'; previous_key text; conflict record;
BEGIN
 IF teacher IS NULL OR coalesce(NEW.data->>'Status','') ~* '^(inactive|suspended|withdrawn|deleted)$' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  previous_key:=OLD.record_key;
  before_data:=OLD.data;
  IF ROW(NEW.data->>'InstructorID',NEW.data->>'AcademicYear',NEW.data->>'Semester',NEW.data->>'Status',NEW.data->>'LoadType',NEW.data->>'ParentLoadKey',NEW.data->>'ScheduleDays',NEW.data->>'ScheduleTime',NEW.data->'Schedules')
   IS NOT DISTINCT FROM ROW(OLD.data->>'InstructorID',OLD.data->>'AcademicYear',OLD.data->>'Semester',OLD.data->>'Status',OLD.data->>'LoadType',OLD.data->>'ParentLoadKey',OLD.data->>'ScheduleDays',OLD.data->>'ScheduleTime',OLD.data->'Schedules') THEN RETURN NEW; END IF;
  IF OLD.kind='loads' AND OLD.data->>'InstructorID'=teacher
   AND coalesce(nullif(OLD.data->>'AcademicYear',''),'2026-2027')=year
   AND edupulse_private.canonical_semester(coalesce(nullif(OLD.data->>'Semester',''),'1st Semester'))=term
   AND coalesce(OLD.data->>'Status','') !~* '^(inactive|suspended|withdrawn|deleted)$' THEN before_bookings:=OLD.data; END IF;
 END IF;

 -- Blank slots are unscheduled. Preserve previously recorded source values until an explicit correction.
 IF EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(NEW.data) slot
  WHERE (slot.days<>'' OR slot.hours<>'')
   AND NOT EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(before_data) prior WHERE prior.days=slot.days AND prior.hours=slot.hours)
   AND (NOT EXISTS(SELECT 1 FROM edupulse_private.timetable_meetings(slot.days,slot.hours))
    OR EXISTS(SELECT 1 FROM regexp_split_to_table(slot.hours,'\s*/\s*') part WHERE edupulse_private.timetable_period(part) IS NULL))) THEN
  RAISE EXCEPTION 'Enter valid class meeting days and a start–end time range, or leave both fields blank.' USING ERRCODE='22023';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(NEW.data) slot CROSS JOIN LATERAL edupulse_private.timetable_meetings(slot.days,slot.hours)) THEN RETURN NEW; END IF;

 -- Serialize competing edits/imports to the same instructor and term. The query runs after the lock.
 PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|','instructor-timetable',teacher,year,term),0));
 SELECT r.data->>'CourseCode' AS course,r.data->>'Block' AS block,existing.weekday,existing.period INTO conflict
 FROM public.edupulse_institutional_records r
 CROSS JOIN LATERAL edupulse_private.timetable_inputs(r.data) input
 CROSS JOIN LATERAL edupulse_private.timetable_meetings(input.days,input.hours) existing
 WHERE r.kind='loads' AND r.record_key<>NEW.record_key AND r.record_key IS DISTINCT FROM previous_key
  AND r.data->>'InstructorID'=teacher
  AND coalesce(nullif(r.data->>'AcademicYear',''),'2026-2027')=year
  AND edupulse_private.canonical_semester(coalesce(nullif(r.data->>'Semester',''),'1st Semester'))=term
  AND coalesce(r.data->>'Status','') !~* '^(inactive|suspended|withdrawn|deleted)$'
  -- A course's own block entries are the real classes. Its parent detail can describe one of them.
  AND r.record_key IS DISTINCT FROM NEW.data->>'ParentLoadKey'
  AND (r.data->>'ParentLoadKey') IS DISTINCT FROM NEW.record_key
  AND EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(NEW.data) candidate
    CROSS JOIN LATERAL edupulse_private.timetable_meetings(candidate.days,candidate.hours) proposed
    WHERE proposed.weekday=existing.weekday AND proposed.period && existing.period
      AND NOT EXISTS(SELECT 1 FROM edupulse_private.timetable_inputs(before_bookings) prior
        CROSS JOIN LATERAL edupulse_private.timetable_meetings(prior.days,prior.hours) saved
        WHERE saved.weekday=proposed.weekday AND saved.period=proposed.period))
 ORDER BY existing.weekday,lower(existing.period),r.record_key LIMIT 1;
 IF FOUND THEN
  RAISE EXCEPTION 'Schedule conflict. This instructor already teaches % on % from % to %. Choose a different time or instructor.',
   concat_ws(' ',conflict.course,nullif(conflict.block,'')),
   (ARRAY['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])[conflict.weekday],
   to_char(time '00:00'+lower(conflict.period)*interval '1 minute','FMHH12:MI AM'),
   to_char(time '00:00'+upper(conflict.period)*interval '1 minute','FMHH12:MI AM') USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION edupulse_private.timetable_days(text),edupulse_private.timetable_period(text),
 edupulse_private.timetable_inputs(jsonb),edupulse_private.timetable_meetings(text,text),
 edupulse_private.prevent_instructor_timetable_conflict() FROM PUBLIC,anon,authenticated;

CREATE TRIGGER protect_instructor_timetable BEFORE INSERT OR UPDATE OF data ON public.edupulse_institutional_records
 FOR EACH ROW WHEN (NEW.kind='loads') EXECUTE FUNCTION edupulse_private.prevent_instructor_timetable_conflict();

-- Correct one meeting on a current class while retaining the source, class list and other meetings.
CREATE FUNCTION edupulse_private.dean_edit_block_meeting(command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved public.edupulse_institutional_records; replacement jsonb;
 slot_index integer; slots jsonb; days text; hours text; room text;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean','admin') THEN
  RAISE EXCEPTION 'Academic management account required.' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('edupulse-institutional-import'));
 SELECT * INTO saved FROM public.edupulse_institutional_records r WHERE r.kind='loads' AND r.record_key=command->>'key' FOR UPDATE;
 IF saved.record_key IS NULL OR saved.data->>'InstructorID' IS DISTINCT FROM command->>'expected_instructor'
  OR coalesce(saved.data->>'Block','')='' OR saved.data->>'LoadType'='course' THEN
  RAISE EXCEPTION 'This class changed. Reopen the course and try again.' USING ERRCODE='40001';
 END IF;
 IF NOT edupulse_private.editable_course_term(saved.data->>'AcademicYear',saved.data->>'Semester') THEN
  RAISE EXCEPTION 'Only the current or next semester can receive changes.' USING ERRCODE='42501';
 END IF;
 IF coalesce(command->>'expected_updated_at','') !~ '^\d{4}-\d{2}-\d{2}T' OR saved.updated_at IS DISTINCT FROM (command->>'expected_updated_at')::timestamptz THEN
  RAISE EXCEPTION 'This class changed. Reopen the course and try again.' USING ERRCODE='40001';
 END IF;
 days:=btrim(coalesce(command->>'days','')); hours:=btrim(coalesce(command->>'time','')); room:=btrim(coalesce(command->>'room',''));
 IF coalesce(command->>'slot','') !~ '^\d{1,3}$' OR length(days) NOT BETWEEN 1 AND 80 OR length(hours) NOT BETWEEN 1 AND 150 OR length(room)>150 THEN
  RAISE EXCEPTION 'Enter valid class meeting days and a start–end time range.' USING ERRCODE='22023';
 END IF;
 slot_index:=(command->>'slot')::int;
 replacement:=jsonb_build_object('days',days,'time',hours,'room',room);
 slots:=CASE WHEN jsonb_typeof(saved.data->'Schedules')='array' THEN saved.data->'Schedules' ELSE '[]'::jsonb END;
 IF slot_index>=greatest(jsonb_array_length(slots),1) THEN RAISE EXCEPTION 'This meeting changed. Reopen the course and try again.' USING ERRCODE='40001';END IF;
 IF jsonb_array_length(slots)>0 THEN
  slots:=jsonb_set(slots,ARRAY[slot_index::text],
   (CASE WHEN jsonb_typeof(slots->slot_index)='object' THEN slots->slot_index ELSE '{}'::jsonb END)||replacement,false);
  saved.data:=saved.data||jsonb_build_object('Schedules',slots);
 END IF;
 IF slot_index=0 THEN saved.data:=saved.data||jsonb_build_object('ScheduleDays',days,'ScheduleTime',hours,'Room',room); END IF;
 UPDATE public.edupulse_institutional_records SET data=saved.data,updated_by=auth.uid(),updated_at=clock_timestamp()
 WHERE kind='loads' AND record_key=saved.record_key;
 RETURN jsonb_build_object('key',saved.record_key,'block',saved.data->>'Block');
END $$;
REVOKE ALL ON FUNCTION edupulse_private.dean_edit_block_meeting(jsonb) FROM PUBLIC,anon,authenticated;

DO $$ DECLARE body text; patched text; BEGIN
 body:=pg_get_functiondef('public.edupulse_dean_command(jsonb)'::regprocedure);
 patched:=replace(body,$old$CASE v_action$old$,$new$CASE v_action WHEN 'block.schedule' THEN RETURN edupulse_private.dean_edit_block_meeting(command);$new$);
 IF patched=body THEN RAISE EXCEPTION 'Block meeting edit gateway patch unavailable.';END IF;
 EXECUTE patched;
END $$;
