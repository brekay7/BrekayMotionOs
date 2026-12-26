"""Regenerate the dashboard style loops and Indonesian speaker samples."""

import argparse
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import numpy as np
import skia as sk

from .models import ROOT, MODELS
from .scenery import space, paper
from .motion import kinetic
from .styles import STAGES
from . import effects

DEST = ROOT / "motionos/web/assets"


def loop(folder, style, draw):
    surface = sk.Surface(450, 800)
    canvas = surface.getCanvas()
    canvas.scale(450 / 1080, 450 / 1080)

    def take(i, t):
        draw(canvas, i, t)
        effects.depth(canvas, i, t, style)
        effects.transition(canvas, i, t, style, style)
        return surface.makeImageSnapshot()

    take(0, 1).save(str(folder / (style + ".jpg")), sk.kJPEG, 97)
    import soundfile as sf
    from .direction import ARC

    scenes = [dict(style=style, emotion=e, headline="Brekay MotionOS") for e in ARC]
    fx, _ = effects.foley(scenes, 48000, 800, 1440000)
    audio = folder / (style + ".wav")
    sf.write(audio, fx * 1.75, 48000)
    args = [
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "bgra",
        "-s",
        "450x800",
        "-framerate",
        "24",
        "-i",
        "-",
        "-i",
        str(audio),
        "-c:a",
        "aac",
        "-b:a",
        "112k",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "25" if style == "cosmic" else "19",
        "-threads",
        "2",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(folder / (style + ".mp4")),
    ]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for f in range(720):
            p.stdin.write(take(f // 120, (f % 120) * 2.5).tobytes())
    audio.unlink()
    if p.returncode:
        raise RuntimeError(f"Pratinjau {style} gagal dibuat.")


def speakers(folder):
    from supertonic import TTS

    t = TTS(
        model_dir=MODELS / "supertonic-3",
        model="supertonic-3",
        auto_download=False,
        intra_op_num_threads=3,
    )
    from .voices import LOCAL

    for voice in LOCAL:
        np.random.seed(505 + int(voice[1]))
        x, _ = t.synthesize(
            "Kenapa bentuk bulan berubah setiap malam?",
            voice_style=t.get_voice_style(voice_name=voice),
            lang="id",
            speed=0.85,
            total_steps=12,
        )
        x = x.flatten()
        subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ar",
                str(t.sample_rate),
                "-ac",
                "1",
                "-i",
                "-",
                "-b:a",
                "128k",
                str(folder / f"{voice}.mp3"),
            ],
            input=(x * 0.85 / abs(x).max()).astype("<f4").tobytes(),
            check=True,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    stages = {
        "cosmic": space,
        "papercut": paper,
        "kinetic-typography": kinetic,
        **STAGES,
    }
    parser.add_argument("--only", choices=[*stages, "voice"])
    only = parser.parse_args().only
    with TemporaryDirectory(dir=DEST) as temp:
        folder = Path(temp)
        if not only:
            shutil.copyfile(
                ROOT
                / "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
                folder / "jakarta.woff2",
            )
        for key, fn in stages.items():
            if not only or key == only:
                loop(folder, key, fn)
        if not only or only == "voice":
            speakers(folder)
        for p in folder.iterdir():
            p.replace(DEST / p.name)
