"""Shared timing for stage motion, typography and original procedural foley."""

from functools import lru_cache
from math import sin, cos, pi
from typing import NamedTuple
import skia as sk
from .lookbook import LOOKS as BOOK
from .stage import ease, paint, font, line, rr


class Look(NamedTuple):
    accent: str
    light: bool
    travel: float
    sound: str
    hz: int


LOOKS = {
    "cosmic": Look("9ceeff", True, 0.74, "air", 680),
    "orbital": Look("ffd788", True, 0.64, "air", 490),
    "threejs": Look("69eeff", True, 1, "glass", 1100),
    "blender": Look("fff4df", False, 0.83, "wood", 290),
    "papercut": Look("ffefc8", False, 0.56, "paper", 420),
    "kinetic-typography": Look("fff3c6", False, 1.12, "snap", 640),
    "pop-art": Look("fff2b5", False, 1.23, "pop", 460),
    "blueprint": Look("98ffef", True, 0.61, "switch", 1380),
    "synthwave": Look("fc63d6", True, 1.06, "pulse", 360),
}
for key, (_, _, layout, _, _, _, accent, _, transition) in BOOK.items():
    foley_type = {"page": "paper", "cut": "snap", "bounce": "pop", "split": "switch", "iris": "glass", "pan": "pulse"}.get(transition, "air")
    LOOKS[key] = Look(accent, True, 0.9 if transition != "dissolve" else 0.55, foley_type, 510 + sum(map(ord, key)) % 480)
ENERGY = {
    "sad": 0.4,
    "calm": 0.54,
    "serious": 0.64,
    "curious": 0.91,
    "amazed": 1.08,
    "happy": 1.05,
    "excited": 1.18,
    "neutral": 0.86,
}


def staging(scene, style):
    look = LOOKS[style]
    strength = ENERGY.get(scene.get("emotion"), 0.86)
    delay = round(10 - 3 * strength)
    hits = [13] if len(scene["headline"].split()) == 1 else [13, 13 + delay]
    return look, strength, hits


def describe(scene):
    look, power, hits = staging(scene, scene["style"])
    return {
        "sfx": look.sound,
        "strength": power,
        "hits": hits,
        "lighting": "glow" if look.light else "shadow",
    }


@lru_cache(48)
def title_shadow(label, light, accent):
    # Keep blurred glyphs out of the frame loop. Canvas coordinates mirror stage.text.
    surface = sk.Surface(1010, 218)
    canvas = surface.getCanvas()
    canvas.clear(0)
    ft = font(117, 800)
    width = ft.measureText(label)
    if width > 855:
        ft = font(int(117 * 855 / width), 800)
    x = 505 - ft.measureText(label) / 2
    canvas.drawString(
        label, x, 144, ft, paint("130f26", 0.26 if light else 0.17, blur=7)
    )
    if light:
        canvas.drawString(label, x, 135, ft, paint(accent, 0.46, blur=19))
    return surface.makeImageSnapshot()


def drift(index, t, energy):
    return (-1 if index % 2 else 1) * energy * (ease(t, 0, 300) - 0.5)


def depth(c, index, t, style, power=0.86):
    """Parallax planes with defocused edge lights, glints and short light trails."""
    look = LOOKS[style]
    movement = power * look.travel
    offset = drift(index, t, movement)
    for k in range(14):
        z = (k % 3 + 1) / 3
        phase = k * 5.7 + index * 0.7
        side = 1 if k % 2 else -1
        x = 540 + side * (340 + 115 * cos(phase)) + 122 * z * offset
        y = 690 + (k * 151) % 703 + 38 * z * sin(phase + t * 0.017)
        alpha = (0.48 + 0.33 * cos(t * 0.033 + phase)) * min(1, movement)
        r = 4 + z * z * 14
        if style == "blueprint":
            line(c, x - r, y, x + r, y, look.accent, 2, alpha)
            line(c, x, y - r, x, y + r, look.accent, 2, alpha)
        elif look.light:
            c.drawCircle(x, y, 1.55 * r, paint(look.accent, 0.4 * alpha, blur=r))
            if k % 3 == 1:
                line(c, x - r, y, x + r, y, "ffffff", 2, alpha)
                line(c, x, y - r * 1.4, x, y + r * 1.4, "ffffff", 2, alpha)
            else:
                c.drawCircle(x, y, r * 0.42, paint(look.accent, alpha))
        elif style == "pop-art":
            line(c, x, y, x + side * r * 2, y - r, "fff8cb", 6, alpha)
        elif z > 0.65:
            c.drawCircle(x, y, r, paint(look.accent, alpha * 0.66, blur=6))
    if style in ("threejs", "synthwave", "orbital"):
        for side in (-1, 1):
            for k in range(12):
                a = side * (0.012 * t + index * 0.8 - 0.025 * k) + pi * (side < 0)
                x = 540 + 430 * cos(a)
                y = 1000 + 351 * sin(a)
                c.drawCircle(
                    x, y, 8 - 0.54 * k, paint(look.accent, (1 - k / 12) * 0.8 * power)
                )


