"""One validated design for the browser, poster and animated host."""

import re
import json
import uuid
from functools import lru_cache
from math import sin, cos
from threading import Lock

import skia as sk

from .voices import default, speech
from .direction import CUES

LOCK = Lock()
SHAPES = {
    "dimension": ("2d", "3d"),
    "framing": ("full", "bust"),
    "hair": ("wave", "bob", "curls", "bun", "scarf", "crop"),
    "glasses": ("none", "round", "square"),
    "outfit": ("hoodie", "jacket", "tee", "collar"),
    "mood": ("friendly", "bright", "calm"),
    "position": ("left", "right", "center", "hidden"),
    "movement": ("lively", "soft", "still"),
    "show": ("auto", "all", "ends", "intro"),
}
COLORS = ("skin", "hairColor", "shirt", "accent")
BASE = dict(
    dimension="2d",
    framing="full",
    name="Arga",
    hair="wave",
    glasses="round",
    outfit="jacket",
    mood="friendly",
    position="left",
    movement="soft",
    show="auto",
    size=27,
    skin="#e8a174",
    hairColor="#322536",
    shirt="#375bda",
    accent="#ffba62",
    speech=default("M4"),
)
STARTERS = [
    dict(BASE, id="arga"),
    dict(
        BASE,
        id="nara",
        name="Nara",
        hair="bun",
        glasses="none",
        outfit="hoodie",
        shirt="#fc654e",
        accent="#a895ff",
        hairColor="#472636",
        skin="#ffbd8c",
        mood="bright",
        movement="lively",
        speech=dict(default("F2"), engine="cosy", rate=103),
    ),
    dict(
        BASE,
        id="damar",
        dimension="3d",
        name="Damar",
        hair="curls",
        glasses="square",
        outfit="tee",
        shirt="#146760",
        accent="#72dec5",
        skin="#aa6042",
        hairColor="#251e2c",
        mood="calm",
        speech=default("M2"),
    ),
    dict(
        BASE,
        id="alya",
        dimension="3d",
        name="Alya",
        hair="scarf",
        glasses="none",
        outfit="collar",
        skin="#f6b48e",
        shirt="#ec9050",
        hairColor="#393568",
        accent="#f3b4cb",
        speech=default("F4"),
    ),
]


def validate(value):
    if isinstance(value, dict):
        value = {"dimension": "2d", "framing": "bust", **value}
    if not isinstance(value, dict) or set(value) != set(BASE) | {"id"}:
        raise ValueError("Profil karakter tidak lengkap.")
    c = value.copy()
    if not isinstance(c["id"], str) or not re.fullmatch("[a-z0-9]{1,32}", c["id"]):
        raise ValueError("ID karakter tidak sesuai.")
    if (
        not isinstance(c["name"], str)
        or not c["name"].isprintable()
        or not 1 <= len(c["name"].strip()) <= 32
    ):
        raise ValueError("Nama harus berisi 1–32 karakter.")
    c["name"] = c["name"].strip()
    if (
        any(c[k] not in v for k, v in SHAPES.items())
        or any(
            not isinstance(c[k], str) or not re.fullmatch("#[a-fA-F0-9]{6}", c[k])
            for k in COLORS
        )
        or type(c["size"]) is not int
        or not 18 <= c["size"] <= 40
    ):
        raise ValueError("Periksa tampilan dan ukuran karakter.")
    c["speech"] = speech(c["speech"])
    return c


def library(root):
    path = root / "characters.json"
    return (
        [validate(c) for c in json.loads(path.read_text())]
        if path.exists()
        else list(STARTERS)
    )


def change(root, data):
    from .__main__ import save

    with LOCK:
        rows = library(root)
        op = data.get("action")
        ident = data.get("id")
        existing = next((i for i, c in enumerate(rows) if c["id"] == ident), None)
        if op == "create":
            ident = uuid.uuid4().hex
            rows.append(validate({**data["character"], "id": ident}))
        elif existing is None:
            raise ValueError("Karakter tidak ditemukan.")
        elif op == "delete":
            rows.pop(existing)
        elif op == "save":
            rows[existing] = validate({**data["character"], "id": ident})
        else:
            raise ValueError("Aksi karakter tidak tersedia.")
        save(root / "characters.json", rows)
        return dict(characters=rows, id=ident)


