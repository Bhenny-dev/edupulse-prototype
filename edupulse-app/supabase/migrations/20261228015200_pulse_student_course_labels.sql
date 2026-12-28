-- Reuse the student course labels in the existing verified support transaction.
DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.delivery','workspace.summary'$anchor$;
 branch text:=$anchor$WHEN 'academic.management.delivery' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN
  RAISE EXCEPTION 'Expected verified academic support dispatch not found';
 END IF;
 definition:=replace(definition,operations,$ops$'academic.management.delivery','academic.student.course-labels','workspace.summary'$ops$);
 EXECUTE replace(definition,branch,$body$WHEN 'academic.student.course-labels' THEN
  result:=public.edupulse_student_course_loads();
 WHEN 'academic.management.delivery' THEN$body$);
END;
$migration$;
