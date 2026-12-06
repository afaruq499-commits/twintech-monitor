# Checklist Keamanan Manual

Hal-hal yang tidak bisa dilakukan lewat kode. Tandai `[x]` setelah dikerjakan. Item bertanda 💰 butuh paket berbayar.

## 1. Urutan deploy (WAJIB berurutan)
1. [ ] Di Vercel set env: `SESSION_SECRET` (acak ≥ 32 karakter, mis. `openssl rand -base64 48`), `DATABASE_URL` (+ `DIRECT_URL`).
2. [ ] Jalankan di Supabase SQL Editor, satu per satu: `supabase/checks/00_check_rls_and_role.sql` (baca hasilnya: role aplikasi harus `BYPASSRLS`).
3. [ ] Jalankan `supabase/migrations/202612060001_add_app_users_and_audit_logs.sql`.
4. [ ] Jalankan `202612060002_enable_rls_and_revoke_public.sql` (otomatis batal bila role aplikasi tidak bypass RLS; ubah `app_role` bila user `DATABASE_URL` bukan `postgres`).
5. [ ] Jalankan `202612060003_create_backup_reader_role.sql`, lalu `ALTER ROLE backup_reader WITH PASSWORD '...';` (password dibuat sendiri, tidak disimpan di repo).
6. [ ] Jalankan `supabase/checks/02_verify_backup_reader_counts.sql` — semua tabel harus identik.
7. [ ] Merge branch `security-hardening` (lewat Pull Request) dan biarkan Vercel deploy. Cek login pengguna lama masih berfungsi.
8. [ ] Setiap pengguna ganti password lewat halaman Pengaturan (min. 8 karakter).

Rollback tiap migrasi ada di `supabase/migrations/rollback/`.

## 2. Rotasi secret (hash/password lama pernah ada di riwayat git)
Lihat `SECURITY_AUDIT.md`. Ringkasnya, berurutan:
1. [ ] Ganti password database di Supabase (Project Settings → Database → Reset password).
2. [ ] Update `DATABASE_URL`/`DIRECT_URL` di Vercel (Settings → Environment Variables).
3. [ ] Redeploy, lalu cek `/api/health` dan login.
4. [ ] Ganti password semua pengguna aplikasi (`faruq`, `apip`, `ijlal`) karena password lama pernah tampil di git.
5. [ ] Ganti `SESSION_SECRET` (efek: semua orang login ulang — lakukan di jam sepi).

## 3. GitHub
- [ ] Branch protection `main`: wajib Pull Request, dilarang force-push.
- [ ] 2FA untuk semua anggota.
- [ ] Aktifkan Dependabot alerts & security updates; Secret scanning + push protection (gratis di repo publik, 💰 di privat).
- [ ] Workflow `security.yml`: CodeQL gratis di repo publik, 💰 butuh GitHub Advanced Security di repo privat (hapus job `codeql` bila tidak ada).

## 4. Vercel
- [ ] 2FA, batasi anggota tim.
- [ ] Env sensitif ditandai *Sensitive*; Production/Preview dipisahkan.
- [ ] Protection untuk Preview Deployment (Vercel Authentication). 💰 sebagian fitur di plan berbayar.

## 5. Supabase
- [ ] 2FA akun; cek tab Database → Tables: semua tabel berstatus "RLS enabled".
- [ ] Settings → Database → *Network restrictions* / SSL enforcement aktif.
- [ ] Backup bawaan Supabase: 💰 daily backup/PITR butuh paket Pro. Backup lokal di folder `local-backup/` adalah cadangan tambahan.
- [ ] Jangan pernah memakai `service_role` key di browser.

## 6. Laptop backup
- [ ] BitLocker aktif di drive `.bak` dan `local-backup/.env`.
- [ ] SQL Server Express hanya listen lokal (matikan TCP/IP remote bila tidak perlu), Windows Authentication saja.
- [ ] Python 3.11+ terpasang, `pip install -r local-backup/requirements.txt`, `register_task.ps1` dijalankan.
- [ ] Uji restore ke database uji minimal sekali sebulan (lihat `local-backup/RESTORE.md`).
- [ ] Salinan `.bak` berkala ke media lain (offline).

## 7. CSP: dari Report-Only ke Enforce
Saat ini header `Content-Security-Policy-Report-Only` dipasang di `next.config.ts` (tidak memblokir apa pun).
1. Pakai aplikasi di semua halaman dengan DevTools → Console terbuka; catat pelanggaran "Content Security Policy" yang muncul.
2. Tambahkan sumber yang sah ke direktif terkait di `next.config.ts`, deploy, ulangi sampai konsol bersih.
3. Ubah nama header `Content-Security-Policy-Report-Only` menjadi `Content-Security-Policy` untuk memberlakukan.
4. Bila tampilan rusak, kembalikan nama header ke Report-Only (rollback instan).
