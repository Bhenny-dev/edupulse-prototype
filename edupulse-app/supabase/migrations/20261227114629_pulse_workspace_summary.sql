-- Pulse needs a list of syllabus headings and exact totals, not the document.
CREATE FUNCTION public.edupulse_workspace_summary() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(edupulse_private.academic_role(),'') NOT IN ('admin','dean','associate_dean','instructor') THEN
  RAISE EXCEPTION 'Academic workspace required' USING ERRCODE='42501';
 END IF;
 SELECT jsonb_build_object(
  'revision',w.revision,
  'syllabusCount',jsonb_array_length(l.syllabi),
  'itemCount',(SELECT count(*) FROM jsonb_object_keys(l.content)),
  'syllabi',(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'courseCode', coalesce(s.item->>'courseCode',''),
    'courseTitle', coalesce(s.item->>'courseTitle',''),
    'status', coalesce(s.item->>'status','unknown'),
    'weeks', CASE WHEN jsonb_typeof(s.item->'courseOutline')='array' THEN jsonb_array_length(s.item->'courseOutline') ELSE 0 END
  ) ORDER BY s.position),'[]') FROM (
    SELECT item,position FROM jsonb_array_elements(l.syllabi) WITH ORDINALITY s(item,position) ORDER BY position LIMIT 12
  ) s)
 ) INTO result
 FROM public.edupulse_workspaces w
 CROSS JOIN LATERAL (SELECT
   CASE WHEN jsonb_typeof(w.data->'syllabi')='array' THEN w.data->'syllabi' ELSE '[]'::jsonb END AS syllabi,
   CASE WHEN jsonb_typeof(w.data->'content')='object' THEN w.data->'content' ELSE '{}'::jsonb END AS content
 ) l WHERE w.owner_id=auth.uid();
 RETURN coalesce(result,'{"revision":0,"syllabusCount":0,"itemCount":0,"syllabi":[]}'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.edupulse_workspace_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_workspace_summary() TO authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 operations text:=$anchor$'academic.management.home','workspace.read'$anchor$;
 branch text:=$anchor$WHEN 'workspace.read' THEN$anchor$;
BEGIN
 IF strpos(definition,operations)=0 OR strpos(definition,branch)=0 THEN
  RAISE EXCEPTION 'Expected verified support workspace dispatch not found';
 END IF;
 definition:=replace(definition,operations,$ops$'academic.management.home','workspace.summary','workspace.read'$ops$);
 EXECUTE replace(definition,branch,$read$WHEN 'workspace.summary' THEN
  result:=public.edupulse_workspace_summary();
 WHEN 'workspace.read' THEN$read$);
END;
$migration$;
