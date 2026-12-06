#!/usr/bin/env python3
"""
Backup lokal Supabase PostgreSQL -> SQL Server Express (laptop developer).

Alur (read-only terhadap Supabase):
  1. Baca daftar tabel/kolom dari information_schema (schema public).
  2. Satu transaksi REPEATABLE READ READ ONLY => snapshot konsisten antar tabel.
  3. Tarik per batch (server-side cursor) ke tabel STAGING di SQL Server.
  4. Verifikasi jumlah baris staging == sumber.
  5. Tukar isi mirror dalam SATU transaksi SQL Server (gagal => backup lama utuh).
  6. Catat ke supabase_mirror.backup_run_log, lalu BACKUP DATABASE native ke .bak,
     lalu hapus .bak lebih tua dari BACKUP_RETENTION_DAYS.

Pakai:
  python backup.py              # backup penuh
  python backup.py --dry-run    # hanya baca sumber & cek guard, tidak menulis apa pun
  python backup.py --verify     # bandingkan jumlah baris sumber vs mirror
  python backup.py --force      # lewati guard "backup kosong / turun drastis"

Skrip ini TIDAK PERNAH menulis ke Supabase dan TIDAK mencetak password/connection string.
"""
from __future__ import annotations

import argparse
import datetime as dt
import decimal
import json
import logging
import os
import re
import sys
import uuid
from pathlib import Path

try:
    import psycopg
    import psycopg.rows
    import psycopg.sql
    import pyodbc
    from dotenv import load_dotenv
except ImportError as exc:  # pragma: no cover
    sys.stderr.write(
        f"Paket belum terpasang ({exc}). Jalankan: pip install -r requirements.txt\n"
    )
    sys.exit(1)

HERE = Path(__file__).resolve().parent
MIRROR_SCHEMA = "supabase_mirror"
LOG_TABLE = "backup_run_log"
BATCH_SIZE = 5000
EXPRESS_LIMIT_MB = 10 * 1024
EXPRESS_WARN_MB = int(EXPRESS_LIMIT_MB * 0.8)
DROP_RATIO_GUARD = 0.5  # sumber < 50% dari mirror => curiga
MIN_ROWS_FOR_RATIO_GUARD = 10

# Kolom sensitif yang TIDAK disalin ke laptop (hash password pengguna aplikasi).
EXCLUDED_COLUMNS = {("app_users", "password_hashes_json")}

EXIT_OK, EXIT_FAIL, EXIT_GUARD = 0, 1, 2

log = logging.getLogger("backup")
_SECRETS: list[str] = []


# --------------------------------------------------------------------------
# Util
# --------------------------------------------------------------------------
def redact(text: str) -> str:
    for s in _SECRETS:
        if s and len(s) >= 4:
            text = text.replace(s, "***")
    return re.sub(r"(postgres(?:ql)?://[^:/\s]+:)[^@\s]+@", r"\1***@", text)


class RedactFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = redact(str(record.getMessage()))
        record.args = ()
        return True


def setup_logging() -> None:
    logs = HERE / "logs"
    logs.mkdir(exist_ok=True)
    fname = logs / f"backup_{dt.date.today():%Y%m%d}.log"
    fmt = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    for h in (logging.FileHandler(fname, encoding="utf-8"), logging.StreamHandler()):
        h.setFormatter(fmt)
        h.addFilter(RedactFilter())
        root.addHandler(h)


def qident(name: str) -> str:
    return "[" + name.replace("]", "]]") + "]"


def mirror_name(table: str) -> str:
    return f"{qident(MIRROR_SCHEMA)}.{qident(table)}"


def staging_name(table: str) -> str:
    return f"{qident(MIRROR_SCHEMA)}.{qident('__stg_' + table)}"


