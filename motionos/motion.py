"""Two episode stages on a shared frame clock, with procedural editorial art."""

from functools import lru_cache
from math import pi, sin, cos
import skia as sk
import numpy as np
from .scenery import space, paper
from .styles import STAGES
from . import lookbook
from . import effects
from .stage import color, paint, line, text, rr, ease, spring, font, grad

PAPER = "fff7db"
CYAN = "70e8f2"
NAVY = "0b112b"
SUN = "ffcc62"
RED = "ff5b2b"
INK = "161324"
TAU = 2 * pi


def glow(c, x, y, r, h, alpha):
    col = color(h) & 0xFFFFFF
    p = paint()
    p.setShader(
        sk.GradientShader.MakeRadial(
            (x, y),
            r,
            [col + int(255 * alpha) * 2**24, col + int(54 * alpha) * 2**24, col],
            [0, 0.5, 1],
        )
    )
    c.drawCircle(x, y, r, p)


def sparkle(c, x, y, r, col, alpha):
    s = sk.Path()
    s.moveTo(x, y - r)
    for i in range(1, 5):
        a = i * pi / 2
        s.quadTo(
            x + 0.1 * r * (sin(a) - cos(a)),
            y - 0.1 * r * (sin(a) + cos(a)),
            x + r * sin(a),
            y - r * cos(a),
        )
    s.close()
    c.drawPath(s, paint(col, alpha))


@lru_cache(None)
def sky():
    canvas = sk.Surface(1300, 2140)
    c = canvas.getCanvas()
    c.drawPaint(grad((0, 0), (1000, 2110), "10102d", "202456", "050c24"))
    glow(c, 39, 1200, 770, "1c74a9", 0.67)
    glow(c, 1190, 660, 850, "7244bd", 0.49)
    rng = np.random.default_rng(2357)
    for i in range(1130):
        x, y = rng.uniform(size=2) * [1300, 2140]
        r = rng.choice([0.8, 1.1, 1.6, 2.4])
        c.drawCircle(x, y, r, paint(PAPER, rng.uniform(0.14, 0.9)))
        if i % 41 == 0:
            glow(c, x, y, 17, "59cdf7", 0.62)
    return canvas.makeImageSnapshot()


@lru_cache(None)
def disk(lit):
    # Spherical texture with broad basalt regions and small craters. Each phase
    # samples identical surface features on both sides of the moving terminator.
    canvas = sk.Surface(800, 800)
    c = canvas.getCanvas()
    c.translate(400, 400)
    shape = sk.Path()
    shape.addCircle(0, 0, 398)
    c.clipPath(shape, doAntiAlias=True)
    p = paint()
    shades = ["fffdf1", "faeac3", "f7c477"] if lit else ["35437b", "253062", "131d46"]
    p.setShader(
        sk.GradientShader.MakeRadial(
            (95, -140), 566, [color(k) for k in shades], [0, 0.63, 1]
        )
    )
    c.drawPaint(p)
    rng = np.random.default_rng(1958)
    for x, y, r in [
        (-170, -131, 91),
        (-83, -186, 70),
        (56, -143, 56),
        (152, -71, 78),
        (221, 32, 39),
        (-295, 73, 74),
        (-156, 35, 64),
    ]:
        for j in range(8):
            c.drawCircle(
                x + rng.normal() * r * 0.41,
                y + rng.normal() * r * 0.36,
                r * rng.uniform(0.57, 1.1),
                paint("a66930" if lit else "080d30", 0.047),
            )
    for j in range(133):
        x, y = rng.uniform(-390, 390, 2)
        r = rng.uniform(6, 35) if j < 26 else rng.uniform(1, 10)
        if x * x + y * y > 379**2:
            continue
        c.save()
        c.translate(x, y)
        c.rotate(float(np.arctan2(y, x) * 180 / pi))
        c.scale(float(np.sqrt(1 - (x * x + y * y) / 400**2)), 1)
        c.drawCircle(0, 1.2 + r * 0.06, r, paint("fff9da", 0.41 if lit else 0.09))
        c.drawCircle(0, 0, r, paint("c69863" if lit else "151d49", 0.9))
        c.drawCircle(
            r * 0.11, r * 0.18, r * 0.77, paint("e5c391" if lit else "303b70", 0.93)
        )
        c.restore()
    c.drawCircle(0, 0, 396, paint("ffefb3" if lit else "7482c0", 0.48, stroke=5))
    return canvas.makeImageSnapshot()


