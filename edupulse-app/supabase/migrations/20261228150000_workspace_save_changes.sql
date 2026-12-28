-- Every workspace save rebuilt all of the owner's courses, publications and enrollments and recomputed imported
-- enrollments for every instructor. A save is now classified once from the two documents:
--   drafts  only unpublished content differs, so no projected row can change and no system-wide lock is needed;
--   rosters everything enrollment depends on is unchanged, so enrollments stay as they are.
-- Any other save, and the explicit sync that writes the same document again, keeps the complete projection.
CREATE TABLE edupulse_private.workspace_save_scope (
  transaction_id bigint NOT NULL,
  owner_id uuid NOT NULL,
  drafts boolean NOT NULL,
  rosters boolean NOT NULL,
  PRIMARY KEY (transaction_id, owner_id)
);
ALTER TABLE edupulse_private.workspace_save_scope ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON edupulse_private.workspace_save_scope FROM PUBLIC, anon, authenticated;

-- The parts of the syllabus list that decide enrollment: identity, term, state, and the order used to choose
-- between two syllabi of one course. Outlines, references and files are left out.
CREATE FUNCTION edupulse_private.roster_syllabi(document jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_array(s->'id',s->'courseCode',s->'courseInfo'->'academicYear',s->'courseInfo'->'periodOffered',
      s->'sample',s->'status',s->'suspended',s ? 'handedOverFrom',recency) ORDER BY position),'[]')
  FROM (SELECT value s, ordinality position, row_number() OVER (ORDER BY coalesce(value->>'lastUpdated','') DESC, value->>'id') recency
    FROM jsonb_array_elements(coalesce(document->'syllabi','[]')) WITH ORDINALITY) listed
$$;

CREATE FUNCTION edupulse_private.workspace_change(owner uuid, before jsonb, after jsonb, OUT drafts boolean, OUT rosters boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE old_content jsonb:=coalesce(before->'content','{}'); new_content jsonb:=coalesce(after->'content','{}');
BEGIN
  drafts:=false; rosters:=false;
  -- Writing the same document again is the explicit request to rebuild everything.
  IF before IS NULL OR before IS NOT DISTINCT FROM after THEN RETURN; END IF;
  rosters:=before->'registrations' IS NOT DISTINCT FROM after->'registrations'
    AND before->'enrollmentOverrides' IS NOT DISTINCT FROM after->'enrollmentOverrides'
    AND edupulse_private.roster_syllabi(before)=edupulse_private.roster_syllabi(after);
  IF NOT rosters OR before->'syllabi' IS DISTINCT FROM after->'syllabi' THEN RETURN; END IF;
  -- Published items must be identical in both documents and already projected as published.
  drafts:=NOT EXISTS (SELECT 1 FROM jsonb_each(new_content) n WHERE n.value->>'status'='published' AND n.value IS DISTINCT FROM old_content->n.key)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(old_content) o WHERE o.value->>'status'='published' AND NOT new_content ? o.key)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(old_content) o WHERE o.value->>'status'='published' AND new_content->o.key->>'status' IS DISTINCT FROM 'published')
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(new_content) n
      JOIN public.edupulse_courses c ON c.instructor_id=owner AND c.syllabus_id=n.value->>'syllabusId' AND c.active
      LEFT JOIN public.edupulse_publications p ON p.id=md5(owner::text||':'||n.key)
      WHERE n.value->>'status'='published' AND NOT coalesce(p.active,false) AND NOT edupulse_private.completed_term(c.academic_year,c.semester));
END $$;

