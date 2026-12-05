-- =============================================================================
-- FASE 0: QUERY PENGECEKAN READ-ONLY SUPABASE RLS & ROLE DATABASE
-- Jalankan di Supabase SQL Editor SEBELUM menerapkan migrasi Fase 2.
-- File ini HANYA berisi SELECT (tidak mengubah data maupun struktur).
-- =============================================================================

-- 1. Cek apakah role yang dipakai koneksi aplikasi memiliki BYPASSRLS / SUPERUSER
SELECT
  current_user AS active_role,
  rolsuper AS is_superuser,
  rolbypassrls AS has_bypassrls,
  rolcreaterole AS can_create_role,
  rolcreatedb AS can_create_db
FROM pg_roles
WHERE rolname = current_user;

-- 2. Cek daftar semua role di database yang punya BYPASSRLS atau akses public
SELECT
  rolname,
  rolcanlogin,
  rolsuper,
  rolbypassrls
FROM pg_roles
WHERE rolname IN ('postgres', 'authenticator', 'anon', 'authenticated', 'service_role', 'backup_reader')
   OR rolbypassrls = true
ORDER BY rolname;

-- 3. Cek status RLS & Force RLS pada SETIAP tabel di schema public
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced,
  (SELECT count(*) FROM pg_policies p WHERE p.schemaname = n.nspname AND p.tablename = c.relname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

-- 4. Cek seluruh RLS policy aktif di schema public
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 5. Cek hak akses (privileges) anon & authenticated di schema public
SELECT
  table_schema,
  table_name,
  grantee,
  privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- 6. Cek jumlah baris baseline semua tabel schema public (perkiraan & aktual)
SELECT
  relname AS table_name,
  n_live_tup AS estimated_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY relname;