def avatar(c, blink=False, mouth=0, emotion="neutral", torso=False):
    """Render the vector host in a full-length or portrait composition."""
    full = c.get("framing") == "full"
    height = 560 if full else 320
    ink = "#211c31"
    h, s, a, b = (c[k] for k in ("hairColor", "skin", "accent", "shirt"))
    hair = c["hair"]
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="{height}" viewBox="0 0 320 {height}">'
    ]

    def shape(tag, coords, fill, stroke=0, color=ink, alpha=1):
        svg.append(
            f'<{tag} {coords} fill="{fill}" stroke="{color if stroke else "none"}" stroke-width="{stroke}" stroke-linecap="round" stroke-linejoin="round" opacity="{alpha}"/>'
        )

    def path(d, *args):
        shape("path", f'd="{d}"', *args)

    def oval(x, y, rx, ry, *args):
        shape("ellipse", f'cx="{x}" cy="{y}" rx="{rx}" ry="{ry}"', *args)

    def line(d, w=5, col=ink):
        path(d, "none", w, col)

    if not full:
        oval(160, 171, 141, 141, a, 8, "#fff9ee")
        oval(160, 171, 136, 136, "none", 2, "#ffffff", 0.35)
        for x, y, k in [(52, 99, 10), (260, 75, 12), (285, 154, 6), (54, 213, 7)]:
            path(
                f"M{x} {y - k * 1.5}q1 {k * 1.5} {k * 1.3} {k * 1.5}q-{k * 1.3} 2 -{k * 1.3} {k * 1.5}q-2 -{k * 1.5} -{k * 1.3} -{k * 1.5}q{k * 1.3} -2 {k * 1.3} -{k * 1.5}Z",
                "#fffbea",
            )
    if hair == "bob":
        path("M71 118Q67 33 161 36Q247 33 249 134L256 218Q220 260 63 220Z", h, 6)
    if hair == "bun":
        for x in (91, 229):
            oval(x, 68, 43, 42, h, 6)
            line(f"M{x - 28} 66q4-22 25-25", 6, "#ffffff44")
            oval(x, 93, 31, 12, b, 4)
    if hair == "scarf":
        path(
            "M46 242Q63 199 67 117Q70 31 159 30Q244 26 251 127Q252 191 274 237Q245 269 156 267Q78 270 46 242Z",
            h,
            6,
        )
    if full:
        if not torso:
            path("M98 351H222L226 493L177 496L160 405L143 496L94 493Z", "#363a59", 6)
            for flip in ("translate(0 0)", "translate(320 0) scale(-1 1)"):
                svg.append(f'<g transform="{flip}">')
                line("M105 392l-2 70", 4, "#606680")
                path("M92 479L145 482V505H92Z", "#4a5073", 5)
                path("M99 500L141 501L145 532H68Q64 508 99 500Z", a, 5)
                path("M68 523H145V537H68Q61 530 68 523Z", "#fff8e9", 5)
                line("M91 506l6 6M104 503l6 6", 4, "#fff8e9")
                path("M46 343Q32 381 53 388Q71 396 80 370L76 343Z", s, 5)
                line("M71 364q-10 10 1 16", 4)
                path("M128 221Q63 225 38 341L83 355L116 286Z", b, 6)
                path("M39 326L89 341L83 357L35 343Z", a, 5)
                svg.append("</g>")
        path("M91 259Q93 224 131 218H189Q227 224 229 259L236 368Q160 392 84 368Z", b, 6)
        path("M87 352Q160 373 233 352L236 368Q160 392 84 368Z", ink, 0, ink, 0.18)
        if c["outfit"] == "hoodie":
            path("M130 311H190L207 345Q160 355 113 345Z", b, 4)
            line("M130 311l-17 34M190 311l17 34", 5, a)
        elif c["outfit"] in ("jacket", "collar"):
            line("M160 299V376", 4)
            line("M104 334l22-12M216 334l-22-12", 5, a)
    else:
        path("M56 268Q59 231 132 219L188 219Q258 228 264 268Q161 355 56 268Z", b, 6)
        path("M74 276Q160 316 251 271Q154 341 74 276Z", ink, 0, ink, 0.12)
        line("M93 284l4-22M227 284l-4-22", 4)
    path("M132 191H188V227Q160 267 132 227Z", s, 5)
    path("M134 214Q162 242 186 219V203H134Z", ink, 0, ink, 0.2)
    if c["outfit"] == "hoodie":
        path(
            "M157 260Q94 253 92 222Q97 202 128 217Q125 232 157 246Q193 230 191 217Q225 204 228 222Q221 254 157 260Z",
            b,
            5,
        )
        line("M136 257v25M184 257v19", 5, "#fff8e8")
    if c["outfit"] == "collar":
        path(
            "M127 216L160 245L135 259L112 226Z M193 216L160 245L185 259L208 226Z",
            "#fff6dc",
            4,
        )
        line("M160 247V299", 3)
        for y in (261, 277, 293):
            oval(168, y, 3, 3, a)
    if c["outfit"] == "jacket":
        path("M125 218L159 245L192 218L180 302H140Z", "#fff6dc", 4)
        path(
            "M124 216L105 229L119 256L151 298Z M195 216L214 229L201 256L169 298Z", a, 4
        )
    if c["outfit"] == "tee":
        line("M125 224Q155 271 195 224", 8, a)
        path("M158 262l-8 18h11l-5 16 19-23h-12l6-11Z", a)
    if hair != "scarf":
        for x in (81, 239):
            oval(x, 159, 20, 22, s, 5)
            line(f"M{x - 6} 160q4-10 11-2", 3)
    else:
        path("M79 149Q62 229 147 277Q219 263 242 157Z", h, 5)
        line("M105 215q22 25 70 32", 4, a)
    path("M81 122Q80 49 160 51Q239 49 239 124L234 170C229 237 97 240 86 171Z", s, 6)
    path(
        "M86 126Q97 209 166 212Q197 211 221 193Q191 232 132 215Q81 203 86 126Z",
        ink,
        0,
        ink,
        0.1,
    )
    for x in (108, 212):
        oval(x, 173, 14, 7, "#eb544e", 0, ink, 0.4)
    for x in (125, 195):
        if blink:
            line(f"M{x - 10} 151q10 7 20 0", 5)
        else:
            radius = {
                "amazed": 17,
                "curious": 15,
                "sad": 11,
                "calm": 10,
                "excited": 15,
            }.get(emotion, 13)
            oval(x, 150, 10 if emotion == "amazed" else 9, radius, ink)
            oval(x + 2, 145, 3.5, 4, "#fffdf5")
        side = 1 if x == 125 else -1
        raise_by = {
            "amazed": 12,
            "excited": 9,
            "happy": 6,
            "curious": 12 if side == 1 else 2,
            "sad": 3,
        }.get(emotion, 4 if c["mood"] == "bright" else 0)
        slant = side * {"serious": 10, "sad": -11}.get(emotion, -3)
        line(f"M{x - 13} {128 - raise_by - slant / 2}q12 -7 26 {slant}", 5)
    line("M157 157l-3 9 8 2", 3)
    if c["glasses"] != "none":
        for x in (124, 196):
            if c["glasses"] == "round":
                oval(x, 150, 30, 29, "none", 5)
            else:
                shape(
                    "rect",
                    f'x="{x - 30}" y="127" width="60" height="49" rx="13"',
                    "none",
                    5,
                )
            line(f"M{x - 20} 143l7-8", 3, "#fff8e9")
        line("M154 146q6-6 12 0M94 141l-10-4M226 141l10-4", 5)
    if emotion == "amazed":
        oval(160, 188, 10 + mouth, 7 + mouth * 4, ink, 2)
        if mouth:
            oval(160, 191 + mouth * 2, 6, 2 + mouth, "#ff8278")
    elif not mouth and emotion in ("sad", "serious", "calm", "curious"):
        line(
            f"M146 190q14 {dict(sad=-12, serious=-2, calm=6, curious=8)[emotion]} 28 0",
            5,
        )
    elif mouth or c["mood"] == "bright" or emotion in ("happy", "excited"):
        r = 6 + mouth * 3
        oval(160, 188, 18, r, ink, 3)
        oval(160, 188 + r * 0.52, 11, r * 0.39, "#ff8278")
        path("M147 185q13 -3 26 0q-12 7-26 0Z", "#fff9ee")
    else:
        line(
            "M142 184q17 19 36 0" if c["mood"] == "friendly" else "M149 187q11 6 22 0",
            5,
        )
    if hair == "curls":
        for x, y, r in [
            (91, 95, 30),
            (106, 65, 31),
            (144, 53, 37),
            (184, 56, 36),
            (220, 77, 30),
            (233, 104, 23),
            (182, 89, 26),
            (131, 89, 25),
        ]:
            oval(x, y, r, r, h, 5)
        for x, y in [(102, 67), (148, 50), (194, 58), (216, 84), (135, 88), (178, 82)]:
            line(f"M{x - 10} {y}q6 -11 17 -6", 4, "#ffffff44")
    else:
        d = {
            "wave": "M80 145Q55 104 78 68L67 52Q106 62 142 34Q183 5 214 51Q253 47 245 135L233 148Q226 112 210 89Q170 118 101 101L87 145Z",
            "bob": "M75 149Q60 35 157 34Q252 33 244 147L226 116L206 84L206 112L163 108L148 86L148 111L102 114L86 158Z",
            "bun": "M79 143Q61 47 160 44Q256 43 241 144Q226 105 183 78Q162 103 104 110L84 155Z",
            "crop": "M83 144Q62 98 86 69Q105 35 166 41Q261 35 237 146L215 94L105 96Z",
            "scarf": "M77 149Q47 40 157 32Q266 26 244 160Q222 101 155 81Q123 108 90 119L83 155Z",
        }[hair]
        path(d, h, 6)
        path("M99 83Q119 49 172 53Q124 62 99 83Z", "#ffffff", 0, ink, 0.25)
        if hair in ("bun", "bob"):
            line("M200 80l15-10M207 88l15-10", 6, a)
    return "".join(svg) + "</svg>"


