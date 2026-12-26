"""Original 120 BPM marimba/electric piano arrangement, foley and Indonesian VO."""

import numpy as np
from scipy import signal
import soundfile as sf

from .sound import RATE, SPF, save
from .film import PILOT

SIZE = 30 * RATE


def voices(cues, voice_dir=PILOT / "voice"):
    voice = np.zeros(SIZE)
    duck = np.zeros(SIZE)
    for i, row in enumerate(cues):
        x, sr = sf.read(voice_dir / f"{i:02d}.wav")
        if sr != 44100 or x.ndim != 1:
            raise ValueError("Gunakan rekaman mono 44,1 kHz")
        x = signal.resample_poly(x, 160, 147)
        x = signal.sosfilt(signal.butter(2, 78, "highpass", fs=RATE, output="sos"), x)
        # Soft saturation and short edges preserve consonants at phrase boundaries.
        x = 0.82 * np.tanh(x * (0.172 / np.std(x)))
        x[:180] *= np.linspace(0, 1, 180)
        x[-810:] *= np.linspace(1, 0, 810)
        start = round(row["at"] * RATE)
        stop = start + len(x)
        if stop > round(row["until"] * RATE):
            raise ValueError(f"Narasi {i + 1} terlalu panjang")
        voice[start:stop] = x
        left = max(0, start - 9000)
        right = min(SIZE, stop + 18300)
        envelope = np.interp(
            np.arange(left, right), [left, start, stop, right], [0, 1, 1, 0]
        )
        duck[left:right] = np.maximum(duck[left:right], envelope)
    return np.repeat(voice[:, None], 2, axis=1), duck[:, None]


