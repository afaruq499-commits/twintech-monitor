-- =====================================================================
-- Migrasi 2: RLS di semua tabel schema public + cabut hak anon/authenticated
-- Jalankan SETELAH migrasi 1 dan SETELAH supabase/checks/00_check_rls_and_role.sql
-- membuktikan role di DATABASE_URL punya BYPASSRLS (atau superuser).
--
-- Dasar: audit membuktikan data hanya diakses lewat Prisma (server) dan tidak
-- ada supabase-js / anon key di browser. Maka RLS aktif TANPA policy untuk
-- anon/authenticated sudah menutup Supabase Data API tanpa mengubah perilaku
-- aplikasi (role Prisma melewati RLS).
--
-- GANTI nilai app_role di bawah bila user pada DATABASE_URL BUKAN 'postgres'.
-- Migrasi otomatis BATAL jika role tersebut tidak bypass RLS, agar aplikasi
-- tidak terlihat "datanya hilang".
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

-- ---------------------------------------------------------------------
-- 0. Pengaman: role aplikasi harus bypass RLS
-- ---------------------------------------------------------------------
DO $$
DECLARE
  app_role text := 'postgres';   -- <== ganti jika DATABASE_URL memakai user lain
  ok boolean;
BEGIN
  SELECT (rolbypassrls OR rolsuper) INTO ok FROM pg_roles WHERE rolname = app_role;
  IF ok IS NULL THEN
    RAISE EXCEPTION 'Role % tidak ditemukan. Ubah app_role lalu jalankan ulang.', app_role;
  ELSIF NOT ok THEN
    RAISE EXCEPTION 'Role % TIDAK bypass RLS. Buat policy untuk role itu dulu (atau ALTER ROLE % BYPASSRLS) sebelum mengaktifkan RLS.', app_role, app_role;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. Aktifkan RLS di semua tabel public (termasuk _prisma_migrations bila ada)
-- ---------------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 2. Cabut privilege anon / authenticated pada objek schema public
-- ---------------------------------------------------------------------
DO $$
DECLARE rn text;
BEGIN
  FOREACH rn IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rn) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', rn);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', rn);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', rn);
      -- tabel/sequence/fungsi BARU yang dibuat oleh role postgres tidak lagi otomatis terbuka
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM %I', rn);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', rn);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', rn);
      END IF;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 3. View di schema public -> security_invoker (PostgreSQL 15+)
-- ---------------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  IF current_setting('server_version_num')::int >= 150000 THEN
    FOR r IN SELECT viewname FROM pg_views WHERE schemaname = 'public' LOOP
      EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', r.viewname);
    END LOOP;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 4. Fungsi SECURITY DEFINER di public wajib punya search_path
--    (fungsi milik extension dilewati)
-- ---------------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      AND (p.proconfig IS NULL OR NOT EXISTS (
            SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%'))
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- Verifikasi jumlah baris
-- ---------------------------------------------------------------------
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
