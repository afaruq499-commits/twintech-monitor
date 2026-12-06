# Pemulihan data

> Prinsip: restore **tidak pernah** menimpa/menghapus. Hanya menambahkan baris yang hilang.

## A. Ada baris hilang di Supabase (restore otomatis, insert-only)
1. Isi `RESTORE_DB_URL` di `local-backup/.env` dengan role yang punya hak INSERT (bukan `backup_reader`).
2. Laporan dulu (tidak mengubah apa pun):
   `python restore.py`
3. Jalankan untuk tabel yang bermasalah:
   `python restore.py --table projects --confirm`
   Memakai `INSERT ... ON CONFLICT DO NOTHING`. Jika ada foreign key, restore tabel induk dulu.
4. Kosongkan lagi `RESTORE_DB_URL` setelah selesai.

Catatan: `app_users` tidak direstore (hash password tidak ikut dibackup). Pengguna dapat dibuat ulang lewat halaman
Pengaturan, atau tetap berasal dari `prisma/user-credentials.json` sampai migrasi dijalankan.

## B. Pulihkan database SQL Server dari file .bak (laptop rusak / pindah laptop)
```sql
RESTORE DATABASE TwintechBackup
FROM DISK = N'D:\Backups\TwintechBackup_YYYYMMDD_HHMMSS.bak'
WITH REPLACE, STATS = 10;
```
Setelah itu data ada di schema `supabase_mirror` dan bisa dipakai oleh `restore.py` (bagian A).

## C. Catatan
- Cek keutuhan file: `RESTORE VERIFYONLY FROM DISK = N'...'` (backup dibuat dengan `CHECKSUM`).
- Semua operasi restore ke Supabase sebaiknya dilakukan setelah Anda mengambil backup terbaru.
