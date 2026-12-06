-- Verifikasi (read-only): count(*) per tabel sebagai role owner vs backup_reader.
-- Hasilnya HARUS identik. Jika ada selisih skrip melempar EXCEPTION.
-- Jalankan di SQL Editor sebagai owner (postgres). Hanya SELECT + SET ROLE lokal.
BEGIN READ ONLY;

DO $$
DECLARE
  r record;
  owner_n bigint;
  reader_n bigint;
  bad int := 0;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', r.tablename) INTO owner_n;

    SET LOCAL ROLE backup_reader;
    EXECUTE format('SELECT count(*) FROM public.%I', r.tablename) INTO reader_n;
    RESET ROLE;

    IF owner_n = reader_n THEN
      RAISE NOTICE 'OK   % : owner=% reader=%', r.tablename, owner_n, reader_n;
    ELSE
      bad := bad + 1;
      RAISE WARNING 'BEDA % : owner=% reader=%', r.tablename, owner_n, reader_n;
    END IF;
  END LOOP;

  IF bad > 0 THEN
    RAISE EXCEPTION '% tabel punya jumlah baris berbeda untuk backup_reader (cek policy/grant).', bad;
  END IF;
  RAISE NOTICE 'SEMUA TABEL IDENTIK.';
END $$;

ROLLBACK;

-- Cek tambahan: backup_reader harus read-only dan tidak bisa membaca hash password
-- SELECT rolname, rolbypassrls, rolsuper, rolconfig FROM pg_roles WHERE rolname = 'backup_reader';
