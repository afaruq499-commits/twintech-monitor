-- Rollback migrasi 1. HANYA aman bila app_users / audit_logs belum berisi data
-- yang ingin dipertahankan (tabel ini baru, tidak ada data lama di dalamnya).
-- Skrip menolak berjalan jika salah satu tabel sudah berisi baris, supaya
-- tidak ada data yang hilang tanpa disengaja.
BEGIN;

DO $$
DECLARE a bigint := 0; b bigint := 0;
BEGIN
  IF to_regclass('public.app_users') IS NOT NULL THEN SELECT count(*) INTO a FROM public.app_users; END IF;
  IF to_regclass('public.audit_logs') IS NOT NULL THEN SELECT count(*) INTO b FROM public.audit_logs; END IF;
  IF a > 0 OR b > 0 THEN
    RAISE EXCEPTION 'Rollback ditolak: app_users=% baris, audit_logs=% baris. Backup/kosongkan manual dulu bila memang yakin.', a, b;
  END IF;
END $$;

DROP TABLE IF EXISTS public.audit_logs;
DROP TABLE IF EXISTS public.app_users;

COMMIT;
