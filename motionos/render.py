"""Offline Chromium rendering. All network requests are fulfilled from named files."""
import base64
import json
import shutil
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "flip.mjs": "animation/flip.mjs",
    "three.module.js": "node_modules/three/build/three.module.js",
    "three.core.js": "node_modules/three/build/three.core.js",
    "RoundedBoxGeometry.js": "node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js",
    "type.woff2": "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
}
ORIGIN = "http://brekay.local/"
HTML = """<!doctype html><script type="importmap">{"imports":{"three":"/three.module.js"}}</script>
<body><script type="module" src="/flip.mjs"></script></body>"""


@contextmanager
def camera(job):
    def respond(route):
        url = route.request.url
        name = url.removeprefix(ORIGIN)
        if url == ORIGIN:
            route.fulfill(content_type="text/html", body=HTML)
        elif url.startswith(ORIGIN) and name in FILES:
            kind = "font/woff2" if name.endswith(".woff2") else "text/javascript"
            route.fulfill(path=ROOT / FILES[name], content_type=kind)
        else:
            route.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                     args=["--enable-unsafe-swiftshader","--disable-background-networking"])
        try:
            page = browser.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.route("**/*", respond)
            page.add_init_script("window.job=" + json.dumps(job))
            page.goto(ORIGIN)
            if errors:
                raise RuntimeError(errors)
            page.wait_for_function("typeof window.sample==='function'",timeout=15000)

            def draw(frame):
                data = page.evaluate("f=>window.sample(f)",frame)
                if errors:
                    raise RuntimeError(errors)
                return base64.b64decode(data)

            yield draw
        finally:
            browser.close()


def draw_frames(job, cache):
    """Commit each frame atomically, with a cache key covering all visual inputs."""
    import hashlib
    import subprocess
    import time
    import psutil

    started = time.perf_counter()
    version = subprocess.check_output(["chromium","--version"],text=True).strip()
    key = hashlib.sha256(json.dumps([job,version], sort_keys=True).encode())
    for source in [Path(__file__), *(ROOT / file for file in FILES.values())]:
        key.update(source.read_bytes())
    folder = cache / key.hexdigest()
    folder.mkdir(parents=True, exist_ok=True)
    indices = range(job["start_frame"],job["end_frame"])
    pending = []
    for f in indices:
        path = folder / f"{f:04}.jpg"
        checksum = path.with_suffix(".sha256")
        if not (path.is_file() and checksum.is_file() and
                hashlib.sha256(path.read_bytes()).hexdigest() == checksum.read_text()):
            pending.append(f)
    peak = 0
    if pending:
        with camera(job) as draw:
            root = psutil.Process()
            for i,f in enumerate(pending):
                data = draw(f)
                if not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"):
                    raise RuntimeError(f"Frame {f} rusak")
                path = folder / f"{f:04}.jpg"
                temp = path.with_suffix(".tmp")
                temp.write_bytes(data)
                temp.replace(path)
                path.with_suffix(".sha256").write_text(hashlib.sha256(data).hexdigest())
                if i % 10 == 0 or i == len(pending)-1:
                    ram = 0
                    for proc in [root,*root.children(recursive=True)]:
                        try:
                            ram += proc.memory_info().rss
                        except psutil.NoSuchProcess:
                            continue
                    peak = max(peak,ram)
                    print(f"Frame {f} · {i+1}/{len(pending)} · {time.perf_counter()-started:.1f}s",flush=True)
            for f in (indices[-1],indices[len(indices)//2],indices[0]):
                if draw(f) != (folder / f"{f:04}.jpg").read_bytes():
                    raise RuntimeError(f"Frame {f} berubah saat dirender ulang")
        stats = {"chromium":version,"sampled_peak_rss_mib":round(peak/2**20,1),
                 "elapsed_seconds":round(time.perf_counter()-started,2),
                 "frames_drawn":len(pending),"resampled":[indices[-1],indices[len(indices)//2],indices[0]]}
        (folder/"metrics.json").write_text(json.dumps(stats,indent=2))
    return folder, len(indices)-len(pending)
