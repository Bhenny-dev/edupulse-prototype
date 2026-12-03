-- Run only from the linked maintenance CLI. Clients never execute this batch.
BEGIN;
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtext('edupulse-seed-course-practice'));

CREATE TEMP TABLE practice_bases ON COMMIT DROP AS
WITH links AS (
  SELECT DISTINCT q.course_id,q.id assessment_id,q.title assessment_title,q.week assessment_week,
    q.content->'coverage'->'materialIds' required_materials,m.id material_id,m.source_version,m.title,m.content
  FROM public.edupulse_publications q
  JOIN public.edupulse_courses c ON c.id=q.course_id AND c.active
  JOIN public.edupulse_publications m ON m.course_id=q.course_id AND m.instructor_id=q.instructor_id
    AND m.week<=q.week AND m.active AND m.type<>'assessment' AND m.content->>'submissionOnly' IS DISTINCT FROM 'true'
  WHERE c.academic_year='2026-2027' AND edupulse_private.canonical_semester(c.semester)='1st Semester'
    AND q.active AND q.type='assessment'
    AND coalesce(q.release_at,'-infinity')<=now() AND coalesce(m.release_at,'-infinity')<=now()
    AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(q.content->'coverage'->'materialIds')='array' THEN q.content->'coverage'->'materialIds' ELSE '[]' END
    ) AS ref(id) WHERE ref.id IN (m.id,m.workspace_item_id,m.content->>'courseItemId'))
), passages AS (
  SELECT l.material_id,l.source_version,l.title,part.ordinal AS section_number,section->>'heading' AS heading,
    sentence.ordinal AS sentence_number, left(btrim(sentence.text),360) AS quote
  FROM (SELECT DISTINCT material_id,source_version,title,content FROM links) l
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l.content->'sections')='array' THEN l.content->'sections' ELSE '[]' END)
    WITH ORDINALITY AS part(section,ordinal)
  CROSS JOIN LATERAL regexp_split_to_table(regexp_replace(section->>'body','\s+',' ','g'),'(?<=[.!?]) ')
    WITH ORDINALITY AS sentence(text,ordinal)
  WHERE l.content->>'readableTeaching' IS DISTINCT FROM 'false'
    AND coalesce(section->>'heading','') !~* '^(references|sources|bibliography)( |$)'
    AND length(btrim(sentence.text))>=42 AND sentence.text !~* 'https?://'
), words AS (
  SELECT DISTINCT ON (material_id,quote) *,substring(quote FROM '\m([[:alpha:]]{5,24})\M') AS key
  FROM passages ORDER BY material_id,quote,section_number,sentence_number
), ranked AS (
  SELECT *,row_number() OVER (PARTITION BY material_id ORDER BY section_number,sentence_number) AS question_no
  FROM words WHERE key IS NOT NULL
), questions AS (
  SELECT material_id,jsonb_agg(jsonb_build_object(
    'text','Restore the missing word from the teaching passage: '||regexp_replace(quote,'\m'||key||'\M','[missing word]'),
    'topic',left(coalesce(nullif(heading,''),title),120),
    'explanation','The cited teaching passage contains the missing word.',
    'accepted',jsonb_build_array(key),
    'citation',jsonb_build_object('publication',material_id,'version',source_version,'title',left(title,180),
      'section',left('Section '||section_number||coalesce(' · '||nullif(heading,''),''),240),'quote',quote)
  ) ORDER BY question_no) AS items,jsonb_agg(key ORDER BY question_no) AS keys
  FROM ranked WHERE question_no<=3 GROUP BY material_id HAVING count(*)=3
)
SELECT links.course_id,links.assessment_id,links.assessment_title,links.assessment_week,links.required_materials,
  links.material_id,links.source_version,questions.items,questions.keys
FROM links JOIN questions USING(material_id);
CREATE INDEX ON practice_bases(course_id);

CREATE TEMP TABLE practice_seed_counts(status text) ON COMMIT DROP;
DO $seed$
DECLARE
  member record; basis practice_bases; saved jsonb; result jsonb; recorded uuid;
  claims jsonb; practice_context jsonb;
