"""Bundle only dashboard UI files for the private Worker. Never include production data."""

from pathlib import Path
import base64
import gzip
import json
import subprocess

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "motionos/web"
OUT = HERE.parent / ".qa/cloudflare"


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    files = {}
    for src in [
        *(
            WEB / name
            for name in (
                "index.html",
                "studio.css",
                "studios.css",
                "app.js",
                "studios.js",
                "assets/logo.svg",
                "assets/jakarta.woff2",
            )
        ),
        *sorted((WEB / "assets").glob("*.jpg")),
    ]:
        path = "/" + src.relative_to(WEB).as_posix()
        mime = {
            ".html": "text/html; charset=utf-8",
            ".js": "application/javascript",
            ".css": "text/css",
            ".svg": "image/svg+xml",
            ".woff2": "font/woff2",
            ".jpg": "image/jpeg",
        }[src.suffix]
        data = src.read_bytes()
        if path == "/index.html":
            path = "/"
            data = data.replace(
                b'<div class="sidebar-end">',
                b'<div class="sidebar-end"><form method="post" action="/_logout"><button type="submit">Keluar dari studio</button></form>',
            )
        if src.suffix == ".jpg":
            data = subprocess.check_output(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    src,
                    "-vf",
                    "scale=270:480",
                    "-q:v",
                    "7",
                    "-f",
                    "mjpeg",
                    "pipe:1",
                ]
            )
        compressed = src.suffix not in (".jpg", ".woff2")
        if compressed:
            data = gzip.compress(data, mtime=0)
        files[path] = [mime, base64.b64encode(data).decode(), compressed]
    login = (HERE / "login.html").read_text()
    (OUT / "ui.mjs").write_text(
        "export const login="
        + json.dumps(login)
        + ",files="
        + json.dumps(files)
        + ";\n"
    )
    (OUT / "worker.mjs").write_bytes((HERE / "worker.mjs").read_bytes())


if __name__ == "__main__":
    build()