def moon(c, x, y, r, phase, angle=0):
    """phase 0 new, .25 quarter, .5 full. The projected terminator is elliptical."""
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(r / 400, r / 400)
    c.drawImage(disk(False), -400, -400, sk.SamplingOptions(sk.FilterMode.kLinear))
    k = cos(TAU * phase)
    if phase % 1 > 0.5:
        c.scale(-1, 1)
    limb = sk.Path()
    limb.moveTo(0, -400)
    # Two cubic quarter-ellipses per half.
    for a, up in [(400, 1), (k * 400, -1)]:
        limb.cubicTo(0.552285 * a, -up * 400, a, -up * 220.914, a, 0)
        limb.cubicTo(a, up * 220.914, 0.552285 * a, up * 400, 0, up * 400)
    limb.close()
    c.clipPath(limb, doAntiAlias=True)
    c.drawImage(disk(True), -400, -400, sk.SamplingOptions(sk.FilterMode.kLinear))
    c.restore()


def planet(c, x, y, r):
    glow(c, x, y, r * 1.6, CYAN, 0.7)
    c.save()
    c.translate(x, y)
    c.scale(r / 150, r / 150)
    c.drawCircle(0, 0, 151, paint("76e2f4"))
    shape = sk.Path()
    shape.addCircle(0, 0, 146)
    c.clipPath(shape, doAntiAlias=True)
    c.drawPaint(grad((-147, -65), (150, 33), "4ee1ec", "2e87e9", "18397f"))
    for pts in [
        [
            (-157, -28),
            (-81, -48),
            (-55, -27),
            (-14, -24),
            (7, 12),
            (-25, 53),
            (-34, 113),
            (-57, 105),
            (-79, 31),
            (-117, 28),
        ],
        [
            (-147, -82),
            (-56, -155),
            (-9, -115),
            (67, -148),
            (143, -63),
            (57, -10),
            (37, 24),
            (21, -12),
            (-14, -36),
            (-36, -34),
            (-55, -76),
            (-88, -70),
        ],
        [(87, 60), (143, 24), (138, 101), (64, 111)],
    ]:
        path = sk.Path()
        path.addPoly(pts, True)
        c.drawPath(path, paint("67e7bc"))
    for dx, dy, w in [
        (-50, 57, 84),
        (46, 68, 85),
        (-97, -91, 101),
        (-9, -73, 80),
        (-144, 2, 75),
        (94, -15, 60),
    ]:
        line(c, dx, dy, dx + w, dy - 9, PAPER, 9, 0.7)
    c.drawOval(sk.Rect.MakeXYWH(-4, -190, 262, 371), paint("0c1245", 0.45))
    c.restore()