BEGIN
  FOR member IN
    SELECT DISTINCT u.id,u.email,u.raw_app_meta_data,e.course_id
    FROM public.edupulse_enrollments e
    JOIN public.edupulse_courses c ON c.id=e.course_id AND c.active
    JOIN public.edupulse_students s ON s.email=e.student_email AND s.active
    JOIN auth.users u ON u.id=s.user_id AND lower(u.email)=e.student_email
    WHERE c.academic_year='2026-2027' AND edupulse_private.canonical_semester(c.semester)='1st Semester'
      AND NOT e.suspended AND u.email_confirmed_at IS NOT NULL
      AND u.raw_app_meta_data->>'role'='student' AND u.raw_app_meta_data->>'suspended' IS DISTINCT FROM 'true'
      AND coalesce(u.banned_until,'-infinity')<=now()
      AND mod(abs(hashtext(u.id::text)::bigint),__BATCH_COUNT__)=__BATCH__
    ORDER BY u.id,e.course_id
  LOOP
    IF EXISTS (SELECT 1 FROM public.edupulse_practice_sets WHERE student_id=member.id AND course_id=member.course_id AND seeded_from_assessment IS NOT NULL) THEN
      INSERT INTO practice_seed_counts VALUES ('already_seeded'); CONTINUE;
    END IF;
    IF (SELECT count(*) FROM public.edupulse_practice_sets WHERE student_id=member.id)>=200 THEN
      INSERT INTO practice_seed_counts VALUES ('at_capacity'); CONTINUE;
    END IF;
    claims:=jsonb_build_object('sub',member.id,'email',member.email,'role','authenticated','app_metadata',member.raw_app_meta_data);
    PERFORM set_config('request.jwt.claims',claims::text,true);
    PERFORM set_config('request.jwt.claim.sub',member.id::text,true);
    PERFORM set_config('request.jwt.claim.email',member.email,true);
    SELECT p.* INTO basis FROM practice_bases p
    WHERE p.course_id=member.course_id AND edupulse_private.publication_window_open(p.assessment_id)
      AND edupulse_private.publication_window_open(p.material_id)
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(p.required_materials) AS ref(id)
        WHERE NOT EXISTS (
          SELECT 1 FROM public.edupulse_publications m
          WHERE m.course_id=p.course_id AND m.active AND m.type<>'assessment' AND m.week<=p.assessment_week
            AND m.content->>'submissionOnly' IS DISTINCT FROM 'true'
            AND ref.id IN (m.id,m.workspace_item_id,m.content->>'courseItemId')
            AND coalesce(m.release_at,'-infinity')<=now() AND edupulse_private.publication_window_open(m.id)
        )
      )
    ORDER BY p.assessment_week,p.assessment_id,p.material_id LIMIT 1;
    IF NOT FOUND THEN
      INSERT INTO practice_seed_counts VALUES ('no_open_linked_reading'); CONTINUE;
    END IF;
    IF '__MODE__'='plan' THEN INSERT INTO practice_seed_counts VALUES ('eligible'); CONTINUE; END IF;
    practice_context:=jsonb_build_object('format','identification','itemCount',3,
      'materials',jsonb_build_array(jsonb_build_object('publication',basis.material_id,'version',basis.source_version)));
    saved:=public.edupulse_practice_action(jsonb_build_object('operation','create','publication',basis.material_id,'version',basis.source_version,
      'context',practice_context,'title',left('Sample practice · '||basis.assessment_title,180),'questions',basis.items));
    recorded:=(saved->>'id')::uuid;
    result:=public.edupulse_practice_action(jsonb_build_object('operation','submit','set',recorded,'submission',gen_random_uuid(),
      'responses',jsonb_build_array(basis.keys->>0,'I am unsure about the missing word.',basis.keys->>2)));
    IF (result->>'score')::int<>2 OR jsonb_array_length(result->'feedback')<>3 THEN
      RAISE EXCEPTION 'Sample baseline did not match its private grading key';
    END IF;
    result:=public.edupulse_practice_action(jsonb_build_object('operation','submit','set',recorded,'submission',gen_random_uuid(),'responses',basis.keys));
    IF (result->>'score')::int<>3 OR result->'feedback'->0->'citation'->>'publication' IS DISTINCT FROM basis.material_id THEN
      RAISE EXCEPTION 'Sample improvement or source citation did not match its private grading key';
    END IF;
    -- Use distinct timestamps so the displayed baseline and later score order are stable.
    UPDATE public.edupulse_practice_attempts SET submitted_at=clock_timestamp() WHERE id=(result->>'id')::uuid;
    UPDATE public.edupulse_practice_sets SET seeded_from_assessment=basis.assessment_id WHERE id=recorded;
    INSERT INTO practice_seed_counts VALUES ('seeded');
  END LOOP;
END $seed$;
SELECT status,count(*)::int AS total FROM practice_seed_counts GROUP BY status ORDER BY status;
__FINISH__;
