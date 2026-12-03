ALTER TABLE public.edupulse_practice_sets ADD COLUMN seeded_from_assessment text;
CREATE UNIQUE INDEX edupulse_one_seeded_practice_per_course
  ON public.edupulse_practice_sets(student_id,course_id)
  WHERE seeded_from_assessment IS NOT NULL;
COMMENT ON COLUMN public.edupulse_practice_sets.seeded_from_assessment IS
  'Maintenance-seeded sample derived from teaching shared with this published assessment.';

DO $migration$
DECLARE definition text := pg_get_functiondef('edupulse_private.practice_action(jsonb)'::regprocedure);
  retry_guard text := $old$parent.context IS DISTINCT FROM context OR parent.id IS NULL$old$;
  submit_guard text := $old$IF s.id IS NULL OR NOT edupulse_private.has_active_enrollment(s.course_id)$old$;
BEGIN
  IF strpos(definition,retry_guard)=0 OR strpos(definition,submit_guard)=0 THEN
    RAISE EXCEPTION 'Practice action does not match the seed provenance migration';
  END IF;
  definition:=replace(definition,retry_guard,retry_guard||' OR parent.seeded_from_assessment IS NOT NULL');
  definition:=replace(definition,submit_guard,$new$IF s.id IS NULL OR s.seeded_from_assessment IS NOT NULL OR NOT edupulse_private.has_active_enrollment(s.course_id)$new$);
  EXECUTE definition;
END $migration$;