CREATE FUNCTION edupulse_private.save_changes_only(owner uuid, part text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce((SELECT CASE part WHEN 'drafts' THEN drafts ELSE rosters END FROM edupulse_private.workspace_save_scope
    WHERE transaction_id=txid_current() AND owner_id=owner),false)
$$;

CREATE FUNCTION edupulse_private.record_save_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE change record;
BEGIN
  IF TG_WHEN='AFTER' THEN
    DELETE FROM edupulse_private.workspace_save_scope WHERE transaction_id=txid_current() AND owner_id=NEW.owner_id;
    RETURN NULL;
  END IF;
  DELETE FROM edupulse_private.workspace_save_scope WHERE transaction_id=txid_current() AND owner_id=NEW.owner_id;
  -- Only an account saving its own workspace is classified. Handover and Dean writes keep the complete path.
  IF auth.uid() IS DISTINCT FROM NEW.owner_id OR coalesce(edupulse_private.academic_role(),'') NOT IN ('instructor','admin')
    OR edupulse_private.handover_workspace_write(NEW.owner_id) THEN RETURN NEW; END IF;
  change:=edupulse_private.workspace_change(NEW.owner_id,OLD.data,NEW.data);
  IF change.drafts OR change.rosters THEN
    INSERT INTO edupulse_private.workspace_save_scope VALUES(txid_current(),NEW.owner_id,change.drafts,change.rosters);
  END IF;
  RETURN NEW;
END $$;
-- PostgreSQL runs triggers by name: "a0" comes before every existing check and "zzzz" after the last projection.
CREATE TRIGGER a0_workspace_save_scope BEFORE UPDATE ON public.edupulse_workspaces FOR EACH ROW EXECUTE FUNCTION edupulse_private.record_save_scope();
CREATE TRIGGER zzzz_workspace_save_scope AFTER UPDATE ON public.edupulse_workspaces FOR EACH ROW EXECUTE FUNCTION edupulse_private.record_save_scope();

-- Imported enrollments: an instructor's own save refreshes that instructor only. Imports still refresh everyone.
DO $$
DECLARE definition text; anchor text; part text[];
BEGIN
  definition:=replace(pg_get_functiondef('edupulse_private.refresh_imported_enrollments()'::regprocedure),E'\r','');
  FOREACH part SLICE 1 IN ARRAY ARRAY[
    ['refresh_imported_enrollments()','refresh_imported_enrollments(owner uuid DEFAULT NULL)'],
    ['DELETE FROM public.edupulse_enrollments WHERE source=''institutional'' AND','DELETE FROM public.edupulse_enrollments WHERE source=''institutional'' AND (owner IS NULL OR instructor_id=owner) AND'],
    ['FROM public.edupulse_enrollments e WHERE NOT edupulse_private.completed_course(e.course_id)','FROM public.edupulse_enrollments e WHERE (owner IS NULL OR e.instructor_id=owner) AND NOT edupulse_private.completed_course(e.course_id)'],
    ['WHERE NOT edupulse_private.completed_course(c.id) AND lower(coalesce(r.data->>''Status'',''active''))','WHERE (owner IS NULL OR c.instructor_id=owner) AND NOT edupulse_private.completed_course(c.id) AND lower(coalesce(r.data->>''Status'',''active''))'],
    ['WHERE i.kind=''irregular'' AND','WHERE i.kind=''irregular'' AND (owner IS NULL OR c.instructor_id=owner) AND'],
    [E'  FROM public.edupulse_courses c\n )',E'  FROM public.edupulse_courses c WHERE owner IS NULL OR c.instructor_id=owner\n )']
  ] LOOP
    IF array_length(string_to_array(definition,part[1]),1)<>2 THEN RAISE EXCEPTION 'Unexpected refresh_imported_enrollments near: %',part[1]; END IF;
    definition:=replace(definition,part[1],part[2]);
  END LOOP;
  DROP FUNCTION edupulse_private.refresh_imported_enrollments();
  EXECUTE definition;
END $$;

DO $$
DECLARE edit text[]; name text; definition text;
BEGIN
  FOREACH edit SLICE 1 IN ARRAY ARRAY[
    -- Draft-only saves leave before the system-wide lock and before any projected table.
    ['guard_roster_removal',' PERFORM pg_advisory_xact_lock(hashtext(''edupulse-institutional-import''));',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN RETURN NEW; END IF;\n PERFORM pg_advisory_xact_lock(hashtext(''edupulse-institutional-import''));\n IF edupulse_private.save_changes_only(NEW.owner_id,''rosters'') THEN RETURN NEW; END IF;'],
    ['require_block_delivery_schedule','cached_new_content:=NEW.data->''content'';',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN RETURN NEW; END IF;\ncached_new_content:=NEW.data->''content'';'],
    ['publication_notices','cached_new_content:=NEW.data->''content'';',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN RETURN NEW; END IF;\ncached_new_content:=NEW.data->''content'';'],
    ['apply_roster_overrides',' FOR decision IN SELECT value FROM',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''rosters'') THEN RETURN NEW; END IF;\n FOR decision IN SELECT value FROM'],
    ['project_block_delivery_mode',' FOR item IN SELECT * FROM jsonb_each',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN RETURN NEW; END IF;\n FOR item IN SELECT * FROM jsonb_each'],
    ['project_block_delivery_mode','WHERE instructor_id=NEW.owner_id AND workspace_item_id=item.key;',
     'WHERE instructor_id=NEW.owner_id AND workspace_item_id=item.key AND delivery_mode IS DISTINCT FROM CASE WHEN item.value->>''deliveryMode''=''block_schedule'' THEN ''block_schedule'' ELSE ''legacy'' END;'],
    -- Projection: enrollments stay when nothing they depend on changed; publications are written only when they differ.
    ['project_workspace','DECLARE cached_new_content jsonb;','DECLARE keep_rosters boolean; kept_items text[]; cached_new_content jsonb;'],
    ['project_workspace','cached_new_content:=NEW.data->''content'';',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN RETURN NEW; END IF;\nkeep_rosters:=edupulse_private.save_changes_only(NEW.owner_id,''rosters'');\ncached_new_content:=NEW.data->''content'';'],
    ['project_workspace',E' UPDATE public.edupulse_publications SET active=false WHERE instructor_id=NEW.owner_id AND NOT edupulse_private.completed_course(course_id);\n DELETE FROM public.edupulse_enrollments WHERE instructor_id=NEW.owner_id AND NOT edupulse_private.completed_course(course_id);',
     E' IF NOT keep_rosters THEN DELETE FROM public.edupulse_enrollments WHERE instructor_id=NEW.owner_id AND NOT edupulse_private.completed_course(course_id); END IF;'],
    ['project_workspace','FOR r IN SELECT value FROM jsonb_array_elements(coalesce(cached_new_registrations,''[]'')) WHERE value','FOR r IN SELECT value FROM jsonb_array_elements(coalesce(cached_new_registrations,''[]'')) WHERE NOT keep_rosters AND value'],
    ['project_workspace',' FOR item IN SELECT key,value FROM jsonb_each(cached_new_content) WHERE',
     E' SELECT coalesce(array_agg(k.key),''{}'') INTO kept_items FROM jsonb_each(cached_new_content) k JOIN public.edupulse_courses c ON c.instructor_id=NEW.owner_id AND c.syllabus_id=k.value->>''syllabusId'' AND c.active WHERE k.value->>''status''=''published'';\n UPDATE public.edupulse_publications SET active=false WHERE instructor_id=NEW.owner_id AND active AND workspace_item_id<>ALL(kept_items) AND NOT edupulse_private.completed_course(course_id);\n FOR item IN SELECT key,value FROM jsonb_each(cached_new_content) WHERE'],
    ['project_workspace','source_version=excluded.source_version,active=true,updated_at=now();',
     E'source_version=excluded.source_version,active=true,updated_at=now()\n    WHERE (edupulse_publications.course_id,edupulse_publications.week,edupulse_publications.type,edupulse_publications.title,edupulse_publications.content,edupulse_publications.source_version,edupulse_publications.active) IS DISTINCT FROM (excluded.course_id,excluded.week,excluded.type,excluded.title,excluded.content,excluded.source_version,true);'],
    ['project_workspace','DO UPDATE SET source_version=excluded.source_version,answers=excluded.answers;','DO UPDATE SET source_version=excluded.source_version,answers=excluded.answers WHERE (assessment_keys.source_version,assessment_keys.answers) IS DISTINCT FROM (excluded.source_version,excluded.answers);'],
    -- A draft-only save can still change how many drafts and checked items a course shows.
    ['restore_metadata',' FOR s IN SELECT value FROM jsonb_array_elements(cached_new_syllabi) WHERE',
     E' IF edupulse_private.save_changes_only(NEW.owner_id,''drafts'') THEN\n  UPDATE public.edupulse_courses c SET delivery=counted.delivery FROM (SELECT c2.id,(SELECT coalesce(jsonb_object_agg(state,n),''{}'') FROM (SELECT value->>''status'' state,count(*) n FROM jsonb_each(cached_new_content) WHERE value->>''syllabusId''=c2.syllabus_id AND value->>''status'' IS NOT NULL GROUP BY value->>''status'') counts) delivery\n    FROM public.edupulse_courses c2 JOIN jsonb_array_elements(cached_new_syllabi) s2 ON s2->>''id''=c2.syllabus_id AND coalesce(s2->>''sample'',''false'')<>''true'' WHERE c2.instructor_id=NEW.owner_id AND NOT edupulse_private.completed_term(c2.academic_year,c2.semester)) counted\n   WHERE c.id=counted.id AND c.delivery IS DISTINCT FROM counted.delivery;\n  INSERT INTO public.edupulse_academic_events(actor_id,kind,title,detail) VALUES(NEW.owner_id,''workspace'',''Academic workspace updated'',''Revision ''||NEW.revision);\n  RETURN NEW;\n END IF;\n FOR s IN SELECT value FROM jsonb_array_elements(cached_new_syllabi) WHERE'],
    ['restore_metadata','due_at=nullif(item.value->>''dueAt'','''')::timestamptz WHERE id=p.id;',
     'due_at=nullif(item.value->>''dueAt'','''')::timestamptz WHERE id=p.id AND (release_at,due_at) IS DISTINCT FROM (nullif(item.value->>''releaseAt'','''')::timestamptz,nullif(item.value->>''dueAt'','''')::timestamptz);'],
    ['restore_metadata',' PERFORM edupulse_private.refresh_imported_enrollments();',
     E' IF NOT edupulse_private.save_changes_only(NEW.owner_id,''rosters'') THEN PERFORM edupulse_private.refresh_imported_enrollments(NEW.owner_id); END IF;'],
    ['refresh_registration_students','  IF TG_OP=''UPDATE'' AND',E'  IF edupulse_private.save_changes_only(NEW.owner_id,''rosters'') THEN RETURN NULL; END IF;\n  IF TG_OP=''UPDATE'' AND']
  ] LOOP
    definition:=replace(pg_get_functiondef(('edupulse_private.'||edit[1]||'()')::regprocedure),E'\r','');
    IF array_length(string_to_array(definition,edit[2]),1)<>2 THEN RAISE EXCEPTION 'Unexpected % near: %',edit[1],edit[2]; END IF;
    EXECUTE replace(definition,edit[2],edit[3]);
  END LOOP;
END $$;

-- The lock is taken before the row changes, as every other roster writer does, unless only drafts differ.
DO $$
DECLARE definition text:=replace(pg_get_functiondef('public.edupulse_save_workspace(bigint,jsonb)'::regprocedure),E'\r','');
  anchor text:='BEGIN PERFORM pg_advisory_xact_lock(hashtext(''edupulse-institutional-import''));';
  checked text:='  IF expected_revision = 0 THEN';
BEGIN
  IF array_length(string_to_array(definition,anchor),1)<>2 OR array_length(string_to_array(definition,checked),1)<>2 THEN RAISE EXCEPTION 'Unexpected edupulse_save_workspace'; END IF;
  definition:=replace(definition,anchor,'BEGIN');
  EXECUTE replace(definition,checked,E'  IF NOT edupulse_private.own_draft_change(expected_revision,snapshot) THEN PERFORM pg_advisory_xact_lock(hashtext(''edupulse-institutional-import'')); END IF;\n'||checked);
END $$;
CREATE FUNCTION edupulse_private.own_draft_change(expected_revision bigint, snapshot jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce((SELECT (edupulse_private.workspace_change(w.owner_id,w.data,snapshot)).drafts FROM public.edupulse_workspaces w
    WHERE w.owner_id=auth.uid() AND w.revision=expected_revision),false)
$$;
REVOKE ALL ON FUNCTION edupulse_private.roster_syllabi(jsonb), edupulse_private.workspace_change(uuid,jsonb,jsonb), edupulse_private.save_changes_only(uuid,text),
  edupulse_private.record_save_scope(), edupulse_private.own_draft_change(bigint,jsonb), edupulse_private.refresh_imported_enrollments(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION edupulse_private.own_draft_change(bigint,jsonb) TO authenticated;

-- Autosave sends only what changed and needs only the new revision back. The document is merged at the revision the
-- browser holds, then saved through edupulse_save_workspace with every existing check.
CREATE FUNCTION public.edupulse_patch_workspace(expected_revision bigint, patch jsonb)
RETURNS TABLE(revision bigint, updated_at timestamptz, records_changed boolean)
LANGUAGE plpgsql SET search_path TO '' SET statement_timeout TO '45s' AS $$
DECLARE document jsonb; drafts_only boolean;
BEGIN
  IF jsonb_typeof(patch) IS DISTINCT FROM 'object' OR EXISTS (SELECT 1 FROM jsonb_object_keys(patch) k WHERE k NOT IN ('set','items','remove'))
    OR jsonb_typeof(coalesce(patch->'set','{}')) <> 'object' OR jsonb_typeof(coalesce(patch->'items','{}')) <> 'object' OR jsonb_typeof(coalesce(patch->'remove','[]')) <> 'array'
    OR EXISTS (SELECT 1 FROM jsonb_object_keys(coalesce(patch->'set','{}')) k WHERE k NOT IN ('syllabi','registrations','intake','acknowledgments','enrollmentOverrides'))
  THEN RAISE EXCEPTION 'Invalid workspace' USING ERRCODE='22023'; END IF;
  SELECT w.data INTO document FROM public.edupulse_workspaces w WHERE w.owner_id=auth.uid() AND w.revision=expected_revision;
  IF document IS NULL THEN RAISE EXCEPTION 'Workspace revision conflict' USING ERRCODE='40001'; END IF;
  document:=document||coalesce(patch->'set','{}')||jsonb_build_object('content',
    (document->'content'||coalesce(patch->'items','{}'))-ARRAY(SELECT jsonb_array_elements_text(coalesce(patch->'remove','[]'))));
  IF octet_length(document::text)>3000000 OR (SELECT count(*) FROM jsonb_object_keys(document->'content'))>1000 THEN RAISE EXCEPTION 'Workspace limit reached' USING ERRCODE='54000'; END IF;
  drafts_only:=edupulse_private.own_draft_change(expected_revision,document);
  RETURN QUERY SELECT s.revision,s.updated_at,NOT drafts_only FROM public.edupulse_save_workspace(expected_revision,document) s;
END $$;
REVOKE ALL ON FUNCTION public.edupulse_patch_workspace(bigint,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edupulse_patch_workspace(bigint,jsonb) TO authenticated;

-- Verified Admin support uses the same patch under the selected account, with the audit entry of a full save.
DO $$
DECLARE definition text:=replace(pg_get_functiondef('public.edupulse_support_action(uuid,text,jsonb)'::regprocedure),E'\r',''); part text[];
BEGIN
  FOREACH part SLICE 1 IN ARRAY ARRAY[
    ['''workspace.save'',''academic.command'',''students.read''','''workspace.save'',''workspace.patch'',''academic.command'',''students.read'''],
    ['''workspace.save'',''academic.command'',''syllabi.command'')','''workspace.save'',''workspace.patch'',''academic.command'',''syllabi.command'')'],
    [E' WHEN ''workspace.save'' THEN\n',E' WHEN ''workspace.patch'' THEN\n  IF subject_role NOT IN (''instructor'',''dean'',''associate_dean'') THEN RAISE EXCEPTION ''Academic account required'' USING ERRCODE=''42501''; END IF;\n  SELECT coalesce(jsonb_agg(to_jsonb(w)),''[]'') INTO result FROM public.edupulse_patch_workspace((input->>''revision'')::bigint,input->''patch'') w;\n WHEN ''workspace.save'' THEN\n']
  ] LOOP
    IF array_length(string_to_array(definition,part[1]),1)<>2 THEN RAISE EXCEPTION 'Unexpected support gateway near: %',part[1]; END IF;
    definition:=replace(definition,part[1],part[2]);
  END LOOP;
  EXECUTE definition;
END $$;
