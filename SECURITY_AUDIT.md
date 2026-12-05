# Security Audit Report — PT. Twintech Precision (Project Monitor)

**Tanggal Audit:** 2026-12-05  
**Branch:** `security-hardening` (read-only audit terhadap baseline `main`)  
**Stack:** Next.js `15.5.28`, React `19.1.0`, Prisma `6.19.3`, PostgreSQL (Supabase), Vercel (`sin1`)

---

## Ringkasan Eksekutif & Klasifikasi Temuan

| ID | Temuan | Kategori | Tingkat Risiko | Rencana Perbaikan |
|---|---|---|---|---|
| F-01 | Password plaintext seluruh user (`allowedPasswords`) tersimpan di git (`prisma/user-credentials.json` & `src/lib/users.ts`) + `saveUsers` gagal persisten di Vercel (read-only FS) | Secret & Auth | **Kritis** | Hapus password plaintext dari source code & gunakan hash `scrypt` (`salt:hash`); simpan kredensial di tabel DB + fallback migrasi aman; rotasi seluruh password user setelah deploy |
| F-02 | Fallback hardcoded `SESSION_SECRET` & `APP_PASSWORD` di `src/lib/auth.ts` dan `src/lib/users-store.ts` | Secret & Auth | **Kritis** | Wajibkan `SESSION_SECRET` kuat (>=32 karakter) via env pada runtime produksi tanpa fallback statis; validasi env dengan Zod; hapus hardcoded `"twintech2026"` |
| F-03 | Bypass otorisasi server-side: ~29 dari 35 route API & mayoritas halaman `(app)` hanya mengandalkan `src/middleware.ts` tanpa verifikasi sesi di handler/server | Auth & Authz | **Kritis** | Buat helper `requireUser()` dan `requireRole()` dan pasang di **semua** route API dan layout/halaman non-publik |
| F-04 | `prisma.$queryRawUnsafe("SELECT 1")` pada `src/lib/db.ts` + tidak adanya validasi ukuran/magic-bytes pada upload & Excel parser + potensi XSS `.svg` inline di `/uploads/[...path]` | Input, Upload & XSS | **Tinggi** | Ganti ke `$queryRaw\`SELECT 1\``; batasi Excel <= 5 MB + cek ekstensi/MIME/magic bytes + batas baris; blokir/attachment `.svg` & tipe eksekusi di upload; netralisasi formula injection (`=`, `+`, `-`, `@`) di semua exporter Excel |
| F-05 | Kelemahan otentikasi & IDOR: `UPDATE_SELF` melewati cek `currentPassword` bila field kosong (`src/lib/users-store.ts`); login admin/member bisa fallback tanpa username; potensi IDOR edit/hapus diagram flowchart antar user (`src/app/api/flowchart/diagrams/[id]/route.ts`); route admin (`/api/settings`, `/api/projects/[id]` DELETE, `/api/templates/[id]` DELETE) terbuka ke MEMBER | Authz & IDOR | **Tinggi** | Wajibkan `currentPassword` saat ubah password/username; hilangkan login tanpa username/password global; perbaiki otorisasi kepemilikan diagram (`userId === session.id || ADMIN`) & proteksi aksi admin |
| F-06 | Tidak ada RLS (`Row Level Security`) pada tabel `public` di Supabase; role `backup_reader` read-only belum tersedia | Database | **Tinggi** | Aktifkan RLS pada semua tabel `public` termasuk `_prisma_migrations`, revoke akses `anon`/`authenticated` yang tidak dipakai, buat role `backup_reader` khusus SELECT read-only |
| F-07 | Tidak ada rate limiting pada `/api/auth/login` dan endpoint sensitif (upload/import/export) | Brute-Force & Abuse | **Tinggi** | Tambahkan rate limiter fail-open berbasis memori/DB untuk login, ubah kredensial, upload, import, dan export |
| F-08 | `next@15.5.28` dan `react@19.1.0` tertinggal dari patch keamanan pada line yang sama (`next@15.5.29`, `react@19.3.1`, advisory RSC & middleware/image/edge) | Dependency | **Tinggi** | Patch/minor update `next` + `eslint-config-next` ke `15.5.29` dan `react`/`react-dom` ke patch/minor aman terbaru pada line `19.x` |
| F-09 | Cookie sesi `pm_session` belum menyertakan flag `secure` di produksi; `next.config.ts` belum memasang security headers, `poweredByHeader: false`, & `productionBrowserSourceMaps: false` | Konfigurasi & Transport | **Sedang** | Set `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`; pasang security headers + CSP Report-Only; nonaktifkan `poweredByHeader` & browser source map produksi |
| F-10 | Kebocoran pesan error internal (`err.message` / `sanitizeDbError`) di beberapa route API & `/api/health` terbuka tanpa auth; tidak ada `audit_log` aplikasi | Error Leakage & Logging | **Sedang** | Kembalikan pesan error generik aman ke client di produksi; batasi output `/api/health` publik; tambah tabel `audit_log` non-blocking |
| F-11 | File lokal `cookie.txt` di root working tree (sudah di `.gitignore`, tidak ter-commit) | Kebersihan Repo | **Rendah** | Pastikan `.gitignore` & `.vercelignore` mengecualikan berkas lokal, `scratch*`, dan `local-backup/` |

