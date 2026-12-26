"""Four seconds of original, deterministic plucks, paper turns and rubber impacts."""

import wave
import numpy as np

RATE = 48000
SPF = RATE // 60


def save(path, signal):
    with wave.open(str(path), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes((np.clip(signal, -1, 1) * 32767).astype("<i2").tobytes())


def score(job, folder):
    start = job["start_frame"]
    size = (job["end_frame"] - start) * SPF
    music = np.zeros((size, 2))
    effects = np.zeros_like(music)
    rng = np.random.default_rng(78)

    def add(track, frame, audio, pan=0):
        pos = (frame - start) * SPF
        count = min(len(audio), size - pos)
        stereo = np.array([1 - pan, 1 + pan]) ** 0.5
        track[pos : pos + count] += audio[:count, None] * stereo

    def pluck(frame, midi, gain, length, pan):
        t = np.arange(round(length * RATE)) / RATE
        phase = 2 * np.pi * 440 * 2 ** ((midi - 69) / 12) * t
        envelope = (1 - np.exp(-t * 600)) * np.exp(-5 * t / length)
        signal = (
            np.sin(phase)
            + 0.32 * np.sin(2.004 * phase)
            + 0.16 * np.sin(3 * phase) * np.exp(-16 * t)
        )
        add(music, frame, signal * gain * envelope, pan)

    # A two-bar phrase at 120 bpm, with a short pickup before the final chord.
    for bar, chord in enumerate(
        [[41, 57, 60, 64], [45, 55, 60, 64], [38, 53, 57, 60], [43, 55, 59, 62]]
    ):
        for voice, note in enumerate(chord):
            pluck(
                start + bar * 60 + voice * 2,
                note,
                0.155 if voice == 0 else 0.064,
                1.03,
                (-1) ** voice * 0.26,
            )
    for offset, pitch in [
        (0, 72),
        (15, 76),
        (45, 79),
        (60, 76),
        (90, 72),
        (105, 74),
        (120, 77),
        (135, 81),
        (150, 76),
        (165, 74),
        (195, 71),
        (210, 72),
    ]:
        pluck(start + offset, pitch, 0.092, 0.52, 0.23 * np.sin(offset))

    for i, f in enumerate(job["settings"]["turns"]):
        t = np.arange(7200) / RATE
        noise = rng.normal(size=len(t))
        paper = np.diff(noise, prepend=0)
        sweep = np.convolve(paper, np.ones(7) / 7, mode="same")
        add(effects, f - 4, 0.23 * sweep * np.hanning(len(t)), 0.20 * np.cos(i))
        tick = np.sin(2 * np.pi * (850 + 32 * i) * t) + 0.52 * np.sin(
            2 * np.pi * (1310 - 19 * i) * t
        )
        add(effects, f, 0.125 * (tick + 0.45 * noise) * np.exp(-102 * t), 0.1)
    for f in job["settings"]["impacts"]:
        t = np.arange(12000) / RATE
        rubber = np.sin(2 * np.pi * (92 * t + 2.1 * (1 - np.exp(-54 * t))))
        add(
            effects,
            f,
            0.4 * rubber * np.exp(-19 * t)
            + 0.085 * rng.normal(size=len(t)) * np.exp(-210 * t),
        )
    fade = np.minimum(1, np.arange(size - 1, -1, -1) / 2300)[:, None]
    music *= fade
    effects *= fade
    gain = 0.79 / np.max(np.abs(music + effects))
    save(folder / "music.wav", music * gain)
    save(folder / "effects.wav", effects * gain)
    save(folder / "soundtrack.wav", (music + effects) * gain)
