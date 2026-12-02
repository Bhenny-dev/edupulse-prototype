-- Store the selected sources, group regenerated variants, and retain grading feedback.
ALTER TABLE public.edupulse_practice_sets ADD COLUMN context jsonb, ADD COLUMN session_id uuid;
ALTER TABLE public.edupulse_practice_attempts ADD COLUMN feedback jsonb;

CREATE FUNCTION edupulse_private.practice_context(spec jsonb, course text, anchor text) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE refs jsonb:=spec->'materials'; format text:=spec->>'format'; result jsonb; matched integer; weeks integer;
BEGIN
  IF format IS NULL OR format NOT IN ('multiple_choice','true_false','identification')
    OR jsonb_typeof(refs) IS DISTINCT FROM 'array' OR jsonb_array_length(refs) NOT BETWEEN 1 AND 6
    OR refs->0->>'publication' IS DISTINCT FROM anchor THEN
    RAISE EXCEPTION 'Choose one to six teaching materials and a supported format.' USING ERRCODE='22023';
  END IF;
  SELECT count(DISTINCT p.id),count(DISTINCT p.week),
    jsonb_agg(jsonb_build_object('publication',p.id,'version',p.source_version,'title',p.title,'week',p.week) ORDER BY r.ordinal)
  INTO matched,weeks,result
  FROM jsonb_array_elements(refs) WITH ORDINALITY AS r(ref,ordinal)
  JOIN public.edupulse_publications p ON p.id=r.ref->>'publication' AND p.source_version=r.ref->>'version'
  WHERE p.course_id=course AND p.type<>'assessment' AND p.active AND p.content->>'submissionOnly' IS DISTINCT FROM 'true'
    AND (p.release_at IS NULL OR p.release_at<=now()) AND edupulse_private.publication_window_open(p.id);
  IF matched<>jsonb_array_length(refs) OR weeks<>1 THEN
    RAISE EXCEPTION 'Choose available materials from the same course and week.' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object('format',format,'materials',result);
