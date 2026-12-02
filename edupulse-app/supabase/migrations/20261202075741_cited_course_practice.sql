-- Keep per-item evidence private until submission and preserve older practice configurations.
DO $migration$
DECLARE
  context_def text := pg_get_functiondef('edupulse_private.practice_context(jsonb,text,text)'::regprocedure);
  action_def text := pg_get_functiondef('edupulse_private.practice_action(jsonb)'::regprocedure);
  old_context text := $old$RETURN jsonb_build_object('format',format,'materials',result);$old$;
  old_count text := $old$jsonb_array_length(input->'questions') NOT BETWEEN 3 AND 5$old$;
  old_key text := $old$'key',expected,'explanation',q->>'explanation'$old$;
  old_feedback text := $old$'topic',q->>'topic','explanation',key_entry->>'explanation'$old$;
BEGIN
  IF strpos(context_def,old_context)=0 OR strpos(action_def,old_count)=0 OR strpos(action_def,old_key)=0 OR strpos(action_def,old_feedback)=0 THEN
    RAISE EXCEPTION 'Practice functions do not match the cited-practice migration';
  END IF;
  EXECUTE replace(context_def,old_context,$new$
  IF spec ? 'itemCount' THEN
    IF jsonb_typeof(spec->'itemCount') IS DISTINCT FROM 'number' OR spec->>'itemCount' !~ '^(3|4|5|6|7|8|9|10)$' THEN
      RAISE EXCEPTION 'Choose between 3 and 10 practice questions.' USING ERRCODE='22023';
    END IF;
    RETURN jsonb_build_object('format',format,'materials',result,'itemCount',spec->'itemCount');
  END IF;
  RETURN jsonb_build_object('format',format,'materials',result);$new$);
  action_def:=replace(action_def,old_count,$new$jsonb_array_length(input->'questions') NOT BETWEEN 3 AND
    (CASE WHEN input->'context' ? 'itemCount' THEN 10 ELSE 5 END)$new$);
  action_def:=replace(action_def,$old$format:=context->>'format';$old$,$new$format:=context->>'format';
    IF context ? 'itemCount' AND jsonb_array_length(input->'questions')<>(context->>'itemCount')::integer THEN
      RAISE EXCEPTION 'Practice question count does not match the session.' USING ERRCODE='22023';
    END IF;$new$);
  action_def:=replace(action_def,$old$     IF format='identification' THEN$old$,$new$
     IF (context ? 'itemCount' OR q ? 'citation') AND (
       jsonb_typeof(q->'citation') IS DISTINCT FROM 'object'
       OR coalesce(length(q->'citation'->>'quote'),0) NOT BETWEEN 12 AND 400
       OR coalesce(length(q->'citation'->>'section'),0) NOT BETWEEN 1 AND 240
       OR coalesce(length(q->'citation'->>'title'),0) NOT BETWEEN 1 AND 180
       OR coalesce(length(q->'citation'->>'before'),0)>160 OR coalesce(length(q->'citation'->>'after'),0)>160
       OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(context->'materials') ref
         WHERE ref->>'publication'=q->'citation'->>'publication' AND ref->>'version'=q->'citation'->>'version')
     ) THEN RAISE EXCEPTION 'Every cited practice question needs evidence from the selected material.' USING ERRCODE='22023'; END IF;
     IF format='identification' THEN$new$);
  action_def:=replace(action_def,old_key,$new$'key',expected,'explanation',q->>'explanation','citation',q->'citation'$new$);
  action_def:=replace(action_def,old_feedback,$new$'topic',q->>'topic','explanation',key_entry->>'explanation','citation',key_entry->'citation'$new$);
  EXECUTE action_def;
END $migration$;

-- Retain only delivered teaching IDs for scheduled and closed assessments in the student projection.
-- Questions, files and keys stay under the existing delivery-window rules.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.edupulse_student_publications(text)'::regprocedure);
  anchor text := $old$  result:=result||jsonb_build_array(CASE WHEN permitted THEN dto ELSE (dto-'content')||jsonb_build_object('content',NULL) END);$old$;
BEGIN
  IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Student publication projection does not match the practice migration'; END IF;
  EXECUTE replace(definition,anchor,$new$
  IF NOT permitted AND p.type='assessment' AND jsonb_typeof(p.content->'coverage'->'materialIds')='array' THEN
   dto:=dto||jsonb_build_object('practice_material_ids',(
    SELECT coalesce(jsonb_agg(m.id ORDER BY m.id),'[]'::jsonb)
    FROM public.edupulse_publications m
    WHERE m.course_id=p.course_id AND m.week<=p.week AND m.active AND m.type<>'assessment'
      AND m.content->>'submissionOnly' IS DISTINCT FROM 'true'
      AND (m.release_at IS NULL OR m.release_at<=now()) AND edupulse_private.publication_window_open(m.id)
      AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.content->'coverage'->'materialIds') AS ref(id)
        WHERE ref.id IN (m.id,m.workspace_item_id,m.content->>'courseItemId'))
   ));
  END IF;
$new$||anchor);
END $migration$;
