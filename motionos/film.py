"""Render the six Brekay pilot scenes in global frame order."""

import hashlib
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
import skia as sk
from .stage import ROOT, draw, font
from .project import load
from .narrate import PILOT

FPS = 60
SAMPLES = 800
CACHE = ROOT / "outputs" / ".film-cache"
FLIP = PILOT / "flip-reference.mp4"


def timestamp(frame):
    ms = round(frame * 1000 / FPS)
    return f"00:00:{ms // 1000:02},{ms % 1000:03}"


def script():
    cues = json.loads((PILOT / "dialogue.json").read_text())
    end = 0
    for n, row in enumerate(cues):
        with wave.open(str(PILOT / "voice" / f"{n:02d}.wav"), "rb") as w:
            dur = w.getnframes() / w.getframerate()
        if row["at"] < end or row["at"] + dur > row["until"] or row["until"] > 30:
            raise ValueError(f"Durasi narasi {n + 1} melebihi slot")
        end = row["until"]
        row["first"] = round(row["at"] * FPS)
        row["after"] = round(min(end, row["at"] + dur + 0.32) * FPS)
        row["seconds"] = round(dur, 4)
        words = row["text"].split()
        lines = [row["text"]]
        if font(53, 800).measureText(row["text"]) > 833:
            split = [3, 0, 3, 2, 0, 2, 0, 3, 1, 0, 4, 2][n]
            if not split:
                split = len(words) // 2
            lines = [" ".join(words[:split]), " ".join(words[split:])]
        if any(font(53, 800).measureText(x) > 870 for x in lines):
            raise ValueError(f"Takarir terlalu panjang {n}")
        row["lines"] = lines
    return cues


def subtitles(cues):
    return "\n".join(
        f"{n}\n{timestamp(row['first'])} --> {timestamp(row['after'])}\n"
        + "\n".join(row["lines"])
        + "\n"
        for n, row in enumerate(cues, 1)
    )


def frames_key(scene, cues):
    key = hashlib.sha256()
    for source in [
        Path(__file__),
        ROOT / "motionos/stage.py",
        ROOT / "package-lock.json",
    ]:
        key.update(source.read_bytes())
    if scene["id"] == "flip":
        key.update(FLIP.read_bytes())
    if "style" in scene:
        from .styles import STAGES
        from .lookbook import LOOKS
        if scene["style"] in LOOKS or scene.get("character"):
            for part in ("animation/world.mjs", "motionos/lookbook.py", "motionos/web/looks.js", "motionos/web/world.js", "motionos/web/actors.js"):
                key.update((ROOT / part).read_bytes())

        if scene["style"].startswith("kis-"):
            for asset in sorted((ROOT / "motionos/web/assets").glob("kis-*.webp")):
                key.update(asset.read_bytes())
        if scene["style"] in STAGES:
            key.update((ROOT / "motionos/styles.py").read_bytes())
        if scene["style"] in ("threejs", "blender"):
            for asset in sorted(
                (ROOT / "motionos/loops" / scene["style"]).glob("*.webp")
            ):
                key.update(asset.read_bytes())
        key.update((ROOT / "motionos/motion.py").read_bytes())
        key.update((ROOT / "motionos/effects.py").read_bytes())
        if scene.get("character"):
            key.update((ROOT / "motionos/characters.py").read_bytes())
            key.update((ROOT / "motionos/direction.py").read_bytes())
            if scene["character"].get("dimension") == "3d":
                key.update((ROOT / "motionos/clay.py").read_bytes())
        if scene["style"] in ("cosmic", "papercut"):
            key.update((ROOT / "motionos/scenery.py").read_bytes())
    key.update(json.dumps([scene, cues, sk.__version__], sort_keys=True).encode())
    return key.hexdigest()


def inspect(path, count):
    probe = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-loglevel",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height,nb_frames,avg_frame_rate",
                "-of",
                "json",
                str(path),
            ]
        )
    )
    return probe["streams"] == [
        {
            "width": 1080,
            "height": 1920,
            "avg_frame_rate": "60/1",
            "nb_frames": str(count),
        }
    ]


def render(scene, cues, draw_frame=None):
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / (frames_key(scene, cues) + ".mp4")
    count = scene["end_frame"] - scene["start_frame"]
    stamp = path.with_suffix(".sha256")
    if (
        path.exists()
        and stamp.exists()
        and stamp.read_text() == hashlib.sha256(path.read_bytes()).hexdigest()
        and inspect(path, count)
    ):
        return path
    pending = path.with_suffix(".partial.mp4")
    cmd = [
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
        "1080x1920",
        "-framerate",
        "60",
        "-i",
        "-",
        "-an",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "15",
        "-threads",
        "3",
        "-g",
        "60",
        "-x264-params",
        "colorprim=bt709:transfer=bt709:colormatrix=bt709",
        "-video_track_timescale",
        "60000",
        str(pending),
    ]
    decoder = None
    if scene["id"] == "flip":
        decoder = subprocess.Popen(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(FLIP),
                "-an",
                "-pix_fmt",
                "bgra",
                "-f",
                "rawvideo",
                "-",
            ],
            stdout=subprocess.PIPE,
        )

    def flip(f):
        raw = decoder.stdout.read(1080 * 1920 * 4)
        if len(raw) != 1080 * 1920 * 4:
            raise RuntimeError(f"Frame 3D {f} tidak terbaca")
        return sk.Image.fromarray(
            np.frombuffer(raw, dtype=np.uint8).reshape(1920, 1080, 4),
            colorType=sk.ColorType.kBGRA_8888_ColorType,
            copy=True,
        )

    try:
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
            for f in range(scene["start_frame"], scene["end_frame"]):
                shot = draw(f, cues, flip) if draw_frame is None else draw_frame(f)
                proc.stdin.write(shot.tobytes())
                if f % 120 == 0:
                    print(scene["id"], f, flush=True)
        if proc.returncode or not inspect(pending, count):
            raise RuntimeError(f"Render {scene['id']} tidak lengkap")
    finally:
        if decoder:
            decoder.stdout.close()
            decoder.wait()
    pending.replace(path)
    stamp.write_text(hashlib.sha256(path.read_bytes()).hexdigest())
    return path


def render_all():
    brief, board, _, _, _ = load(ROOT / "examples/pilot")
    cues = script()
    clips = [render(s, cues) for s in board["scenes"]]
    manifest = CACHE / "join.txt"
    manifest.write_text(
        "".join(
            f"file '{p.name}'\nduration {(s['end_frame'] - s['start_frame']) / FPS:.12f}\n"
            for p, s in zip(clips, board["scenes"])
        )
    )
    return manifest
