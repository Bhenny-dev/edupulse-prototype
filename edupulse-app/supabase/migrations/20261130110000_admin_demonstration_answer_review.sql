-- Let the verified Admin review the key only for the labelled demonstration that Admin submitted.
-- The existing student feedback function remains the sole key reader after the audited role switch.
CREATE OR REPLACE FUNCTION edupulse_private.support_student_demonstration(subject uuid,input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
 account jsonb;
 actor uuid:=auth.uid();
 claims text:=current_setting('request.jwt.claims',true);
 old_sub text:=current_setting('request.jwt.claim.sub',true);
 old_email text:=current_setting('request.jwt.claim.email',true);
 old_actor text:=current_setting('edupulse.admin_actor',true);
 result jsonb;
 demo public.edupulse_attempts;
BEGIN
 IF actor IS NULL OR edupulse_private.academic_role() IS DISTINCT FROM 'admin' THEN
  RAISE EXCEPTION 'Verified System Admin required' USING ERRCODE='42501';
 END IF;
 account:=edupulse_private.support_account(subject,'{}');
 IF input->>'operation' NOT IN ('open','start','respond','read-section','reading-progress','feedback') THEN
  RAISE EXCEPTION 'Unsupported demonstration command' USING ERRCODE='42501';
 END IF;

 IF input->>'operation'='feedback' THEN
  IF input->>'adminTest' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Labelled demonstration required' USING ERRCODE='42501'; END IF;
  -- Read only the selected learner's RLS-visible row, then restore Admin claims before authorization/audit writes.
  PERFORM set_config('request.jwt.claims',(account->'claims')::text,true);
  PERFORM set_config('request.jwt.claim.sub',subject::text,true);
  PERFORM set_config('request.jwt.claim.email',account->>'email',true);
  SELECT * INTO demo FROM public.edupulse_attempts WHERE id=(input->>'attempt')::uuid;
  PERFORM set_config('request.jwt.claims',coalesce(claims,''),true);
  PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  PERFORM set_config('request.jwt.claim.email',coalesce(old_email,''),true);
  PERFORM set_config('edupulse.admin_actor',coalesce(old_actor,''),true);
  IF demo.id IS NULL THEN RAISE EXCEPTION 'Demonstration attempt not found' USING ERRCODE='42501'; END IF;
  IF demo.student_id IS DISTINCT FROM subject THEN RAISE EXCEPTION 'Attempt belongs to a different selected student' USING ERRCODE='42501'; END IF;
  IF demo.is_test IS DISTINCT FROM true THEN RAISE EXCEPTION 'Attempt is not a labelled demonstration' USING ERRCODE='42501'; END IF;
  IF demo.admin_actor_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Only the submitting Admin can review this labelled demonstration' USING ERRCODE='42501'; END IF;
  PERFORM edupulse_private.authorize_admin_demonstration(subject,demo.publication_id,demo.source_version);
  INSERT INTO public.edupulse_support_events(actor_id,subject_id,operation) VALUES(actor,subject,'academic.command');
  INSERT INTO public.edupulse_audit_events(actor_id,actor_role,action,outcome,detail)
   VALUES(actor,'admin','view_switch','success','Labelled student demonstration answer review: attempt='||demo.id::text||' subject='||subject::text);
  PERFORM set_config('request.jwt.claims',(account->'claims')::text,true);
  PERFORM set_config('request.jwt.claim.sub',subject::text,true);
  PERFORM set_config('request.jwt.claim.email',account->>'email',true);
  PERFORM set_config('edupulse.admin_actor',actor::text,true);
  result:=public.edupulse_attempt_feedback(demo.id);
  PERFORM set_config('request.jwt.claims',coalesce(claims,''),true);
  PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  PERFORM set_config('request.jwt.claim.email',coalesce(old_email,''),true);
  PERFORM set_config('edupulse.admin_actor',coalesce(old_actor,''),true);
  RETURN result;
 END IF;

 IF account->>'role'<>'student' THEN RAISE EXCEPTION 'Select a current student' USING ERRCODE='42501'; END IF;
 PERFORM edupulse_private.authorize_admin_demonstration(subject,input->>'publication',input->>'version');
 INSERT INTO public.edupulse_support_events(actor_id,subject_id,operation) VALUES(actor,subject,'academic.command');
 INSERT INTO public.edupulse_audit_events(actor_id,actor_role,action,outcome,detail)
  VALUES(actor,'admin','view_switch','success','Labelled student demonstration: '||(input->>'operation')||' subject='||subject::text);
 PERFORM set_config('request.jwt.claims',(account->'claims')::text,true);
 PERFORM set_config('request.jwt.claim.sub',subject::text,true);
 PERFORM set_config('request.jwt.claim.email',account->>'email',true);
 PERFORM set_config('edupulse.admin_actor',actor::text,true);
 CASE input->>'operation'
  WHEN 'open' THEN result:=public.edupulse_academic_action(input->>'publication',input->>'version','[]','open');
  WHEN 'reading-progress' THEN result:=public.edupulse_save_material_scroll(input->>'publication',input->>'version',(input->>'percent')::integer);
  WHEN 'read-section' THEN result:=public.edupulse_read_material_section(input->>'publication',input->>'version',(input->>'section')::integer);
  ELSE result:=public.edupulse_assessment_command((input-'adminTest')||jsonb_build_object('operation',CASE WHEN input->>'operation'='respond' THEN 'submit' ELSE 'start' END));
 END CASE;
 PERFORM set_config('request.jwt.claims',coalesce(claims,''),true);
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 PERFORM set_config('request.jwt.claim.email',coalesce(old_email,''),true);
 PERFORM set_config('edupulse.admin_actor',coalesce(old_actor,''),true);
 RETURN result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('request.jwt.claims',coalesce(claims,''),true);
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 PERFORM set_config('request.jwt.claim.email',coalesce(old_email,''),true);
 PERFORM set_config('edupulse.admin_actor',coalesce(old_actor,''),true);
 RAISE;
END $$;
REVOKE ALL ON FUNCTION edupulse_private.support_student_demonstration(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION edupulse_private.support_student_demonstration(uuid,jsonb) TO authenticated;
