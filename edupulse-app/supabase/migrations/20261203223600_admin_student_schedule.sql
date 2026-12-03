-- Keep the Admin-selected student Schedule aligned with the student's own
-- academic read without exposing load records outside the schedule projection.
DO $$ DECLARE definition text; BEGIN
 definition:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 definition:=replace(definition,
  $old$'announcements',public.edupulse_class_announcements());$old$,
  $new$'announcements',public.edupulse_class_announcements(),
   'classSchedule',CASE WHEN subject_role='student' THEN public.edupulse_student_class_schedule() ELSE '[]'::jsonb END);$new$);
 IF strpos(definition,'''classSchedule'',CASE WHEN subject_role=''student'' THEN public.edupulse_student_class_schedule()')=0 THEN
  RAISE EXCEPTION 'Admin student schedule projection patch unavailable';
 END IF;
 EXECUTE definition;
END $$;
