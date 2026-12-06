-- =====================================================================
-- Migrasi 3: role backup_reader (read-only) untuk tool backup lokal
-- Jalankan SETELAH migrasi 1 dan 2.
--
-- PASSWORD TIDAK ADA DI FILE INI. Setelah migrasi sukses, jalankan SENDIRI
-- di SQL Editor (jangan disimpan/commit):
--     ALTER ROLE backup_reader WITH PASSWORD '<password-kuat-buatan-anda>';
-- =====================================================================
BEGIN;

CREATE TEMP TABLE _rowcount_before (tbl text PRIMARY KEY, n bigint NOT NULL) ON COMMIT DROP;
DO $$
DECLARE r record; c bigint;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', r.tablename) INTO c;
    INSERT INTO _rowcount_before VALUES (r.tablename, c);
  END LOOP;
END $$;

-- 1. Role (tanpa password), read-only, timeout wajar
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'backup_reader') THEN
    CREATE ROLE backup_reader LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

ALTER ROLE backup_reader SET default_transaction_read_only = on;
ALTER ROLE backup_reader SET statement_timeout = '300s';
ALTER ROLE backup_reader SET idle_in_transaction_session_timeout = '600s';

-- Agar role pembuat migrasi bisa memakai SET ROLE backup_reader pada file verifikasi
DO $$
BEGIN
  BEGIN
    EXECUTE format('GRANT backup_reader TO %I', current_user);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'GRANT backup_reader TO % dilewati: %', current_user, SQLERRM;
  END;
END $$;

-- 2. Hak SELECT saja di schema public
GRANT USAGE ON SCHEMA public TO backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO backup_reader;

-- 3. Hash password pengguna tidak boleh ikut terbaca/tersalin ke laptop:
--    app_users hanya dibuka per-kolom, tanpa password_hashes_json.
DO $$
BEGIN
  IF to_regclass('public.app_users') IS NOT NULL THEN
    REVOKE SELECT ON public.app_users FROM backup_reader;
    GRANT SELECT (id, username, nama, role, jabatan, avatar_text, warna, is_active, created_at, updated_at)
      ON public.app_users TO backup_reader;
  END IF;
END $$;

-- 4. Policy SELECT khusus backup_reader di setiap tabel (RLS sudah aktif)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = r.tablename AND policyname = 'backup_reader_select'
    ) THEN
      EXECUTE format(
        'CREATE POLICY backup_reader_select ON public.%I FOR SELECT TO backup_reader USING (true)',
        r.tablename);
    END IF;
  END LOOP;
END $$;

-- Verifikasi jumlah baris
DO $$
DECLARE r record; c bigint;
BEGIN
  FOR r IN SELECT tbl, n FROM _rowcount_before LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', r.tbl) INTO c;
    IF c <> r.n THEN
      RAISE EXCEPTION 'Jumlah baris tabel % berubah (% -> %). Migrasi dibatalkan.', r.tbl, r.n, c;
    END IF;
  END LOOP;
  RAISE NOTICE 'OK: jumlah baris semua tabel tidak berubah.';
END $$;

COMMIT;
