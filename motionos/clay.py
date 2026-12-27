"""Orthographic CPU renderer for a small articulated 3D host."""

from functools import lru_cache
from math import cos, sin, radians, pi
import numpy as np
from scipy.ndimage import gaussian_filter
import skia as sk

SIZE = 480
SCALE = SIZE / 320
INK = "#241927"


class Scene:
    def __init__(self, full=False):
        self.z = np.full((840 if full else SIZE, SIZE), -500.0, np.float32)
        self.rgb = np.zeros((*self.z.shape, 3), np.float32)
        self.yaw = 0

    def ball(self, x, y, z, rx, ry, rz, col, roll=0, shine=0.13):
        # Intersect a camera ray with an oriented ellipsoid in object coordinates.
        p = radians(roll)
        a, b = cos(p), sin(p)
        u, v = cos(self.yaw), sin(self.yaw)
        x, z = 160 + u * (x - 160) + v * z, u * z - v * (x - 160)
        rot = np.array([[u * a, -u * b, v], [b, a, 0], [-v * a, v * b, u]], np.float32)
        matrix = rot @ np.diag(np.array([rx, ry, rz], np.float32) ** -2) @ rot.T
        w, h = np.linalg.norm(rot[:2] * [rx, ry, rz], axis=1)
        x0, x1 = max(0, int((x - w) * SCALE)), min(SIZE, int((x + w) * SCALE) + 1)
        y0, y1 = (
            max(0, int((y - h) * SCALE)),
            min(self.z.shape[0], int((y + h) * SCALE) + 1),
        )
        dx = (np.arange(x0, x1, dtype=np.float32) + 0.5) / SCALE - x
        dy = ((np.arange(y0, y1, dtype=np.float32) + 0.5) / SCALE - y)[:, None]
        q = matrix[2, 0] * dx + matrix[2, 1] * dy
        r = (
            matrix[0, 0] * dx * dx
            + 2 * matrix[0, 1] * dx * dy
            + matrix[1, 1] * dy * dy
            - 1
        )
        det = q * q - matrix[2, 2] * r
        dz = (np.sqrt(np.maximum(0, det)) - q) / matrix[2, 2]
        depth = self.z[y0:y1, x0:x1]
        mask = (det >= 0) & (z + dz > depth)
        if not mask.any():
            return
        depth[mask] = (z + dz)[mask]
        nx = matrix[0, 0] * dx + matrix[0, 1] * dy + matrix[0, 2] * dz
        ny = matrix[1, 0] * dx + matrix[1, 1] * dy + matrix[1, 2] * dz
        nz = q + matrix[2, 2] * dz
        length = np.maximum(np.sqrt(nx * nx + ny * ny + nz * nz), 1e-6)
        light = np.clip(
            0.53 + 0.47 * (-0.47 * nx - 0.61 * ny + 0.63 * nz) / length, 0, 1
        )
        diff = 0.48 + 0.57 * light
        glint = np.clip((-0.25 * nx - 0.33 * ny + 0.91 * nz) / length, 0, 1) ** 24
        rim = np.clip((0.88 * nx - 0.35 * ny + 0.1 * nz) / length, 0, 1) ** 4
        out = self.rgb[y0:y1, x0:x1]
        for i, value in enumerate(bytes.fromhex(col[1:])):
            out[:, :, i][mask] = (
                value * diff
                + 255 * shine * glint
                + rim * (48, 44, 70)[i]
                + (1 - light) * (12, 2, 4)[i]
            )[mask]

    def image(self):
        # Screen-space contact shading and a soft cast shadow from the key light.
        z = self.z
        occ = np.zeros_like(z)
        for d in (3, 9, 19):
            for axis in (0, 1):
                for sign in (-1, 1):
                    near = np.roll(z, sign * d, axis)
                    occ += np.clip((near - z - d * 0.75) / 20, 0, 1) * 0.047
            blocker = np.roll(z, (d, d), (0, 1))
            occ += np.clip((blocker - z - d * 1.5) / 12, 0, 1) * 0.077
        self.rgb *= (1 - gaussian_filter(occ, 2.6))[:, :, None]
        rgba = np.zeros((*z.shape, 4), np.uint8)
        rgba[:, :, :3] = np.clip(self.rgb, 0, 255).astype(np.uint8)
        rgba[:, :, 3] = (z > -499) * 255
        return sk.Image.fromarray(
            rgba, colorType=sk.ColorType.kRGBA_8888_ColorType, copy=True
        )


