"""Two text-independent, frame-addressable Skia stages for vertical films."""

from functools import lru_cache
from math import pi, sin, cos
import numpy as np
import skia as sk
from PIL import Image
from .stage import color, paint, grad, oval

TAU = 2 * pi


def noise(rng, shape, cell):
    h, w = shape
    n = rng.normal(size=(max(2, h // cell), max(2, w // cell))).astype("float32")
    return np.asarray(Image.fromarray(n).resize((w, h), Image.Resampling.BICUBIC))


def raster(rgb, alpha=None):
    data = np.empty((*rgb.shape[:2], 4), np.uint8)
    data[:, :, :3] = np.clip(rgb, 0, 255)
    data[:, :, 3] = 255 if alpha is None else np.clip(alpha * 255, 0, 255)
    return sk.Image.fromarray(
        data, colorType=sk.ColorType.kRGBA_8888_ColorType, copy=True
    )


def haze(c, x, y, r, h, opacity):
    p = paint(h)
    p.setShader(
        sk.GradientShader.MakeRadial((x, y), r, [color(h), color(h) & 0xFFFFFF])
    )
    p.setAlphaf(opacity)
    c.drawCircle(x, y, r, p)


def glint(c, x, y, r, alpha):
    c.save()
    c.translate(x, y)
    star = sk.Path()
    star.moveTo(0, -r)
    star.quadTo(1, -1, r * 0.68, 0)
    star.quadTo(1, 1, 0, r)
    star.quadTo(-1, 1, -r * 0.68, 0)
    star.quadTo(-1, -1, 0, -r)
    c.drawPath(star, paint("fff8e8", alpha))
    c.restore()


@lru_cache(None)
def cosmos():
    rng = np.random.default_rng(317)
    shape = (2048, 1220)
    y, x = np.indices(shape, dtype="float32")
    sky = np.empty((*shape, 3), np.float32)
    sky[:] = [8, 12, 35]
    f = sum(
        noise(rng, shape, k) * a
        for k, a in [
            (244, 0.5),
            (116, 0.31),
            (63, 0.22),
            (26, 0.16),
            (10, 0.09),
            (3, 0.05),
        ]
    )
    a = y - 1310 + 0.65 * x + 100 * f
    cloud = np.exp(-((a / 370) ** 2)) * np.exp(-abs(f) * 1.55)
    tint = np.exp(-(((y - 1110) / 570) ** 2))
    sky += tint[..., None] * [16, 29, 65]
    sky += (cloud * (0.2 + 0.9 * x / 1220))[..., None] * [60, 86, 152]
    sky += (np.exp(-(((a + 165) / 225) ** 2)) * np.maximum(0, 0.52 + f) * x / 1220)[
        ..., None
    ] * [88, 45, 53]
    sky += noise(rng, shape, 1)[..., None] * 4.0
    s = sk.Surface(1220, 2048)
    c = s.getCanvas()
    c.drawImage(raster(sky), 0, 0)
    for _ in range(5750):
        x, y = rng.uniform(0, 1220), rng.uniform(0, 2048)
        r = min(3.6, 0.33 + rng.exponential(0.75))
        if r > 3.2:
            haze(c, x, y, r * 5, "81bbff", 0.27)
        c.drawCircle(
            x,
            y,
            r,
            paint("ffe4be" if rng.random() < 0.2 else "f6f5ff", rng.uniform(0.3, 1)),
        )
    return s.makeImageSnapshot()


@lru_cache(None)
def moon_data():
    """A height field, impact basins and ray-lit surface normals."""
    rng = np.random.default_rng(4855)
    shape = (896, 896)
    y, x = (np.indices(shape, dtype="float32") - 447.5) / 446
    z = np.sqrt(np.maximum(0, 1 - x * x - y * y))
    height = np.zeros(shape, np.float32)
    maria = sum(
        noise(rng, shape, k) * a
        for k, a in [(143, 0.9), (77, 0.58), (33, 0.29), (12, 0.16), (5, 0.1)]
    )
    for cx, cy, r in [
        (490, 317, 110),
        (273, 331, 134),
        (387, 410, 86),
        (590, 430, 81),
        (149, 373, 75),
    ]:
        maria -= (
            np.exp(-((x * 446 + 448 - cx) ** 2 + (y * 446 + 448 - cy) ** 2) / r**2)
            * 1.6
        )
    dark = np.clip((-maria - 0.32) * 0.88, 0, 1)
    soil = 1 - dark * 0.35 + noise(rng, shape, 3) * 0.039 + noise(rng, shape, 1) * 0.033
    for cell in (46, 18, 7, 3, 1):
        height += noise(rng, shape, cell) * cell**0.64 * 0.13
    height *= 1 - dark * 0.67
    for i in range(5550):
        cx, cy = rng.integers(0, 896, 2)
        if dark[cy, cx] > 0.6 and rng.random() < 0.8:
            continue
        r = min(43, 1.3 + rng.pareto(1.48) * 1.88)
        region = np.s_[
            max(0, cy - int(r * 1.6)) : cy + int(r * 1.6) + 1,
            max(0, cx - int(r * 1.6)) : cx + int(r * 1.6) + 1,
        ]
        d = np.hypot(x[region] * 446 + 447.5 - cx, y[region] * 446 + 447.5 - cy)
        d = d / r
        bowl = np.clip(1 - d**2, 0, 1)
        rim = np.exp(-(((d - 1) * 6) ** 2))
        height[region] += r * (rim * 0.063 - 0.18 * bowl)
        soil[region] += rim * 0.11 - bowl * 0.08
    gy, gx = np.gradient(height)
    nx = x - gx * z
    ny = y - gy * z
    nz = z + gx * x + gy * y
    length = np.maximum(0.01, np.sqrt(nx**2 + ny**2 + nz**2))
    alpha = np.clip((1 - np.hypot(x, y)) * 446, 0, 1)
    return nx / length, ny / length, nz / length, soil, z, alpha


@lru_cache(40)
def lunar(phase):
    nx, ny, nz, soil, z, alpha = moon_data()
    d = np.cos(phase)
    direct = np.clip((-0.9 * nx - 0.436 * ny) * np.sin(phase) + nz * d, 0, 1)
    bright = direct**0.52
    fill = soil * (0.45 + 0.55 * np.clip(0.82 * nx - 0.3 * ny + 0.38 * nz, 0, 1))
    rim = (1 - z) ** 3
    rgb = fill[..., None] * np.array([40, 57, 103], np.float32)
    rgb += rim[..., None] * [60, 75, 95]
    rgb += (bright * soil)[..., None] * [245, 204, 143]
    rgb += ((1 - z) ** 9)[..., None] * [71, 65, 45]
    return raster(rgb, alpha)


@lru_cache(None)
def earth():
    rng = np.random.default_rng(951)
    shape = (710, 1350)
    y, x = np.indices(shape, dtype="float32")
    curve = 110 + (x - 992) ** 2 * 0.00024
    h = y - curve
    distance = np.hypot((x - 336) * 0.7, h)
    top = np.exp(-np.maximum(0, h) / 145)
    clouds = sum(
        noise(rng, shape, k) * v
        for k, v in [(104, 0.37), (48, 0.24), (24, 0.23), (13, 0.13), (6, 0.08)]
    )
    clouds = np.asarray(
        Image.fromarray(clouds).resize((1350, 240), Image.Resampling.BICUBIC)
    )
    clouds = clouds[np.clip((h * 0.65).astype(int), 0, 239), x.astype(int)]
    rgb = np.zeros((*shape, 3), np.float32) + [6, 12, 32]
    rgb += top[..., None] * [7, 51, 133]
    rgb += (np.maximum(0, clouds + 0.14) * top)[..., None] * [110, 160, 198]
    rgb += (np.exp(-distance / 178) * top)[..., None] * [255, 110, 44]
    rgb += (np.exp(-abs(h) / 15))[..., None] * [73, 146, 215]
    rgb += np.exp(-abs(h) / 3)[..., None] * [221, 243, 245]
    rgb += np.exp(-((distance / 197) ** 2) - abs(h) / 26)[..., None] * [248, 116, 63]
    rgb += noise(rng, shape, 1)[..., None] * 3
    return raster(rgb, np.clip(h + 1, 0, 1))


def space(c, index, t):
    u = t / 300
    c.drawImage(cosmos(), -60 + 34 * cos(0.006 * t + index), -70 + 24 * sin(u * 2))
    for j, (x, y, r) in enumerate(
        [
            (125, 509, 16),
            (873, 598, 13),
            (950, 1301, 23),
            (665, 1450, 12),
            (95, 1083, 18),
            (270, 676, 11),
            (821, 262, 12),
            (226, 1282, 15),
            (530, 575, 8),
        ]
    ):
        glint(
            c,
            x,
            y + 8 * sin(0.017 * t + j),
            r * (1 + 0.26 * sin(j * 2 + t * 0.04)),
            0.9,
        )
    # Each scene opens on a different lighting angle.
    angle = [1.13, 0.36, 1.61, 2.24, 0.03, 0.79][index]
    x = 541 + 36 * sin(index + t * 0.009)
    y = 976 + 34 * sin(0.013 * t + index)
    r = [325, 370, 265, 349, 350, 308][index] * (0.98 + 0.06 * u)
    haze(c, x - 139, y - 129, 506, "e4a262", 0.24)

    def ring(front):
        c.save()
        c.translate(x, y)
        c.rotate(-28 + 4 * sin(t * 0.006) + index * 8)
        for size, depth, alpha in [
            (592, 154, 0.68),
            (655, 199, 0.44),
            (819, 250, 0.21),
        ]:
            c.drawArc(
                sk.Rect.MakeLTRB(-size, -depth, size, depth),
                0 if front else 180,
                180,
                False,
                paint("ffe1b9", alpha, stroke=2.3),
            )
        a = 2.38 - u * 1.06
        if front:
            for theta, radius in [(a, 12), (0.76 + u * 0.49, 6)]:
                c.drawCircle(
                    592 * cos(theta), 154 * sin(theta), radius, paint("ffcb8d")
                )
            a = 0.27 + 1.05 * u
            xx, yy = 655 * cos(a), 199 * sin(a)
            c.drawCircle(
                xx,
                yy,
                20,
                grad(
                    (xx - 8, yy - 20), (xx + 10, yy + 18), "ffe5a9", "ff7548", "ad3216"
                ),
            )
        c.restore()

    ring(False)
    c.drawImageRect(
        lunar(angle),
        sk.Rect.MakeXYWH(x - r, y - r, r * 2, r * 2),
        sk.SamplingOptions(sk.FilterMode.kLinear),
    )
    ring(True)
    hx = 139 + 32 * sin(0.013 * t)
    hy = 782 - 75 * u
    haze(c, hx, hy, 95, "ff8a3f", 0.43)
    c.drawCircle(
        hx,
        hy,
        41,
        grad(
            (hx - 14, hy - 36),
            (hx + 26, hy + 35),
            "fff6bd",
            "ff9e51",
            "e24823",
            "671c27",
        ),
    )
    haze(c, 757, 1805, 541, "2374ed", 0.84)
    haze(c, 202, 1673, 397, "fc6f34", 0.72)
    c.drawImage(earth(), -118 + 18 * sin(2 * u), 1462 - 39 * u)
    haze(c, 218 + 18 * sin(2 * u), 1675 - 39 * u, 215, "ff7127", 0.91)
    haze(c, 218 + 18 * sin(2 * u), 1675 - 39 * u, 62, "fffadd", 1)


def paper(c, index, t):
    # Independent paper planes with a parallax camera move.
    u = t / 300
    palettes = [
        (
            "ffe5a4",
            "fa7445",
            "ffefbc",
            "ee8659",
            "bd5052",
            "722f53",
            "3b2748",
            "191932",
        ),
        (
            "84c9d5",
            "fff3b4",
            "fff4de",
            "68b6b6",
            "2b969c",
            "186482",
            "16385c",
            "141a33",
        ),
        (
            "efb9e8",
            "e86254",
            "ffe2aa",
            "b26792",
            "844b85",
            "693168",
            "382557",
            "1b173a",
        ),
    ]
    sky, low, sun, *layers = palettes[index % 3]
    c.drawPaint(grad((0, 200), (0, 1300), sky, low))
    c.drawCircle(607 + 104 * cos(index), 909 - 149 * u, 214, paint(sun))
    for x, y, w in [(16, 747, 185), (908, 677, 95), (170, 810, 133), (987, 886, 164)]:
        oval(c, x + u * 88, y, w, 12, paint(sun, 0.9))
    for j in range(7):
        x = 144 + j * 64 + u * 300
        y = 690 + 24 * cos(j * 1.43) - 50 * u + 17 * sin(t * 0.015 + j)
        a = 8 + 6 * sin(0.13 * t + j)
        bird = sk.Path()
        bird.moveTo(x - 18, y - a)
        bird.quadTo(x - 8, y - 9, x, y)
        bird.quadTo(x + 8, y - 9, x + 18, y - a)
        c.drawPath(bird, paint(layers[-2], stroke=4))
    for j, h in enumerate(layers):
        path = sk.Path()
        path.moveTo(-5, 1940)
        for xx in range(-5, 1110, 6):
            v = xx + u * (j + 1) * 30 + index * 20
            yy = (
                960
                + j * 130
                + 120 * sin(0.006 * v + j * 2.3)
                + 42 * cos(0.013 * v + j)
                + 21 * sin(0.034 * v + 0.12 * j)
                + 6 * sin(v * 0.116)
            )
            path.lineTo(xx, yy)
        path.lineTo(1110, 1940)
        path.close()
        c.drawPath(path, paint(h))
        if j in (2, 4):
            for k in range(30):
                xx = (k * 47 - u * (j + 1) * 30) % 1410 - 145
                v = xx + u * (j + 1) * 30 + index * 20
                yy = (
                    960
                    + j * 130
                    + 120 * sin(0.006 * v + j * 2.3)
                    + 42 * cos(0.013 * v + j)
                    + 21 * sin(0.034 * v + 0.12 * j)
                    + 6 * sin(v * 0.116)
                    + 28
                )
                length = 54 + (1 + cos(k * 1.62)) ** 2 * 16 + (110 if j == 4 else 0)
                for step in range(4):
                    w = length * (0.105 + step * 0.022)
                    py = yy - length * (1 - step * 0.19)
                    p = sk.Path()
                    p.moveTo(xx, py)
                    p.lineTo(xx - w, py + length * 0.45)
                    p.lineTo(xx + w, py + length * 0.45)
                    p.close()
                    c.drawPath(p, paint(h))
    return layers[-1]