def orbit(c, index, t):
    c.drawImage(sky(), -102 + 85 * sin(t * 0.003), -110 + 90 * cos(t * 0.002))
    for j in range(11):
        a = j * TAU / 11 + 0.09 * sin(t * 0.01)
        sparkle(
            c,
            540 + 465 * cos(a),
            942 + 434 * sin(a),
            9 + 7 * sin(t * 0.045 + j),
            PAPER,
            0.72,
        )
    intro = ease(t, 0, 48)
    radius = 322 + 19 * sin(t * 0.012)
    if index in (0, 3, 4):
        x = 540 + 21 * sin(0.011 * t)
        y = 965 + 19 * cos(0.015 * t)
        phase = [
            0.128 + 0.365 * ease(t, 35, 247),
            0,
            0,
            0.064 + 0.123 * ease(t, 18, 267),
            0.35 + 0.15 * ease(t, 10, 145),
        ][index]
        glow(c, x, y, radius * 1.76, SUN, 0.62 if index == 4 else 0.23)
        for j in range(2):
            c.drawCircle(x, y, radius + 42 + 32 * j, paint(CYAN, 0.17, stroke=2))
        for j in range(3):
            a = j * TAU / 3 + t * 0.005
            c.drawCircle(
                x + (radius + 42) * cos(a), y + (radius + 42) * sin(a), 6, paint(CYAN)
            )
        moon(c, x, y, radius * (0.89 + 0.11 * intro), phase, -16 + 8 * sin(0.009 * t))
        if index in [3, 4]:
            tag = "SABIT" if index == 3 else "PURNAMA"
            text(c, tag, 540, 1442, 40, SUN, 800, intro)
    if index == 1:
        # Parallel rays from a source on the left, ending on the day side.
        for j in range(-3, 4):
            y = 947 + j * 72
            end = 715 - (257**2 - (j * 72) ** 2) ** 0.5
            line(c, 10, y, end, y, SUN, 3, 0.25)
            dx = (t * 3.7 + j * 90) % 520
            if dx < end:
                line(c, dx, y, min(end, dx + 57), y, SUN, 6, 0.95)
        glow(c, 0, 947, 535, SUN, 0.93)
        for j in range(3):
            c.drawCircle(
                -100,
                947,
                301 + j * 39 + 10 * sin(t * 0.03 + j),
                paint(SUN, 0.36 / (j + 1), stroke=5),
            )
        c.drawCircle(
            -100, 947, 299, grad((0, 690), (211, 1200), "fff8af", "ffb242", "ff632c")
        )
        moon(c, 715, 947, 257, 0.75)
        text(c, "Matahari", 172, 1378, 40, PAPER, 700, intro)
        text(c, "Bulan", 715, 1378, 40, PAPER, 700, intro)
    if index == 2:
        y = 979
        r = 320
        for j in range(-2, 3):
            for i in range(3):
                dx = (t * 3 + 400 * i + 95 * j) % 1200 - 100
                line(c, dx, y + 92 * j, dx + 150, y + 92 * j, SUN, 3, 0.33)
        c.drawCircle(540, y, r, paint(CYAN, 0.58, stroke=3))
        for j in range(48):
            a = TAU * j / 48
            line(
                c,
                540 + (r + 10) * cos(a),
                y + (r + 10) * sin(a),
                540 + (r + 18) * cos(a),
                y + (r + 18) * sin(a),
                CYAN,
                2,
                0.55,
            )
        planet(c, 540, y, 147)
        text(c, "Bumi", 540, y + 208, 38, PAPER)
        a = pi - TAU * ease(t, -120, 442) * 1.44
        for j in range(16):
            u = a + j * 0.041
            c.drawCircle(
                540 + r * cos(u),
                y + r * sin(u),
                9 - j * 0.46,
                paint(SUN, 0.9 - j * 0.05),
            )
        xx, yy = 540 + r * cos(a), y + r * sin(a)
        moon(c, xx, yy, 75, 0.75)
        text(c, "Tampak dari atas • Skema", 540, 1444, 35, CYAN, 700, 0.85)
    if index == 5:
        for j in range(8):
            a = j * TAU / 8 - pi * 0.5
            d = 341 + 10 * sin(t * 0.016)
            moon(
                c,
                540 + d * cos(a),
                937 + d * sin(a),
                63 + 10 * cos(a - t * 0.026),
                j / 8,
            )
        a = t * TAU / 258 - pi * 0.5
        c.drawCircle(540, 937, 247, paint(CYAN, 0.32, stroke=3))
        c.drawCircle(540 + 247 * cos(a), 937 + 247 * sin(a), 10, paint(SUN))
        text(c, "29,5", 540, 976, 142, PAPER, 800, intro)
        text(c, "HARI", 540, 1055, 47, CYAN, 800, intro)


def kinetic(c, index, t):
    bg = [INK, "f5dfb6", "5340cf", "e74e2a", "fff3dc", INK][index]
    fg = [SUN, INK, "fffae4", "ffedc7", INK, "aff3c6"][index]
    accent = [RED, "ec4824", "c0fa87", INK, "614edc", "f74728"][index]
    c.clear(color(bg))
    c.save()
    c.translate(540, 1014)
    c.rotate(6 * sin(t * 0.017))
    for j in range(14):
        angle = TAU * j / 14 + 0.003 * t
        rad = 368 + 40 * cos(0.034 * t + j * 0.96)
        c.drawCircle(
            cos(angle) * rad,
            sin(angle) * rad,
            7 + 3 * sin(angle + t * 0.04),
            paint(fg, 0.64),
        )
    if index in [0, 3]:
        for j in range(12):
            c.save()
            c.rotate(j * 30 + t * 0.17)
            rr(
                c,
                -42,
                52,
                84,
                234 + 24 * cos(j + t * 0.024),
                42,
                accent if j % 3 else fg,
            )
            c.restore()
        c.drawCircle(0, 0, 115, paint(fg))
        sparkle(c, 0, 0, 80 + 18 * sin(t * 0.05), bg, 1)
    elif index in [1, 4]:
        for j in range(9):
            h = 116 + 358 * (0.5 + 0.5 * sin(0.027 * t + j * 0.6))
            rr(c, (j - 4) * 67 - 27, -h / 2, 54, h, 27, fg if j % 3 else accent)
    else:
        for j in range(8):
            c.save()
            c.rotate(t * 0.22 + j * (10 + 6 * sin(t * 0.016)))
            w = 610 - 71 * j
            rr(c, -w / 2, -w / 2, w, w, 49, paint(fg if j % 3 else accent, stroke=21))
            c.restore()
    c.restore()
    return fg


