"""Build a versioned, offline review package for the Brekay MotionOS pilot."""

from datetime import datetime, timezone
import json
import shutil
import subprocess
import time

import numpy as np
from PIL import Image, ImageDraw
import skia as sk
import soundfile as sf

from .__main__ import allocate, save
from .film import script, subtitles, render_all, PILOT, ROOT
from .media import contact_offsets
from .project import load, validate
from .stage import (
    ground,
    heading,
    card,
    platform,
    ring,
    layout,
    text,
    WHITE,
    GOLD,
    INK,
    line,
)
from .score import mix, RATE


def cover(path):
    canvas = sk.Surface(1080, 1920)
    c = canvas.getCanvas()
    c.drawImage(ground(True), 0, 0)
    text(c, "Brekay", 540, 276, 61, GOLD)
    heading(c, ["Kok bisa", "bergerak?"], 56, 0, True, y=487)
    for i in [-1, 1, 0]:
        c.save()
        layout(
            c,
            540 + i * 216,
            1100 + abs(i) * 55,
            -abs(i) * 365,
            0.04,
            i * 0.2,
            i * 0.25 - 0.05,
        )
        card(c, 584, 737)
        for x in [-194, 194]:
            ring(c, x, -321)
        line(c, -224, 269, 224, 269, INK, 5)
        platform(c, 0, 269, 134, [0.81, 0.25, 0.04][i], 1, 319)
        c.restore()
    text(c, "Cara kerja animasi", 540, 1687, 63, WHITE)
    canvas.makeImageSnapshot().save(str(path), sk.kPNG)


def production_docs(out, board, cues):
    shutil.copyfile(ROOT / "examples/pilot/brief.yaml", out / "brief.yaml")
    shutil.copyfile(PILOT / "research.md", out / "research.md")
    shutil.copyfile(PILOT / "art-direction.md", out / "art-direction.md")
    (out / "assets").mkdir()
    shutil.copyfile(PILOT / "licenses.json", out / "assets/licenses.json")
    shutil.copyfile(
        PILOT / "publishing-metadata.json", out / "publishing-metadata.json"
    )
    (out / "animation").mkdir()
    for file in ["stage.py", "film.py", "narrate.py", "score.py", "master.py"]:
        shutil.copyfile(ROOT / "motionos" / file, out / "animation" / file)
    shutil.copyfile(ROOT / "animation/flip.mjs", out / "animation/flip.mjs")
    save(out / "voice-cues.json", cues)
    (out / "subtitles.srt").write_text(subtitles(cues))
    actions = [
        "Tahan pantulan di puncak dan munculkan simbol jeda.",
        "Buka lima kartu seperti kipas, lalu rapatkan lagi.",
        "Balik lembar demi lembar sampai bola muncul dalam tiga dimensi.",
        "Perlambat bola dan pertahankan jejak posisi sebelumnya.",
        "Bandingkan dua pantulan dengan periode satu dan dua detik.",
        "Susun tiga kartu di atas nama Brekay MotionOS dan tampilkan keterangan narasi AI.",
    ]
    cameras = [
        "Mundur dari bola",
        "Geser mengikuti kartu",
        "Berputar dari kiri ke depan",
        "Ikuti perubahan sudut kartu",
        "Perlihatkan kedua kartu sejajar",
        "Tahan komposisi akhir",
    ]
    transitions = [
        "Bola jingga",
        "Sapuan kertas",
        "Bola jingga",
        "Sapuan kertas",
        "Bola jingga",
        "Logo",
    ]
    for s, action, cam, handoff in zip(board["scenes"], actions, cameras, transitions):
        s.update(action=action, camera=cam, handoff=handoff)
        s["speech"] = " ".join(
            r["text"] for r in cues if s["start_frame"] <= r["first"] < s["end_frame"]
        )
    validate("storyboard", board)
    save(out / "storyboard.json", board)
    lines = [
        "# Kok, gambar diam bisa bergerak?",
        "",
        "Narasi sintetis bahasa Indonesia · Supertonic 3, M4",
        "",
    ]
    for s in board["scenes"]:
        lines += [
            f"## {s['start_frame'] // 60}–{s['end_frame'] // 60} detik · {s['subject']}",
            "",
            s["speech"],
            "",
            s["action"],
            "",
        ]
    (out / "script.md").write_text("\n".join(lines))
    cover(out / "thumbnail.png")