def load_config() -> dict:
    load_dotenv(HERE / ".env")
    cfg = {
        "pg_url": os.getenv("SUPABASE_BACKUP_DB_URL", "").strip(),
        "sql_server": os.getenv("SQLSERVER_SERVER", r"localhost\SQLEXPRESS").strip(),
        "sql_db": os.getenv("SQLSERVER_DATABASE", "TwintechBackup").strip(),
        "retention": int(os.getenv("BACKUP_RETENTION_DAYS", "30")),
        "backup_dir": os.getenv("BACKUP_DIR", "").strip(),
    }
    if not cfg["pg_url"]:
        raise SystemExit("SUPABASE_BACKUP_DB_URL belum diisi di local-backup/.env")
    if not re.fullmatch(r"[A-Za-z0-9_]+", cfg["sql_db"]):
        raise SystemExit("SQLSERVER_DATABASE hanya boleh huruf/angka/underscore")
    m = re.match(r"postgres(?:ql)?://[^:/\s]+:([^@\s]+)@", cfg["pg_url"])
    if m:
        _SECRETS.append(m.group(1))
    return cfg


def sqlserver_conn_str(cfg: dict, database: str) -> str:
    return (
        "Driver={ODBC Driver 18 for SQL Server};"
        f"Server={cfg['sql_server']};Database={database};"
        "Trusted_Connection=yes;Encrypt=yes;TrustServerCertificate=yes"
    )


# --------------------------------------------------------------------------
# Pemetaan tipe
# --------------------------------------------------------------------------
class Col:
    def __init__(self, row: dict):
        self.name: str = row["column_name"]
        self.data_type: str = row["data_type"]
        self.udt: str = row["udt_name"]
        self.precision = row["numeric_precision"]
        self.scale = row["numeric_scale"]
        self.sql_type = self._map()
        self.is_max = self.sql_type in ("NVARCHAR(MAX)", "VARBINARY(MAX)")

    def _map(self) -> str:
        t, u = self.data_type, self.udt
        if t == "ARRAY" or t in ("json", "jsonb"):
            return "NVARCHAR(MAX)"
        if t == "uuid":
            return "UNIQUEIDENTIFIER"
        if t in ("text", "character varying", "character", "citext"):
            return "NVARCHAR(MAX)"
        if t == "integer":
            return "INT"
        if t == "bigint":
            return "BIGINT"
        if t == "smallint":
            return "SMALLINT"
        if t == "numeric":
            if self.precision is None:
                return "DECIMAL(38,10)"
            return f"DECIMAL({min(int(self.precision), 38)},{min(int(self.scale or 0), 38)})"
        if t == "real":
            return "REAL"
        if t == "double precision":
            return "FLOAT"
        if t == "boolean":
            return "BIT"
        if t == "timestamp without time zone":
            return "DATETIME2(7)"
        if t == "timestamp with time zone":
            return "DATETIMEOFFSET(7)"
        if t == "date":
            return "DATE"
        if t == "bytea":
            return "VARBINARY(MAX)"
        if t == "USER-DEFINED":
            return "NVARCHAR(100)"  # enum
        return "NVARCHAR(MAX)"

    def convert(self, v):
        if v is None:
            return None
        if self.data_type == "ARRAY" or self.data_type in ("json", "jsonb"):
            return json.dumps(v, default=str, ensure_ascii=False)
        if isinstance(v, uuid.UUID):
            return str(v)
        if isinstance(v, (dt.datetime, dt.date, dt.time)):
            return v.isoformat()
        if isinstance(v, memoryview):
            return bytes(v)
        if isinstance(v, decimal.Decimal) and not v.is_finite():
            return None
        if self.sql_type == "NVARCHAR(100)" and not isinstance(v, str):
            return str(v)
        if self.sql_type == "NVARCHAR(MAX)" and not isinstance(v, str):
            return str(v)
        return v


# --------------------------------------------------------------------------
# Supabase (sumber, read-only)
# --------------------------------------------------------------------------
def open_source(cfg: dict) -> "psycopg.Connection":
    conn = psycopg.connect(cfg["pg_url"], sslmode="require", connect_timeout=20)
    conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
    conn.read_only = True
    return conn


