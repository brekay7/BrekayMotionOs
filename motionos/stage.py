"""Brekay's vertical film stage. All poses use absolute frames at 60 Hz."""

from functools import lru_cache
from math import cos, sin, pi, exp, sqrt
from pathlib import Path

import skia as sk
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
INK = "103f43"
DARK = "092f35"
WHITE = "fff9e8"
MINT = "91e1ca"
GOLD = "ffda82"
ORANGE = "ff541e"
TAU = 2 * pi


def ease(f, a, b):
    t = max(0, min(1, (f - a) / (b - a)))
    return t * t * (3 - 2 * t)


def spring(f, a, length):
    t = max(0, (f - a) / length)
    return 1 - cos(t * 6) * exp(-5 * t)


def color(h):
    return int("ff" + h, 16) if isinstance(h, str) else h


def paint(h=WHITE, alpha=1, blur=0, stroke=0):
    p = sk.Paint(Color=color(h), AntiAlias=True)
    p.setAlphaf(max(0, min(1, alpha)))
    if blur:
        p.setMaskFilter(sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, blur))
    if stroke:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(sk.Paint.kRound_Cap)
    return p


def grad(a, b, *colors):
    p = paint()
    p.setShader(sk.GradientShader.MakeLinear([a, b], [color(i) for i in colors]))
    return p


def rr(c, x, y, w, h, r, fill):
    c.drawRoundRect(
        sk.Rect.MakeXYWH(x, y, w, h),
        r,
        r,
        fill if isinstance(fill, sk.Paint) else paint(fill),
    )


def oval(c, x, y, rx, ry, p):
    c.drawOval(sk.Rect.MakeXYWH(x - rx, y - ry, 2 * rx, 2 * ry), p)


def line(c, x1, y1, x2, y2, col, s, alpha=1):
    c.drawLine(x1, y1, x2, y2, paint(col, alpha, stroke=s))


@lru_cache(None)
def face(weight):
    f = TTFont(
        ROOT
        / "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2"
    )
    font = instantiateVariableFont(f, {"wght": weight})
    font.flavor = None
    import io

    out = io.BytesIO()
    font.save(out)
    return sk.Typeface.MakeFromData(sk.Data.MakeWithCopy(out.getvalue()))


@lru_cache(256)
def font(sz, wt):
    result = sk.Font(face(wt), sz)
    result.setSubpixel(True)
    result.setEdging(sk.Font.Edging.kAntiAlias)
    result.setHinting(sk.FontHinting.kNone)
    return result


def text(c, s, x, y, sz, col=INK, wt=800, opacity=1, cap=960):
    ft = font(sz, wt)
    if ft.measureText(s) > cap:
        ft = font(int(sz * cap / ft.measureText(s)), wt)
    c.drawString(s, x - ft.measureText(s) * 0.5, y, ft, paint(col, opacity))


@lru_cache(None)
def ground(dark):
    s = sk.Surface(1080, 1920)
    c = s.getCanvas()
    p = paint()
    p.setShader(
        sk.GradientShader.MakeRadial(
            (205, 340),
            1800,
            [
                color(h)
                for h in (
                    ["217e79", "105458", "092f36"]
                    if dark
                    else ["fff1c5", "ffdc99", "eeb073"]
                )
            ],
        )
    )
    c.drawPaint(p)
    c.save()
    c.rotate(-24)
    for y in (170, 365, 1630, 1890, 2150):
        rr(c, -1400, y, 3100, 113, 8, paint("062430" if dark else "ad5627", 0.15, 49))
    c.restore()
    if dark:
        for x in range(27, 1080, 54):
            for y in range(27, 1920, 54):
                c.drawCircle(x, y, 2.1, paint(MINT, 0.15))
    return s.makeImageSnapshot()


def layout(c, x, y, z, rx, ry, rz):
    """Project a tilted local XY plane into a perspective camera at z=2600."""
    u, v = cos(rz), sin(rz)
    m = sk.Matrix()
    points = [(-500, -500), (500, -500), (500, 500), (-500, 500)]
    corners = []
    for a, b in points:
        xx = a * cos(ry) + b * sin(rx) * sin(ry)
        yy = b * cos(rx)
        zz = z - a * sin(ry) + b * sin(rx) * cos(ry)
        k = 2600 / (2600 - zz)
        corners.append(
            (
                540 + (x - 540 + xx * u - yy * v) * k,
                960 + (y - 960 + xx * v + yy * u) * k,
            )
        )
    m.setPolyToPoly(points, corners)
    c.concat(m)