def review(out, contacts, joins=None):
    mp4 = out / "final-video.mp4"

    def run(*args):
        return subprocess.check_output([*args, str(mp4)])

    metadata = json.loads(
        run(
            "ffprobe",
            "-v",
            "error",
            "-show_streams",
            "-show_entries",
            "packet=stream_index,pts_time",
            "-of",
            "json",
        )
    )
    video, audio = metadata["streams"]
    pts = sorted(
        float(p["pts_time"]) for p in metadata["packets"] if p["stream_index"] == 0
    )
    drift = max(abs(t - i / 60) for i, t in enumerate(pts))
    checks = {}

    def check(name, ok, **evidence):
        checks[name] = {"status": "pass" if ok else "fail", "evidence": evidence}

    fmt = [
        video.get(k)
        for k in [
            "codec_name",
            "width",
            "height",
            "pix_fmt",
            "color_primaries",
            "color_space",
            "color_transfer",
            "avg_frame_rate",
        ]
    ]
    check(
        "format",
        fmt == ["h264", 1080, 1920, "yuv420p", "bt709", "bt709", "bt709", "60/1"],
        values=fmt,
    )
    check(
        "clock",
        len(pts) == 1800
        and drift < 0.00001
        and abs(float(video["duration"]) - 30) < 0.0001,
        frame_count=len(pts),
        max_pts_error=drift,
        duration_seconds=float(video["duration"]),
    )

    def decode(*args):
        return subprocess.check_output(
            ["ffmpeg", "-v", "error", "-xerror", "-i", str(mp4), *args, "-"]
        )

    decoded = np.frombuffer(decode("-vn", "-f", "f32le"), np.float32).reshape(-1, 2)
    peak = float(np.max(np.abs(decoded)))
    check(
        "audio",
        audio["codec_name"] == "aac"
        and audio["sample_rate"] == "48000"
        and audio["channels"] == 2
        and abs(len(decoded) / RATE - 30) < 0.05
        and 0.1 < peak < 1,
        decoded_seconds=len(decoded) / RATE,
        peak=peak,
        codec=audio["codec_name"],
        rate=audio["sample_rate"],
        channels=audio["channels"],
    )
    ref, _ = sf.read(out / "soundtrack.wav")
    matches = contact_offsets(
        ref, decoded, {"settings": {"impacts": contacts}, "start_frame": 0}
    )
    check(
        "alignment",
        len(matches) == len(contacts)
        and all(
            abs(m["offset_samples"]) <= 800 and m["correlation"] > 0.85 for m in matches
        ),
        contacts=matches,
    )
    stems = [
        sf.info(out / (name + ".wav"))
        for name in ("voiceover", "music", "effects", "soundtrack")
    ]
    check(
        "stems",
        all(
            s.frames == 1440000 and s.channels == 2 and s.samplerate == 48000
            for s in stems
        ),
        samples=[s.frames for s in stems],
    )
    images = np.frombuffer(
        decode("-an", "-vf", "scale=144:256", "-pix_fmt", "rgb24", "-f", "rawvideo"),
        np.uint8,
    ).reshape(-1, 256, 144, 3)
    duplicates = (
        np.flatnonzero(np.all(images[1:] == images[:-1], axis=(1, 2, 3))) + 1
    ).tolist()
    check(
        "decode",
        len(images) == 1800 and not duplicates,
        frames=len(images),
        identical_neighbors=duplicates,
    )
    joins = joins or [180, 480, 720, 1200, 1620]
    panels = {
        "overview": [
            0,
            45,
            123,
            204,
            334,
            420,
            502,
            576,
            664,
            764,
            875,
            924,
            1064,
            1229,
            1388,
            1519,
            1682,
            1799,
        ],
        "joins": [j + d for j in joins for d in range(-2, 3)],
        "impacts": [j + d for j in contacts for d in range(-2, 3)],
    }
    for name, frames in panels.items():
        cols = 6 if name == "overview" else 5
        sheet = Image.new(
            "RGB", (cols * 144, 272 * ((len(frames) + cols - 1) // cols)), "#082f34"
        )
        draw = ImageDraw.Draw(sheet)
        for i, f in enumerate(frames):
            x, y = i % cols * 144, i // cols * 272
            sheet.paste(Image.fromarray(images[f]), (x, y))
            draw.text((x + 4, y + 257), f"F{f:04d}    {f / 60:.3f} s", fill="white")
        sheet.save(out / (name + ".jpg"), quality=95)
    return {
        "technical_pass": all(test["status"] == "pass" for test in checks.values()),
        "checks": checks,
        "frame_sheets": panels,
        "producer_approval": "not_checked",
        "physical_phone_review": "not_checked",
    }


def mux(concat, out, title):
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-n",
            "-f",
            "concat",
            "-i",
            str(concat),
            "-i",
            str(out / "soundtrack.wav"),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "320k",
            "-movflags",
            "+faststart",
            "-metadata",
            f"title={title}",
            "-metadata",
            "comment=Brekay MotionOS | Narasi sintetis dibuat dengan AI",
            "-metadata:s:a:0",
            "language=ind",
            str(out / "final-video.mp4"),
        ],
        check=True,
    )


def main():
    start = time.monotonic()
    brief, board, *_ = load(ROOT / "examples/pilot")
    cues = script()
    if not all(shutil.which(t) for t in ["ffmpeg", "ffprobe"]):
        raise RuntimeError("FFmpeg dan FFprobe diperlukan")
    concat = render_all()
    out = allocate(ROOT / "outputs" / brief["project"] / "film")
    print(out, flush=True)
    data = {
        "project": brief["project"],
        "version": out.name,
        "status": "running",
        "created": datetime.now(timezone.utc).isoformat(),
        "publish": False,
        "voice": "Supertonic 3 · M4 · id",
        "source": "pilot/voice",
        "provider_charge_idr": 0,
        "infrastructure_cost": None,
        "scenes": concat.read_text().splitlines()[::2],
    }
    save(out / "manifest.json", data)
    try:
        production_docs(out, board, cues)
        contacts = mix(out, cues)
        mux(concat, out, "Kok, gambar diam bisa bergerak?")
        report = review(out, contacts)
        save(out / "quality-report.json", report)
        data["status"] = (
            "technical_pass" if report["technical_pass"] else "needs_revision"
        )
        if not report["technical_pass"]:
            raise ValueError("Lihat quality-report.json")
    except Exception as e:
        if data["status"] == "running":
            data["status"] = "failed"
        data["error"] = str(e)
        raise
    finally:
        data["elapsed_seconds"] = round(time.monotonic() - start, 2)
        data["files"] = sorted(
            str(p.relative_to(out)) for p in out.rglob("*") if p.is_file()
        )
        save(out / "manifest.json", data)


if __name__ == "__main__":
    main()
