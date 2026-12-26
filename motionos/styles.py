"""Motion stages shared by film frames and live previews."""

from math import sin, cos, pi
from functools import lru_cache
import skia as sk
from .stage import ROOT, color, paint, line, grad, oval

TAU = 2 * pi
INK = "16132e"
WHITE = "fff9e6"


def polygon(c, points, col, stroke=0):
    p = sk.Path()
    p.moveTo(*points[0])
    for point in points[1:]:
        p.lineTo(*point)
    p.close()
    c.drawPath(p, paint(col))
    if stroke:
        c.drawPath(p, paint(INK, stroke=stroke))


@lru_cache(2)
def dots(parity):
    s = sk.Surface(1080, 1920)
    c = s.getCanvas()
    c.clear(color(("ffd34d", "ff8470")[parity]))
    for y in range(0, 1920, 30):
        for x in range(0, 1080, 30):
            c.drawCircle(
                x + 15 * ((y // 30) % 2),
                y,
                3 + 4 * abs(sin((x + y) * 0.004)),
                paint("e04938", 0.44),
            )
    return s.makeImageSnapshot()


def pop(c, i, t):
    c.drawImage(dots(i % 2), 0, 0)
    c.save()
    c.translate(540, 1010 + 26 * sin(t * 0.045))
    c.rotate(5 * sin(t * 0.036))
    count = 13 + i % 3
    for k in range(count):
        a = k * TAU / count + t * 0.002
        polygon(
            c,
            [
                (cos(a + d) * r, sin(a + d) * r)
                for d, r in [(0, 210), (-0.039, 750), (0.04, 785)]
            ],
            "fff5cb",
        )
    for r, y, h in [(445, 32, INK), (445, 0, "ff4058"), (350, -10, WHITE)]:
        polygon(
            c,
            [
                (
                    cos(k * pi / count) * r * (0.69 if k % 2 else 1),
                    y + sin(k * pi / count) * r * (0.69 if k % 2 else 1),
                )
                for k in range(count * 2)
            ],
            h,
            9,
        )
    c.rotate(-9 + i * 13)
    if i % 3 == 0:
        ps = [
            (-34, -192),
            (108, -192),
            (23, -35),
            (130, -35),
            (-84, 201),
            (-36, 39),
            (-133, 39),
        ]
    else:
        ps = [
            (r * cos(a), r * sin(a))
            for k in range(10 + 2 * (i % 2))
            for a, r in [(k * TAU / (10 + 2 * (i % 2)) - pi / 2, 95 if k % 2 else 194)]
        ]
    polygon(c, [(x + 11, y + 17) for x, y in ps], INK)
    polygon(c, ps, ["ffcb2f", "36d5de", "ff79ab"][i % 3], 11)
    c.restore()
    return INK


@lru_cache(4)
def background(end, *colors):
    """Keep static color gradients off the per-frame render path."""
    surface = sk.Surface(1080, 1920)
    surface.getCanvas().drawPaint(grad((0, 0), end, *colors))
    return surface.makeImageSnapshot()


def blueprint(c, i, t):
    c.drawImage(background((950, 1910), "0c1b51", "144594", "071739"), 0, 0)
    for x in range(-60, 1980, 60):
        off = t * 0.07 % 60
        line(c, x + off, 0, x + off, 1920, "96e5ff", 1, 0.21)
        line(c, 0, x - off, 1080, x - off, "96e5ff", 1, 0.21)
    c.save()
    c.translate(540, 1010)
    for r in (414, 384, 337):
        c.drawCircle(0, 0, r, paint("85d5fd", 0.46, stroke=2))
    for j in range(72):
        a = j * TAU / 72 + t * 0.003
        d = 356 if j % 6 == 0 else 375
        line(
            c,
            cos(a) * d,
            sin(a) * d,
            cos(a) * 384,
            sin(a) * 384,
            "ffe480" if j % 6 == 0 else WHITE,
            3,
        )
    n = [4, 3, 6, 5, 8, 4][i]

    def point(a, y):
        x = 226 * cos(a + t * 0.012)
        z = 226 * sin(a + t * 0.012)
        tilt = 0.43 + 0.23 * sin(t * 0.022)
        return x, y * cos(tilt) + z * sin(tilt)

    for ring in range(9):
        y = ring * 40 - 160
        for k in range(n):
            a = k * TAU / n
            p = point(a, y)
            line(
                c,
                *p,
                *point(a + TAU / n, y),
                "a7fcff",
                5 if ring in (0, 8) else 2,
                0.93 if ring in (0, 8) else 0.45,
            )
            if ring == 0:
                line(c, *p, *point(a, 160), "b9faff", 5)
            if ring in (0, 8):
                c.drawCircle(*p, 9, paint("ffcf60"))
    c.restore()
    return WHITE


def synthwave(c, i, t):
    accent = ["ff387a", "ff6842", "ec3eaf", "ff507c", "ff8147", "fd478d"][i]
    c.drawImage(background((0, 1230), "130c35", "371564", "a62291", "ff5c87"), 0, 0)
    for j in range(66):
        x = (j * 131 + 60) % 1080
        y = (j * j * 91) % 1040
        c.drawCircle(x, y, 2 + j % 3, paint("fff2dc", 0.42 + 0.35 * sin(j + t * 0.055)))
    c.save()
    c.translate(540, 994 + 26 * sin(t * 0.017))
    disk = sk.Path()
    disk.addCircle(0, 0, 339)
    c.clipPath(disk, doAntiAlias=True)
    fill = grad((0, -340), (0, 339), "fff296", "ff9a42", accent)
    c.drawRect(sk.Rect.MakeLTRB(-340, -341, 340, -67), fill)
    for j in range(11):
        y = -62 + j * 39
        c.drawRect(sk.Rect.MakeLTRB(-340, y, 340, y + 35 - j * 2.4), fill)
    c.restore()
    for layer, col in enumerate(("572073", "251545", "100d2e")):
        for j in range(-2, 17):
            x = j * 85 - (t * (layer + 1) * 0.22) % 85
            h = (
                40
                + abs(x - 490) * 0.48
                + (j * j * 19 + layer * 47 + i * 67) % 157
                - layer * 67
            )
            y = 1260 - h
            c.drawRect(sk.Rect.MakeXYWH(x, y, 86, max(0, h + 3)), paint(col))
            if y < 1240:
                line(c, x, y, x + 83, y, "ff6ea5", 3, 0.78)
            for n in range(2, 9):
                if y + n * 19 < 1250:
                    line(c, x + 12, y + n * 19, x + 30, y + n * 19, "ff8dae", 5, 0.36)
    c.drawRect(
        sk.Rect.MakeLTRB(0, 1260, 1080, 1920),
        grad((0, 1260), (0, 1940), "361060", "100b2c"),
    )
    for j in range(-14, 15):
        line(c, 540, 1260, 540 + j * 215, 1920, "9844fa", 3, 0.82)
    for j in range(16):
        y = 1260 + 660 * ((j + t * 0.025) % 16 / 16) ** 3
        line(c, 0, y, 1080, y, "e95bff", 3, 0.64)
    return WHITE


@lru_cache(12)
def plate(style, n):
    path = ROOT / "motionos/loops" / style / f"{n:03}.webp"
    image = sk.Image.MakeFromEncoded(sk.Data.MakeWithCopy(path.read_bytes()))
    if image is None:
        raise ValueError(f"Frame rusak: {path.name}")
    return image


def sculpture(c, i, t, style):
    frame = i * 300 + t
    phase = frame * TAU / 288
    size = [922, 815, 930, 870, 957, 892][i] + 42 * sin(phase)
    c.save()
    c.translate(540 + 38 * sin(phase * 0.5), 996 + 25 * cos(phase))
    c.rotate(6 * sin(phase * 0.5) + [0, 9, -12, 5, -8, 0][i])
    image = plate(style, int(frame // 2) % 72)
    c.drawImageRect(
        image,
        sk.Rect.MakeXYWH(-size / 2, -size / 2, size, size),
        sk.SamplingOptions(sk.FilterMode.kLinear),
    )
    c.restore()


def blender(c, i, t):
    c.drawImage(background((600, 1920), "fff4d8", "ffd3b4", "ffa990"), 0, 0)
    for k in range(4):
        r = 430 + k * 115 + 18 * sin(t * 0.02 + k)
        c.drawCircle(540, 1000, r, paint("fffdf5", 0.27, stroke=3))
    oval(c, 540, 1423, 264 + 12 * sin(t * 0.03), 32, paint("a84e68", 0.38, blur=24))
    sculpture(c, i, t, "blender")
    return INK


def threejs(c, i, t):
    c.drawImage(background((250, 1910), "091024", "22225e", "090920"), 0, 0)
    c.save()
    c.translate(540, 990)
    c.rotate(t * 0.17 + i * 51)
    for k in range(3):
        oval(c, 0, 0, 480, 262, paint("5fd7fe", 0.32, stroke=2))
        c.drawCircle(480, 0, 7, paint("cdffff", 0.91))
        c.rotate(60)
    c.restore()
    for j in range(48):
        c.drawCircle(
            (j * 271 + 50) % 1080,
            (j * j * 91 - t * 0.22) % 1920,
            2 + j % 3,
            paint("9ef4ff", 0.43 + 0.3 * sin(j + t * 0.045)),
        )
    sculpture(c, i, t, "threejs")
    return WHITE


STAGES = {
    "pop-art": pop,
    "blueprint": blueprint,
    "synthwave": synthwave,
    "threejs": threejs,
    "blender": blender,
}
