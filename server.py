"""Servidor local Wi-Fi + Sync SQLite do NexoFin para Apple iPhone (iOS PWA)."""

from __future__ import annotations

import argparse
import json
import mimetypes
import socket
import sqlite3
import webbrowser
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT_DIR = Path(__file__).resolve().parent
DEFAULT_DIST_DIR = ROOT_DIR / "dist"
DEFAULT_DB_PATH = ROOT_DIR / "data" / "nexofin.db"

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")


def detect_lan_ip() -> str:
    """Detecta o IPv4 local na rede Wi-Fi sem enviar pacotes externos."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.settimeout(0.4)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass

    try:
        _, _, ips = socket.gethostbyname_ex(socket.gethostname())
        for ip in ips:
            if not ip.startswith("127.") and ":" not in ip:
                return ip
    except OSError:
        pass

    return "127.0.0.1"


def init_db(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS vault (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                updated_at TEXT NOT NULL,
                payload TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS backups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                label TEXT NOT NULL,
                payload TEXT NOT NULL
            );
            """
        )
        conn.commit()


class VaultRepository:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        init_db(db_path)

    def get_health(self) -> dict[str, object]:
        with sqlite3.connect(self.db_path) as conn:
            row = conn.execute(
                "SELECT updated_at FROM vault WHERE id = 1"
            ).fetchone()
        return {
            "ok": True,
            "version": "1.0.0",
            "hasVault": row is not None,
            "updatedAt": row[0] if row else None,
        }

    def get_vault_raw(self) -> str | None:
        with sqlite3.connect(self.db_path) as conn:
            row = conn.execute(
                "SELECT payload FROM vault WHERE id = 1"
            ).fetchone()
        return str(row[0]) if row else None

    def save_vault_raw(self, payload_text: str, label: str = "auto") -> str:
        parsed = json.loads(payload_text)
        if not isinstance(parsed, dict) or "accounts" not in parsed:
            raise ValueError("Payload do cofre inválido")

        now = datetime.now(timezone.utc).isoformat()
        normalized = json.dumps(parsed, ensure_ascii=False)

        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                INSERT INTO vault (id, updated_at, payload)
                VALUES (1, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    updated_at = excluded.updated_at,
                    payload = excluded.payload;
                """,
                (now, normalized),
            )
            conn.execute(
                "INSERT INTO backups (created_at, label, payload) VALUES (?, ?, ?)",
                (now, label, normalized),
            )
            # Mantém apenas os últimos 30 snapshots
            conn.execute(
                """
                DELETE FROM backups
                WHERE id NOT IN (
                    SELECT id FROM backups ORDER BY id DESC LIMIT 30
                );
                """
            )
            conn.commit()
        return now

    def list_backups(self) -> list[dict[str, object]]:
        with sqlite3.connect(self.db_path) as conn:
            rows = conn.execute(
                "SELECT id, created_at, label, length(payload) FROM backups ORDER BY id DESC LIMIT 30"
            ).fetchall()
        return [
            {
                "id": r[0],
                "createdAt": r[1],
                "label": r[2],
                "sizeBytes": r[3],
            }
            for r in rows
        ]


def make_handler(dist_dir: Path, repo: VaultRepository, port: int):
    dist_resolved = dist_dir.resolve()

    class NexoFinHandler(BaseHTTPRequestHandler):
        server_version = "NexoFinSync/1.0"

        def log_message(self, format: str, *args: object) -> None:
            # Log compacto e limpo
            print(f"[{self.address_string()}] {format % args}")

        def _send_json(self, status: int, data: object) -> None:
            body = json.dumps(data, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self) -> None:
            self.send_response(HTTPStatus.NO_CONTENT)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, PUT, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/health":
                self._send_json(HTTPStatus.OK, repo.get_health())
                return

            if path == "/api/network-info":
                lan_ip = detect_lan_ip()
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "host": lan_ip,
                        "port": port,
                        "lanUrl": f"http://{lan_ip}:{port}",
                        "localUrl": f"http://127.0.0.1:{port}",
                    },
                )
                return

            if path == "/api/vault":
                raw = repo.get_vault_raw()
                if raw is None:
                    self._send_json(
                        HTTPStatus.NOT_FOUND,
                        {"error": "Nenhum cofre salvo no PC ainda."},
                    )
                    return
                body = raw.encode("utf-8")
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return

            if path == "/api/backups":
                self._send_json(HTTPStatus.OK, {"backups": repo.list_backups()})
                return

            if path.startswith("/api/"):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Rota desconhecida"})
                return

            self._serve_static(path)

        def do_PUT(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path != "/api/vault":
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Rota desconhecida"})
                return

            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 20 * 1024 * 1024:
                    raise ValueError("Tamanho de payload inválido")
                raw_bytes = self.rfile.read(length)
                saved_at = repo.save_vault_raw(raw_bytes.decode("utf-8"))
                self._send_json(
                    HTTPStatus.OK, {"ok": True, "updatedAt": saved_at}
                )
            except (ValueError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

        def _serve_static(self, req_path: str) -> None:
            if not dist_resolved.exists():
                self._send_json(
                    HTTPStatus.SERVICE_UNAVAILABLE,
                    {
                        "error": "Pasta dist/ não encontrada. Execute 'npm run build' antes."
                    },
                )
                return

            rel = req_path.lstrip("/") or "index.html"
            candidate = (dist_resolved / rel).resolve()
            if not str(candidate).startswith(str(dist_resolved)) or not candidate.is_file():
                # SPA fallback
                candidate = dist_resolved / "index.html"

            if not candidate.is_file():
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "index.html ausente"})
                return

            mime, _ = mimetypes.guess_type(str(candidate))
            if candidate.suffix == ".webmanifest":
                mime = "application/manifest+json"
            data = candidate.read_bytes()

            self.send_response(HTTPStatus.OK)
            self.send_header(
                "Content-Type",
                f"{mime or 'application/octet-stream'}"
                + ("; charset=utf-8" if (mime or "").startswith("text/") or mime == "application/javascript" else ""),
            )
            self.send_header("Content-Length", str(len(data)))
            if candidate.name in ("sw.js", "index.html"):
                self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(data)

    return NexoFinHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="NexoFin Local Wi-Fi + Sync Server")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--dist", type=Path, default=DEFAULT_DIST_DIR)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()

    repo = VaultRepository(args.db)
    handler = make_handler(args.dist, repo, args.port)
    server = ThreadingHTTPServer((args.host, args.port), handler)

    lan_ip = detect_lan_ip()
    local_url = f"http://127.0.0.1:{args.port}/?install=1"
    lan_url = f"http://{lan_ip}:{args.port}"

    print("=" * 60)
    print("NexoFin — Servidor Wi-Fi & Backup SQLite para iPhone")
    print(f"  No seu iPhone 16 (mesmo Wi-Fi): {lan_url}")
    print(f"  No PC (QR Code de instalação) : {local_url}")
    print(f"  Banco SQLite                  : {args.db}")
    print("Pressione Ctrl+C para encerrar.")
    print("=" * 60)

    if not args.no_open:
        webbrowser.open(local_url)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nEncerrando servidor NexoFin...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