---

## a. Inventaris Schema, Halaman, Route API & Matriks Akses

### Model Database (`prisma/schema.prisma` — 17 Model di schema `public`)
1. `Project` (`projects`) — master proyek, status, prioritas, dokumen checklist/layout/PLC/HMI/wiring URL.
2. `PrImport` (`pr_imports`) — riwayat import/export PR & metadata header/footer JSON.
3. `Component` (`components`) — daftar part/komponen PR proyek & status pembelian.
4. `Lane` (`lanes`) — timeline lane jadwal proyek.
5. `WorkItem` (`work_items`) — item pekerjaan per lane.
6. `SubScope` (`sub_scopes`) — sub-lingkup pekerjaan di bawah `WorkItem`.
7. `TaskDetail` (`task_details`) — poin detail pekerjaan di bawah `SubScope`.
8. `ScheduleCell` (`schedule_cells`) — sel tanggal penjadwalan & status (`TARGET`, `ON_PROGRESS`, `DONE`, `DELAY`).
9. `WorkItemComponent` (`work_item_components`) — relasi M:N antara `WorkItem` dan `Component`.
10. `WorkTemplate` (`work_templates`) — template pekerjaan standar.
11. `TemplateSubScope` (`template_sub_scopes`) — sub-scope template.
12. `TemplateDetail` (`template_details`) — detail template.
13. `Setting` (`settings`) — konfigurasi perusahaan, kapasitas/hari, logo (`id = "default"`).
14. `AlertDismissal` (`alert_dismissals`) — status notifikasi alert yang ditutup.
15. `CatalogComponent` (`catalog_components`) — master katalog komponen PR.
16. `FlowchartDiagram` (`flowchart_diagrams`) — diagram flowchart (`userId`, `authorName`, `dataJson`).
17. `JobdeskPlan` (`jobdesk_plans`) — pembagian jobdesk harian PIC (`id = "default"`).

### Halaman (`src/app/**`) & Server Actions
- **Publik:** `/login`, `/tebak-tebakan`, `/manifest.webmanifest`, `/icons/icon-192`, `/icons/icon-512`.
- **Terautentikasi `(app)/`:** `/`, `/proyek`, `/proyek/[id]`, `/jadwal`, `/jadwal/buat`, `/jadwal/lane/[id]`, `/jobdesk`, `/buat-pr`, `/import-pr`, `/import-schedule`, `/prioritas`, `/machine-learning`, `/template`, `/flowchart`, `/convert-flowchart`, `/pengaturan`.
- **Asset route:** `/uploads/[...path]` (sebelumnya publik; harus mewajibkan sesi user terautentikasi!).
- **Server Actions:** Tidak ditemukan penggunaan `"use server"` di seluruh `src/`.

