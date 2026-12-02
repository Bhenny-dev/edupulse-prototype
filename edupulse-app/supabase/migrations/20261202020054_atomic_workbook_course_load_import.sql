-- Keep course creation, class bookings and the confirmation receipt in one transaction.
CREATE TABLE edupulse_private.course_load_import_receipts (
  actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  fingerprint text NOT NULL,
  receipt jsonb NOT NULL,
  PRIMARY KEY (actor, request_id)
);
ALTER TABLE edupulse_private.course_load_import_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON edupulse_private.course_load_import_receipts FROM PUBLIC, anon, authenticated;

-- Assignments created by a workbook share one enrollment refresh.
DO $migration$
DECLARE definition text := pg_get_functiondef('edupulse_private.course_assignment_core(jsonb)'::regprocedure);
BEGIN
  IF strpos(definition,'course_assignment_core(command jsonb)')=0
    OR strpos(definition,'PERFORM edupulse_private.refresh_imported_enrollments();')=0 THEN
    RAISE EXCEPTION 'Course assignment function did not match the import migration';
  END IF;
  definition := replace(definition,'course_assignment_core(command jsonb)','course_assignment_core(command jsonb, refresh boolean)');
  EXECUTE replace(definition,'PERFORM edupulse_private.refresh_imported_enrollments();',
    'IF refresh THEN PERFORM edupulse_private.refresh_imported_enrollments(); END IF;');