def read_schema(src) -> dict[str, list[Col]]:
    with src.cursor(row_factory=psycopg.rows.dict_row) as cur:
        cur.execute(
            """
            SELECT t.table_name
            FROM information_schema.tables t
            WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
            ORDER BY t.table_name
            """
        )
        tables = [r["table_name"] for r in cur.fetchall()]
        schema: dict[str, list[Col]] = {}
        for tbl in tables:
            cur.execute(
                """
                SELECT column_name, data_type, udt_name, numeric_precision, numeric_scale
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = %s
                ORDER BY ordinal_position
                """,
                (tbl,),
            )
            cols = [Col(r) for r in cur.fetchall() if (tbl, r["column_name"]) not in EXCLUDED_COLUMNS]
            if cols:
                schema[tbl] = cols
    return schema


def source_counts(src, schema: dict[str, list[Col]]) -> dict[str, int]:
    counts: dict[str, int] = {}
    with src.cursor() as cur:
        for tbl in schema:
            cur.execute(
                psycopg.sql.SQL("SELECT count(*) FROM public.{}").format(psycopg.sql.Identifier(tbl))
            )
            counts[tbl] = int(cur.fetchone()[0])
    return counts


# --------------------------------------------------------------------------
# SQL Server (tujuan)
# --------------------------------------------------------------------------
def ensure_database(cfg: dict) -> None:
    conn = pyodbc.connect(sqlserver_conn_str(cfg, "master"), autocommit=True)
    try:
        cur = conn.cursor()
        cur.execute("SELECT DB_ID(?)", cfg["sql_db"])
        if cur.fetchone()[0] is None:
            log.info("Membuat database %s (belum ada)", cfg["sql_db"])
            cur.execute(f"CREATE DATABASE {qident(cfg['sql_db'])}")
    finally:
        conn.close()


def ensure_meta(dst) -> None:
    cur = dst.cursor()
    cur.execute(
        f"IF SCHEMA_ID(N'{MIRROR_SCHEMA}') IS NULL EXEC(N'CREATE SCHEMA {qident(MIRROR_SCHEMA)}')"
    )
    cur.execute(
        f"""
        IF OBJECT_ID(N'{MIRROR_SCHEMA}.{LOG_TABLE}', N'U') IS NULL
        CREATE TABLE {qident(MIRROR_SCHEMA)}.{qident(LOG_TABLE)} (
            id BIGINT IDENTITY(1,1) PRIMARY KEY,
            run_id UNIQUEIDENTIFIER NOT NULL,
            run_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
            table_name NVARCHAR(200) NOT NULL,
            source_rows BIGINT NULL,
            target_rows BIGINT NULL,
            status NVARCHAR(30) NOT NULL,
            error NVARCHAR(MAX) NULL
        )
        """
    )
    dst.commit()


def write_log(cfg: dict, run_id: str, table: str, src_rows, dst_rows, status: str, error: str | None = None) -> None:
    """Log lewat koneksi autocommit sendiri supaya tetap tersimpan walau transaksi utama rollback."""
    try:
        c = pyodbc.connect(sqlserver_conn_str(cfg, cfg["sql_db"]), autocommit=True)
        try:
            c.cursor().execute(
                f"INSERT INTO {qident(MIRROR_SCHEMA)}.{qident(LOG_TABLE)} "
                "(run_id, table_name, source_rows, target_rows, status, error) VALUES (?,?,?,?,?,?)",
                run_id, table, src_rows, dst_rows, status, redact(error)[:4000] if error else None,
            )
        finally:
            c.close()
    except Exception as exc:  # noqa: BLE001 - log tidak boleh menggagalkan backup
        log.warning("Gagal menulis backup_run_log: %s", redact(str(exc)))


def mirror_counts(dst, schema: dict[str, list[Col]]) -> dict[str, int | None]:
    out: dict[str, int | None] = {}
    cur = dst.cursor()
    for tbl in schema:
        cur.execute(f"SELECT OBJECT_ID(N'{MIRROR_SCHEMA}.{tbl.replace(chr(39), chr(39) * 2)}', N'U')")
        if cur.fetchone()[0] is None:
            out[tbl] = None
        else:
            cur.execute(f"SELECT COUNT_BIG(*) FROM {mirror_name(tbl)}")
            out[tbl] = int(cur.fetchone()[0])
    return out


