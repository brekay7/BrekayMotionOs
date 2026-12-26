"""Rebuild the transparent Three.js and Blender animation frames locally."""

import argparse
from base64 import b64decode
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "node_modules/three/build"


def threejs(dest):
    modules = {
        "/knot.mjs": ROOT / "animation/knot.mjs",
        "/three.module.js": LIB / "three.module.js",
        "/three.core.js": LIB / "three.core.js",
    }

    def serve(route):
        path = route.request.url.removeprefix("http://studio.test")
        if path == "/":
            route.fulfill(
                body='<script type="module" src="/knot.mjs"></script>',
                content_type="text/html",
            )
        elif path in modules:
            route.fulfill(path=modules[path], content_type="application/javascript")
        else:
            route.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        page = browser.new_page()
        page.on("pageerror", lambda e: print(e))
        page.route("**/*", serve)
        page.goto("http://studio.test/")
        for i in range(72):
            data = page.evaluate("(i)=>window.draw(i)", i)
            assert data.startswith("data:image/webp;base64,")
            (dest / f"{i:03}.webp").write_bytes(b64decode(data.split(",")[1]))
        browser.close()


def blender(dest):
    subprocess.run(
        [
            "blender",
            "-b",
            "-t",
            "4",
            "-P",
            ROOT / "animation/blender_stack.py",
            "--",
            "72",
        ],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            ROOT / ".qa/blender/%03d.png",
            "-vf",
            "gblur=sigma=1.35:steps=3",
            "-c:v",
            "libwebp",
            "-quality",
            "89",
            "-start_number",
            "0",
            dest / "%03d.webp",
        ],
        check=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("style", choices=["threejs", "blender"])
    style = parser.parse_args().style
    dest = ROOT / "motionos/loops" / style
    dest.mkdir(exist_ok=True, parents=True)
    (threejs if style == "threejs" else blender)(dest)
