-- Rollback migrasi 3: hapus policy & role backup_reader (tidak menyentuh data).
BEGIN;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP POLICY IF EXISTS backup_reader_select ON public.%I', r.tablename);
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'backup_reader') THEN
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT ON TABLES FROM backup_reader;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM backup_reader;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM backup_reader;
    REVOKE USAGE ON SCHEMA public FROM backup_reader;
    DROP ROLE backup_reader;
  END IF;
END $$;

COMMIT;