def create_table_sql(full_name: str, cols: list[Col]) -> str:
    # Semua kolom NULL-able & tanpa PK: mirror adalah salinan, bukan sumber kebenaran.
    body = ",\n  ".join(f"{qident(c.name)} {c.sql_type} NULL" for c in cols)
    return f"CREATE TABLE {full_name} (\n  {body}\n)"


def load_staging(src, dst, tbl: str, cols: list[Col]) -> int:
    stg = staging_name(tbl)
    cur = dst.cursor()
    cur.execute(f"IF OBJECT_ID(N'{MIRROR_SCHEMA}.__stg_{tbl}', N'U') IS NOT NULL DROP TABLE {stg}")
    cur.execute(create_table_sql(stg, cols))
    dst.commit()

    col_sql = ", ".join(qident(c.name) for c in cols)
    insert = f"INSERT INTO {stg} ({col_sql}) VALUES ({', '.join('?' for _ in cols)})"
    pg_cols = psycopg.sql.SQL(", ").join(psycopg.sql.Identifier(c.name) for c in cols)
    query = psycopg.sql.SQL("SELECT {} FROM public.{}").format(pg_cols, psycopg.sql.Identifier(tbl))

    ins = dst.cursor()
    ins.fast_executemany = True
    if any(c.is_max for c in cols):
        sizes = []
        for c in cols:
            if c.sql_type == "NVARCHAR(MAX)":
                sizes.append((pyodbc.SQL_WVARCHAR, 0, 0))
            elif c.sql_type == "VARBINARY(MAX)":
                sizes.append((pyodbc.SQL_VARBINARY, 0, 0))
            else:
                sizes.append(None)
        try:
            ins.setinputsizes(sizes)
        except Exception:  # noqa: BLE001
            log.debug("setinputsizes tidak didukung, lanjut tanpa")

    total = 0
    with src.cursor(name=f"bk_{uuid.uuid4().hex[:12]}") as scur:
        scur.itersize = BATCH_SIZE
        scur.execute(query)
        while True:
            rows = scur.fetchmany(BATCH_SIZE)
            if not rows:
                break
            batch = [tuple(c.convert(v) for c, v in zip(cols, row)) for row in rows]
            ins.executemany(insert, batch)
            total += len(batch)
    dst.commit()
    return total


def swap_into_mirror(dst, tbl: str, cols: list[Col], expected: int) -> int:
    """Isi mirror diganti dari staging dalam satu transaksi (dipanggil di dalam transaksi besar)."""
    cur = dst.cursor()
    mir = mirror_name(tbl)
    safe = tbl.replace("'", "''")
    cur.execute(f"SELECT OBJECT_ID(N'{MIRROR_SCHEMA}.{safe}', N'U')")
    if cur.fetchone()[0] is None:
        cur.execute(create_table_sql(mir, cols))
    else:
        # hanya ADD kolom baru; kolom lama di mirror tidak pernah di-DROP
        cur.execute(
            "SELECT c.name FROM sys.columns c WHERE c.object_id = OBJECT_ID(?)",
            f"{MIRROR_SCHEMA}.{tbl}",
        )
        existing = {r[0].lower() for r in cur.fetchall()}
        for c in cols:
            if c.name.lower() not in existing:
                log.info("Kolom baru ditambahkan di mirror: %s.%s", tbl, c.name)
                cur.execute(f"ALTER TABLE {mir} ADD {qident(c.name)} {c.sql_type} NULL")
    col_sql = ", ".join(qident(c.name) for c in cols)
    cur.execute(f"DELETE FROM {mir}")  # hanya mirror lokal, di dalam transaksi
    cur.execute(f"INSERT INTO {mir} ({col_sql}) SELECT {col_sql} FROM {staging_name(tbl)}")
    cur.execute(f"SELECT COUNT_BIG(*) FROM {mir}")
    n = int(cur.fetchone()[0])
    if n != expected:
        raise RuntimeError(f"Jumlah baris mirror {tbl} ({n}) != sumber ({expected})")
    cur.execute(f"DROP TABLE {staging_name(tbl)}")
    return n


