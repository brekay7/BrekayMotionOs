"""Single-user web studio. Only the serial worker starts the film engine."""

import argparse
from functools import lru_cache
from io import BytesIO
from PIL import Image
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
from threading import Condition, Thread
import uuid

from .__main__ import save
from . import characters, voices, direction, gemini
from urllib.parse import parse_qs, urlsplit
from .models import MODELS, ROOT
from .story import source_for, style_for, validate_episode, clean, STYLES

WEB = ROOT / "motionos/web"
OUTPUT = ROOT / "outputs"
VOICES = voices.LOCAL
FILES = {
    "thumbnail.png",
    "card.jpg",
    "final-video.mp4",
    "voiceover.wav",
    "effects.wav",
    "music.wav",
    "subtitles.srt",
    "story.json",
    "quality-report.json",
}
STAGES = dict(
    story=5, narration=16, mix=40, render=45, export=87, quality=93, review=99
)
REF = r"(?:episode-[a-z0-9-]+|brekay-pilot-001)~v[0-9]{3,5}"
ACTIVE = ("queued", "running", "stopping")


def read(file):
    return json.loads(file.read_text(encoding="utf-8"))


def reference(path):
    return path.parent.parent.name + "~" + path.name


def location(ref):
    if not isinstance(ref, str) or not re.fullmatch(REF, ref):
        raise ValueError("Versi proyek tidak dikenal.")
    slug, version = ref.split("~")
    path = OUTPUT / slug / "film" / version
    if path.resolve() != path or not path.is_dir():
        raise ValueError("Versi proyek tidak ditemukan.")
    return path


def projects():
    result = []
    for file in OUTPUT.glob("*/film/v*/manifest.json"):
        folder = file.parent
        try:
            ref = reference(folder)
            location(ref)
            info = read(file)
            if info["status"] not in ("technical_pass", "draft"):
                continue
            ready = info["status"] == "technical_pass"
            if ready and not (folder / "final-video.mp4").is_file():
                continue
            if not (folder / "thumbnail.png").is_file():
                continue
            pilot = ref.startswith("brekay-pilot")
            if pilot and folder.name != "v002":
                continue
            result.append(
                dict(
                    ref=ref,
                    topic="Kok, gambar diam bisa bergerak?" if pilot else info["topic"],
                    version=folder.name,
                    style=info.get("style", "pilot"),
                    voice="M4" if pilot else info["voice"],
                    character=info.get("character"),
                    speech=info.get("speech"),
                    ready=ready,
                    created=info["created"],
                    editable=not pilot,
                )
            )
        except (OSError, KeyError, ValueError, TypeError):
            continue
    return sorted(result, key=lambda row: row["created"], reverse=True)


def capabilities():
    checks = {
        "writer": (MODELS / "writer.gguf").is_file()
        and shutil.which("node") is not None
        and (ROOT / "node_modules/node-llama-cpp").exists(),
        "voice": (MODELS / "supertonic-3/onnx/tts.json").is_file(),
        "video": bool(
            shutil.which("ffmpeg")
            and shutil.which("ffprobe")
            and (ROOT / "node_modules/@fontsource-variable/plus-jakarta-sans").is_dir()
        ),
    }
    return checks


def validate_request(data):
    if not isinstance(data, dict) or set(data) - {
        "topic",
        "voice",
        "mode",
        "style",
        "notes",
        "source",
        "scenes",
        "character",
        "speech",
    }:
        raise ValueError("Formulir tidak dikenali.")
    for key in ("topic", "voice", "mode", "style", "notes", "source"):
        if not isinstance(data.get(key, ""), str):
            raise ValueError("Jenis kolom tidak sesuai.")
    style = data.get("style", "cosmic")
    actor = data.get("voice", "M4")
    mode = data.get("mode", "video")
    if style not in STYLES or actor not in VOICES or mode not in ("draft", "video"):
        raise ValueError("Pilih gaya, suara, dan mode yang tersedia.")
    character = (
        characters.validate(data["character"])
        if data.get("character") is not None
        else None
    )
    spec = voices.speech(
        data.get("speech", character["speech"] if character else voices.default(actor))
    )
    if character:
        character["speech"] = spec
    if mode == "video":
        voices.require(spec)
    source = data.get("source")
    notes = [s.strip() for s in data.get("notes", "").splitlines() if s.strip()]
    if len(notes) > 6 or any(len(s) > 500 for s in notes):
        raise ValueError("Catatan maksimal enam baris, masing-masing 500 karakter.")
    if source:
        path = location(source) / "story.json"
        if not path.is_file() or path.is_symlink():
            raise ValueError("Naskah sumber tidak tersedia.")
        base = read(path)
        if notes or data.get("topic", base["topic"]) != base["topic"]:
            raise ValueError("Gunakan video baru untuk mengganti topik atau catatan.")
    else:
        base = source_for(data.get("topic", ""))
        if notes:
            base = dict(topic=base["topic"], sources=["Catatan studio"], notes=notes)
    if any(not x.isprintable() for x in [base["topic"], *notes]):
        raise ValueError("Karakter kontrol tidak dapat dipakai.")
    style_for(base, style)
    story = None
    if source or "scenes" in data:
        story = validate_episode(
            dict(
                topic=base["topic"],
                notes=base["notes"],
                sources=base["sources"],
                scenes=data.get("scenes", base.get("scenes")),
            )
        )
    elif not notes and clean(base["topic"]) == clean("Kenapa langit berwarna biru?"):
        story = validate_episode(read(ROOT / "examples/langit/story.json"))
    return dict(
        topic=base["topic"],
        style=style,
        voice=spec["voice"],
        character=character,
        speech=spec,
        mode=mode,
        source=source,
        notes=notes,
        story=story,
    )


