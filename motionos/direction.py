"""Shared voice contours and acting cues for the six-scene timeline."""

import re
import numpy as np

# Display name, tempo multiplier, semitone contour from onset through the last syllable,
# gesture strength and head tilt. Contours work on cached speech for every provider.
CUES = {
    "neutral": ("Netral", 1, (0, 0, 0, 0, 0), 1, 0),
    "curious": ("Penasaran", 1.01, (0, 0.75, 0.1, 0.4, 1.95), 0.84, -5),
    "happy": ("Ceria", 1.05, (0.9, 1.6, 0.75, 1.35, 0.4), 1.12, 2),
    "excited": ("Antusias", 1.09, (1.1, 2, 0.45, 1.8, 0.2), 1.3, -2),
    "amazed": ("Takjub", 0.99, (1.9, 1.5, 0.35, 1.15, 0.1), 1.1, 4),
    "calm": ("Tenang", 0.95, (0.1, -0.35, 0, -0.3, -0.85), 0.44, 1),
    "serious": ("Serius", 0.98, (-0.4, -1, -0.2, -0.65, -1.4), 0.57, 0),
    "sad": ("Sedih", 0.92, (-0.4, -0.9, -1.2, -0.7, -1.8), 0.36, -3),
}
LABELS = {"auto": "Otomatis", **{k: v[0] for k, v in CUES.items()}}
ARC = ("curious", "amazed", "calm", "serious", "excited", "happy")


def choose(text, index=0, mode="auto"):
    if mode != "auto":
        if mode not in CUES:
            raise ValueError("Pilih emosi yang tersedia.")
        return mode
    lower = text.lower()
    for pattern, emotion in (
        (r"\b(sedih|duka|kehilangan|menangis|kesepian|berduka)\b", "sad"),
        (
            r"\b(bahaya|berbahaya|waspada|risiko|bencana|hindari|jangan|darurat|penting)\b",
            "serious",
        ),
        (r"\b(tenang|perlahan|santai|lembut|napas)\b", "calm"),
        (r"\b(wah|wow|ajaib|ternyata|menakjubkan|luar biasa)\b", "amazed"),
        (r"\b(senang|gembira|bahagia|tersenyum|selamat)\b", "happy"),
        (r"\?$", "curious"),
        (r"!$", "excited"),
    ):
        if re.search(pattern, lower):
            return emotion
    return ARC[index]


def direct(story, mode="auto"):
    scenes = []
    for i, s in enumerate(story["scenes"]):
        choice = s.get("emotion", "auto")
        emotion = choose(s["speech"], i, mode if choice == "auto" else choice)
        scenes.append(dict(s, emotion=emotion))
    return dict(story, scenes=scenes)


def perform(x, emotion):
    """Apply a smooth, continuous pitch contour without splicing syllables."""
    if emotion == "neutral":
        return x
    _, _, notes, _, _ = CUES[emotion]
    length = len(x)
    positions = np.arange(length, dtype=np.float64)
    grid = np.linspace(0, length - 1, len(notes))
    pitch = np.interp(positions, grid, notes)
    steps = 2 ** (pitch / 12)
    # Tempo comes from FFmpeg. Here vary the local sampling rate around its
    # mean to preserve that duration, including the end of the last word.
    cursor = np.cumsum(steps)
    cursor -= cursor[0]
    cursor *= (length - 1) / cursor[-1]
    emphasis = 1 + 0.085 * (pitch - np.mean(pitch))
    return (np.interp(cursor, positions, x) * emphasis).astype(np.float32)
