"""Topic-based local production. A saved story can be reviewed and rendered again."""

from datetime import datetime, timezone
from pathlib import Path
from contextlib import contextmanager
import hashlib
import json
import shutil
import time
import tempfile

import skia as sk
import numpy as np
import soundfile as sf
from . import voices, characters, direction, effects, gemini
from .__main__ import save, allocate
from .episode_audio import arrange, narrate
from .film import render, subtitles, CACHE
from .master import mux, review
from .models import ROOT, WRITER, REV, TTS_REV
from .motion import frame
from . import lookbook
from .project import read, skills
from .score import mix
from .viewer import viewer, library
from .story import source_for, style_for, plan, validate_episode, clean, STYLES


def slug(topic):
    short = clean(topic).replace(" ", "-")[:48].rstrip("-")
    ident = hashlib.sha256(clean(topic).encode()).hexdigest()[:7]
    return "episode-" + short + "-" + ident


def storyboard(story, style):
    actions = {
        "orbital": [
            "Dari sabit ke purnama",
            "Sinar Matahari dari kiri",
            "Orbit Bulan mengelilingi Bumi",
            "Sisi terang saat sabit",
            "Sisi terang saat purnama",
            "Delapan fase satu siklus",
        ],
        "cosmic": ["Bulan bertekstur dan orbit bercahaya"] * 6,
        "papercut": ["Pegunungan berlapis dan burung terbang"] * 6,
        "pop-art": ["Kilatan komik", "Bintang warna", "Ledakan raster"] * 2,
        "blueprint": [f"Prisma putar {n} sisi" for n in (4, 3, 6, 5, 8, 4)],
        "synthwave": ["Kota neon dan matahari bergaris"] * 6,
        "threejs": ["Simpul metalik dan tiga satelit mengorbit"] * 6,
        "blender": ["Susunan balok spektrum berputar"] * 6,
        "kinetic-typography": ["Bidang radial", "Gelombang", "Bingkai berputar"] * 2,
    }
    actions.update({k: [f"{v[1]} · {s['headline']}" for s in story["scenes"]] for k, v in lookbook.LOOKS.items()})
    return {
        "style": style,
        "fps": 60,
        "scenes": [
            {
                **scene,
                "id": f"s{i + 1}",
                "start_frame": i * 300,
                "end_frame": (i + 1) * 300,
                "style": scene.get("style", style),
                "visual": actions[scene.get("style", style)][i],
            }
            for i, scene in enumerate(story["scenes"])
        ],
    }


def documents(out, story, board, voice, writer, character, speech):
    credits = {
        "supertonic": f"Supertonic 3 {voice}, OpenRAIL-M, https://huggingface.co/Supertone/supertonic-3/tree/{TTS_REV}",
        "cosy": f"CosyVoice2 Indonesia, Apache 2.0, https://huggingface.co/Nugrozz/CosyVoice2-0.5B-id/tree/{voices.COSY_REV}. Referensi sintetis Supertonic 3 {voice}, OpenRAIL-M.",
        "eleven_v4": f"ElevenLabs Eleven v4 · {voice}",
        "gemini": f"Google AI Studio · {gemini.MODEL} · {voice}",
    }
    save(out / "profile.json", dict(character=character, speech=speech))
    provenance = {
        "curated": "Naskah terkurasi dari pustaka Brekay",
        "import": "Naskah dari berkas yang diimpor",
        WRITER: f"Draf AI dari https://huggingface.co/{WRITER}/tree/{REV} (Apache 2.0)",
    }[writer]
    save(out / "story.json", story)
    save(out / "storyboard.json", board)
    lines = ["# " + story["topic"], "", provenance + " · Untuk tinjauan editorial", ""]
    for i, s in enumerate(story["scenes"]):
        lines += [
            f"## {5 * i}–{5 * (i + 1)} detik · {s['headline']}",
            "",
            "Emosi · " + direction.LABELS[s["emotion"]],
            "",
            s["speech"],
            "",
        ]
    (out / "script.md").write_text("\n".join(lines))
    sources = story["sources"] or ["Belum ada sumber. Periksa klaim sebelum digunakan."]
    (out / "research.md").write_text(
        "\n".join(
            ["# Catatan untuk pemeriksaan fakta", "", *sources, "", *story["notes"]]
        )
    )
    (out / "art-direction.md").write_text(
        "\n".join(
            lookbook.guide(selected) if selected in lookbook.LOOKS else
            (ROOT / "skills" / selected / "SKILL.md").read_text()
            for selected in dict.fromkeys(s["style"] for s in board["scenes"])
        )
    )
    save(
        out / "publishing-metadata.json",
        dict(
            title=story["topic"],
            language="id-ID",
            publish=False,
            description="Video Brekay MotionOS dengan narasi AI berbahasa Indonesia.",
            cover="thumbnail.png",
            platforms=["youtube-shorts", "tiktok"],
        ),
    )
    save(
        out / "credits.json",
        {
            "voice": credits[speech["engine"]],
            "writer": provenance,
            "visual": "Grafis prosedural Brekay MotionOS, Skia. Plus Jakarta Sans, SIL OFL 1.1.",
            "music": "Musik dan suara sintetis orisinal, motionos/episode_audio.py",
            "disclosure": "Pertahankan pengungkapan penggunaan AI saat membagikan video atau audio.",
        },
    )
    frame(
        story, board["scenes"][0]["style"], 0, 72, [], cover=True, character=character
    ).save(str(out / "thumbnail.png"), sk.kPNG)


