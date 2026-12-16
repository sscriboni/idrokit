#!/usr/bin/env python3
"""
Script di deploy FTP/FTPS per IdroKit (libreria standard Python, zero dipendenze).
Legge le credenziali da ftp_config.json (ignorato da git) e carica sw.js per ultimo
per evitare stati di cache misti durante il rilascio.

Uso:
  python scripts/deploy_ftp.py --dry-run
  python scripts/deploy_ftp.py
"""

import argparse
import ftplib
import json
import os
import posixpath
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "ftp_config.json"


def ensure_remote_dir(ftp: ftplib.FTP, remote_dir: str, created_cache: set) -> None:
    if remote_dir in created_cache or remote_dir in ("", "/"):
        return
    parts = [p for p in remote_dir.split("/") if p]
    current = "/" if remote_dir.startswith("/") else ""
    for part in parts:
        current = posixpath.join(current, part) if current else part
        if current in created_cache:
            continue
        try:
            ftp.mkd(current)
        except ftplib.error_perm:
            pass
        created_cache.add(current)


def collect_files(local_dir: Path, remote_base: str):
    normal_files = []
    sw_files = []
    for dirpath, _, filenames in os.walk(local_dir):
        for fname in filenames:
            if fname in ("ftp_config.json", ".DS_Store", "Thumbs.db"):
                continue
            full = Path(dirpath) / fname
            rel = full.relative_to(local_dir).as_posix()
            remote = posixpath.join(remote_base, rel)
            if fname == "sw.js":
                sw_files.append((full, remote))
            else:
                normal_files.append((full, remote))
    return normal_files + sw_files


def main() -> int:
    parser = argparse.ArgumentParser(description="Deploy IdroKit via FTP/FTPS")
    parser.add_argument("--dry-run", action="store_true", help="Mostra i file senza caricarli")
    args = parser.parse_args()

    if not CONFIG_PATH.is_file():
        print(f"Errore: manca {CONFIG_PATH}. Copia ftp_config.example.json in ftp_config.json.", file=sys.stderr)
        return 1

    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    public_plan = collect_files(ROOT / "public", cfg["remote_public_dir"])

    private_plan = []
    private_dir = cfg.get("remote_private_dir") or cfg["remote_public_dir"]
    private_plan.extend(collect_files(ROOT / "api_src", posixpath.join(private_dir, "api_src")))
    if (ROOT / "config" / "config.php").is_file():
        private_plan.append((ROOT / "config" / "config.php", posixpath.join(private_dir, "config/config.php")))
    if (ROOT / "config" / ".htaccess").is_file():
        private_plan.append((ROOT / "config" / ".htaccess", posixpath.join(private_dir, "config/.htaccess")))

    plan = private_plan + public_plan

    if args.dry_run:
        print(f"[DRY-RUN] {len(plan)} file da caricare (sw.js per ultimo):")
        for local, remote in plan:
            print(f"  {local.relative_to(ROOT).as_posix()} -> {remote}")
        return 0

    ftp_cls = ftplib.FTP_TLS if cfg.get("ftps", True) else ftplib.FTP
    with ftp_cls() as ftp:
        ftp.connect(cfg["host"], int(cfg.get("port", 21)), timeout=20)
        ftp.login(cfg["user"], cfg["password"])
        if isinstance(ftp, ftplib.FTP_TLS):
            ftp.prot_p()

        created = set()
        for local, remote in plan:
            remote_dir = posixpath.dirname(remote)
            ensure_remote_dir(ftp, remote_dir, created)
            with open(local, "rb") as fh:
                ftp.storbinary(f"STOR {remote}", fh)
            print(f"Caricato: {remote}")

    print("Deploy completato con successo.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
