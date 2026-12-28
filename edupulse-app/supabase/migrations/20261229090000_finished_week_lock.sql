-- A teaching week a block has already left stays as it was taught. The browser refuses these edits first
-- (src/utils/finishedWeeks.ts); this keeps the same rule for a tab left open, Pulse and direct requests.
-- Delivery dates, delivery itself, hiding an item and marking it checked stay possible.

-- Which of these weeks are finished: a later week has opened for a block, or its last week has closed.
-- Saved block dates decide first; a block without them follows its class schedule and the term calendar.
CREATE FUNCTION edupulse_private.finished_teaching_weeks(owner uuid, syllabus jsonb, weeks integer[]) RETURNS integer[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE course_code text:=upper(regexp_replace(coalesce(syllabus->>'courseCode',''),'[[:space:]]','','g'));
  term text:=edupulse_private.canonical_semester(coalesce(nullif(syllabus->'courseInfo'->>'periodOffered',''),'1st Semester'));
  school_year text:=coalesce(nullif(syllabus->'courseInfo'->>'academicYear',''),'2026-2027');
  finished integer[]:='{}'; block text; saved jsonb; teaching_week integer; opened timestamptz;
BEGIN
  IF owner IS NULL OR course_code='' OR coalesce(cardinality(weeks),0)=0 THEN RETURN finished; END IF;
  FOR block IN SELECT DISTINCT l.data->>'Block' FROM public.edupulse_institutional_records l
    WHERE l.kind='loads' AND coalesce(l.data->>'LoadType','')<>'course' AND l.data->>'InstructorID'=owner::text AND coalesce(l.data->>'Block','')<>''
      AND upper(regexp_replace(coalesce(l.data->>'CourseCode',''),'[[:space:]]','','g'))=course_code
      AND edupulse_private.canonical_semester(coalesce(nullif(l.data->>'Semester',''),'1st Semester'))=term
      AND coalesce(nullif(l.data->>'AcademicYear',''),'2026-2027')=school_year
      AND coalesce(l.data->>'Status','') !~* '^(inactive|suspended|withdrawn|deleted)$'
  LOOP
    SELECT d.windows INTO saved FROM public.edupulse_delivery_schedules d
      WHERE d.instructor_id=owner AND d.syllabus_id=syllabus->>'id' AND d.block_section=block;
    IF FOUND THEN
      finished:=finished||coalesce((SELECT array_agg((w.value->>'week')::int) FROM jsonb_array_elements(saved) w
        WHERE (w.value->>'week')::int=ANY(weeks) AND CASE
          WHEN EXISTS(SELECT 1 FROM jsonb_array_elements(saved) later WHERE (later.value->>'week')::int>(w.value->>'week')::int
            AND (later.value->>'opens_at')::timestamptz>(w.value->>'opens_at')::timestamptz)
          THEN EXISTS(SELECT 1 FROM jsonb_array_elements(saved) later WHERE (later.value->>'week')::int>(w.value->>'week')::int
            AND (later.value->>'opens_at')::timestamptz>(w.value->>'opens_at')::timestamptz AND (later.value->>'opens_at')::timestamptz<=now())
          ELSE coalesce(nullif(w.value->>'closes_at','')::timestamptz<=now(),false) END),'{}');
    ELSE
      FOREACH teaching_week IN ARRAY weeks LOOP
        CONTINUE WHEN teaching_week=ANY(finished) OR teaching_week NOT BETWEEN 1 AND 51;
        opened:=(edupulse_private.default_block_window(owner,syllabus->>'courseCode',term,school_year,block,teaching_week+1)->>'opens_at')::timestamptz;
        IF opened<=now() THEN finished:=finished||teaching_week; END IF;
      END LOOP;
    END IF;
  END LOOP;
  RETURN ARRAY(SELECT DISTINCT unnest(finished) ORDER BY 1);
END $$;

-- The teaching text of each outline week, without the shape it is stored in: saving another week may add the
-- topic list to a row or change its spacing, and neither changes what was taught.
CREATE FUNCTION edupulse_private.outline_week_text(syllabus jsonb) RETURNS TABLE(week integer, body text)
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT (r.value->>'week')::int, string_agg(btrim(regexp_replace(concat_ws(' | ',r.value->>'ilos',
      CASE WHEN jsonb_typeof(r.value->'contents')='array' THEN (SELECT string_agg(c.value,' ' ORDER BY c.ordinality) FROM jsonb_array_elements_text(r.value->'contents') WITH ORDINALITY c) ELSE r.value->>'contents' END,
      r.value->>'activities',r.value->>'assessments'),'\s+',' ','g')),' || ' ORDER BY r.ordinality)
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(syllabus->'courseOutline')='array' THEN syllabus->'courseOutline' ELSE '[]' END) WITH ORDINALITY r
  WHERE r.value->>'week' ~ '^\d{1,2}$' GROUP BY 1
