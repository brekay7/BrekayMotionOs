"""Local TTS, per-line timing and a new beat-aligned score for 30 s episodes."""

from . import voices, effects
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

import numpy as np
import soundfile as sf

from .models import ROOT
from .score import SIZE, RATE, SPF
from .stage import font


def wrap(text, size=49, maximum=810):
    """Balance phrases without leaving a short word alone."""
    words = text.split()
    measure = font(size, 800).measureText
    if measure(text) <= maximum:
        return [text]
    splits = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
    if not splits:
        return []
    a, b = min(splits, key=lambda pair: max(map(measure, pair)))
    return [a, b] if max(measure(a), measure(b)) <= maximum else []


def caption_rows(text, first, after):
    lines = wrap(text)
    if lines:
        return [dict(first=first, after=after, lines=lines)]
    words = text.split()
    options = []
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        if wrap(a) and wrap(b):
            options.append((abs(len(a) - len(b)), a, b))
    if not options:
        raise ValueError(f"Kalimat tidak muat di takarir — {text}")
    _, a, b = min(options)
    pivot = first + round((after - first) * len(a) / (len(a) + len(b)))
    return [
        dict(first=first, after=pivot, lines=wrap(a)),
        dict(first=pivot, after=after, lines=wrap(b)),
    ]


def fit(audio, sr, limit=4.42):
    if len(audio) < sr * 0.25 or not np.isfinite(audio).all() or np.std(audio) < 0.001:
        raise ValueError("Rekaman bisu atau tidak valid.")
    ratio = len(audio) / sr / limit
    if ratio > 1.23:
        raise ValueError("Kalimat terlalu panjang. Ringkas lalu render ulang.")
    if ratio <= 1:
        return audio
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "f32le",
            "-ar",
            str(sr),
            "-ac",
            "1",
            "-i",
            "-",
            "-af",
            f"atempo={ratio * 1.015}",
            "-f",
            "f32le",
            "-",
        ],
        input=audio.astype("<f4").tobytes(),
    )
    return np.frombuffer(raw, dtype="<f4")


def narrate(story, out, voice="M4", reuse=None, speech=None):
    """Synthesize only missing utterances. Never cut a word at a scene boundary."""
    target = out / "voice"
    target.mkdir()
    cache = ROOT / "outputs/.voices"
    cache.mkdir(parents=True, exist_ok=True)
    prior = {}
    if reuse and (reuse / "cues.json").exists():
        prior = {
            item["key"]: reuse / "voice" / f"{i:02d}.wav"
            for i, item in enumerate(json.loads((reuse / "cues.json").read_text()))
        }
    spec = voices.speech(speech or voices.default(voice))
    specs = [dict(spec, emotion=s.get("emotion", "neutral")) for s in story["scenes"]]
    keys = [voices.signature(v, s["speech"]) for v, s in zip(specs, story["scenes"])]
    missing = [
        (v, s["speech"])
        for k, s, v in zip(keys, story["scenes"], specs)
        if not prior.get(k, cache / f"{k}.wav").is_file()
        and not (cache / f"{k}.wav").is_file()
    ]
    if spec["engine"] == "gemini":
        # Gemini interprets the delivery cue natively, separately for each line.
        for voice_spec, line in missing:
            voices.render_missing(voice_spec, [line])
    else:
        voices.render_missing(spec, [line for _, line in missing])
    lines = []
    caps = []
    for i, s in enumerate(story["scenes"]):
        text = s["speech"]
        key = keys[i]
        path = cache / f"{key}.wav"
        src = prior.get(key, path)
        if not src.is_file():
            src = path
        local = target / f"{i:02d}.wav"
        if src.is_file():
            shutil.copyfile(src, local)
        else:
            data = fit(voices.audio(specs[i], text), 44100)
            sf.write(local, data, 44100, subtype="PCM_24")
            with tempfile.NamedTemporaryFile(dir=cache, delete=False) as tmp:
                tmp.write(local.read_bytes())
            Path(tmp.name).replace(path)
        x, sr = sf.read(local)
        dur = len(x) / sr
        if (
            x.ndim != 1
            or sr != 44100
            or not 0.25 < dur <= 4.5
            or not np.isfinite(x).all()
            or np.std(x) < 0.001
        ):
            raise ValueError(f"Cek WAV adegan {i + 1}")
        first = i * 300 + 17
        after = min(i * 300 + 291, first + round(60 * dur) + 20)
        lines.append(
            dict(
                text=text,
                emotion=specs[i]["emotion"],
                at=first / 60,
                until=i * 5 + 4.9,
                key=key,
                duration=dur,
                voice=voice,
            )
        )
        caps.extend(caption_rows(text, first, after))
        print(f"Suara {i + 1}/6 · {dur:.2f} dtk", flush=True)
    return lines, caps


def arrange(scenes):
    """A 120 BPM pulse with bell arpeggios, long pads and stereo transition sounds."""
    music = np.zeros((SIZE, 2))
    rng = np.random.default_rng(415)

    def add(dst, f, sound, pan):
        stop = min(SIZE, f * SPF + len(sound))
        dst[f * SPF : stop] += sound[: stop - f * SPF, None] * np.sqrt(
            [1 - pan, 1 + pan]
        )

    for i, (bass, notes) in enumerate(
        [
            (38, [57, 60, 64, 65]),
            (34, [53, 57, 60, 62]),
            (41, [57, 60, 64, 67]),
            (36, [55, 60, 62, 64]),
            (38, [53, 57, 60, 65]),
            (34, [53, 57, 62, 65]),
            (41, [53, 57, 60, 64]),
            (36, [55, 59, 62, 64]),
            (38, [57, 60, 64, 65]),
            (43, [55, 58, 62, 65]),
            (34, [53, 57, 60, 62]),
            (36, [55, 60, 62, 64]),
            (38, [53, 57, 62, 65]),
            (36, [55, 60, 62, 64]),
            (41, [57, 60, 64, 67]),
        ]
    ):
        t = np.arange(int(2.7 * RATE)) / RATE
        for j, midi in enumerate([bass, *notes]):
            a = 2 * np.pi * 440 * 2 ** ((midi - 69) / 12) * t
            pad = (np.sin(a) + 0.6 * np.sin(a * 1.003) + 0.19 * np.sin(a * 2)) * np.sin(
                np.pi * t / 2.7
            ) ** 1.4
            add(music, 120 * i, 0.023 * pad if j else 0.059 * pad, 0.17 * (j - 2))
        for b, k in enumerate([0, 2, 3, 1]):
            a = 2 * np.pi * 440 * 2 ** ((notes[k] + 12 - 69) / 12) * t
            bell = (
                (np.sin(a) + 0.33 * np.sin(2.006 * a) * np.exp(-7 * t))
                * np.exp(-4 * t)
                * (1 - np.exp(-190 * t))
            )
            add(
                music,
                i * 120 + b * 30,
                (0.035 if b % 2 else 0.052) * bell,
                (-1) ** b * 0.31,
            )
        for f in [0, 60]:
            t = np.arange(int(0.22 * RATE)) / RATE
            kick = np.sin(2 * np.pi * (56 * t + 1.4 * (1 - np.exp(-43 * t)))) * np.exp(
                -20 * t
            )
            add(music, i * 120 + f, 0.12 * kick, 0)
            add(
                music,
                i * 120 + f + 30,
                0.021 * rng.normal(size=len(t)) * np.exp(-49 * t),
                0.12,
            )
    fx, hits = effects.foley(scenes, RATE, SPF, SIZE)
    return music, fx, hits
