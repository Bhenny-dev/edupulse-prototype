-- One account can keep several keys of one provider, each with its own name and
-- history. One key is in use per account, as before. Encryption, ownership,
-- row-level security, table grants and the provider list are unchanged, and the
-- existing functions keep their names and arguments. Safe to run twice.
ALTER TABLE public.edupulse_provider_connections
 ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid(),
 ADD COLUMN IF NOT EXISTS label text,
 ADD COLUMN IF NOT EXISTS account_name text,
 ADD COLUMN IF NOT EXISTS method text,
 ADD COLUMN IF NOT EXISTS connected_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_success_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_error jsonb;
-- Set after the column exists, so keys saved before this change keep an empty date.
ALTER TABLE public.edupulse_provider_connections ALTER COLUMN connected_at SET DEFAULT now();

ALTER TABLE public.edupulse_provider_connections
 DROP CONSTRAINT IF EXISTS edupulse_provider_connections_pkey,
 ADD CONSTRAINT edupulse_provider_connections_pkey PRIMARY KEY (id),
 -- The record holds the provider's model list, which outgrew 6,000 characters.
 DROP CONSTRAINT IF EXISTS edupulse_provider_connections_ciphertext_check,
 ADD CONSTRAINT edupulse_provider_connections_ciphertext_check CHECK (length(ciphertext) BETWEEN 40 AND 500000),
 DROP CONSTRAINT IF EXISTS edupulse_provider_connections_details_check,
 ADD CONSTRAINT edupulse_provider_connections_details_check CHECK (
  length(label) BETWEEN 1 AND 60 AND length(account_name) <= 120
  AND method IN ('key','sign-in') AND length(last_error::text) <= 800);
CREATE UNIQUE INDEX IF NOT EXISTS edupulse_provider_key
 ON public.edupulse_provider_connections(owner_id,provider,connection_id);
-- A row without a key marks a provider the account disconnected, so an old cookie
-- cannot bring its key back.
CREATE UNIQUE INDEX IF NOT EXISTS edupulse_provider_marker
 ON public.edupulse_provider_connections(owner_id,provider) WHERE ciphertext IS NULL;

CREATE OR REPLACE FUNCTION public.edupulse_save_provider(provider_name text,protected_value text,saved_id text,activate boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 -- Serialize selection changes for this account without widening RLS.
 PERFORM pg_advisory_xact_lock(hashtext('edupulse-provider:'||auth.uid()::text));
 IF NOT activate THEN
  UPDATE public.edupulse_provider_connections SET ciphertext=protected_value,updated_at=now()
  WHERE owner_id=auth.uid() AND provider=provider_name AND connection_id=saved_id AND ciphertext IS NOT NULL;
  RETURN;
 END IF;
 IF (SELECT count(*) FROM public.edupulse_provider_connections
     WHERE owner_id=auth.uid() AND provider=provider_name AND ciphertext IS NOT NULL
     AND connection_id IS DISTINCT FROM saved_id) >= 10 THEN
  RAISE EXCEPTION 'This provider already has 10 saved keys' USING ERRCODE='22023';
 END IF;
 UPDATE public.edupulse_provider_connections SET active=false WHERE owner_id=auth.uid() AND active;
 DELETE FROM public.edupulse_provider_connections
 WHERE owner_id=auth.uid() AND provider=provider_name AND ciphertext IS NULL;
 INSERT INTO public.edupulse_provider_connections(owner_id,provider,ciphertext,connection_id,active)
 VALUES(auth.uid(),provider_name,protected_value,saved_id,true)
 ON CONFLICT(owner_id,provider,connection_id) DO UPDATE SET ciphertext=excluded.ciphertext,
 active=true,last_error=NULL,updated_at=now();
END $$;

CREATE OR REPLACE FUNCTION public.edupulse_disconnect_provider(provider_name text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE names text[];
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('edupulse-provider:'||auth.uid()::text));
 IF provider_name IS NOT NULL THEN names:=ARRAY[provider_name];
 ELSE
  SELECT array_agg(DISTINCT provider) INTO names FROM public.edupulse_provider_connections WHERE owner_id=auth.uid();
 END IF;
 DELETE FROM public.edupulse_provider_connections WHERE owner_id=auth.uid() AND provider=ANY(names);
 INSERT INTO public.edupulse_provider_connections(owner_id,provider,connected_at) SELECT auth.uid(),unnest(names),NULL;
END $$;

-- Put one saved key in use. updated_at stays: it is the last change of the key or its
-- model, so a success recorded after it still counts for this key.
CREATE OR REPLACE FUNCTION public.edupulse_use_provider_key(saved_id text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE chosen uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('edupulse-provider:'||auth.uid()::text));
 SELECT id INTO chosen FROM public.edupulse_provider_connections
 WHERE owner_id=auth.uid() AND connection_id=saved_id AND ciphertext IS NOT NULL;
 IF chosen IS NULL THEN RAISE EXCEPTION 'Saved key not found' USING ERRCODE='P0002'; END IF;
 UPDATE public.edupulse_provider_connections SET active=false WHERE owner_id=auth.uid() AND active;
 UPDATE public.edupulse_provider_connections SET active=true WHERE id=chosen;
END $$;

-- Disconnect one saved key. No other key is put in use.
CREATE OR REPLACE FUNCTION public.edupulse_disconnect_provider_key(saved_id text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE removed text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('edupulse-provider:'||auth.uid()::text));
 DELETE FROM public.edupulse_provider_connections
 WHERE owner_id=auth.uid() AND connection_id=saved_id AND ciphertext IS NOT NULL RETURNING provider INTO removed;
 IF removed IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.edupulse_provider_connections WHERE owner_id=auth.uid() AND provider=removed) THEN
  INSERT INTO public.edupulse_provider_connections(owner_id,provider,connected_at) VALUES(auth.uid(),removed,NULL);
 END IF;
END $$;

REVOKE ALL ON FUNCTION public.edupulse_save_provider(text,text,text,boolean),public.edupulse_disconnect_provider(text),
 public.edupulse_use_provider_key(text),public.edupulse_disconnect_provider_key(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edupulse_save_provider(text,text,text,boolean),public.edupulse_disconnect_provider(text),
 public.edupulse_use_provider_key(text),public.edupulse_disconnect_provider_key(text) TO authenticated;
