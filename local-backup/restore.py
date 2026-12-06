#!/usr/bin/env python3
"""
Restore AMAN dari mirror SQL Server -> PostgreSQL (insert-only).

- Tanpa --confirm: hanya laporan (jumlah baris mirror vs target), TIDAK menulis apa pun.
- Dengan --confirm: INSERT ... ON CONFLICT DO NOTHING => baris yang sudah ada tidak ditimpa,
  hanya baris yang hilang yang ditambahkan. Tidak ada DELETE/UPDATE/TRUNCATE/DROP.
- Memakai RESTORE_DB_URL (role yang punya hak INSERT, BUKAN backup_reader).
- Tabel app_users TIDAK direstore (hash password sengaja tidak disalin ke laptop).

Pakai:
  python restore.py                       # laporan
  python restore.py --table projects --confirm
  python restore.py --confirm             # semua tabel (urutan sesuai nama; FK bisa
                                          # butuh dijalankan 2x bila ada ketergantungan)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import psycopg
import psycopg.rows
import psycopg.sql
import pyodbc
from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
MIRROR_SCHEMA = "supabase_mirror"
SKIP_TABLES = {"app_users", "backup_run_log", "_prisma_migrations"}
BATCH = 2000


def qident(n: str) -> str:
    return "[" + n.replace("]", "]]") + "]"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--table", action="append", help="batasi ke tabel tertentu (boleh berulang)")
    ap.add_argument("--confirm", action="store_true", help="benar-benar insert baris yang hilang")
    args = ap.parse_args()

    load_dotenv(HERE / ".env")
    url = os.getenv("RESTORE_DB_URL", "").strip()
    server = os.getenv("SQLSERVER_SERVER", r"localhost\SQLEXPRESS")
    db = os.getenv("SQLSERVER_DATABASE", "TwintechBackup")
    if not url:
        print("RESTORE_DB_URL belum diisi di local-backup/.env (role dengan hak INSERT).")
        return 1

    dst = pyodbc.connect(
        "Driver={ODBC Driver 18 for SQL Server};"
        f"Server={server};Database={db};Trusted_Connection=yes;Encrypt=yes;TrustServerCertificate=yes"
    )
    pg = psycopg.connect(url, sslmode="require", connect_timeout=20)
    try:
        cur = dst.cursor()
        cur.execute(
            "SELECT t.name FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id "
            "WHERE s.name = ? AND t.name NOT LIKE '\\_\\_stg\\_%' ESCAPE '\\' ORDER BY t.name",
            MIRROR_SCHEMA,
        )
        tables = [r[0] for r in cur.fetchall() if r[0] not in SKIP_TABLES]
        if args.table:
            tables = [t for t in tables if t in set(args.table)]

        total_added = 0
        for tbl in tables:
            with pg.cursor(row_factory=psycopg.rows.dict_row) as pc:
                pc.execute(
                    """
                    SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS ftype,
                           t.typcategory AS cat, t.typname AS typname
                    FROM pg_attribute a
                    JOIN pg_type t ON t.oid = a.atttypid
                    WHERE a.attrelid = to_regclass(%s) AND a.attnum > 0 AND NOT a.attisdropped
                    """,
                    (f"public.{psycopg.sql.Identifier(tbl).as_string(pg)}",),
                )
                pg_cols = {r["name"]: r for r in pc.fetchall()}
                if not pg_cols:
                    print(f"- {tbl}: tidak ada di target, dilewati")
                    continue
                pc.execute(psycopg.sql.SQL("SELECT count(*) AS n FROM public.{}").format(psycopg.sql.Identifier(tbl)))
                target_n = pc.fetchone()["n"]

            cur.execute(f"SELECT COUNT_BIG(*) FROM {qident(MIRROR_SCHEMA)}.{qident(tbl)}")
            mirror_n = cur.fetchone()[0]
            print(f"- {tbl}: mirror={mirror_n} target={target_n}")
            if not args.confirm or mirror_n == 0:
                continue

            cur.execute(f"SELECT * FROM {qident(MIRROR_SCHEMA)}.{qident(tbl)}")
            m_cols = [d[0] for d in cur.description]
            use = [c for c in m_cols if c in pg_cols]
            exprs = []
            for c in use:
                info = pg_cols[c]
                exprs.append(psycopg.sql.SQL("%s::{}").format(psycopg.sql.SQL(info["ftype"])))
            stmt = psycopg.sql.SQL("INSERT INTO public.{} ({}) VALUES ({}) ON CONFLICT DO NOTHING").format(
                psycopg.sql.Identifier(tbl),
                psycopg.sql.SQL(", ").join(psycopg.sql.Identifier(c) for c in use),
                psycopg.sql.SQL(", ").join(exprs),
            )
            idx = [m_cols.index(c) for c in use]
            added = 0
            with pg.cursor() as pc:
                while True:
                    rows = cur.fetchmany(BATCH)
                    if not rows:
                        break
                    for row in rows:
                        vals = []
                        for c, i in zip(use, idx):
                            v = row[i]
                            if v is not None and pg_cols[c]["cat"] == "A":  # array disimpan sebagai JSON
                                v = json.loads(v)
                            vals.append(v)
                        pc.execute(stmt, vals)
                        added += pc.rowcount
            pg.commit()
            total_added += added
            print(f"  -> {added} baris ditambahkan di {tbl}")

        print(f"Selesai. Total baris ditambahkan: {total_added}" if args.confirm else "Mode laporan: tidak ada perubahan.")
        return 0
    finally:
        pg.close()
        dst.close()


if __name__ == "__main__":
    sys.exit(main())