# --------------------------------------------------------------------------
# Guard & .bak
# --------------------------------------------------------------------------
def check_guard(src_counts: dict[str, int], mir_counts: dict[str, int | None]) -> list[str]:
    problems: list[str] = []
    if not src_counts:
        problems.append("Tidak ada tabel terbaca dari sumber.")
        return problems
    if sum(src_counts.values()) == 0:
        problems.append("Seluruh tabel sumber kosong (0 baris).")
    for tbl, n in src_counts.items():
        prev = mir_counts.get(tbl)
        if prev is None:
            continue
        if n == 0 and prev > 0:
            problems.append(f"{tbl}: sumber 0 baris, backup sebelumnya {prev} baris.")
        elif prev >= MIN_ROWS_FOR_RATIO_GUARD and n < prev * DROP_RATIO_GUARD:
            problems.append(f"{tbl}: sumber {n} baris, turun >50% dari backup sebelumnya ({prev}).")
    return problems


def db_size_mb(cfg: dict) -> float:
    c = pyodbc.connect(sqlserver_conn_str(cfg, cfg["sql_db"]), autocommit=True)
    try:
        cur = c.cursor()
        cur.execute("SELECT SUM(CAST(size AS BIGINT)) * 8.0 / 1024 FROM sys.database_files WHERE type = 0")
        return float(cur.fetchone()[0] or 0)
    finally:
        c.close()


def native_backup(cfg: dict) -> Path | None:
    c = pyodbc.connect(sqlserver_conn_str(cfg, "master"), autocommit=True)
    try:
        cur = c.cursor()
        bdir = cfg["backup_dir"]
        if not bdir:
            cur.execute("SELECT CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS NVARCHAR(500))")
            bdir = cur.fetchone()[0]
            if not bdir:
                log.error("BACKUP_DIR kosong dan default backup path instance tidak ditemukan. Isi BACKUP_DIR di .env.")
                return None
        Path(bdir).mkdir(parents=True, exist_ok=True)
        fname = f"{cfg['sql_db']}_{dt.datetime.now():%Y%m%d_%H%M%S}.bak"
        full = str(Path(bdir) / fname)
        # Express tidak mendukung WITH COMPRESSION
        cur.execute(
            f"BACKUP DATABASE {qident(cfg['sql_db'])} TO DISK = ? WITH INIT, CHECKSUM, STATS = 10",
            full,
        )
        while cur.nextset():
            pass
        log.info("File backup dibuat: %s", full)
        cfg["_bdir"] = bdir
        return Path(full)
    finally:
        c.close()


def purge_old_backups(cfg: dict, bdir: str) -> None:
    cutoff = dt.datetime.now() - dt.timedelta(days=cfg["retention"])
    for f in Path(bdir).glob(f"{cfg['sql_db']}_*.bak"):
        try:
            if dt.datetime.fromtimestamp(f.stat().st_mtime) < cutoff:
                f.unlink()
                log.info("Menghapus backup lama (> %s hari): %s", cfg["retention"], f.name)
        except OSError as exc:
            log.warning("Gagal menghapus %s: %s", f.name, exc)


# --------------------------------------------------------------------------
# Mode
# --------------------------------------------------------------------------
def acquire_lock() -> Path:
    lock = HERE / ".backup.lock"
    if lock.exists() and (dt.datetime.now().timestamp() - lock.stat().st_mtime) < 6 * 3600:
        raise SystemExit("Backup lain sedang berjalan (.backup.lock). Hapus file itu jika yakin tidak ada.")
    lock.write_text(str(os.getpid()))
    return lock


def run_verify(cfg: dict) -> int:
    src = open_source(cfg)
    try:
        schema = read_schema(src)
        s_counts = source_counts(src, schema)
    finally:
        src.rollback()
        src.close()
    dst = pyodbc.connect(sqlserver_conn_str(cfg, cfg["sql_db"]))
    try:
        m_counts = mirror_counts(dst, schema)
    finally:
        dst.close()
    bad = 0
    for tbl in schema:
        s, m = s_counts[tbl], m_counts[tbl]
        flag = "OK  " if s == m else "BEDA"
        bad += s != m
        log.info("%s %-28s sumber=%s mirror=%s", flag, tbl, s, m)
    log.info("Verifikasi selesai: %d tabel berbeda (perbedaan wajar bila data berubah sejak backup terakhir).", bad)
    return EXIT_OK if bad == 0 else EXIT_FAIL