END $$;
REVOKE ALL ON FUNCTION edupulse_private.practice_context(jsonb,text,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION edupulse_private.practice_normalize(value text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT btrim(regexp_replace(lower(value),'[^[:alnum:]]+',' ','g'))
$$;
REVOKE ALL ON FUNCTION edupulse_private.practice_normalize(text) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
  definition text := pg_get_functiondef('edupulse_private.practice_action(jsonb)'::regprocedure);
  old_options text := $old$   IF jsonb_typeof(q->'options')$old$;
  old_score text := $old$  n:=jsonb_array_length(keys);$old$;
  old_insert text := $old$answers,score,max_score,is_test,admin_actor_id,submission_id)
  VALUES(s.id,auth.uid(),s.instructor_id,input->'responses',points,n,actor IS NOT NULL,actor,(input->>'submission')::uuid)$old$;
  old_loop text := $old$  FOR i IN 0..n-1 LOOP IF input->'responses'->i=keys->i THEN points:=points+1; END IF; END LOOP;$old$;
BEGIN
  IF strpos(definition,old_options)=0 OR strpos(definition,old_score)=0 OR strpos(definition,old_insert)=0
    OR strpos(definition,old_loop)=0 OR strpos(definition,'title,questions,is_test,source_kind)')=0 THEN
    RAISE EXCEPTION 'Practice action does not match the session migration';
  END IF;
  definition:=replace(definition,'keys jsonb; q jsonb;', $new$
  context jsonb; format text; parent public.edupulse_practice_sets; family uuid; feedback jsonb:='[]'; key_entry jsonb; response jsonb;
  expected jsonb; correct boolean; keys jsonb; q jsonb;$new$);
  definition:=replace(definition,'  FOR q IN SELECT value FROM jsonb_array_elements(input->''questions'') LOOP',$new$
  IF input ? 'context' THEN
    IF p.type='assessment' THEN RAISE EXCEPTION 'Choose delivered teaching materials' USING ERRCODE='42501'; END IF;
    context:=edupulse_private.practice_context(input->'context',p.course_id,p.id);
    format:=context->>'format';
    IF input ? 'retry' THEN
      SELECT * INTO parent FROM public.edupulse_practice_sets WHERE id=(input->>'retry')::uuid AND student_id=auth.uid()
        AND is_test=(actor IS NOT NULL);
      IF parent.context IS DISTINCT FROM context OR parent.id IS NULL THEN
        RAISE EXCEPTION 'The saved practice sources or format are unavailable.' USING ERRCODE='42501';
      END IF;
      family:=coalesce(parent.session_id,parent.id);
    ELSE family:=gen_random_uuid();
    END IF;
  END IF;
  FOR q IN SELECT value FROM jsonb_array_elements(input->'questions') LOOP$new$);
  definition:=replace(definition,old_options,$new$
   IF context IS NOT NULL THEN
     IF jsonb_typeof(q->'text') IS DISTINCT FROM 'string' OR length(q->>'text') NOT BETWEEN 10 AND 1000
       OR jsonb_typeof(q->'topic') IS DISTINCT FROM 'string' OR length(q->>'topic') NOT BETWEEN 1 AND 120
       OR jsonb_typeof(q->'explanation') IS DISTINCT FROM 'string' OR length(q->>'explanation') NOT BETWEEN 1 AND 900 THEN
       RAISE EXCEPTION 'Invalid practice question or feedback.' USING ERRCODE='22023';
     END IF;
     IF format='identification' THEN
       IF jsonb_typeof(q->'accepted') IS DISTINCT FROM 'array' OR jsonb_array_length(q->'accepted') NOT BETWEEN 1 AND 6
         OR EXISTS(SELECT 1 FROM jsonb_array_elements(q->'accepted') a WHERE jsonb_typeof(a)<>'string'
           OR length(a#>>'{}')>200 OR edupulse_private.practice_normalize(a#>>'{}')='') THEN
         RAISE EXCEPTION 'Identification questions need accepted answers.' USING ERRCODE='22023';
       END IF;
       expected:=q->'accepted';
     ELSE
       IF jsonb_typeof(q->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(q->'options')<>(CASE WHEN format='true_false' THEN 2 ELSE 4 END)
         OR jsonb_typeof(q->'correctIndex') IS DISTINCT FROM 'number' OR (q->>'correctIndex') !~ '^[0-3]$'
         OR (q->>'correctIndex')::integer>=jsonb_array_length(q->'options')
         OR (format='true_false' AND q->'options'<>'["True","False"]'::jsonb)
         OR EXISTS(SELECT 1 FROM jsonb_array_elements(q->'options') o WHERE jsonb_typeof(o)<>'string' OR length(o#>>'{}') NOT BETWEEN 1 AND 500)
         OR (SELECT count(DISTINCT lower(btrim(o#>>'{}'))) FROM jsonb_array_elements(q->'options') o)<>jsonb_array_length(q->'options') THEN
         RAISE EXCEPTION 'Invalid practice options.' USING ERRCODE='22023';
       END IF;
       expected:=q->'correctIndex';
     END IF;
     clean:=clean||jsonb_build_array(jsonb_build_object('text',q->>'text','topic',q->>'topic','options',coalesce(q->'options','[]')));
     answers:=answers||jsonb_build_array(jsonb_build_object('key',expected,'explanation',q->>'explanation'));
     CONTINUE;
   END IF;
   IF jsonb_typeof(q->'options')$new$);
  definition:=replace(definition,'title,questions,is_test,source_kind)','title,questions,is_test,context,session_id,source_kind)');
  definition:=replace(definition,'clean,actor IS NOT NULL,CASE','clean,actor IS NOT NULL,context,family,CASE');
  definition:=replace(definition,old_score,$new$
  n:=jsonb_array_length(keys);
  IF s.context IS NOT NULL THEN
    format:=s.context->>'format';
    IF s.is_test IS DISTINCT FROM (actor IS NOT NULL) THEN RAISE EXCEPTION 'Open this practice in the correct account view.' USING ERRCODE='42501'; END IF;
    PERFORM edupulse_private.practice_context(s.context,s.course_id,s.publication_id);
    IF jsonb_typeof(input->'responses') IS DISTINCT FROM 'array' OR jsonb_array_length(input->'responses')<>n THEN
      RAISE EXCEPTION 'Answer every practice question.' USING ERRCODE='22023';
    END IF;
  ELSE$new$);
  definition:=replace(definition,'  IF (SELECT count(*) FROM public.edupulse_practice_attempts WHERE set_id=s.id)>=100',$new$
  END IF;
  IF (SELECT count(*) FROM public.edupulse_practice_attempts WHERE set_id=s.id)>=100$new$);
  definition:=replace(definition,old_loop,$new$
  FOR i IN 0..n-1 LOOP
    q:=s.questions->i; key_entry:=keys->i; response:=input->'responses'->i;
    expected:=CASE WHEN s.context IS NULL THEN key_entry ELSE key_entry->'key' END;
    IF format='identification' THEN
      IF jsonb_typeof(response) IS DISTINCT FROM 'string' OR length(response#>>'{}') NOT BETWEEN 1 AND 200
        OR edupulse_private.practice_normalize(response#>>'{}')='' THEN RAISE EXCEPTION 'Enter each identification answer.' USING ERRCODE='22023'; END IF;
      correct:=EXISTS(SELECT 1 FROM jsonb_array_elements_text(expected) answer
        WHERE edupulse_private.practice_normalize(answer)=edupulse_private.practice_normalize(response#>>'{}'));
    ELSE
      IF jsonb_typeof(response) IS DISTINCT FROM 'number' OR (response#>>'{}') !~ '^[0-3]$'
        OR (response#>>'{}')::integer>=jsonb_array_length(q->'options') THEN RAISE EXCEPTION 'Choose an answer for every question.' USING ERRCODE='22023'; END IF;
      correct:=response=expected;
      response:=q->'options'->((response#>>'{}')::integer);
      expected:=jsonb_build_array(q->'options'->((expected#>>'{}')::integer));
    END IF;
    IF correct THEN points:=points+1; END IF;
    feedback:=feedback||jsonb_build_array(jsonb_build_object('correct',correct,'answer',response,'expected',expected,
      'topic',q->>'topic','explanation',key_entry->>'explanation'));
  END LOOP;$new$);
  definition:=replace(definition,old_insert,$new$answers,score,max_score,is_test,admin_actor_id,submission_id,feedback)
  VALUES(s.id,auth.uid(),s.instructor_id,input->'responses',points,n,actor IS NOT NULL,actor,(input->>'submission')::uuid,feedback)$new$);
  EXECUTE definition;
END $migration$;