def picture(out, story, board, caps, character):
    clips = []
    for i, scene in enumerate(board["scenes"]):
        first = scene["start_frame"]
        next_style = board["scenes"][min(i + 1, 5)]["style"]
        visible = [c for c in caps if first <= c["first"] < scene["end_frame"]]

        mouth = np.zeros(300, dtype=int)
        if character:
            wav, sr = sf.read(out / "voice" / f"{i:02}.wav")
            samples = np.pad(wav, (0, 735 * 283 - len(wav))).reshape(-1, 735)
            level = np.sqrt(np.mean(samples**2, axis=1))
            level = np.convolve(level, [0.25, 0.5, 0.25], "same")
            mouth[17:] = np.digitize(level / (np.max(level) + 1e-6), [0.06, 0.29, 0.60])

        def draw(f):
            return frame(
                story,
                scene["style"],
                i,
                f - first,
                visible,
                character=character,
                mouth=int(mouth[f - first]),
                next_style=next_style,
            )

        path = render(
            {
                **scene,
                "next_style": next_style,
                "context": story if scene["style"] in lookbook.LOOKS or character else None,
                "character": character,
                "mouth": mouth.tolist(),
            },
            visible,
            draw,
        )
        clips.append(path)
        print(f"Adegan {i + 1}/6", flush=True)
    save(out / "reels.json", [clip.name for clip in clips])
    return clips


def deliver(out, story, board, voice, reuse, stage, character, speech):
    with stage("narration"):
        lines, caps = narrate(story, out, voice, reuse, speech)
        save(out / "cues.json", lines)
        save(out / "captions.json", caps)
        (out / "subtitles.srt").write_text(subtitles(caps))
    with stage("mix"):
        contacts = mix(
            out,
            lines,
            voice_dir=out / "voice",
            arrangement=lambda: arrange(board["scenes"]),
            ceiling=0.72,
            fx_duck=0.44,
        )
    with stage("render"):
        clips = picture(out, story, board, caps, character)
    with stage("export"):
        with tempfile.NamedTemporaryFile("w", dir=CACHE, suffix=".txt") as tmp:
            for clip in clips:
                tmp.write(f"file '{clip.name}'\nduration 5.000000000000\n")
            tmp.flush()
            mux(Path(tmp.name), out, story["topic"])
    with stage("quality"):
        report = review(out, contacts, joins=[300, 600, 900, 1200, 1500])
        report["content_review"] = "pending"
        report["fact_check"] = "pending"
        save(out / "quality-report.json", report)
        if not report["technical_pass"]:
            raise ValueError(f"Lihat {out / 'quality-report.json'}")

    with stage("review"):
        viewer(out)