def run_backup(cfg: dict, dry_run: bool, force: bool) -> int:
    run_id = str(uuid.uuid4())
    src = open_source(cfg)
    try:
        schema = read_schema(src)
        s_counts = source_counts(src, schema)
        log.info("Sumber: %d tabel, %d baris total", len(schema), sum(s_counts.values()))

        m_counts: dict[str, int | None] = {t: None for t in schema}
        if not dry_run:
            ensure_database(cfg)
        try:
            probe = pyodbc.connect(sqlserver_conn_str(cfg, cfg["sql_db"]))
            try:
                m_counts = mirror_counts(probe, schema)
            finally:
                probe.close()
        except pyodbc.Error:
            if not dry_run:
                raise

        problems = check_guard(s_counts, m_counts)
        if problems and not force:
            for p in problems:
                log.error("GUARD: %s", p)
            log.error("Backup DIBATALKAN agar backup lama tidak tertimpa data kosong. Gunakan --force bila memang disengaja.")
            if not dry_run:
                write_log(cfg, run_id, "*", sum(s_counts.values()), None, "ABORTED_GUARD", "; ".join(problems))
            return EXIT_GUARD
        if dry_run:
            for t in schema:
                log.info("[dry-run] %-28s sumber=%s mirror_sekarang=%s", t, s_counts[t], m_counts[t])
            log.info("[dry-run] selesai, tidak ada yang ditulis.")
            return EXIT_OK

        dst = pyodbc.connect(sqlserver_conn_str(cfg, cfg["sql_db"]))
        try:
            ensure_meta(dst)
            loaded: dict[str, int] = {}
            for tbl, cols in schema.items():
                n = load_staging(src, dst, tbl, cols)
                if n != s_counts[tbl]:
                    raise RuntimeError(f"Staging {tbl}: {n} baris != sumber {s_counts[tbl]}")
                loaded[tbl] = n
                log.info("Staging %-28s %s baris", tbl, n)

            try:
                for tbl, cols in schema.items():
                    swap_into_mirror(dst, tbl, cols, s_counts[tbl])
                dst.commit()
            except Exception:
                dst.rollback()
                raise
            for tbl in schema:
                write_log(cfg, run_id, tbl, s_counts[tbl], loaded[tbl], "OK")
        except Exception as exc:  # noqa: BLE001
            log.error("Backup GAGAL, mirror sebelumnya tetap utuh: %s", redact(str(exc)))
            write_log(cfg, run_id, "*", sum(s_counts.values()), None, "FAILED", str(exc))
            return EXIT_FAIL
        finally:
            dst.close()
    finally:
        try:
            src.rollback()
        finally:
            src.close()

    size = db_size_mb(cfg)
    log.info("Ukuran database SQL Server: %.0f MB (batas Express 10 GB)", size)
    if size >= EXPRESS_WARN_MB:
        log.warning("PERINGATAN: ukuran database mendekati batas 10 GB SQL Server Express!")

    bak = native_backup(cfg)
    if bak is None:
        return EXIT_FAIL
    purge_old_backups(cfg, cfg["_bdir"])
    log.info("Backup selesai.")
    return EXIT_OK


def main() -> int:
    ap = argparse.ArgumentParser(description="Backup Supabase -> SQL Server Express")
    ap.add_argument("--dry-run", action="store_true", help="baca sumber & cek guard, tanpa menulis")
    ap.add_argument("--verify", action="store_true", help="bandingkan jumlah baris sumber vs mirror")
    ap.add_argument("--force", action="store_true", help="lewati guard backup kosong/turun drastis")
    args = ap.parse_args()

    setup_logging()
    cfg = load_config()
    lock = None
    try:
        if not (args.dry_run or args.verify):
            lock = acquire_lock()
        if args.verify:
            return run_verify(cfg)
        return run_backup(cfg, args.dry_run, args.force)
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001
        log.error("Error tak terduga: %s", redact(str(exc)))
        return EXIT_FAIL
    finally:
        if lock and lock.exists():
            lock.unlink()


if __name__ == "__main__":
    sys.exit(main())
