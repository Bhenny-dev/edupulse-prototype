CREATE TABLE edupulse_private.local_syllabus_files (
 sha256 text PRIMARY KEY CHECK (sha256 ~ '^[0-9a-f]{64}$'),
 name text NOT NULL CHECK (length(name) BETWEEN 1 AND 255 AND lower(name) LIKE '%.pdf'),
 bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 5 AND 750000 AND substring(bytes FROM 1 FOR 5)=convert_to('%PDF-', 'UTF8')),
 academic_year text NOT NULL CHECK (academic_year ~ '^[0-9]{4}-[0-9]{4}$'),
 CHECK (encode(sha256(bytes), 'hex') = sha256)
);
CREATE TABLE edupulse_private.local_syllabus_links (
 owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 syllabus_id text CHECK (length(syllabus_id) BETWEEN 1 AND 120),
 sha256 text NOT NULL REFERENCES edupulse_private.local_syllabus_files(sha256),
 PRIMARY KEY (owner_id, syllabus_id)
);
ALTER TABLE edupulse_private.local_syllabus_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE edupulse_private.local_syllabus_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON edupulse_private.local_syllabus_files, edupulse_private.local_syllabus_links FROM PUBLIC, anon, authenticated;

CREATE FUNCTION edupulse_private.open_local_syllabus(syllabus text, checksum text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('name',f.name,'sha256',f.sha256,'base64',encode(f.bytes,'base64'))
 FROM edupulse_private.local_syllabus_links l
 JOIN edupulse_private.local_syllabus_files f ON f.sha256=l.sha256
 JOIN public.edupulse_workspaces w ON w.owner_id=l.owner_id
 WHERE edupulse_private.academic_role() IN ('instructor','admin') AND l.owner_id=(SELECT auth.uid()) AND l.syllabus_id=syllabus AND l.sha256=checksum
 AND EXISTS (
   SELECT 1 FROM jsonb_array_elements(w.data->'syllabi') s
   WHERE s->>'id'=syllabus AND s->>'suspended' IS DISTINCT FROM 'true'
     AND s->>'status' IN ('active','approved_uploaded','archived')
     AND s#>>'{localSyllabusReference,sha256}'=checksum
 );
$$;
REVOKE ALL ON FUNCTION edupulse_private.open_local_syllabus(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION edupulse_private.open_local_syllabus(text,text) TO authenticated;

CREATE FUNCTION public.edupulse_open_local_syllabus(syllabus text, checksum text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT edupulse_private.open_local_syllabus(syllabus,checksum);
$$;
REVOKE ALL ON FUNCTION public.edupulse_open_local_syllabus(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edupulse_open_local_syllabus(text,text) TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.read.page','workspace.read'$anchor$;
 branch text:=$anchor$WHEN 'workspace.read' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN
  RAISE EXCEPTION 'Expected Admin workspace support operations';
 END IF;
 definition:=replace(definition,operations,operations || $operations$,'workspace.original_syllabus'$operations$);
 EXECUTE replace(definition,branch,$branch$WHEN 'workspace.original_syllabus' THEN
  IF subject_role <> 'instructor' THEN RAISE EXCEPTION 'Instructor account required' USING ERRCODE='42501'; END IF;
  result:=edupulse_private.open_local_syllabus(input->>'syllabus',input->>'checksum');
 $branch$ || branch);
END $migration$;