### Route API (`src/app/api/**` — 35 Route Handlers) & Kebijakan Akses Target
- **Publik:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/health` (hanya `{ status, timestamp }` minimal tanpa detail DB internal).
- **Authenticated User (`ADMIN` & `MEMBER`):**
  - `GET /api/auth/me`, `GET/POST /api/auth/users` (`GET` profil sendiri; `UPDATE_SELF` hanya mengubah akun `session.id` dengan validasi `currentPassword`)
  - `GET/POST /api/projects`, `PATCH /api/projects/[id]` (tetap pertahankan proteksi checklist khusus `ADMIN`)
  - `POST /api/priority/reorder`
  - `POST /api/components`, `POST /api/components/bulk`, `PATCH/DELETE /api/components/[id]`
  - `GET/POST /api/catalog`, `PATCH/DELETE /api/catalog/[id]`
  - `POST /api/lanes`, `PATCH/DELETE /api/lanes/[id]`
  - `POST /api/work-items`, `POST /api/work-items/reorder`, `PATCH/DELETE /api/work-items/[id]`
  - `POST/DELETE /api/schedule`, `POST /api/schedule/batch`, `POST /api/schedule/create-full`, `POST /api/schedule/delay-confirm`, `POST /api/schedule/reschedule`, `POST /api/schedule/task-status`, `POST /api/schedule/preview-import`, `POST /api/schedule/commit-import`
  - `GET/PUT/PATCH /api/jobdesk-plan`
  - `POST /api/pr/preview`, `POST /api/pr/commit`, `GET/POST /api/pr/save-web`
  - `POST /api/plc-addresses/import`, `POST /api/ml/recommend`, `POST /api/alerts/dismiss`
  - `GET/POST /api/templates`, `POST /api/templates/apply`
  - `GET/POST /api/flowchart/diagrams`, `GET/PUT/DELETE/POST /api/flowchart/diagrams/[id]` (perbaiki IDOR: untuk `PUT/DELETE/rename` cek kepemilikan `diagram.userId === session.id` atau `diagram.userId === null` atau `session.role === "ADMIN"`), `POST /api/flowchart/convert-image`
  - `GET/POST /api/export/pr`, `GET /api/export/komponen`, `GET /api/export/jadwal`, `GET/POST /api/export/jobdesk`, `GET /api/export/plc-addresses`
  - `POST /api/upload`
- **Khusus `ADMIN` (`requireRole("ADMIN")`):**
  - `GET /api/auth/users` (`teamUsers`), `POST /api/auth/users` (`UPDATE_TEAM_USER` dan pembuatan/approval user baru bila ada)
  - `DELETE /api/projects/[id]` (penghapusan proyek beserta seluruh komponen & jadwalnya berisiko tinggi)
  - `POST /api/settings` (pengaturan perusahaan & kapasitas global)
  - `DELETE /api/templates/[id]` (penghapusan master template kerja)

---

## b. Audit Secret & Kebocoran di Git

Hasil pemindaian working tree dan riwayat git (`git log`, `git grep`, `git ls-files`) untuk pola `postgresql://`, `postgres://`, `service_role`, `eyJ`, `SECRET`, `KEY`, `password`, `supabase.co`:
1. **Tidak ditemukan file `.env` yang ter-commit** di working tree maupun riwayat git. `.gitignore` sudah menutup `.env*` dengan pengecualian `!.env.example`.
2. **Tidak ditemukan `NEXT_PUBLIC_*`** yang menyimpan secret.
3. **Tidak ditemukan Supabase `service_role` key, token JWT `eyJ...`, maupun connection string produksi asli** di kode atau riwayat git (`tests/db-cloud-readiness.test.ts` dan `.env.example` hanya berisi URL contoh dummy/placeholder).
4. **KEBOCORAN DITEMUKAN (KRITIS):**
   - `prisma/user-credentials.json` ter-commit pada `8c45d2b` dan `8a0b4e7`, memuat array plaintext `allowedPasswords` untuk akun `faruq`, `apip`, dan `ijlal`.
   - `src/lib/users.ts` meng-hardcode array `allowedPasswords` plaintext.
   - `src/lib/auth.ts` & `src/lib/users-store.ts` meng-hardcode fallback `"project-monitor-twintech-fallback-secret-key-2026"` dan `"twintech2026"`.