END $migration$;
REVOKE ALL ON FUNCTION edupulse_private.course_assignment_core(jsonb,boolean) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION edupulse_private.assign_course_batch(command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $function$
DECLARE
  importing boolean := command->>'action'='load.import_document';
  entries jsonb := CASE WHEN importing THEN command->'entries' ELSE command->'loads' END;
  new_courses jsonb := coalesce(command->'new_courses','[]'::jsonb);
  course jsonb;
  entry jsonb;
  request_id uuid;
  saved edupulse_private.course_load_import_receipts;
  result jsonb;
  assignment jsonb;
  parent public.edupulse_institutional_records;
  source_row jsonb;
  token text;
  block_token text;
  seen text[] := '{}';
  blocks text[] := '{}';
  created integer := 0;
  unchanged integer := 0;
BEGIN
  IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('dean','associate_dean','admin') THEN
    RAISE EXCEPTION 'Academic management account required' USING ERRCODE='42501';
  END IF;
  IF jsonb_typeof(entries) IS DISTINCT FROM 'array' OR jsonb_array_length(entries) NOT BETWEEN 1 AND 500
    OR (importing AND command->>'reviewed' IS DISTINCT FROM 'true') THEN
    RAISE EXCEPTION 'Review the selected course loads first.' USING ERRCODE='22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('edupulse-institutional-import'));
  IF importing AND command ? 'request_id' THEN
    request_id := (command->>'request_id')::uuid;
    SELECT * INTO saved FROM edupulse_private.course_load_import_receipts r
      WHERE r.actor=auth.uid() AND r.request_id=(command->>'request_id')::uuid;
    IF FOUND THEN
      IF saved.fingerprint<>md5(command::text) THEN
        RAISE EXCEPTION 'This confirmation was already used for a different review.' USING ERRCODE='22023';
      END IF;
      RETURN saved.receipt;
    END IF;
  END IF;

  IF importing THEN
    IF jsonb_typeof(new_courses) IS DISTINCT FROM 'array' OR jsonb_array_length(new_courses)>jsonb_array_length(entries) THEN
      RAISE EXCEPTION 'New courses must come from selected source rows.' USING ERRCODE='22023';
    END IF;
    FOR course IN SELECT value FROM jsonb_array_elements(new_courses) LOOP
      IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(entries) row
        WHERE row->>'course_code'=course->>'code' AND row->>'academic_year'=course->>'academic_year'
          AND row->>'semester'=course->>'semester' AND row->>'source_title'=course->>'title'
          AND row->'units'=course->'units'
      ) THEN RAISE EXCEPTION 'New course % has no matching selected source row.',course->>'code' USING ERRCODE='22023'; END IF;
      PERFORM edupulse_private.dean_catalog_command(course||jsonb_build_object('action','course.create','course',course));
    END LOOP;
  END IF;

  FOR entry IN SELECT value FROM jsonb_array_elements(entries) LOOP
    BEGIN
      token := concat_ws('|',upper(entry->>'course_code'),entry->>'instructor_id',entry->>'academic_year',edupulse_private.canonical_semester(entry->>'semester'));
      IF importing THEN
        IF nullif(btrim(entry->>'block'),'') IS NULL THEN RAISE EXCEPTION 'Choose a block for this source row.' USING ERRCODE='22023'; END IF;
        block_token := concat_ws('|',upper(entry->>'course_code'),edupulse_private.dean_block(entry->>'block'),entry->>'academic_year',edupulse_private.canonical_semester(entry->>'semester'));
        IF block_token=ANY(blocks) THEN
          RAISE EXCEPTION 'A second selected row targets the same course and block.' USING ERRCODE='22023';
        END IF;
        blocks := array_append(blocks,block_token);
      END IF;
      IF NOT token=ANY(seen) THEN
        IF importing THEN
          SELECT * INTO parent FROM public.edupulse_institutional_records r
            WHERE r.kind='loads' AND r.data->>'LoadType'='course' AND r.data->>'CourseCode'=upper(entry->>'course_code')
              AND r.data->>'InstructorID'=entry->>'instructor_id' AND r.data->>'AcademicYear'=entry->>'academic_year'
              AND r.data->>'Semester'=edupulse_private.canonical_semester(entry->>'semester');
          IF parent.updated_at IS DISTINCT FROM nullif(entry->>'expected_updated_at','')::timestamptz THEN
            RAISE EXCEPTION 'This course load changed after review. Reopen the uploaded file.' USING ERRCODE='40001';
          END IF;
        END IF;
        assignment := CASE WHEN importing THEN edupulse_private.course_assignment_core(entry||jsonb_build_object('action','course-load.assign'),false) ELSE edupulse_private.course_assignment_command(entry||jsonb_build_object('action','course-load.assign')) END;
        created := created+coalesce((assignment->>'created')::integer,0);
        unchanged := unchanged+coalesce((assignment->>'unchanged')::integer,0);
        seen := array_append(seen,token);
      ELSE
        assignment := CASE WHEN importing THEN edupulse_private.course_assignment_core(entry||jsonb_build_object('action','course-load.assign'),false) ELSE edupulse_private.course_assignment_command(entry||jsonb_build_object('action','course-load.assign')) END;
      END IF;
      IF coalesce(btrim(entry->>'block'),'')<>'' THEN
        PERFORM edupulse_private.teaching_load_block(assignment->>'key',entry,'dean-teaching-load');
      END IF;
      IF importing THEN
        source_row := entry-'expected_updated_at'-'block';
        UPDATE public.edupulse_institutional_records r
          SET data=r.data||jsonb_build_object('SourceFile',left(command->>'filename',255),
            'SourceRows',coalesce(r.data->'SourceRows','[]')||jsonb_build_array(source_row))
          WHERE r.kind='loads' AND r.record_key=assignment->>'key'
            AND NOT coalesce(r.data->'SourceRows','[]') @> jsonb_build_array(source_row);
      END IF;
    EXCEPTION WHEN invalid_parameter_value OR serialization_failure THEN
      IF NOT importing THEN RAISE; END IF;
      RAISE EXCEPTION USING ERRCODE=SQLSTATE, MESSAGE=format('%s row %s (%s). %s',
        coalesce(nullif(entry->>'sheet',''), 'Page '||coalesce(entry->>'page','?')),
        coalesce(entry->>'row','?'), coalesce(entry->>'subject_code',entry->>'course_code'), SQLERRM);
    END;
  END LOOP;

  IF importing THEN PERFORM edupulse_private.refresh_imported_enrollments(); END IF;
  result := jsonb_build_object('imported',jsonb_array_length(entries),'created',created,'unchanged',unchanged,'updated',0,
    'courses_created',CASE WHEN importing THEN jsonb_array_length(new_courses) ELSE 0 END);
  IF request_id IS NOT NULL THEN
    INSERT INTO edupulse_private.course_load_import_receipts VALUES (auth.uid(),request_id,md5(command::text),result);
  END IF;
  RETURN result;
END $function$;