def sphere(c, x, y, r, scale=1):
    c.save()
    c.translate(x, y)
    c.scale(r / sqrt(scale) / 100, r * scale / 100)
    p = paint()
    p.setShader(
        sk.GradientShader.MakeRadial(
            (-35, -43),
            150,
            [color(x) for x in ("ffb454", "ff7023", "ff4915", "bf2a12", "ff6223")],
            [0, 0.36, 0.64, 0.88, 1],
        )
    )
    c.drawCircle(0, 0, 100, p)
    c.rotate(-37)
    oval(c, 5, -73, 23, 11, paint("fff9d9", 0.87, 1.5))
    oval(c, 38, -63, 5, 4, paint(WHITE, 0.8))
    c.restore()


def bounce(f, start, period):
    u = ((f - start) % period) / period
    return 4 * u * (1 - u), 1 - 0.17 * (1 - ease(min(u, 1 - u), 0, 0.077))


def platform(c, x, y, r, h, k, height):
    oval(
        c,
        x + 8,
        y,
        r * (0.96 - 0.34 * h),
        r * 0.13,
        paint("833c28", 0.51 - 0.36 * h, 5 + 12 * h),
    )
    sphere(c, x, y - height * h - r * k, r, k)


def card(c, w, h, rad=45, grid=True, back="ce995a"):
    left, t = -w / 2, -h / 2
    rr(c, left + 15, t + 40, w, h, rad, paint("452110", 0.28, 25))
    rr(c, left, t + 17, w, h, rad, back)
    rr(c, left, t + 8, w, h, rad, "ffe0b1")
    rr(c, left, t, w, h, rad, grad((left, t), (-left, -t), "fffdf3", "fff5dd"))
    if grid:
        for i in range(0, int(w * 0.5 - 25), 58):
            for a in [i, -i] if i else [i]:
                line(c, a, t + 20, a, -t - 20, "196d6b", 1.7, 0.105)
        for i in range(0, int(h * 0.5 - 25), 58):
            for a in [i, -i] if i else [i]:
                line(c, left + 20, a, -left - 20, a, "196d6b", 1.7, 0.105)


def ring(c, x, y):
    oval(c, x + 6, y + 7, 35, 29, paint("593b23", 0.27, 9))
    c.drawCircle(x, y, 26, paint("c5934b"))
    c.drawCircle(x, y, 18, paint("593621"))
    rr(
        c,
        x - 13,
        y - 83,
        26,
        93,
        12,
        grad((x - 13, y), (x + 13, y), "be782b", "ffea9e", "d68330"),
    )
    rr(c, x - 5, y - 78, 5, 55, 3, paint(WHITE, 0.7))


def desk_bits(c, f):
    c.save()
    c.translate(1000 + sin(f * 0.015) * 55, 1420 + cos(f * 0.01) * 34)
    c.rotate(27)
    rr(c, -10, -201, 52, 692, 15, paint("814120", 0.34, 15))
    rr(c, -25, -220, 50, 580, 6, grad((-25, 0), (25, 0), "de7e23", "ffbb3d", "e58c16"))
    rr(c, -25, 320, 50, 68, 5, grad((-25, 0), (25, 0), "d58d3d", "ffee94", "cd7739"))
    rr(c, -25, 387, 50, 80, 9, ORANGE)
    path = sk.Path()
    path.moveTo(-25, -218)
    path.lineTo(0, -330)
    path.lineTo(25, -218)
    path.close()
    c.drawPath(path, paint("ffefd1"))
    c.clipPath(path, doAntiAlias=True)
    rr(c, -40, -345, 80, 55, 2, DARK)
    c.restore()
    c.save()
    c.translate(-72, 1750 + 30 * cos(f * 0.015))
    c.rotate(15)
    rr(c, -230, -155, 430, 315, 23, paint("934721", 0.35, 16))
    rr(c, -245, -183, 430, 315, 23, "137b77")
    for dy in [-128, -107, -86]:
        line(c, -55, dy, 130, dy, GOLD, 4)
    c.restore()


def heading(c, lines, f, at, dark=False, y=320):
    for i, s in enumerate(lines):
        d = f - at - i * 4
        k = spring(d, 0, 26)
        text(
            c,
            s,
            540,
            y + 132 * i + 75 * (1 - k),
            117,
            WHITE if dark else INK,
            opacity=ease(d, 0, 10),
            cap=923,
        )
    a = ease(f, at + 12, at + 32)
    if a:
        path = sk.Path()
        path.moveTo(485, y + 179)
        path.quadTo(
            485 + 164 * a,
            y + 179 - 41 * a,
            485 + 328 * a,
            y + 179 - 82 * a + 84 * a * a,
        )
        c.drawPath(path, paint(ORANGE, stroke=13))