def model(c, blink=False, mouth=0, yaw=0, emotion="neutral", torso=False):
    keys = ("hair", "glasses", "mood", "outfit", "skin", "hairColor", "shirt", "accent")
    return render(
        *(c[k] for k in keys), blink, mouth, yaw, c.get("framing") == "full", emotion, torso
    )


@lru_cache(72)
def render(
    hair,
    glasses,
    mood,
    outfit,
    skin,
    h,
    b,
    a,
    blink,
    mouth,
    yaw,
    full=False,
    emotion="neutral",
    torso=False,
):
    scene = Scene(full)
    ball = scene.ball
    ivory = "#fff4de"
    if full:
        if not torso:
            denim = "#343855"
            ball(160, 375, -7, 65, 42, 39, denim)
            for sign in (-1, 1):
                x = 160 + sign * 38
                ball(160 + sign * 33, 431, -7, 28, 88, 29, denim, -sign * 5)
                ball(x, 486, -5, 27, 12, 29, "#535974")
                ball(x + sign * 5, 517, 12, 37, 23, 43, a)
                ball(x + sign * 5, 531, 14, 39, 10, 44, ivory)
                for y in (505, 513):
                    ball(x, y, 52 if y == 513 else 47, 12, 2, 3, ivory)
                ball(160 + sign * 97, 364, 2, 19, 25, 19, skin)
                ball(160 + sign * 84, 360, 14, 9, 13, 9, skin, -sign * 25)
                ball(160 + sign * 76, 293, -6, 23, 73, 28, b, -sign * 21)
                ball(160 + sign * 94, 341, -4, 23, 13, 25, a, -sign * 15)
        ball(160, 303, -4, 77, 87, 46, b)
        if outfit == "hoodie":
            ball(160, 337, 33, 42, 18, 8, b)
            for sign in (-1, 1):
                ball(160 + sign * 32, 334, 38, 3, 13, 4, a, -sign * 39)
    else:
        ball(160, 165, -153, 147, 147, 38, ivory)
        ball(160, 165, -144, 141, 141, 42, a)
        ball(160, 263, -4, 88, 46, 46, b)
        for sign in (-1, 1):
            ball(160 + sign * 61, 266, 1, 27, 39, 29, b, -sign * 32)
    ball(160, 218, 0, 32, 37, 31, skin)
    if outfit == "hoodie":
        for sign in (-1, 1):
            ball(160 + sign * 34, 237, 27, 45, 18, 23, b, -sign * 25)
            ball(160 + sign * 16, 272, 42, 3, 20, 3, ivory, sign * 4)
            ball(160 + sign * 16, 290, 40, 4, 5, 5, a)
    elif outfit in ("jacket", "collar"):
        ball(160, 264, 36, 24, 38, 10, ivory)
        for sign in (-1, 1):
            ball(
                160 + sign * 27,
                250,
                43,
                13,
                34 if outfit == "jacket" else 21,
                9,
                a if outfit == "jacket" else b,
                sign * 33,
            )
        for y in (266, 280, 294):
            ball(160, y, 46 - (y - 266) * 0.14, 3.5, 3.5, 3.5, INK)
    else:
        ball(160, 241, 31, 37, 15, 10, a)
        ball(160, 273, 42, 15, 15, 5, a)
        ball(160, 273, 46, 8, 8, 3, ivory)
    scene.yaw = radians(yaw)
    if hair == "scarf":
        ball(160, 153, -34, 104, 119, 75, h)
        ball(160, 229, -3, 78, 32, 34, h, -9)
        ball(204, 231, 48, 8, 8, 8, a)
    if hair == "bob":
        ball(160, 145, -32, 107, 108, 67, h)
    for sign in (-1, 1):
        if hair != "scarf":
            ball(160 + sign * 88, 151, 0, 20, 23, 15, skin)
            ball(160 + sign * 92, 152, 13, 8, 11, 4, "#c87560")
        if hair == "bun":
            ball(160 + sign * 77, 65, -26, 42, 43, 43, h)
            ball(160 + sign * 68, 87, 2, 28, 12, 21, b, sign * 28)
        if hair == "bob":
            ball(160 + sign * 82, 153, 3, 27, 78, 43, h, -sign * 6)
    ball(160, 138, 0, 91, 91, 79, skin, shine=0.08)
    ball(160, 109, -22, 97, 81, 75, h)
    # Framing locks follow the same head transform as the face and accessories.
    if hair == "curls":
        for i in range(13):
            theta = pi * i / 12
            ball(
                160 + 83 * cos(theta),
                115 - 60 * sin(theta),
                22,
                22 + i % 3 * 3,
                26,
                32,
                h,
            )
        for i in range(5):
            ball(100 + i * 30, 83 - 9 * sin(i * 0.9), 55, 22, 21, 21, h)
    elif hair == "scarf":
        for sign in (-1, 1):
            ball(160 + sign * 49, 80, 36, 68, 26, 38, h, sign * 36)
            ball(160 + sign * 84, 151, 18, 15, 75, 28, h, sign * 6)
    else:
        for sign in (-1, 1):
            ball(160 + sign * 79, 105, 13, 15, 40, 27, h, sign * -12)
        if hair == "crop":
            ball(160, 70, 30, 78, 28, 40, h)
        elif hair == "bob":
            for i in range(6):
                ball(105 + 22 * i, 78, 43 - abs(2.5 - i) * 5, 22, 31, 30, h, -15)
        else:
            ball(130, 72, 45, 66, 31, 37, h, -20)
            ball(211, 77, 39, 45, 26, 30, h, 38)
            if hair == "wave":
                ball(151, 45, 23, 61, 25, 29, h, -18)
            else:
                for j in (0, 9):
                    ball(211 + j, 85, 74 - j * 0.5, 3, 13, 4, a, 35)
    for sign in (-1, 1):
        x = 160 + sign * 36
        lift = {
            "amazed": 10,
            "excited": 8,
            "happy": 6,
            "curious": 10 if sign == -1 else 1,
            "sad": 4,
        }.get(emotion, 3 if mood == "bright" else 0)
        angle = {"serious": -23, "sad": 24, "calm": 0}.get(emotion, 8)
        ball(x, 121 - lift, 75, 14, 4, 4, INK, sign * angle)
        if blink:
            ball(x, 148, 75, 12, 3, 3, INK)
        else:
            radius = {
                "amazed": 19,
                "curious": 17,
                "sad": 12,
                "calm": 10,
                "excited": 17,
            }.get(emotion, 15)
            ball(
                x, 148, 73, 11 if emotion == "amazed" else 10, radius, 9, INK, shine=0.4
            )
            ball(x - 3, 143, 81, 3.4, 4.1, 2.2, "#ffffff")
            ball(x + 3, 154, 81, 1.6, 1.6, 1.2, "#fff6dc")
        ball(160 + sign * 53, 171, 56, 11, 5, 7, "#f68673")
        if glasses != "none":
            for j in range(74):
                t = 2 * pi * j / 74

                def curve(x):
                    return x if glasses == "round" else np.sign(x) * abs(x) ** 0.58

                xx = 30 * curve(cos(t))
                ball(
                    x + xx,
                    148 + (29 if glasses == "round" else 24) * curve(sin(t)),
                    84 - sign * xx * 0.21,
                    3.3,
                    3.3,
                    3.3,
                    INK,
                )
            ball(x + sign * 37, 145, 77, 10, 2.6, 3, INK)
    if glasses != "none":
        ball(160, 146, 90, 9, 3, 4, INK)
    ball(160, 165, 77, 8, 7, 8, skin)
    if emotion == "amazed":
        ball(160, 187, 68, 10 + mouth, 8 + mouth * 3, 6, "#511e2c")
        if mouth:
            ball(160, 191 + mouth * 2, 73, 6, 2 + mouth, 2, "#ff7481")
    elif (
        mouth
        or emotion in ("happy", "excited")
        or (emotion == "neutral" and mood == "bright")
    ):
        r = 7 + mouth * 1.8
        ball(160, 187, 67, 16, r, 7, "#511e2c")
        ball(160, 187 + r * 0.45, 73, 9, r * 0.38, 2, "#ff7481")
        ball(160, 187 - r * 0.48, 73, 11, 2, 2, ivory)
    else:
        curve = {"sad": -0.043, "serious": 0, "calm": 0.01, "curious": 0.026}.get(
            emotion, 0.037 if mood == "friendly" else 0.012
        )
        for j in range(-12, 13, 2):
            ball(
                160 + j,
                188 - j * j * curve,
                69,
                2.5,
                2.5,
                3,
                "#622d2d",
            )
    return scene.image()