@lru_cache(160)
def portrait(svg):
    surface = sk.Surface(480, 840 if 'height="560"' in svg else 480)
    canvas = surface.getCanvas()
    canvas.clear(0)
    canvas.scale(1.5, 1.5)
    data = svg.encode()
    sk.SVGDOM.MakeFromStream(sk.MemoryStream(data)).render(canvas)
    return surface.makeImageSnapshot()


def draw(canvas, c, index, t, mouth, emotion="neutral", story=None):
    if (
        not c
        or c["position"] == "hidden"
        or (c["show"] == "ends" and index not in (0, 5))
        or (c["show"] == "intro" and index)
    ):
        return
    motion = {"lively": 1, "soft": 0.46, "still": 0}[c["movement"]]
    strength, tilt = CUES[emotion][-2:]
    f = index * 300 + t
    blink = motion > 0 and (f + 50) % 193 < 7
    rig = bool(story and motion and c.get("framing") == "full")
    if c.get("dimension") == "3d":
        from .clay import model

        yaw = 2 * round(motion * 3 * sin(f * 0.021))
        image = model(c, blink, mouth if motion else 0, yaw, emotion, torso=rig)
    else:
        image = portrait(avatar(c, blink, mouth if motion else 0, emotion, torso=rig))
    if rig:
        from .lookbook import cast_layer

        cast_layer(canvas, story, index, t, c, image)
        return
    width = c["size"] * 10.8
    height = width * image.height() / image.width()
    x = {"left": 55 + width / 2, "right": 948 - width / 2, "center": 510}[c["position"]]
    canvas.save()
    bounce = motion * strength * (9 * sin(f * 0.067) - mouth * 2.5)
    canvas.translate(x, 1440 - height / 2 + bounce)
    canvas.rotate(
        motion * (3 * strength * sin(f * 0.041) + tilt * (0.7 + 0.3 * cos(t * 0.032)))
    )
    canvas.drawImageRect(
        image,
        sk.Rect.MakeXYWH(-width / 2, -height / 2, width, height),
        sk.SamplingOptions(sk.FilterMode.kLinear),
    )
    canvas.restore()