def hook(c, f):
    c.drawImage(ground(True), 0, 0)
    heading(c, ["Kok bisa", "bergerak?"], f, -7, True)
    zoom = ease(f, 87, 184)
    c.save()
    layout(
        c,
        520 + 20 * zoom,
        1009 - 15 * zoom,
        300 - 560 * zoom,
        0.17 - 0.29 * zoom,
        -0.22 + 0.34 * zoom,
        -0.13 + 0.205 * zoom + 0.014 * sin(f * 0.027),
    )
    card(c, 798, 737)
    for x in [-283, 283]:
        ring(c, x, -312)
    line(c, -317, 290, 317, 290, "579e92", 5)
    h, k = bounce(min(f, 120), 30, 60)
    platform(c, 0, 290, 128, h, k, 310)
    c.restore()
    if f >= 117:
        c.save()
        c.translate(814, 800)
        r = spring(f, 117, 23)
        c.scale(r, r)
        c.drawCircle(0, 0, 65, paint(DARK, 0.95))
        for dx in [-13, 13]:
            rr(c, dx - 7, -24, 14, 48, 7, WHITE)
        c.restore()


def reveal(c, f):
    c.drawImage(ground(False), 0, 0)
    desk_bits(c, f)
    heading(c, ["Satu gambar,", "satu frame."], f, 184)
    spread = ease(f, 200, 277) - ease(f, 407, 476)
    for i in [-2, 2, -1, 1, 0]:
        x = 540 + i * (32 + 271 * spread)
        y = 979 + abs(i) * (11 + 52 * spread) + 14 * sin(f * 0.025 + i)
        c.save()
        layout(
            c,
            x,
            y,
            -abs(i) * 106 - 76 * spread,
            0.085 * sin(0.015 * f),
            i * 0.09 - 0.1,
            -0.06 + i * (0.07 + 0.16 * spread),
        )
        card(c, 553, 690, 35)
        text(c, "0" + str(i + 3), 0, -240, 44, "418079")
        line(c, -210, 270, 210, 270, "72aa9f", 5)
        h = 0.89 if not i else (0.12 if i < 0 else 0.37)
        platform(c, 0, 270, 101, h, 1, 296)
        c.restore()
    # A playhead sweeps across the five drawings before the binding takes over.
    for i in range(5):
        active = ease(f, 259 + 25 * i, 275 + 25 * i) - ease(
            f, 286 + 25 * i, 302 + 25 * i
        )
        c.drawCircle(
            412 + i * 64, 1430, 10 + 5 * active, paint(INK, 0.37 + 0.63 * active)
        )


def motion(c, f):
    c.drawImage(ground(True), 0, 0)
    slow = ease(f, 867, 914)
    if f < 890:
        c.save()
        c.translate(0, -620 * ease(f, 869, 890))
        heading(c, ["Lihat", "pantulannya!"], f, 719, True)
        c.restore()
    else:
        heading(c, ["Gerak", "lambat"], f, 889, True)
    c.save()
    layout(
        c,
        540,
        964,
        56 - 185 * slow,
        0.045 * cos(f * 0.018),
        -0.18 + 0.35 * ease(f, 702, 1201),
        0.049 * sin(f * 0.014),
    )
    card(c, 802, 784)
    for x in [-284, 284]:
        ring(c, x, -341)
    line(c, -330, 315, 330, 315, "479586", 5)
    h, k = bounce(f, 750, 60) if f < 870 else bounce(f, 870, 120)
    # Position and velocity change together at the bottom of the arc.
    x = sin((f - 870) * pi / 120) * 234 * slow
    for n in range(7, 0, -1):
        g = f - n * (6 if f < 870 else 12)
        if g < 720:
            continue
        h0, _ = bounce(g, 750, 60) if g < 870 else bounce(g, 870, 120)
        x0 = sin((g - 870) * pi / 120) * 234 * ease(g, 867, 914)
        c.drawCircle(
            x0, 315 - 104 - 373 * h0, 100, paint("f78a31", (0.2 - 0.021 * n) * slow)
        )
        c.drawCircle(
            x0,
            315 - 104 - 373 * h0,
            100,
            paint("e9621e", (0.42 - 0.04 * n) * slow, stroke=3),
        )
    platform(c, x, 315, 104, h, k, 373)
    c.restore()
    if f > 905:
        for i in range(7):
            g = 900 + i * 30
            t = ease(f, g, g + 12)
            c.save()
            c.translate(169 + i * 124, 1430 - 25 * t)
            c.rotate((i - 3) * 2)
            rr(c, -50, -42, 100, 84, 9, paint(WHITE, 0.2 + 0.8 * t))
            c.drawCircle(
                0,
                20 - 38 * (1 - ((i - 3) / 3) ** 2),
                12,
                paint(ORANGE, 0.38 + 0.62 * t),
            )
            c.restore()


