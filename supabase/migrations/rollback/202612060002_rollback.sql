-- Rollback migrasi 2: menonaktifkan RLS di semua tabel public.
-- Catatan: ini TIDAK mengembalikan hak anon/authenticated (sengaja, supaya
-- Data API tidak terbuka lagi). Jika memang perlu, lihat blok opsional di bawah.
BEGIN;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- OPSIONAL (tidak disarankan; membuka kembali akses Data API):
-- GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
-- GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
-- GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

COMMIT;
