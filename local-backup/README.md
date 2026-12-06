# Backup lokal Supabase -> SQL Server Express

Tool terpisah yang berjalan di laptop (BUKAN bagian aplikasi yang di-deploy; folder ini ada di `.vercelignore`).
Ke Supabase hanya membaca (role `backup_reader`, read-only, snapshot `REPEATABLE READ READ ONLY`).

## Prasyarat
1. **Python 3.11+** (di laptop ini terdeteksi Python 3.10.11, jadi perlu upgrade):
   `winget install Python.Python.3.12`
2. **ODBC Driver 18 for SQL Server**: sudah terpasang di laptop ini.
3. SQL Server Express (`localhost\SQLEXPRESS`), Windows Authentication.
4. Migrasi DB `supabase/migrations/202612060001..0003` sudah dijalankan, lalu password `backup_reader` diisi
   sendiri di SQL Editor: `ALTER ROLE backup_reader WITH PASSWORD '...';`

## Setup
```powershell
cd local-backup
py -3.12 -m venv .venv
.venv\Scripts\pip install -r requirements.txt
copy .env.example .env      # lalu isi SUPABASE_BACKUP_DB_URL (dan BACKUP_DIR bila perlu)
```

## Perintah
| Perintah | Fungsi |
|---|---|
| `python backup.py --dry-run` | Baca sumber & cek guard, tidak menulis apa pun (jalankan ini dulu) |
| `python backup.py` | Backup penuh + file `.bak` bertanggal + hapus `.bak` melewati retensi |
| `python backup.py --verify` | Bandingkan jumlah baris sumber vs mirror |
| `python backup.py --force` | Lewati guard "backup kosong / turun >50%" (hanya bila disengaja) |
| `.\register_task.ps1` | Jadwalkan harian 18:00 (`StartWhenAvailable`) |

Exit code: `0` sukses, `1` gagal, `2` dibatalkan guard.

## Cara kerja singkat
- Mirror ada di schema `supabase_mirror`; log di `supabase_mirror.backup_run_log` (waktu, tabel, baris sumber vs tujuan, status, error).
- Data dimuat ke tabel staging, jumlah baris diverifikasi = sumber, baru isi mirror diganti dalam **satu transaksi**. Jika gagal, backup sebelumnya tetap utuh.
- Tabel/kolom baru di Supabase otomatis ditambahkan di mirror (hanya `ADD`, tidak pernah `DROP`).
- **Guard anti backup kosong**: dibatalkan bila sumber kosong, atau sebuah tabel 0 baris padahal backup sebelumnya berisi, atau turun >50% (tabel ≥10 baris).
- `BACKUP DATABASE` native tanpa kompresi (Express tidak mendukung). Peringatan di log bila DB ≥ 8 GB (batas Express 10 GB).
- Kolom `app_users.password_hashes_json` **tidak disalin** (dan `backup_reader` memang tidak diberi hak membacanya).
- Log di `local-backup/logs/`; password/connection string tidak pernah ditulis ke log.

## Keamanan laptop
Aktifkan BitLocker pada drive tempat `.bak` dan `.env` berada. Folder `BACKUP_DIR` harus bisa ditulis akun service SQL Server
(cek akun di `services.msc` -> SQL Server (SQLEXPRESS)). Salin `.bak` berkala ke media lain (offline/HDD eksternal).

Lihat `RESTORE.md` untuk pemulihan.