def entrance(c, index, t, style, motion):
    # Avoid clipping by panning only the host. The type and captions remain anchored.
    dx = drift(index, t, LOOKS[style].travel * motion)
    c.translate(-27 * dx, 38 * motion * (1 - ease(t, 6, 35)))


def transition(c, index, t, style, next_style):
    if not ((index > 0 and t < 15) or (index < 5 and t >= 285)):
        return
    incoming = t < 15
    dt = t if incoming else t - 300
    look = LOOKS[style if incoming else next_style]
    flip = -1 if (index if incoming else index + 1) % 2 else 1
    # Same mask and color on both sides of a mixed-style cut.
    x = 540 + flip * (ease(dt, -15, 15) - 0.5) * 3970
    c.save()
    c.translate(x, 960)
    c.rotate(-18 * flip)
    for w, hue, opacity in [
        (1040, look.accent, 0.36),
        (977, "ff875c", 1),
        (925, look.accent, 1),
    ]:
        rr(c, -w, -1450, w * 2, 2900, 96, paint(hue, opacity))
    # A moving seam avoids completely flat frames at the centre of a wipe.
    for dx in (-410, 0, 410):
        rr(c, dx, -1450, 36, 2900, 18, paint("ffffff", 0.2))
    c.restore()


def foley(scenes, rate, spf, total):
    """Design deterministic stereo effects; no recordings, melodies or remote calls."""
    import numpy as np
    from scipy.signal import butter, sosfilt

    fx = np.zeros((total, 2))
    hits = []

    def place(frame, sound, pan):
        start = frame * spf
        length = min(total - start, len(sound))
        fx[start : start + length] += sound[:length, None] * np.sqrt([1 - pan, 1 + pan])

    for i, scene in enumerate(scenes):
        look, amount, frames = staging(scene, scene["style"])
        rng = np.random.default_rng(820 + i)
        amp = 0.58 + 0.42 * amount

        def noise(t, low, high):
            signal = sosfilt(
                butter(2, [low, high], fs=rate, btype="bandpass", output="sos"),
                rng.normal(size=len(t)),
            )
            return signal / (np.max(abs(signal)) + 1e-6)

        if i:
            # Stereo air sweep peaks exactly on the wipe, 15 frames either side.
            t = np.arange(30 * spf) / rate
            sweep = noise(t, 160, 1300 + look.hz * 2) * np.hanning(len(t)) ** 2
            pan = (-1) ** i
            place(i * 300 - 15, sweep * 0.13 * amp, pan * 0.65)
            place(i * 300 - 12, sweep * 0.07 * amp, -pan * 0.65)
        for j, when in enumerate(frames):
            frame = 300 * i + when
            hits.append(frame)
            t = np.arange(int(rate * 0.38)) / rate
            freq = look.hz * (1 + 0.19 * j)
            a = 2 * pi * freq * t
            soft = 1 - np.exp(-1250 * t)
            grain = noise(t, 620, 5500)
            if look.sound == "paper":
                signal = grain * (0.54 + 0.4 * np.cos(133 * t)) * np.exp(-23 * t)
            elif look.sound in ("switch", "snap"):
                signal = (0.54 * grain + 0.3 * np.sin(a)) * np.exp(-63 * t)
                signal += 0.24 * np.sin(0.38 * a) * np.exp(-44 * t)
            elif look.sound == "wood":
                signal = (
                    0.55 * np.sin(a) + 0.25 * np.sin(a * 2.68) + 0.17 * grain
                ) * np.exp(-32 * t)
            elif look.sound == "pop":
                signal = 0.82 * np.sin(a * (1.3 - 2.9 * t)) * np.exp(-24 * t)
            elif look.sound == "glass":
                signal = (
                    0.43 * np.sin(a) + 0.18 * np.sin(1.51 * a) + 0.11 * np.sin(2.43 * a)
                ) * np.exp(-16 * t)
            elif look.sound == "pulse":
                signal = (
                    0.65
                    * np.sin(a * (1 - 0.95 * t) + 2 * np.sin(0.24 * a))
                    * np.exp(-20 * t)
                )
            else:
                signal = 0.62 * noise(t, 290, 1560) * np.exp(-14 * t) + 0.2 * np.sin(
                    a * (1 + 0.24 * t)
                ) * np.exp(-16 * t)
            place(frame, signal * soft * amp * (0.156 - 0.056 * j), -0.24 + j * 0.48)
        # A soft low impact places the scene; keep quiet lines clear.
        if amount > 0.85:
            t = np.arange(round(0.24 * rate)) / rate
            thud = (
                np.sin(2 * pi * (58 * t + 1.85 * (1 - np.exp(-42 * t))))
                * np.exp(-21 * t)
                * (1 - np.exp(-600 * t))
            )
            place(i * 300 + 11, 0.085 * thud * amount, 0)
    return fx, hits
