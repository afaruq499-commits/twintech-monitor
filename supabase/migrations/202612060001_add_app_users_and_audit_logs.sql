-- =====================================================================
-- Migrasi 1: tabel baru app_users + audit_logs (HANYA CREATE, aditif)
-- Dihasilkan dari: prisma migrate diff (schema main -> security-hardening),
-- secara offline, tanpa koneksi ke database produksi.
-- Jalankan manual di Supabase SQL Editor. Seluruh migrasi batal otomatis
-- (ROLLBACK) bila jumlah baris tabel yang sudah ada berubah.
-- =====================================================================
BEGIN;

-- Snapshot jumlah baris semua tabel schema public SEBELUM perubahan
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
-- Perubahan (hanya CREATE)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "app_users" (
    "id" VARCHAR(64) NOT NULL,
    "username" VARCHAR(80) NOT NULL,
    "nama" VARCHAR(150) NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
    "jabatan" VARCHAR(200) NOT NULL,
    "avatar_text" VARCHAR(10) NOT NULL,
    "warna" VARCHAR(20) NOT NULL DEFAULT '#0284c7',
    "password_hashes_json" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" VARCHAR(80),
    "actor_username" VARCHAR(80),
    "actor_role" VARCHAR(20),
    "action" VARCHAR(100) NOT NULL,
    "entity" VARCHAR(100) NOT NULL,
    "entity_id" VARCHAR(120),
    "ip_address" VARCHAR(64),
    "metadata_json" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "app_users_username_key" ON "app_users"("username");
CREATE INDEX IF NOT EXISTS "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");
CREATE INDEX IF NOT EXISTS "audit_logs_entity_entity_id_idx" ON "audit_logs"("entity", "entity_id");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- ---------------------------------------------------------------------
-- Verifikasi: jumlah baris tabel lama harus identik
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
  RAISE NOTICE 'OK: jumlah baris semua tabel lama tidak berubah.';
END $$;

COMMIT;
