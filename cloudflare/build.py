"""Bundle the dashboard and the isolated cloud renderer without any production data."""

from pathlib import Path
import base64
import gzip
import json
import subprocess
import sys

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "motionos/web"
OUT = HERE.parent / ".qa/cloudflare"


def render_bundle():
    sys.path.insert(0, str(HERE.parent))
    from motionos.effects import foley

    scenes = [
        {"style": style, "headline": "Brekay MotionOS", "emotion": "excited"}
        for style in ("threejs", "papercut", "pop-art", "cosmic", "blueprint", "blender")
    ]
    fx, _ = foley(scenes, 48000, 800, 30 * 48000)
    audio = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", "48000", "-ac", "2",
         "-i", "pipe:0", "-ac", "1", "-c:a", "aac", "-b:a", "80k", "-f", "adts", "pipe:1"],
        input=(fx * 2).astype("<f4").tobytes(),
    )
    mux = HERE.parent / "node_modules/mp4-muxer"
    program = "/*" + (mux / "LICENSE").read_text() + "*/\n"
    from motionos.lookbook import LOOKS
    delivery = (HERE / "delivery.js").read_text()
    program += "const speechAssets=" + (HERE / "speech-assets.json").read_text() + ";\n"
    program += delivery + "\n" + (HERE / "speech.js").read_text() + "\n"
    program += (WEB / "actors.js").read_text() + "\n"
    program += (WEB / "art.js").read_text() + "\n"
    program += (WEB / "toon.js").read_text() + "\n"
    program += (WEB / "realism.js").read_text() + "\n"
    program += (WEB / "orbit.js").read_text() + "\n"
    program += (WEB / "looks.js").read_text() + "\n" + (WEB / "world.js").read_text() + "\n"
    program += (mux / "build/mp4-muxer.js").read_text() + "\n" + (HERE / "canvas.js").read_text()
    (OUT / "program.mjs").write_text(
        delivery
        + "\n" + (WEB / "art.js").read_text().replace("globalThis.BrekayArt =", "export const BrekayArt =")
        + "\n" + (WEB / "realism.js").read_text().replace("globalThis.BrekayReal =", "export const BrekayReal =")
        + "\nexport {BrekayDelivery};\nexport const looks="
        + json.dumps(LOOKS)
        + ";\nexport const program="
        + json.dumps(program)
        + ",track=" + json.dumps(base64.b64encode(audio).decode()) + ";\n"
    )
    for name in ("browser.mjs", "cloud.mjs", "research.mjs"):
        content = (HERE / name).read_text()
        if name == "research.mjs":
            snapshots = json.loads((HERE / "references.json").read_text())
            content = content.replace("const snapshots = {};", "const snapshots = " + json.dumps(snapshots,ensure_ascii=False) + ";")
        (OUT / name).write_text(content)


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    render_bundle()
    files = {}
    for src in [
        *(
            WEB / name
            for name in (
                "index.html",
                "studio.css",
                "studios.css",
                "actors.js",
                "art.js",
                "toon.js",
                "realism.js",
                "orbit.js",
                "looks.js",
                "world.js",
                "app.js",
                "studios.js",
                "assets/logo.svg",
                "assets/jakarta.woff2",
                "assets/lilita.woff2",
            )
        ),
        *sorted((WEB / "assets").glob("*.jpg")),
        *sorted((WEB / "assets").glob("kis-*.webp")),
        *sorted((WEB / "assets").glob("[FM][1-5].mp3")),
        HERE / "delivery.js",
        HERE / "panel.html",
        HERE / "panel.css",
        HERE / "director.js",
        HERE / "panel.js",
    ]:
        path = "/" + (src.name if src.parent == HERE else src.relative_to(WEB).as_posix())
        if path == "/panel.html":
            path = "/cloud"
        mime = {
            ".html": "text/html; charset=utf-8",
            ".js": "application/javascript",
            ".css": "text/css",
            ".svg": "image/svg+xml",
            ".woff2": "font/woff2",
            ".jpg": "image/jpeg",
            ".webp": "image/webp",
            ".mp3": "audio/mpeg",
        }[src.suffix]
        data = src.read_bytes()
        if path == "/index.html":
            path = "/"
            data = data.replace(
                b'<a href="#characters"',
                b'<a href="/cloud"><i data-i="layers"></i>Render Cloud</a><a href="#characters"',
            ).replace(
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
        if src.suffix == ".mp3":
            path = "/samples/" + src.name
            data = subprocess.check_output(
                ["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "24000", "-b:a", "48k", "-f", "mp3", "pipe:1"]
            )
        compressed = src.suffix not in (".jpg", ".webp", ".woff2", ".mp3")
        if compressed:
            data = gzip.compress(data, mtime=0)
        files[path] = [mime, base64.b64encode(data).decode(), compressed]
    for src in sorted((HERE / "samples").glob("[FM][1-5].mp3")):
        files["/samples/casual-" + src.name] = ["audio/mpeg", base64.b64encode(src.read_bytes()).decode(), False]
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