$$;

CREATE FUNCTION edupulse_private.keep_finished_weeks() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE before_content jsonb:=coalesce(OLD.data->'content','{}'); after_content jsonb:=coalesce(NEW.data->'content','{}');
  taught record; changed integer[]; finished integer[]; names text;
BEGIN
  -- Only an account saving its own workspace; Dean and handover writes move records as a whole.
  IF auth.uid() IS DISTINCT FROM NEW.owner_id OR coalesce(edupulse_private.academic_role(),'') NOT IN ('instructor','admin')
    OR edupulse_private.handover_workspace_write(NEW.owner_id)
    OR (OLD.data->'syllabi' IS NOT DISTINCT FROM NEW.data->'syllabi' AND before_content=after_content) THEN RETURN NEW; END IF;
  -- Syllabi that are teaching, or were before a revision turned them back into a draft or a suspension put them aside.
  FOR taught IN SELECT o.value before_syllabus, n.value after_syllabus FROM jsonb_array_elements(coalesce(OLD.data->'syllabi','[]')) o
    JOIN jsonb_array_elements(coalesce(NEW.data->'syllabi','[]')) n ON n.value->>'id'=o.value->>'id'
    WHERE o.value->>'status' IN ('active','approved_uploaded') OR o.value->>'suspendedStatus' IN ('active','approved_uploaded') OR EXISTS(SELECT 1 FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(o.value->'versions')='array' THEN o.value->'versions' ELSE '[]' END) v WHERE v.value->>'status' IN ('active','approved_uploaded'))
  LOOP
    SELECT array_agg(DISTINCT w) INTO changed FROM (
      SELECT unnest(ARRAY[CASE WHEN o.value->>'syllabusId'=taught.before_syllabus->>'id' THEN (o.value->>'week')::int END,
        CASE WHEN n.value->>'syllabusId'=taught.before_syllabus->>'id' THEN (n.value->>'week')::int END]) w
      FROM jsonb_each(before_content) o FULL JOIN jsonb_each(after_content) n ON n.key=o.key
      WHERE taught.before_syllabus->>'id' IN (o.value->>'syllabusId',n.value->>'syllabusId') AND o.value IS DISTINCT FROM n.value AND (
        o.value IS NULL OR n.value IS NULL
        OR (o.value->'syllabusId',o.value->'week',o.value->'type',o.value->'title',o.value->'position',(o.value->'content')-'assessmentPolicy')
          IS DISTINCT FROM (n.value->'syllabusId',n.value->'week',n.value->'type',n.value->'title',n.value->'position',(n.value->'content')-'assessmentPolicy')
        -- Delivered work is not reopened. A syllabus that stops being active withdraws its items to checked, unchanged.
        OR o.value->>'status' IN ('published','hidden') AND (n.value->>'status'='draft'
          OR n.value->>'status'='checked' AND taught.after_syllabus->>'status'='active'))
      UNION ALL
      SELECT coalesce(o.week,n.week) FROM edupulse_private.outline_week_text(taught.before_syllabus) o
        FULL JOIN edupulse_private.outline_week_text(taught.after_syllabus) n ON n.week=o.week
        WHERE taught.before_syllabus->'courseOutline' IS DISTINCT FROM taught.after_syllabus->'courseOutline' AND o.body IS DISTINCT FROM n.body
    ) touched WHERE w IS NOT NULL;
    CONTINUE WHEN changed IS NULL;
    finished:=edupulse_private.finished_teaching_weeks(NEW.owner_id,taught.before_syllabus,changed);
    IF cardinality(finished)>0 THEN
      names:=array_to_string(finished[1:cardinality(finished)-1],', ');
      RAISE EXCEPTION USING ERRCODE='22023', MESSAGE=CASE WHEN cardinality(finished)=1
        THEN 'Week '||finished[1]||' is finished, so its topics, teaching materials and assessments can no longer be changed.'
        ELSE 'Weeks '||names||' and '||finished[cardinality(finished)]||' are finished, so their topics, teaching materials and assessments can no longer be changed.' END;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION edupulse_private.finished_teaching_weeks(uuid,jsonb,integer[]), edupulse_private.outline_week_text(jsonb), edupulse_private.keep_finished_weeks() FROM PUBLIC, anon, authenticated;

-- Runs right after the save is classified and before anything is projected.
CREATE TRIGGER a1_finished_weeks BEFORE UPDATE ON public.edupulse_workspaces FOR EACH ROW EXECUTE FUNCTION edupulse_private.keep_finished_weeks();