def compare(c, f):
    c.drawImage(ground(False), 0, 0)
    desk_bits(c, f)
    heading(c, ["Beda tempo,", "gambar sama."], f, 1190)
    for i, period in enumerate([60, 120]):
        a = spring(f, 1192 + i * 6, 47)
        x = 306 + 468 * i
        c.save()
        layout(
            c,
            x,
            939 + 820 * (1 - a),
            -53 + 22 * sin(0.024 * f + i),
            0.04 * sin(f * 0.012),
            -0.11 + 0.22 * i,
            (i * 2 - 1) * 0.031,
        )
        card(c, 411, 799, 37)
        rr(c, -146, -335, 292, 113, 54, INK)
        text(c, ["2×", "1×"][i], 0, -251, 79, WHITE)
        line(c, -155, 305, 155, 305, "6ea094", 5)
        h, k = bounce(f, 1230, period)
        platform(c, 0, 305, 73, h, k, 346)
        c.restore()
        count = int(max(0, (f - 1230) // period))
        text(c, str(count) + " pantulan", x, 1420, 44, INK, opacity=ease(f, 1220, 1244))
    if 1460 < f < 1608:
        # Ring the faster counter during the answer.
        c.save()
        c.translate(306, 1403)
        c.rotate(-4)
        p = sk.Paint(
            AntiAlias=True,
            Color=color(ORANGE),
            Style=sk.Paint.kStroke_Style,
            StrokeWidth=8,
            StrokeCap=sk.Paint.kRound_Cap,
        )
        c.drawArc(
            sk.Rect.MakeXYWH(-156, -57, 312, 114),
            212,
            365 * ease(f, 1460, 1502),
            False,
            p,
        )
        c.restore()


def closing(c, f):
    c.drawImage(ground(True), 0, 0)
    t = spring(f, 1616, 54)
    for i, h in enumerate(["f39439", GOLD, WHITE]):
        c.save()
        layout(
            c,
            540 + (i - 1) * 52,
            674 + 20 * (2 - i) + 440 * (1 - t),
            -50 * (2 - i),
            -0.09,
            0.14 * cos(0.024 * f),
            (0.2 * i - 0.2) * t,
        )
        card(c, 344, 335, 45, False, h)
        if i == 2:
            height, k = bounce(min(f, 1719), 1650, 46)
            platform(c, 0, 109, 75, height * max(0, 1 - (f - 1640) / 60), k, 103)
        c.restore()
    for i in range(10):
        a = i * TAU / 10
        r = 295 + 54 * ease(f, 1636, 1667)
        line(
            c,
            540 + cos(a) * r,
            670 + sin(a) * r,
            540 + cos(a) * (r + 51),
            670 + sin(a) * (r + 51),
            GOLD,
            12,
            ease(f, 1633, 1648) * (1 - ease(f, 1674, 1702)),
        )
    for j in range(8, 0, -1):
        text(c, "Brekay", 540, 1105 + j * 2, 194, "06282d", opacity=ease(f, 1620, 1634))
    text(c, "Brekay", 540, 1105, 194, WHITE, opacity=ease(f, 1620, 1634))
    text(c, "MotionOS", 540, 1220, 82, MINT, opacity=ease(f, 1630, 1651))
    text(c, "Narasi dibuat dengan AI", 540, 1390, 42, WHITE, 700, ease(f, 1635, 1652))


def transition(c, f):
    for at in [480, 1200]:
        if abs(f - at) < 15:
            t = (f - at) / 15
            c.save()
            c.translate(540 + t * 1940, 960)
            c.rotate(-10)
            card(c, 1590, 2380, 35)
            c.restore()
    for at in [180, 720, 1620]:
        if abs(f - at) >= 15:
            continue
        t = (f - at) / 15
        radius = 1220 * (1 - abs(t) ** 1.7)
        sphere(c, 540 + 1210 * t, 960 + 450 * t, radius)


def captions(c, f, cues):
    for row in cues:
        if not row["first"] <= f < row["after"]:
            continue
        lines = row["lines"]
        for i, txt in enumerate(lines):
            ft = font(53, 800)
            w = ft.measureText(txt) + 68
            y = 1630 - (len(lines) - 1 - i) * 77
            rr(c, 520 - w / 2, y - 58, w, 76, 18, paint("062f34", 0.96))
            text(c, txt, 520, y, 53, WHITE)
        break


def draw(f, cues, flip):
    s = sk.Surface(1080, 1920)
    c = s.getCanvas()
    if f < 180:
        hook(c, f)
    elif f < 480:
        reveal(c, f)
    elif f < 720:
        c.drawImage(flip(f), 0, 0)
    elif f < 1200:
        motion(c, f)
    elif f < 1620:
        compare(c, f)
    else:
        closing(c, f)
    transition(c, f)
    captions(c, f, cues)
    return s.makeImageSnapshot()
