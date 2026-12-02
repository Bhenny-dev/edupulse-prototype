-- Delegate class-code lookup and enrollment through the existing audited support gateway.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
  prior text := $old$
  IF subject_role<>'instructor' THEN RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501'; END IF;
  CASE input->>'operation'
  WHEN 'class-code' THEN result:=public.edupulse_class_code_command(input-'operation');
  WHEN 'announcement' THEN result:=public.edupulse_announcement_command(input->'command');
$old$;
  replacement text := $new$
  CASE input->>'operation'
  WHEN 'class-join' THEN
    IF subject_role<>'student' THEN RAISE EXCEPTION 'Student account required' USING ERRCODE='42501'; END IF;
    result:=public.edupulse_class_join(input-'operation');
  WHEN 'class-code' THEN
    IF subject_role<>'instructor' THEN RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501'; END IF;
    result:=public.edupulse_class_code_command(input-'operation');
  WHEN 'announcement' THEN
    IF subject_role<>'instructor' THEN RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501'; END IF;
    result:=public.edupulse_announcement_command(input->'command');
$new$;
BEGIN
  IF strpos(definition,prior)=0 THEN RAISE EXCEPTION 'Classroom support gateway does not match this migration'; END IF;
  EXECUTE replace(definition,prior,replacement);
END $migration$;