### Langkah Rotasi Secret Berurutan (JANGAN Dijalankan Sebelum Aplikasi Ter-update)
1. **Generate `SESSION_SECRET` baru** (minimal 64 karakter hex/random, mis. `openssl rand -hex 32`) dan set di **Vercel → Project Settings → Environment Variables** (`Production` & `Preview`, tandai sebagai *Sensitive*).
2. **Set `APP_PASSWORD` atau hapus ketergantungan pada password default `"twintech2026"`**; pastikan setiap akun (`faruq`, `apip`, `ijlal`) memiliki password kuat unik masing-masing.
3. **Rotasi kredensial Supabase DB (`DATABASE_URL` & `DIRECT_URL`)** melalui **Supabase Dashboard → Project Settings → Database → Reset database password**, lalu segera perbarui `DATABASE_URL` dan `DIRECT_URL` di Vercel Environment Variables & `.env` lokal.
4. **Redeploy aplikasi di Vercel** agar seluruh serverless function membaca `SESSION_SECRET` & `DATABASE_URL` baru.
5. **Verifikasi**: coba login dengan tiap akun, uji fitur baca/tulis, dan ubah password masing-masing user lewat menu **Pengaturan → Keamanan Akun Saya** setelah Fase 1 & Fase 2 terpasang (untuk memutus akses dari password lama yang pernah tercatat di riwayat git). *Opsional*: bersihkan riwayat git dengan `git filter-repo` bila repo sebelumnya pernah dibagikan.

---

## c. Audit Dependency (`npm audit` & `npm outdated`)

