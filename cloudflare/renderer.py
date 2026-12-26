"""Connect a running, loopback-only Brekay MotionOS studio to its private Worker."""

import base64
import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection, HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import UUID

WORKER = "https://brekay-motionos.gmbrekay.workers.dev/_render/"
KEY_FILE = Path(__file__).resolve().parents[1] / ".env.renderer"
CHUNK = 3 * 1024 * 1024
POST = re.compile(
    r"/api/(?:characters|preview|google|eleven|jobs|jobs/[a-f0-9]{32}/(?:cancel|retry))"
)
READ = re.compile(
    r"/(?:api/state|assets/[A-Za-z0-9-]+\.mp[34]|audition/[a-f0-9]{64}\.wav"
    r"|avatar\.(?:svg|png)\?c=[^&#\s]+(?:&emotion=[a-z]+)?"
    r"|media/(?:episode-[a-z0-9-]+|brekay-pilot-001)~v[0-9]{3,5}/"
    r"(?:thumbnail\.png|card\.jpg|final-video\.mp4|(?:voiceover|effects|music)\.wav"
    r"|subtitles\.srt|(?:story|quality-report)\.json)(?:\?download)?)"
)
RANGE = re.compile(r"bytes=(?:[0-9]{1,18}-[0-9]{0,18}|-[0-9]{1,18})")
ALLOWED_HEADERS = {
    "content-type",
    "content-length",
    "content-range",
    "content-disposition",
    "accept-ranges",
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def key():
    try:
        value = os.getenv("BREKAY_RENDER_KEY") or KEY_FILE.read_text().strip()
    except OSError:
        raise SystemExit("Siapkan BREKAY_RENDER_KEY atau .env.renderer.") from None
    if not re.fullmatch(r"[!-~]{16,512}", value):
        raise SystemExit("Periksa kunci mesin render.")
    return value


def local_request(job):
    method, path = job.get("method"), job.get("path")
    if not isinstance(path, str) or not path.isascii() or len(path) > 16384:
        raise ValueError
    headers = {}
    body = None
    if method == "POST" and POST.fullmatch(path):
        text = job.get("body")
        if not isinstance(text, str) or not 0 < len(text.encode()) <= 32768:
            raise ValueError
        body = text.encode()
        headers = {"X-Brekay": "studio", "Content-Type": "application/json"}
    elif method in ("GET", "HEAD") and READ.fullmatch(path):
        if job.get("range"):
            if not RANGE.fullmatch(job["range"]):
                raise ValueError
            headers["Range"] = job["range"]
    else:
        raise ValueError
    return method, path, body, headers


def worker(secret, route, data=b"", headers=None, timeout=42):
    req = Request(WORKER + route, method="POST", data=data, headers=headers or {})
    req.add_unredirected_header("Authorization", "Bearer " + secret)
    req.add_header("Content-Type", "application/octet-stream")
    req.add_header("User-Agent", "BrekayMotionOS-Renderer/1.0")
    return build_opener(NoRedirect()).open(req, timeout=timeout)


def reply(secret, ident, status, headers, data, end):
    encoded = base64.b64encode(json.dumps(headers).encode()).decode()
    metadata = {
        "X-Status": str(status),
        "X-Reply": encoded,
        "X-End": "1" if end else "0",
    }
    with worker(secret, "reply/" + ident, data, metadata, timeout=90) as response:
        response.read(4096)


def run_job(secret, job):
    ident = job.get("id") if isinstance(job, dict) else None
    if not isinstance(ident, str) or not re.fullmatch(r"[a-f0-9-]{36}", ident):
        return
    connection = HTTPConnection("127.0.0.1", 3000, timeout=660)
    sending = False
    try:
        if str(UUID(ident)) != ident:
            return
        method, path, body, headers = local_request(job)
        connection.request(method, path, body, headers)
        with connection.getresponse() as response:
            if 300 <= response.status < 400:
                raise HTTPException
            allowed = {
                k.lower(): v
                for k, v in response.getheaders()
                if k.lower() in ALLOWED_HEADERS
            }
            remaining = (
                0
                if method == "HEAD" or response.status == 204
                else int(allowed["content-length"])
            )
            while True:
                chunk = response.read(min(remaining, CHUNK))
                if remaining and not chunk:
                    raise HTTPException
                remaining -= len(chunk)
                sending = True
                reply(secret, ident, response.status, allowed, chunk, remaining == 0)
                if not remaining:
                    break
    except HTTPError as error:
        error.close()
    except (KeyError, TypeError, ValueError, OSError, HTTPException) as exc:
        # Never replay a mutation or append an error to an interrupted media stream.
        if not sending:
            status = 400 if isinstance(exc, (ValueError, TypeError)) else 502
            message = b'{"error":"Permintaan studio gagal."}'
            try:
                reply(
                    secret,
                    ident,
                    status,
                    {"content-type": "application/json"},
                    message,
                    True,
                )
            except (OSError, HTTPException):
                pass
    finally:
        connection.close()


def main():
    secret = key()
    delay = 1
    with ThreadPoolExecutor(max_workers=8) as pool:
        while True:
            try:
                with worker(secret, "poll") as response:
                    if response.status == 200:
                        jobs = json.loads(response.read(4 * 1024 * 1024))["jobs"]
                        if not isinstance(jobs, list):
                            raise ValueError
                        for job in jobs:
                            pool.submit(run_job, secret, job)
                    elif response.status != 204:
                        raise HTTPException
                delay = 1
            except (KeyError, ValueError, TypeError, OSError, HTTPException) as exc:
                reason = type(exc).__name__
                if isinstance(exc, HTTPError):
                    reason = f"HTTP {exc.code}"
                    exc.close()
                print(
                    f"Koneksi render terputus ({reason}). Coba lagi dalam {delay} dtk.",
                    flush=True,
                )
                time.sleep(delay)
                delay = min(30, delay * 2)


if __name__ == "__main__":
    main()
