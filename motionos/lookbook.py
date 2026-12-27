"""One catalog for the dashboard, the offline compositor and Cloudflare."""
import atexit
import base64
import json
import subprocess
import threading
from functools import lru_cache
from pathlib import Path

WEB = Path(__file__).parent / "web"
LOOKS = json.loads((WEB / "looks.js").read_text().split("=", 1)[1].strip().removesuffix(";"))
VERSION = "1.0.0"


def guide(style):
    family, name, layout, *_, font, transition = LOOKS[style]
    return f"# {name} · {family}\n\nKomposisi {layout}, tipografi {font}, transisi {transition}. Latar dan gerak mengikuti isi tiap adegan."


def cast_layer(canvas, story, index, frame, profile, image):
    background(canvas, story, None, index, frame, profile, image)


def background(canvas, story, style, index, frame, actor=None, texture=None):
    """The Node process is created lazily and reused until the render ends."""
    import skia as sk

    pixels = _engine().read(story, style, index, frame, actor, texture)
    image = sk.Image.frombytes(
        pixels, (720, 1280), colorType=sk.ColorType.kRGBA_8888_ColorType
    )
    canvas.drawImageRect(
        image, sk.Rect.MakeWH(1080, 1920), sk.SamplingOptions(sk.FilterMode.kLinear)
    )
    return "fffaf0"


class _Renderer:
    def __init__(self):
        self.child = subprocess.Popen(
            ["node", str(WEB.parents[1] / "animation/world.mjs")],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
        )
        self.lock = threading.Lock()
        self.story = None
        self.tokens = {}
        atexit.register(self.close)

    def close(self):
        if self.child.poll() is None:
            self.child.stdin.close()
            try:
                self.child.wait(timeout=2)
            except subprocess.TimeoutExpired:
                self.child.kill()
                self.child.wait()
        self.child.stdout.close()

    def read(self, story, style, index, frame, actor, texture):
        with self.lock:
            req = dict(style=style, index=index, frame=frame)
            if actor:
                req["actor"] = {k: actor[k] for k in ("name", "skin", "shirt", "accent", "movement", "dimension", "position", "show", "size")}
                token = texture.uniqueID()
                req["token"] = token
                if token not in self.tokens:
                    req["texture"] = base64.b64encode(bytes(texture.encodeToData())).decode()
                    self.tokens[token] = True
                    if len(self.tokens) > 48:
                        self.tokens.pop(next(iter(self.tokens)))
            key = (story["topic"], tuple(s["speech"] for s in story["scenes"]))
            if key != self.story:
                req.update(topic=key[0], lines=key[1])
                self.story = key
            self.child.stdin.write(json.dumps(req).encode() + b"\n")
            self.child.stdin.flush()
            data = self.child.stdout.read(720 * 1280 * 4)
            if len(data) != 720 * 1280 * 4:
                raise RuntimeError("Render Canvas gagal. Periksa pemasangan @napi-rs/canvas.")
            return data


@lru_cache(1)
def _engine():
    return _Renderer()
