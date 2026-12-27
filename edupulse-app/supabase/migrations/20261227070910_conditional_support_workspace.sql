-- Keep the authorized support read in one call. Skip fetching the JSONB document
-- when the selected person's stored revision matches the client's confirmed copy.
DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure);
 anchor text:=$read$SELECT to_jsonb(w)-'owner_id' INTO result FROM public.edupulse_workspaces w WHERE owner_id=subject;$read$;
 replacement text:=$read$
  SELECT CASE WHEN w.revision::text=input->>'known'
   THEN jsonb_build_object('revision',w.revision,'updated_at',w.updated_at,'data',null,'unchanged',true)
   ELSE jsonb_build_object('revision',w.revision,'updated_at',w.updated_at,'data',w.data)
  END INTO result FROM public.edupulse_workspaces w WHERE owner_id=subject;
 $read$;
BEGIN
 IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Expected support workspace read not found'; END IF;
 EXECUTE replace(definition,anchor,replacement);
END;
$migration$;