def headline(c, words, t, ink, look, power, hits):
    groups = words.split()
    breaks = range(1, len(groups))
    lines = [words]
    if len(groups) > 1:
        n = min(
            breaks,
            key=lambda i: abs(len(" ".join(groups[:i])) - len(" ".join(groups[i:]))),
        )
        lines = [" ".join(groups[:n]), " ".join(groups[n:])]
    for j, s in enumerate(lines):
        hit = hits[min(j, len(hits) - 1)]
        intro = ease(t, hit - 16, hit + 7)
        settle = spring(t, hit - 16, 40)
        u = intro + (settle - intro) * min(0.62, 0.48 * power)
        opacity = ease(t, hit - 19, hit + 2)
        c.save()
        c.translate(520, 449 + (j - (len(lines) - 1) / 2) * 120 + 82 * (1 - u) * power)
        scale = 0.93 + 0.07 * u
        c.scale(scale, scale)
        c.drawImage(
            effects.title_shadow(s, look.light, look.accent),
            -505,
            -135,
            sk.SamplingOptions(),
            paint("ffffff", opacity),
        )
        text(c, s, 0, 0, 117, ink, 800, opacity, 855)
        c.restore()


def frame(
    story, style, index, t, cues, cover=False, character=None, mouth=0, next_style=None
):
    surface = sk.Surface(1080, 1920)
    c = surface.getCanvas()
    if style in lookbook.LOOKS:
        ink = lookbook.background(c, story, style, index, t)
    elif style == "cosmic":
        space(c, index, t)
        ink = PAPER
    elif style == "papercut":
        ink = paper(c, index, t)
    elif style == "orbital":
        orbit(c, index, t)
        ink = PAPER
    elif style in STAGES:
        ink = STAGES[style](c, index, t)
    else:
        ink = kinetic(c, index, t)
    scene = story["scenes"][index]
    look, power, hits = effects.staging(scene, style)
    effects.depth(c, index, t, style, power)
    if character and not style.startswith(("stick-", "real-")):
        from .characters import draw

        c.save()
        if character["movement"] != "still":
            effects.entrance(c, index, t, style, power)

        draw(
            c,
            character,
            index,
            t,
            mouth,
            story["scenes"][index].get("emotion", "neutral"),
            story=story,
        )
        c.restore()
    headline(c, scene["headline"], t, ink, look, power, hits)
    if not cover:
        for j in range(6):
            x = 391 + 51 * j
            rr(c, x, 233, 37, 6, 3, paint(ink, 0.9 if j < index else 0.22))
            if j == index:
                rr(c, x, 233, 37 * (t + 1) / 300, 6, 3, paint(ink, 0.95))
        f = index * 300 + t
        for row in cues:
            if row["first"] <= f < row["after"]:
                lines = row["lines"]
                top = (
                    1570
                    - 34 * (len(lines) - 1)
                    + 18 * (1 - ease(f, row["first"], row["first"] + 9))
                )
                width = max(font(49, 800).measureText(s) for s in lines) + 66
                rr(
                    c,
                    510 - width / 2,
                    top - 58,
                    width,
                    63 * len(lines) + 24,
                    24,
                    paint("090d22", 0.94),
                )
                for j, s in enumerate(lines):
                    text(c, s, 510, top + 63 * j, 49, "fffdeb")
                break
        if index == 5:
            text(
                c,
                "Naskah dan narasi dibuat dengan AI",
                510,
                1734,
                33,
                PAPER if style == "papercut" else ink,
                700,
                0.92,
            )
        elif index == 0:
            text(
                c,
                "Narasi AI",
                510,
                1734,
                33,
                PAPER if style == "papercut" else ink,
                700,
                0.87,
            )
        effects.transition(c, index, t, style, next_style or style)
    return surface.makeImageSnapshot()
