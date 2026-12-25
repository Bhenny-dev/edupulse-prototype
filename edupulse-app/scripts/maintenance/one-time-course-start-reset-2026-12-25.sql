-- Owner-authorized, one-time production reset for the first Excel course-load upload.
-- This is an operational script, not a migration and not a startup/CI cleanup.
-- It will stop on any changed row, digest, or existing recovery snapshot.
DO $course_start_reset$
DECLARE
  v_rehearsal boolean := false;
  v_expected jsonb := '{
    "edupulse_private.assessment_keys":{"count":379,"digest":"ca79579a9e9db648888143140261eb55"},
    "edupulse_private.class_announcements":{"count":55,"digest":"55ba917895cfa15d33f1184e7a7f6ca1"},
    "edupulse_private.class_codes":{"count":542,"digest":"07ca479ac228f5cd83f3f3bcc968c6be"},
    "edupulse_private.class_joins":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.course_load_import_receipts":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.local_syllabus_files":{"count":14,"digest":"8ec9298e823af6d5c0dbcfb09b38d6bf"},
    "edupulse_private.local_syllabus_links":{"count":14,"digest":"87e81f4d56a34418ba2030367146220a"},
    "edupulse_private.pipeline_activity_grants":{"count":7,"digest":"31d0e14d308e01e0bd7b8133555b1861"},
    "edupulse_private.practice_keys":{"count":8366,"digest":"938c10d035e26dddb971e20b03c010cf"},
    "edupulse_private.roster_projection_context":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.teaching_handover_bundles":{"count":6,"digest":"19de9ccdbe1a497b30386f22cc36e0f7"},
    "edupulse_private.teaching_handover_copies":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.teaching_handover_files":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.teaching_handover_writes":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "edupulse_private.teaching_load_continuity":{"count":32,"digest":"a016cb9d906f7e10bdf8edc6e6beb30a"},
    "edupulse_private.topic_comments":{"count":10752,"digest":"6723a003f93d1d9bfd510ce646075924"},
    "edupulse_private.topic_submissions":{"count":3584,"digest":"d3e6ee123a1afaac2f3f36e6a395ac20"},
    "public.edupulse_ai_chunks":{"count":33,"digest":"7a7b709336a8a7dd774d611efad84832"},
    "public.edupulse_ai_documents":{"count":4,"digest":"953bdcfebde52404d7dd8d300bca3424"},
    "public.edupulse_assessment_sessions":{"count":8816,"digest":"c30112e8c54938a771f8e87960d1450c"},
    "public.edupulse_attempts":{"count":8815,"digest":"f6901c431badb2cac3d4a05a6df29078"},
    "public.edupulse_courses":{"count":91,"digest":"b355435ce932fb876412309e76785fb8"},
    "public.edupulse_delivery_schedules":{"count":115,"digest":"0ce2fb5c8e67406b245d54c9a941dde5"},
    "public.edupulse_enrollments":{"count":2988,"digest":"d3fd229638e5ec00ce05a9d408e2f9f0"},
    "public.edupulse_institutional_records":{"count":2600,"digest":"44b09506d6a7779c225f92a1a684464d"},
    "public.edupulse_material_access":{"count":7262,"digest":"7de667e6007efff757ee6f90b18d1e73"},
    "public.edupulse_material_progress":{"count":7262,"digest":"e35303a7e002d68210070469bfd8c8b0"},
    "public.edupulse_notices":{"count":68805,"digest":"5c116c6b143774414699343bd95e446a"},
    "public.edupulse_practice_attempts":{"count":5980,"digest":"a87740d22a6a0d2356db5a495397cacb"},
    "public.edupulse_practice_sets":{"count":8366,"digest":"d4c38d334a6cb675d4d3a3f5eb8fdd27"},
    "public.edupulse_publications":{"count":546,"digest":"eb1c36d98bf6c72a51ca12f45c35a305"},
    "public.edupulse_source_archives":{"count":4,"digest":"95da3c76647cb48a791b4ea98e4fdc6b"},
    "public.edupulse_syllabus_shares":{"count":8,"digest":"88cf2e624905288b1614daa9b87fb724"},
    "public.edupulse_workspaces":{"count":10,"digest":"108e34ba4c1be154ce71de46b9cc5514"}
  }'::jsonb;
  v_preserved jsonb := '{
    "auth.users":{"count":2305,"digest":"fad9294f8bffb0cdbdc4f2252679e192"},
    "edupulse_private.population_batches":{"count":237,"digest":"dc0cbd7e89b2792dc2c7397694391f64"},
    "edupulse_private.request_leases":{"count":13,"digest":"80c66dba54415cde7858a5ef90a41f07"},
    "public.edupulse_academic_events":{"count":12151,"digest":"1b3fc6ba38473f1e3ce6bb0a11436330"},
    "public.edupulse_agent_memory":{"count":52,"digest":"bf5460e0094915807baa0db4bf918603"},
    "public.edupulse_agent_runs":{"count":118,"digest":"7d012aab2b660eb8f972a221c4734ba9"},
    "public.edupulse_audit_events":{"count":5308,"digest":"e2218f71ce22447780c8a5d8fe593127"},
    "public.edupulse_provider_connections":{"count":5,"digest":"676e7e3f805f4e33114a2f5d497f2d1f"},
    "public.edupulse_pulse_memories":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "public.edupulse_pulse_messages":{"count":510,"digest":"cc71cdffd20f84c2650e385d9365598c"},
    "public.edupulse_pulse_preferences":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "public.edupulse_pulse_threads":{"count":91,"digest":"34b9f77be7ed88c22290a02d545ee040"},
    "public.edupulse_staff_profiles":{"count":0,"digest":"d41d8cd98f00b204e9800998ecf8427e"},
    "public.edupulse_students":{"count":2286,"digest":"a27db29970d2495daca080713e22f6f3"},
    "public.edupulse_support_events":{"count":405,"digest":"47a2a46cbea7667520b7684a3d558fd1"}
  }'::jsonb;
  v_entry record;
  v_schema text;
  v_table text;
  v_count bigint;
  v_digest text;
  v_expected_backup bigint;
  v_actual_backup bigint;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  IF to_regclass('edupulse_private.course_start_reset_backup_20261225') IS NOT NULL THEN
    RAISE EXCEPTION 'The one-time recovery snapshot already exists; refusing to repeat this reset.';
  END IF;

  -- Lock the exact academic snapshot before checking it or writing the recovery copy.
  FOR v_entry IN SELECT key FROM jsonb_each(v_expected) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format('LOCK TABLE %I.%I IN ACCESS EXCLUSIVE MODE', v_schema, v_table);
  END LOOP;

  FOR v_entry IN SELECT key, value FROM jsonb_each(v_expected) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format(
      $query$SELECT count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' ORDER BY md5(to_jsonb(t)::text)), '')) FROM %I.%I AS t$query$,
      v_schema, v_table
    ) INTO v_count, v_digest;
    IF v_count <> (v_entry.value->>'count')::bigint OR v_digest <> v_entry.value->>'digest' THEN
      RAISE EXCEPTION 'Production snapshot changed in %.%. No academic data was reset.', v_schema, v_table;
    END IF;
  END LOOP;

  FOR v_entry IN SELECT key FROM jsonb_each(v_preserved) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format('LOCK TABLE %I.%I IN SHARE MODE', v_schema, v_table);
  END LOOP;

  FOR v_entry IN SELECT key, value FROM jsonb_each(v_preserved) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format(
      $query$SELECT count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' ORDER BY md5(to_jsonb(t)::text)), '')) FROM %I.%I AS t$query$,
      v_schema, v_table
    ) INTO v_count, v_digest;
    IF v_count <> (v_entry.value->>'count')::bigint OR v_digest <> v_entry.value->>'digest' THEN
      RAISE EXCEPTION 'A protected account, provider, chat or audit table changed in %.%. No academic data was reset.', v_schema, v_table;
    END IF;
  END LOOP;

  EXECUTE 'CREATE TABLE edupulse_private.course_start_reset_backup_20261225 (table_name text NOT NULL, row_data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())';
  FOR v_entry IN SELECT key FROM jsonb_each(v_expected) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format(
      'INSERT INTO edupulse_private.course_start_reset_backup_20261225 (table_name, row_data) SELECT %L, to_jsonb(t) FROM %I.%I AS t',
      v_entry.key, v_schema, v_table
    );
  END LOOP;

  SELECT sum((value->>'count')::bigint) INTO v_expected_backup FROM jsonb_each(v_expected);
  SELECT count(*) INTO v_actual_backup FROM edupulse_private.course_start_reset_backup_20261225;
  IF v_actual_backup <> v_expected_backup THEN
    RAISE EXCEPTION 'Private recovery snapshot is incomplete. No academic data was reset.';
  END IF;

  EXECUTE $truncate$
    TRUNCATE TABLE
      public.edupulse_assessment_sessions,
      public.edupulse_attempts,
      public.edupulse_material_access,
      public.edupulse_material_progress,
      public.edupulse_notices,
      public.edupulse_practice_attempts,
      public.edupulse_practice_sets,
      public.edupulse_syllabus_shares,
      public.edupulse_publications,
      public.edupulse_delivery_schedules,
      public.edupulse_enrollments,
      public.edupulse_courses,
      public.edupulse_workspaces,
      public.edupulse_institutional_records,
      public.edupulse_source_archives,
      public.edupulse_ai_chunks,
      public.edupulse_ai_documents,
      edupulse_private.assessment_keys,
      edupulse_private.practice_keys,
      edupulse_private.class_announcements,
      edupulse_private.class_codes,
      edupulse_private.class_joins,
      edupulse_private.course_load_import_receipts,
      edupulse_private.local_syllabus_links,
      edupulse_private.local_syllabus_files,
      edupulse_private.pipeline_activity_grants,
      edupulse_private.roster_projection_context,
      edupulse_private.teaching_handover_copies,
      edupulse_private.teaching_handover_files,
      edupulse_private.teaching_handover_writes,
      edupulse_private.teaching_load_continuity,
      edupulse_private.teaching_handover_bundles,
      edupulse_private.topic_comments,
      edupulse_private.topic_submissions
  $truncate$;

  FOR v_entry IN SELECT key FROM jsonb_each(v_expected) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format('SELECT count(*) FROM %I.%I', v_schema, v_table) INTO v_count;
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'Reset verification failed for %.%. Transaction rolled back.', v_schema, v_table;
    END IF;
  END LOOP;

  FOR v_entry IN SELECT key, value FROM jsonb_each(v_preserved) ORDER BY key LOOP
    v_schema := split_part(v_entry.key, '.', 1);
    v_table := split_part(v_entry.key, '.', 2);
    EXECUTE format(
      $query$SELECT count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' ORDER BY md5(to_jsonb(t)::text)), '')) FROM %I.%I AS t$query$,
      v_schema, v_table
    ) INTO v_count, v_digest;
    IF v_count <> (v_entry.value->>'count')::bigint OR v_digest <> v_entry.value->>'digest' THEN
      RAISE EXCEPTION 'Protected account, provider, chat or audit data changed in %.%. Transaction rolled back.', v_schema, v_table;
    END IF;
  END LOOP;

  EXECUTE 'ALTER TABLE edupulse_private.course_start_reset_backup_20261225 ENABLE ROW LEVEL SECURITY';
  EXECUTE 'REVOKE ALL ON TABLE edupulse_private.course_start_reset_backup_20261225 FROM PUBLIC, anon, authenticated, service_role';
  IF v_rehearsal THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'RESET_REHEARSAL_ROLLBACK';
  END IF;
END
$course_start_reset$;