Pemeriksaan `npm audit` dan `npm outdated` pada `2026-12-05`:
- **Next.js (`next@15.5.28` & `eslint-config-next@15.5.28`) — Risiko Tinggi:**
  - `npm audit` melaporkan kerentanan pada `next <= 16.3.0-preview.10` (`GHSA-7qx7-33qx-rqx2` SVG rejection bypass image optimization, `GHSA-f3mh-rxg3-f5g2` HttpOnly cookie exposure di Edge internal header, `GHSA-pc58-hwjq-p385` cross-client response injection) serta `postcss <= 8.5.22` (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`).
  - Advisory historis middleware bypass (`CVE-2025-29927`, `x-middleware-subrequest`) & RSC DoS sudah dimitigasi baik melalui patch Next `15.5.29` maupun arsitektur defense-in-depth (otorisasi di setiap route & server component).
  - **Tindakan Fase 1:** Update minor/patch `next` dan `eslint-config-next` ke `15.5.29` (line 15.x yang sama).
- **React (`react@19.1.0` & `react-dom@19.1.0`) — Risiko Kritis:**
  - `react@19.1.0` termasuk versi rentan pada advisory **RSC Flight deserialization RCE (`CVE-2025-55182`)**.
  - **Tindakan Fase 1:** Update minor pada line `19.x` ke `react@19.3.1` dan `react-dom@19.3.1` (`@types/react` `19.3.3`) sesuai batas no-major-upgrade.
- **Excel Parser/Exporter (`exceljs@4.4.0`):**
  - Aplikasi **tidak** menggunakan paket `xlsx` (SheetJS) yang memiliki kerentanan Prototype Pollution / ReDoS tak ter-patch di npm registry. Aplikasi memakai `exceljs@4.4.0`.
  - Advisory moderat transitif pada `exceljs` (`archiver`, `glob`, `uuid`) tidak memiliki upgrade minor drop-in; tetap aman bila hanya dipakai di server untuk workbook tervalidasi (batas ukuran 5 MB, cek magic bytes ZIP/OLE2, batas baris, dan sanitasi formula injection saat export).
- **Zod (`zod@3.25.76`):**
  - Advisory `GHSA-mrhx-c7xc-m3w5` memerlukan major upgrade ke `zod@4.x` (melanggar Rule 7 no-major-upgrade). Mitigasi dilakukan dengan selalu membatasi panjang string/array (`.max(...)`) di schema Zod.
- **DevDependencies (`vitest@3.2.7`, `tinypool`, `cross-spawn`, `@typescript-eslint/*`):**
  - Tidak ikut ke bundle runtime produksi Vercel (`npm audit --omit=dev`).

---

## d. Audit Database & Supabase RLS

- **Pola Akses Data:** Seluruh query database dijalankan di server menggunakan `PrismaClient` (`src/lib/db.ts`) melalui `DATABASE_URL` / `DIRECT_URL`. **Tidak ada** penggunaan `@supabase/supabase-js` atau `NEXT_PUBLIC_SUPABASE_ANON_KEY` di browser.
- **Status Saat Ini:** Belum ada migrasi RLS di repo (`supabase/migrations/` belum ada). Jika Supabase Data API (`PostgREST`) aktif pada project Supabase dan tabel `public` belum mengaktifkan RLS, siapa pun yang memiliki `anon` key proyek berpotensi membaca/mengubah tabel `public` via REST API Supabase!
- **Query Pengecekan:** Disimpan di [supabase/checks/00_check_rls_and_role.sql](file:///f:/PT%20Twintech/Web%20Pribadi/supabase/checks/00_check_rls_and_role.sql) (hanya `SELECT` read-only) untuk Anda jalankan di Supabase SQL Editor sebelum migrasi Fase 2.

---

## e. Audit Auth & Otorisasi

1. **Middleware-only Enforcement:** 29+ API routes (`/api/projects`, `/api/components/*`, `/api/lanes/*`, `/api/work-items/*`, `/api/schedule/*`, `/api/export/*`, `/api/pr/*`, `/api/upload`, `/api/settings`, `/api/catalog/*`, `/api/templates/*`, `/api/priority/reorder`, `/api/alerts/dismiss`, `/api/ml/recommend`, `/api/plc-addresses/import`, `/api/flowchart/convert-image`) serta hampir semua halaman `(app)` belum memverifikasi sesi di server.
2. **Kelemahan Password & Login (`src/lib/auth.ts`, `src/lib/users-store.ts`):**
   - Verifikasi password case-insensitive (`.toLowerCase()`).
   - Login Admin dapat mencocokkan password global fallback `"twintech2026"` atau tanpa username jelas bila `expectedRole === "ADMIN"`.
   - `UPDATE_SELF` di `src/lib/users-store.ts` tidak memverifikasi password lama jika `currentPassword` dikosongkan.
   - `parseSessionToken` memiliki fallback ke `DEFAULT_USERS[0]` (Admin!) jika payload token tidak memiliki `username`.
3. **IDOR & Privilege Escalation:**
   - `/api/settings` (`POST`), `/api/projects/[id]` (`DELETE`), `/api/templates/[id]` (`DELETE`) dapat dipanggil oleh role `MEMBER`.
   - `/api/flowchart/diagrams/[id]` (`PUT`, `DELETE`, `POST action=rename`) belum mengecek kepemilikan `diagram.userId` vs `session.id` (kecuali `ADMIN` atau diagram publik/legacy tanpa `userId`).
4. **Signup Terbuka:** Tidak ada endpoint registrasi publik (`/api/auth/register` atau `/api/auth/signup`); pengelolaan akun hanya via `/api/auth/users` oleh Admin.
5. **Cookie Flags:** `httpOnly: true` dan `sameSite: "lax"` sudah aktif, namun **`secure`** belum di-set di `/api/auth/login` dan `/api/auth/users`.

---

## f. Audit Input, Upload, Excel & Raw SQL

1. **Raw SQL (`src/lib/db.ts`):** `prisma.$queryRawUnsafe("SELECT 1")` ditemukan di `checkDatabaseHealth()`. Semua query lain menggunakan Prisma ORM terparameter.
2. **File Upload (`/api/upload`, `/uploads/[...path]`, `/api/flowchart/convert-image`):**
   - Tidak memvalidasi ekstensi izin daftar putih (whitelist) dan magic bytes; membolehkan `.svg` yang disajikan `inline` (`image/svg+xml`) sehingga berisiko **Stored XSS**.
   - Parameter `category` di `/api/upload` dan segmen path di `/uploads/[...path]` perlu path normalization & prefix containment (`path.resolve` startsWith root upload dir) serta mewajibkan sesi terautentikasi.
3. **Excel Import (`/api/pr/preview`, `/api/schedule/preview-import`, `/api/plc-addresses/import`):**
   - Belum membatasi ukuran maksimal file (target: **5 MB**), validasi MIME + magic bytes (`PK\x03\x04` untuk `.xlsx`, `\xD0\xCF\x11\xE0` untuk `.xls`), serta batas maksimal jumlah baris (`MAX_EXCEL_ROWS`).
4. **Excel Export (`pr-exporter.ts`, `component-exporter.ts`, `schedule-exporter.ts`, `jobdesk-exporter.ts`, `plc-address-exporter.ts`):**
   - Nilai teks bebas (nama proyek, catatan, deskripsi, part type/name, simbol PLC) yang diawali `=`, `+`, `-`, `@`, `\t`, `\r` berisiko **CSV/Excel Formula Injection** saat file dibuka di Excel.
5. **XSS (`dangerouslySetInnerHTML`):** Hanya 1 kemunculan di `src/app/layout.tsx` (skrip statis tema gelap/skala font dari `localStorage` dengan nilai yang dikendalikan `=== "dark"` / enum skala). Aman, namun perlu kompatibilitas di CSP.

---

## g. Audit Konfigurasi & Kebocoran Detail Error

1. **Security Headers & `next.config.ts`:**
   - Belum ada `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-Frame-Options: DENY` / `CSP frame-ancestors 'none'`, `Content-Security-Policy-Report-Only`.
   - Belum diset `poweredByHeader: false` dan `productionBrowserSourceMaps: false`.
2. **Detail Error ke Client:**
   - Route `/api/work-items/[id]`, `/api/schedule/batch`, `/api/schedule/reschedule`, `/api/flowchart/diagrams*`, `/api/pr/preview`, `/api/pr/commit`, `/api/pr/save-web`, `/api/plc-addresses/import`, `/api/flowchart/convert-image`, dan `/api/health` mengembalikan detail pesan error teknis/DB ke client. Di produksi hanya boleh mengembalikan pesan error aman tanpa stack trace atau detail Prisma/SQL.
3. **CORS:** Tidak ditemukan header `Access-Control-Allow-Origin: *` permisif (default same-origin Next.js).

---

## Ringkasan Rencana Eksekusi Lanjutan
- **Fase 1:** Hardening kode (`env` Zod validation, `requireUser`/`requireRole`, `scrypt` hashing + penyimpanan DB aman tanpa mengunci user existing, rate limiter fail-open, Excel size/magic-bytes/row-limit + formula injection neutralization, upload hardening, security headers + CSP Report-Only, sanitasi error produksi, `audit_log` non-blocking, serta patch `next`/`react`).
- **Fase 2:** File migrasi aditif & rollback di `supabase/migrations/` (tabel `app_users`, `audit_log`, `rate_limits`, pengaktifan RLS di seluruh tabel `public`, privilege revoke, dan role `backup_reader` dengan verifikasi jumlah baris otomatis `BEGIN...COMMIT`).
- **Fase 3:** Tool lokal `local-backup/` (Python + psycopg + pyodbc ke `localhost\SQLEXPRESS`, snapshot konsisten `REPEATABLE READ`, staging verification, anti-empty-backup guard, native `.bak`, Task Scheduler script, dan `restore.py`).
- **Fase 4:** Konfigurasi `.github/dependabot.yml` dan `.github/workflows/security.yml`.
- **Fase 5:** `MANUAL_SECURITY_CHECKLIST.md` dan ringkasan langkah verifikasi deployment.