class Jobs:
    """Persist inputs separately from public state. Never accept a path or command."""

    def __init__(self):
        self.root = OUTPUT / ".studio"
        self.root.mkdir(exist_ok=True, parents=True)
        self.cv = Condition()
        self.jobs = {}
        self.process = None
        self.closing = False
        for f in self.root.glob("*/job.json"):
            job = read(f)
            if (
                not re.fullmatch("[0-9a-f]{32}", f.parent.name)
                or f.parent.name != job["id"]
            ):
                continue
            self.jobs[job["id"]] = job
            if job["status"] in ("running", "stopping"):
                self.update(
                    job,
                    status="failed",
                    error="Produksi terhenti saat server ditutup. Coba lagi untuk melanjutkan.",
                )
        self.jobs = dict(sorted(self.jobs.items(), key=lambda pair: pair[1]["created"]))

    def update(self, job, **values):
        job.update(values)
        save(self.root / job["id"] / "job.json", job)

    def snapshot(self):
        with self.cv:
            return [j.copy() for j in reversed(self.jobs.values())]

    def add(self, request):
        args = validate_request(request)
        with self.cv:
            if sum(j["status"] in ACTIVE for j in self.jobs.values()) >= 10:
                raise ValueError(
                    "Antrean penuh. Tunggu hingga salah satu produksi selesai."
                )
            ident = uuid.uuid4().hex
            folder = self.root / ident
            folder.mkdir()
            save(folder / "request.json", request)
            job = {
                k: args[k]
                for k in ("topic", "voice", "style", "mode", "character", "speech")
            }
            job.update(
                id=ident,
                created=datetime.now(timezone.utc).isoformat(),
                status="queued",
                progress=0,
                step="queue",
                ref=None,
            )
            self.update(job)
            self.jobs[ident] = job
            self.cv.notify()
            return job.copy()

    def action(self, ident, act):
        with self.cv:
            job = self.jobs.get(ident)
            if not job:
                raise ValueError("Produksi tidak ditemukan.")
            if act == "retry" and job["status"] in ("failed", "cancelled"):
                return self.add(read(self.root / ident / "request.json"))
            if act != "cancel" or job["status"] not in ACTIVE:
                raise ValueError("Status produksi sudah berubah.")
            if job["status"] == "queued":
                self.update(job, status="cancelled")
            elif job["status"] == "running":
                self.update(job, status="stopping")
                if self.process:
                    try:
                        os.killpg(self.process.pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
            return job.copy()

    def command(self, folder, args):
        cmd = [
            sys.executable,
            "-u",
            "-m",
            "motionos",
            "create",
            "--style",
            args["style"],
        ]
        profile = folder / "profile.json"
        save(profile, dict(character=args["character"], speech=args["speech"]))
        cmd.extend(["--profile", str(profile)])
        if args["mode"] == "draft":
            cmd.append("--draft-only")
        if args["story"]:
            save(folder / "story.json", args["story"])
            if args["source"]:
                origin = location(args["source"])
                if (origin / "cues.json").is_file() and (origin / "voice").is_dir():
                    shutil.copyfile(origin / "cues.json", folder / "cues.json")
                    (folder / "voice").mkdir(exist_ok=True)
                    for i in range(6):
                        name = f"{i:02}.wav"
                        file = origin / "voice" / name
                        if file.is_file() and file.resolve() == file:
                            shutil.copyfile(file, folder / "voice" / name)
            cmd.extend(["--from-story", str(folder / "story.json")])
        else:
            if args["notes"]:
                path = folder / "catatan.txt"
                path.write_text("\n".join(args["notes"]))
                cmd.extend(["--notes", str(path)])
            cmd.extend(["--", args["topic"]])
        return cmd

    def record(self, job, line):
        if line in STAGES:
            self.update(job, step=line, progress=STAGES[line], part=None)
        elif m := re.fullmatch(r"Sintesis ([1-6])", line):
            self.update(job, part=int(m[1]), progress=16 + int(m[1]) * 3)
        elif m := re.fullmatch(r"(Suara|Adegan) ([1-6])/6.*", line):
            i = int(m[2])
            self.update(
                job,
                part=i,
                progress=max(
                    job["progress"], 16 + i * 4 if m[1] == "Suara" else 45 + i * 7
                ),
            )
        elif line.startswith(str(OUTPUT) + "/"):
            path = Path(line)
            ref = reference(path)
            if re.fullmatch(REF, ref) and location(ref) == path:
                self.update(job, ref=ref)

    def execute(self, job):
        folder = self.root / job["id"]
        args = validate_request(read(folder / "request.json"))
        cmd = self.command(folder, args)
        with self.cv:
            if job["status"] == "stopping":
                return
            env = dict(
                os.environ,
                HF_HUB_OFFLINE="1",
                OMP_NUM_THREADS="3",
                OPENBLAS_NUM_THREADS="1",
            )
            if args["speech"]["engine"] != "gemini" or args["mode"] == "draft":
                env.pop("GEMINI_API_KEY", None)
            if args["speech"]["engine"] != "eleven_v4" or args["mode"] == "draft":
                env.pop("ELEVENLABS_API_KEY", None)
            proc = subprocess.Popen(
                cmd,
                cwd=ROOT,
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                errors="replace",
                start_new_session=True,
            )
            self.process = proc
        with proc, (folder / "run.log").open("w") as log:
            for line in proc.stdout:
                log.write(line)
                log.flush()
                with self.cv:
                    self.record(job, line.strip())
        if proc.returncode or not job["ref"]:
            raise RuntimeError("Produksi berhenti.")
        info = read(location(job["ref"]) / "manifest.json")
        if info["status"] not in ("technical_pass", "draft"):
            raise RuntimeError("Hasil belum lengkap.")

    def run(self):
        while True:
            with self.cv:
                self.cv.wait_for(
                    lambda: (
                        self.closing
                        or any(j["status"] == "queued" for j in self.jobs.values())
                    )
                )
                if self.closing:
                    return
                job = next(j for j in self.jobs.values() if j["status"] == "queued")
                self.update(job, status="running", step="preparing", progress=2)
            failed = False
            try:
                self.execute(job)
            except Exception as exc:
                failed = True
                print("Produksi", job["id"], str(exc)[:180], flush=True)
            with self.cv:
                self.process = None
                if job["status"] == "stopping":
                    self.update(job, status="cancelled")
                    if job.get("ref"):
                        f = location(job["ref"]) / "manifest.json"
                        if f.exists():
                            meta = read(f)
                            if meta["status"] == "running":
                                save(f, {**meta, "status": "cancelled"})
                elif failed:
                    self.update(job, status="failed", error=self.describe_error(job))
                else:
                    self.update(job, status="done", progress=100, step="done")

    def describe_error(self, job):
        path = self.root / job["id"] / "run.log"
        message = path.read_text() if path.exists() else ""
        if "Gemini" in message or "Google AI Studio" in message:
            return "Periksa akses model dan kuota Google AI Studio di Voice Studio."
        if "ElevenLabs" in message or "Eleven v4" in message:
            return (
                "Periksa kunci, Voice ID, kredit, dan akses Eleven v4 di Voice Studio."
            )
        if "terlalu panjang" in message:
            return (
                "Narasi adegan "
                + str((job.get("part") or 0) + 1)
                + " terlalu panjang. Ringkas kalimatnya dan render kembali."
            )
        if (
            "Model cerita belum tersedia" in message
            or "Siapkan model narasi" in message
        ):
            return "Model lokal belum tersedia. Periksa status mesin."
        return {
            "story": "Naskah AI belum sesuai. Coba topik yang lebih spesifik atau tambahkan catatan.",
            "quality": "Video belum lulus pemeriksaan teknis. Periksa naskah atau coba lagi.",
            "narration": "Narasi gagal. Periksa panjang kalimat dan pilihan suara.",
        }.get(job["step"], "Produksi gagal. Periksa kesiapan mesin dan coba lagi.")

    def stop(self):
        with self.cv:
            self.closing = True
            for job in self.jobs.values():
                if job["status"] == "running":
                    self.action(job["id"], "cancel")
            self.cv.notify_all()


@lru_cache(maxsize=40)
def card_image(path, modified):
    """List views need a small poster, not the full 1080p PNG."""
    buffer = BytesIO()
    with Image.open(path) as poster:
        poster.thumbnail((360, 640))
        poster.convert("RGB").save(buffer, "JPEG", quality=87)
    return buffer.getvalue()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def finish_headers(self, size, mime):
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(size))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Cache-Control",
            "private, max-age=3600" if self.path.startswith("/assets/") else "no-store",
        )
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'",
        )
        self.end_headers()

    def reply(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.finish_headers(len(body), "application/json; charset=utf-8")
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_asset(self, path, download=False):
        if not path.is_file() or path.is_symlink():
            return self.reply({"error": "Berkas tidak tersedia."}, 404)
        size = path.stat().st_size
        start, end = 0, size - 1
        requested = self.headers.get("Range")
        if requested:
            m = re.fullmatch(r"bytes=(\d{0,18})-(\d{0,18})", requested)
            if m and any(m.groups()):
                start = int(m[1]) if m[1] else max(0, size - int(m[2]))
                if m[1] and m[2]:
                    end = min(end, int(m[2]))
            else:
                start = size
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.finish_headers(0, "text/plain")
                return
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        self.send_header("Accept-Ranges", "bytes")
        if download:
            self.send_header(
                "Content-Disposition",
                f'attachment; filename="Brekay-{path.parent.name}-{path.name}"',
            )
        self.finish_headers(
            end - start + 1,
            mimetypes.guess_type(path.name)[0] or "application/octet-stream",
        )
        if self.command == "HEAD":
            return
        with path.open("rb") as src:
            src.seek(start)
            while start <= end:
                chunk = src.read(min(256 * 1024, end - start + 1))
                if not chunk:
                    break
                self.wfile.write(chunk)
                start += len(chunk)

    def do_GET(self):
        url = self.path.split("?")[0]
        try:
            if url == "/api/state":
                return self.reply(
                    dict(
                        jobs=self.server.jobs.snapshot(),
                        projects=projects(),
                        engine=capabilities(),
                        providers=voices.available(),
                        characters=characters.library(self.server.jobs.root),
                        template=characters.STARTERS[0],
                        sample=voices.SAMPLE,
                        emotions=direction.LABELS,
                        googleVoices=gemini.VOICES,
                    )
                )
            if url in ("/avatar.svg", "/avatar.png"):
                query = parse_qs(urlsplit(self.path).query)
                c = characters.validate(json.loads(query.get("c", ["null"])[0]))
                emotion = query.get("emotion", ["neutral"])[0]
                if emotion not in direction.CUES:
                    raise ValueError("Emosi tidak tersedia.")
                if url == "/avatar.png":
                    from .clay import model

                    body = bytes(model(c, emotion=emotion).encodeToData())
                else:
                    body = characters.avatar(c, emotion=emotion).encode()
                self.send_response(200)
                self.finish_headers(
                    len(body), "image/png" if url == "/avatar.png" else "image/svg+xml"
                )
                if self.command != "HEAD":
                    self.wfile.write(body)
                return
            if re.fullmatch(r"/audition/[a-f0-9]{64}\.wav", url):
                return self.send_asset(voices.CACHE / ("sample-" + url.split("/")[-1]))
            if url in (
                "/",
                "/index.html",
                "/app.js",
                "/looks.js",
                "/world.js",
                "/realism.js",
                "/art.js",
                "/toon.js",
                "/actors.js",
                "/studio.css",
                "/studios.js",
                "/studios.css",
            ):
                return self.send_asset(WEB / (url[1:] or "index.html"))
            if re.fullmatch("/assets/[a-zA-Z0-9-]+\\.(mp3|mp4|jpg|webp|svg|woff2)", url):
                return self.send_asset(WEB / url[1:])
            m = re.fullmatch("/media/(" + REF + ")/([a-z0-9.-]+)", url)
            if m and m[2] in FILES:
                path = location(m[1])
                info = read(path / "manifest.json")
                if (
                    m[2] == "story.json"
                    or info["status"] == "technical_pass"
                    or (
                        info["status"] == "draft"
                        and m[2] in {"thumbnail.png", "card.jpg"}
                    )
                ):
                    if m[2] == "card.jpg":
                        image = path / "thumbnail.png"
                        if image.is_symlink():
                            return self.reply({"error": "Berkas tidak tersedia."}, 404)
                        body = card_image(image, image.stat().st_mtime_ns)
                        self.send_response(200)
                        self.finish_headers(len(body), "image/jpeg")
                        if self.command != "HEAD":
                            self.wfile.write(body)
                        return
                    return self.send_asset(path / m[2], self.path.endswith("?download"))
            self.reply({"error": "Tidak ditemukan."}, 404)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (ValueError, FileNotFoundError):
            self.reply({"error": "Berkas tidak tersedia."}, 404)

    do_HEAD = do_GET

    def do_POST(self):
        # Require a same-origin script, never a form submission from another site.
        if (
            self.headers.get("X-Brekay") != "studio"
            or self.headers.get_content_type() != "application/json"
            or self.headers.get("Sec-Fetch-Site") == "cross-site"
        ):
            return self.reply({"error": "Permintaan ditolak."}, 403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 32768:
                return self.reply({"error": "Ukuran permintaan tidak valid."}, 413)
            self.connection.settimeout(10)
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("Isi formulir tidak valid.")
            if self.path == "/api/characters":
                return self.reply(characters.change(self.server.jobs.root, data))
            if self.path == "/api/preview":
                path = voices.preview(
                    data.get("speech"),
                    data.get("text"),
                    data.get("index", 0),
                    data.get("scene") is True,
                )
                return self.reply(
                    {
                        "url": "/audition/" + path.name.removeprefix("sample-"),
                        "emotion": direction.choose(
                            data["text"].strip(),
                            data.get("index", 0),
                            data["speech"].get("emotion", "auto"),
                        ),
                    }
                )
            if self.path in ("/api/eleven", "/api/google"):
                google = self.path == "/api/google"
                env_key = "GEMINI_API_KEY" if google else "ELEVENLABS_API_KEY"
                key = data.get("key")
                if key is not None:
                    if (
                        not isinstance(key, str)
                        or self.client_address[0] not in ("127.0.0.1", "::1")
                        or self.headers.get("Host", "").split(":")[0]
                        not in ("localhost", "127.0.0.1")
                    ):
                        raise ValueError(f"Gunakan localhost atau {env_key} di server.")
                    if key == "":
                        os.environ.pop(env_key, None)
                        return self.reply({"voices": []})
                if google:
                    gemini.check(key)
                    rows = []
                else:
                    rows = voices.catalogue(key)
                if key:
                    os.environ[env_key] = key
                return self.reply({"voices": rows})
            if self.path == "/api/jobs":
                return self.reply(self.server.jobs.add(data), 202)
            m = re.fullmatch("/api/jobs/([a-f0-9]{32})/(cancel|retry)", self.path)
            if m:
                return self.reply(self.server.jobs.action(*m.groups()), 202)
            self.reply({"error": "Tidak ditemukan."}, 404)
        except (
            json.JSONDecodeError,
            UnicodeError,
            RecursionError,
            TypeError,
            KeyError,
        ):
            self.reply({"error": "Periksa format naskah."}, 400)
        except ValueError as exc:
            self.reply({"error": str(exc)[:230]}, 400)
        except (subprocess.SubprocessError, RuntimeError, ImportError):
            return self.reply(
                {"error": "Contoh gagal dibuat. Periksa instalasi mesin dan suara."},
                503,
            )
        except OSError:
            self.reply({"error": "Berkas tidak bisa dibaca atau disimpan."}, 500)


def serve(host, port):
    server = ThreadingHTTPServer((host, port), Handler)
    server.jobs = Jobs()
    worker = Thread(target=server.jobs.run, daemon=True)
    worker.start()

    def stop(*_):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, stop)
    print("Brekay MotionOS", host, port, flush=True)
    renderer = None
    try:
        # Only this explicitly paired, loopback-only instance serves the private Worker.
        if (host, port) == ("127.0.0.1", 3000) and (ROOT / ".env.renderer").is_file():
            allowed = {
                "PATH",
                "HOME",
                "LANG",
                "HTTPS_PROXY",
                "https_proxy",
                "NO_PROXY",
                "no_proxy",
                "SSL_CERT_FILE",
                "SSL_CERT_DIR",
            }
            renderer = subprocess.Popen(
                [sys.executable, "-u", str(ROOT / "cloudflare/renderer.py")],
                env={k: v for k, v in os.environ.items() if k in allowed},
                cwd=ROOT,
            )
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if renderer is not None:
            renderer.terminate()
            try:
                renderer.wait(timeout=3)
            except subprocess.TimeoutExpired:
                renderer.kill()
                renderer.wait()
        server.jobs.stop()
        worker.join(8)
        server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=3000, type=int)
    opts = parser.parse_args()
    serve(opts.host, opts.port)