def arrange():
    music = np.zeros((SIZE, 2))
    fx = np.zeros_like(music)
    rng = np.random.default_rng(914)

    def time(length):
        return np.arange(round(RATE * length)) / RATE

    def add(track, f, x, pan=0):
        pos = round(f * SPF)
        n = min(SIZE - pos, len(x))
        if n > 0:
            track[pos : pos + n] += x[:n, None] * np.sqrt(np.array([1 - pan, 1 + pan]))

    def note(f, pitch, gain, length, pan=0, tone=1):
        t = time(length)
        a = 2 * np.pi * 440 * 2 ** ((pitch - 69) / 12) * t
        body = (
            np.sin(a + 0.14 * np.sin(2 * a) * np.exp(-15 * t))
            + 0.25 * np.sin(2.002 * a)
            + 0.1 * np.sin(3.008 * a)
        )
        attack = np.sin(4.073 * a) * np.exp(-27 * t) * 0.25 * tone
        env = (1 - np.exp(-410 * t)) * np.exp(-5 * t / length)
        add(music, f, gain * env * (body + attack), pan)

    changes = [
        (41, 57, 60, 64, 67),
        (40, 55, 59, 62, 67),
        (38, 53, 57, 60, 64),
        (43, 55, 59, 62, 69),
        (36, 55, 59, 62, 64),
        (45, 55, 60, 64, 67),
        (41, 57, 60, 64, 67),
        (43, 55, 59, 62, 69),
        (38, 53, 57, 60, 64),
        (43, 55, 59, 62, 69),
        (36, 55, 59, 62, 64),
        (45, 55, 60, 64, 67),
        (41, 57, 60, 64, 67),
        (43, 55, 59, 62, 69),
        (36, 55, 59, 62, 64),
    ]
    for i, chord in enumerate(changes):
        bar = 120 * i
        for j, p in enumerate(chord[1:]):
            note(bar + j * 1.3, p, 0.036, 2.1, (-1) ** j * 0.32)
            if i not in [0, 7, 8, 14]:
                note(bar + 75 + j * 0.6, p, 0.019, 0.56, (-1) ** j * 0.4)
        note(bar, chord[0], 0.102, 1.35)
        if i not in [0, 7, 8, 14]:
            note(bar + 45, chord[0] + 12, 0.055, 0.48)
            note(bar + 75, chord[0] + 7, 0.065, 0.54)
        if i in [0, 7, 8, 14]:
            continue
        for b in (0, 60):
            t = time(0.27)
            add(
                music,
                bar + b,
                0.135
                * np.sin(2 * np.pi * (53 * t + 1.6 * (1 - np.exp(-53 * t))))
                * np.exp(-18 * t),
            )
            t = time(0.1)
            wood = (
                0.56 * np.sin(2 * np.pi * 596 * t)
                + 0.31 * np.sin(2 * np.pi * 955 * t)
                + rng.normal(0, 0.3, len(t))
            )
            add(music, bar + b + 30, wood * 0.044 * np.exp(-51 * t), 0.2)
        for b in [15, 45, 75, 105]:
            t = time(0.075)
            hh = np.diff(rng.normal(size=len(t)), prepend=0)
            add(music, bar + b, hh * 0.009 * np.exp(-60 * t), -0.21)
    for f, pitch in [
        (0, 72),
        (15, 76),
        (30, 79),
        (128, 72),
        (135, 76),
        (150, 81),
        (266, 74),
        (277, 77),
        (288, 81),
        (425, 79),
        (438, 74),
        (451, 71),
        (480, 72),
        (510, 76),
        (540, 79),
        (570, 84),
        (600, 83),
        (615, 81),
        (630, 79),
        (690, 76),
        (706, 79),
        (846, 76),
        (857, 79),
        (870, 81),
        (980, 76),
        (991, 74),
        (1005, 69),
        (1164, 71),
        (1178, 74),
        (1190, 79),
        (1315, 76),
        (1328, 79),
        (1340, 83),
        (1434, 84),
        (1449, 79),
        (1564, 76),
        (1574, 79),
        (1590, 81),
        (1605, 83),
        (1620, 84),
        (1680, 67),
        (1725, 72),
        (1740, 76),
        (1755, 79),
        (1770, 84),
    ]:
        note(f, pitch, 0.058 if f < 1725 else 0.084, 0.77, np.sin(f) * 0.28, 1.7)

    def impact(f, pan=0, gain=0.2):
        t = time(0.29)
        tone = 92 + rng.uniform(-9, 9) + pan * 20
        thud = np.sin(2 * np.pi * (tone * t + 2.12 * (1 - np.exp(-55 * t))))
        x = thud * np.exp(-18 * t) + 0.19 * rng.normal(size=len(t)) * np.exp(-212 * t)
        add(fx, f, gain * x, pan)

    contacts = [30, 90, 570, 630, 690, 750, 810, 870, 990, 1110, 1650]
    for f in contacts:
        impact(f)
    for i, f in enumerate(range(1230, 1610, 60)):
        impact(f, -0.54, 0.147)
        if i % 2 == 0:
            impact(f, 0.54, 0.145)
        contacts.append(f)
    for i, f in enumerate(
        [
            121,
            204,
            220,
            236,
            252,
            270,
            420,
            433,
            445,
            457,
            510,
            540,
            570,
            585,
            600,
            615,
            630,
            904,
            940,
            975,
            1010,
            1045,
            1080,
            1115,
            1460,
            1640,
        ]
    ):
        t = time(0.148)
        scratch = signal.sosfilt(
            signal.butter(2, [1250, 7200], fs=RATE, btype="bandpass", output="sos"),
            rng.normal(size=len(t)),
        )
        add(fx, f - 4, 0.028 * scratch * np.hanning(len(t)), 0.24 * np.cos(i))
        tick = np.sin(2 * np.pi * (742 + 60 * (i % 5)) * t) + 0.36 * np.sin(
            2 * np.pi * (1020 + 15 * i) * t
        )
        add(fx, f, 0.079 * (tick + 0.2 * scratch) * np.exp(-94 * t), 0.16)
    for f in [180, 480, 720, 1200, 1620]:
        t = time(0.46)
        sweep = signal.sosfilt(
            signal.butter(2, [130, 1320], btype="bandpass", fs=RATE, output="sos"),
            rng.normal(size=len(t)),
        )
        add(fx, f - 14, sweep * 0.13 * np.hanning(len(t)), 0.15)
    for channel, delay in enumerate([0.079, 0.112]):
        n = round(RATE * delay)
        music[n:, channel] += 0.12 * music[:-n, 1 - channel]
        fx[n:, channel] += 0.08 * fx[:-n, 1 - channel]
    return music, fx, sorted(contacts)


def mix(
    out,
    cues,
    *,
    voice_dir=PILOT / "voice",
    arrangement=arrange,
    ceiling=0.817,
    fx_duck=0.14,
):
    v, duck = voices(cues, voice_dir)
    music, fx, contacts = arrangement()
    music *= 0.84 - 0.31 * duck
    fx *= 0.9 - fx_duck * duck
    music[-12800:] *= np.linspace(1, 0, 12800)[:, None]
    total = v + music + fx
    gain = ceiling / np.max(np.abs(total))
    for name, x in [
        ("voiceover", v),
        ("effects", fx),
        ("music", music),
        ("soundtrack", total),
    ]:
        save(out / (name + ".wav"), gain * x)
    return contacts