def preferences(reuse, story, style, voice):
    # A revision inherits the original style and actor unless explicitly switched.
    if reuse and (reuse / "manifest.json").is_file():
        meta = json.loads((reuse / "manifest.json").read_text())
        if meta.get("topic") == story["topic"]:
            if style == "auto" and meta.get("style") in STYLES:
                style = meta["style"]
            if not voice and meta.get("voice") in voices.LOCAL:
                voice = meta["voice"]
    return style_for(story, style), voice or "M4"


def create(args):
    if args.from_story:
        if args.topic or args.notes:
            raise ValueError("Gunakan topik atau --from-story secara terpisah")
        story = validate_episode(read(args.from_story, "episode"))
        reuse = args.from_story.resolve().parent
        data = story
    else:
        if not args.topic:
            raise ValueError("Isi topik atau --from-story")
        data = source_for(args.topic, args.notes)
        story = None
        reuse = None
    style, voice = preferences(reuse, data, args.style, args.voice)
    profile = getattr(args, "profile", None)
    if not profile and reuse and not args.voice and (reuse / "profile.json").exists():
        profile = reuse / "profile.json"
    selected = json.loads(profile.read_text()) if profile else {}
    character = (
        characters.validate(selected["character"])
        if selected.get("character") is not None
        else None
    )
    speech = voices.speech(selected.get("speech", voices.default(voice)))
    voice = speech["voice"]
    if character:
        character["speech"] = speech
    if not args.draft_only:
        voices.require(speech)
    catalog = skills()
    catalog.update({key: {"version": lookbook.VERSION} for key in lookbook.LOOKS})
    if not args.draft_only:
        if any(not shutil.which(x) for x in ["ffmpeg", "ffprobe"]):
            raise ValueError("FFmpeg dan FFprobe diperlukan")
        if shutil.disk_usage(ROOT).free < 512 * 1024**2:
            raise ValueError("Ruang bebas kurang dari 512 MiB")
    out = allocate(ROOT / "outputs" / slug(data["topic"]) / "film")
    print(out, flush=True)
    status = {
        "created": datetime.now(timezone.utc).isoformat(),
        "version": out.name,
        "project": out.parent.parent.name,
        "topic": data["topic"],
        "style": style,
        "voice": voice,
        "speech": speech,
        "character": character,
        "writer": "import" if story else ("curated" if "headlines" in data else WRITER),
        "seed": args.seed,
        "skills": {
            key: catalog[key]["version"]
            for key in ("story-writer", style, "quality-control")
        },
        "publish": False,
        "status": "running",
        "seconds": {},
        "provider_charge_idr": None
        if speech["engine"] in ("eleven_v4", "gemini") and not args.draft_only
        else 0,
        "infrastructure_cost": None,
    }
    manifest = out / "manifest.json"

    @contextmanager
    def stage(name):
        status["stage"] = name
        save(manifest, status)
        print(name, flush=True)
        start = time.monotonic()
        try:
            yield
        finally:
            status["seconds"][name] = round(time.monotonic() - start, 3)

    try:
        with stage("story"):
            if story is None:
                story = plan(data, args.seed)
            story = direction.direct(story, speech.get("emotion", "auto"))
            board = storyboard(story, style)
            for scene in board["scenes"]:
                scene["effects"] = effects.describe(scene)
                key = scene["style"]
                status["skills"][key] = catalog[key]["version"]
            documents(out, story, board, voice, status["writer"], character, speech)
        if args.draft_only:
            status["status"] = "draft"
        else:
            deliver(out, story, board, voice, reuse, stage, character, speech)
            status["status"] = "technical_pass"
    except (Exception, KeyboardInterrupt) as exc:
        status.update(status="failed", error=str(exc) or "interrupted")
        raise
    finally:
        status["files"] = sorted(
            str(p.relative_to(out)) for p in out.rglob("*") if p.is_file()
        )
        save(manifest, status)
    library(ROOT / "outputs")
    return 0
