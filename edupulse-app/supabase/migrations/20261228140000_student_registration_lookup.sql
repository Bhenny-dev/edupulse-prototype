-- A student's assigned courses were found by unpacking every instructor's whole workspace document on each
-- load. This private lookup holds the same registrations as rows, so the read touches only the student's own.
-- The workspace document stays the source of truth; the lookup is rebuilt for an owner when their class lists change.
CREATE TABLE edupulse_private.workspace_registration_students (
  owner_id uuid NOT NULL REFERENCES public.edupulse_workspaces(owner_id) ON DELETE CASCADE,
  assignment_key text NOT NULL,
  block_section text,
  student_email text NOT NULL,
  suspended boolean NOT NULL DEFAULT false
);
CREATE INDEX workspace_registration_students_email_idx ON edupulse_private.workspace_registration_students (student_email);
CREATE INDEX workspace_registration_students_owner_idx ON edupulse_private.workspace_registration_students (owner_id);
ALTER TABLE edupulse_private.workspace_registration_students ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON edupulse_private.workspace_registration_students FROM PUBLIC, anon, authenticated;

CREATE FUNCTION edupulse_private.registration_students(document jsonb)
RETURNS TABLE(assignment_key text, block_section text, student_email text, suspended boolean)
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT r->>'assignmentKey', r->>'blockSection', lower(student->>'Email'), coalesce(student->>'Status'='suspended',false)
  FROM jsonb_array_elements(coalesce(document->'registrations','[]'::jsonb)) r
  CROSS JOIN LATERAL jsonb_array_elements(coalesce(r->'students','[]'::jsonb)) student
  WHERE r->>'status'='active' AND r->>'assignmentKey' IS NOT NULL AND student->>'Email' IS NOT NULL
$$;
REVOKE ALL ON FUNCTION edupulse_private.registration_students(jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION edupulse_private.refresh_registration_students() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.data->'registrations' IS NOT DISTINCT FROM OLD.data->'registrations' THEN RETURN NULL; END IF;
  DELETE FROM edupulse_private.workspace_registration_students WHERE owner_id=NEW.owner_id;
  INSERT INTO edupulse_private.workspace_registration_students
    SELECT NEW.owner_id, s.* FROM edupulse_private.registration_students(NEW.data) s;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION edupulse_private.refresh_registration_students() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER edupulse_registration_students AFTER INSERT OR UPDATE ON public.edupulse_workspaces
  FOR EACH ROW EXECUTE FUNCTION edupulse_private.refresh_registration_students();

INSERT INTO edupulse_private.workspace_registration_students
  SELECT w.owner_id, s.* FROM public.edupulse_workspaces w CROSS JOIN LATERAL edupulse_private.registration_students(w.data) s;
ANALYZE edupulse_private.workspace_registration_students;

CREATE OR REPLACE FUNCTION edupulse_private.student_course_loads()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE result jsonb;
BEGIN
 IF edupulse_private.academic_role() IS DISTINCT FROM 'student' THEN RAISE EXCEPTION 'Student account required' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(entry ORDER BY entry->>'course_code'),'[]') INTO result FROM (
  SELECT jsonb_build_object('id',c.id,'course_code',c.course_code,'course_title',c.course_title,'instructor_name',coalesce(u.raw_user_meta_data->>'full_name',u.email),'active',c.active,'block_section',e.block_section,'suspended',e.suspended,'units',coalesce(t.data->>'Units',m.data->>'Units'),'semester',c.semester,'academic_year',c.academic_year) entry
  FROM public.edupulse_enrollments e JOIN public.edupulse_courses c ON c.id=e.course_id JOIN auth.users learner ON learner.id=auth.uid() AND lower(learner.email)=lower(e.student_email) JOIN auth.users u ON u.id=c.instructor_id
  LEFT JOIN public.edupulse_institutional_records t ON t.kind='course_terms' AND t.data->>'CourseCode'=c.course_code AND t.data->>'AcademicYear'=c.academic_year AND t.data->>'Semester'=edupulse_private.canonical_semester(c.semester)
  LEFT JOIN public.edupulse_institutional_records m ON m.kind='courses' AND m.record_key=c.course_code
  UNION ALL
  SELECT jsonb_build_object('id','assignment:'||p.record_key,'course_code',p.data->>'CourseCode','course_title',coalesce(t.data->>'CourseTitle',p.data->>'CourseTitle'),'instructor_name',coalesce(u.raw_user_meta_data->>'full_name',u.email),'active',false,'block_section',r.block_section,'suspended',r.suspended,'units',coalesce(t.data->>'Units',p.data->>'Units'),'semester',p.data->>'Semester','academic_year',p.data->>'AcademicYear') entry
  FROM auth.users learner JOIN edupulse_private.workspace_registration_students r ON r.student_email=lower(learner.email)
  JOIN public.edupulse_institutional_records p ON p.kind='loads' AND p.record_key=r.assignment_key JOIN auth.users u ON u.id=r.owner_id AND u.id::text=p.data->>'InstructorID'
  LEFT JOIN public.edupulse_institutional_records t ON t.kind='course_terms' AND t.data->>'CourseCode'=p.data->>'CourseCode' AND t.data->>'AcademicYear'=p.data->>'AcademicYear' AND t.data->>'Semester'=p.data->>'Semester'
  WHERE learner.id=auth.uid() AND p.data->>'LoadType'='course'
  AND NOT EXISTS(SELECT 1 FROM public.edupulse_enrollments e JOIN public.edupulse_courses c ON c.id=e.course_id WHERE lower(e.student_email)=lower(learner.email) AND c.instructor_id=u.id AND c.course_code=p.data->>'CourseCode' AND c.academic_year=p.data->>'AcademicYear' AND edupulse_private.canonical_semester(c.semester)=p.data->>'Semester')
 ) labels;
 IF jsonb_array_length(result)>200 THEN RAISE EXCEPTION 'Assigned course list exceeds supported capacity' USING ERRCODE='54000';END IF;
 RETURN result;
END $function$;
