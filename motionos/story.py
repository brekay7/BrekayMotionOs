"""Local topic -> structured six-scene script. Only data crosses the model boundary."""

import json
import re
import subprocess
from .models import MODELS, ROOT
from .lookbook import LOOKS
from .project import validate

LIBRARY = ROOT / "library"
WRITER = MODELS / "writer.gguf"
STYLES = (
    "cosmic",
    "kinetic-typography",
    "papercut",
    "pop-art",
    "blueprint",
    "synthwave",
    "threejs",
    "blender",
    "orbital",
    *LOOKS,
)


def clean(s):
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def source_for(topic, notes_path=None):
    topic = " ".join(topic.split())
    if not 3 <= len(topic) <= 160 or not clean(topic):
        raise ValueError("Isi topik dengan 3–160 karakter.")
    if notes_path:
        notes = notes_path.read_text().strip().splitlines()
        notes = [x.strip() for x in notes if x.strip()]
        if not 1 <= len(notes) <= 6 or any(len(s) > 500 for s in notes):
            raise ValueError(
                "Catatan memerlukan 1–6 baris, maksimal 500 karakter per baris."
            )
        return {"topic": topic, "notes": notes, "sources": [notes_path.name]}
    for key in ("bulan", "langit"):
        ref = json.loads((LIBRARY / f"{key}.json").read_text())
        if clean(topic) == clean(ref["topic"]):
            return ref
    return {"topic": topic, "notes": [], "sources": []}


def style_for(story, style):
    moon = json.loads((LIBRARY / "bulan.json").read_text())
    matched = (
        clean(story["topic"]) == clean(moon["topic"])
        and story["notes"] == moon["notes"]
    )
    if style == "auto":
        return "orbital" if matched else "kinetic-typography"
    if style == "orbital" and not matched:
        raise ValueError("Gaya orbital memerlukan topik dan catatan fase Bulan bawaan.")
    return style


def validate_episode(story):
    validate("episode", story)
    if len({clean(s["speech"]) for s in story["scenes"]}) != 6:
        raise ValueError("Narasi berulang")
    for scene in story["scenes"]:
        for text in scene.values():
            if any(not ch.isprintable() for ch in text) or not clean(text):
                raise ValueError("Teks adegan tidak valid")
        if not 3 <= len(scene["speech"].split()) <= 15:
            raise ValueError("Setiap narasi perlu 3–15 kata")
    return story


def check_draft(story):
    """Reject known model failure modes. This is not a factual review."""
    validate_episode(story)
    allowed = set(
        re.findall(r"\d+(?:[.,]\d+)?", " ".join([story["topic"], *story["notes"]]))
    )
    generated = " ".join(val for scene in story["scenes"] for val in scene.values())
    if set(re.findall(r"\d+(?:[.,]\d+)?", generated)) - allowed:
        raise ValueError(
            "Draf mengarang angka. Hapus seluruh digit dan jumlah yang tidak bersumber."
        )
    if not story["scenes"][0]["speech"].endswith("?"):
        raise ValueError("Narasi pertama harus berupa pertanyaan.")
    return story


def plan(data, seed=27):
    # A curated episode is an ordered set of locked lines. Do not ask a model
    # to paraphrase measurements or to reorder animation-specific facts.
    if "headlines" in data:
        fields = {key: data[key] for key in ("topic", "sources", "notes")}
        scenes = [
            dict(headline=h, speech=s)
            for h, s in zip(data["headlines"], data["notes"], strict=True)
        ]
        return validate_episode({**fields, "scenes": scenes})
    if not WRITER.is_file():
        raise ValueError(
            "Model cerita belum tersedia. Jalankan python -m motionos.models --only writer"
        )
    direction = (ROOT / "skills/story-writer/SKILL.md").read_text()
    for attempt in range(2):
        request = dict(
            direction=direction,
            input={"topic": data["topic"], "notes": data["notes"]},
            seed=seed + attempt,
        )
        result = subprocess.run(
            ["node", str(ROOT / "motionos/write.mjs"), str(WRITER)],
            input=json.dumps(request, ensure_ascii=False),
            text=True,
            capture_output=True,
            timeout=450,
        )
        if result.returncode:
            raise RuntimeError(f"Model lokal gagal — {result.stderr[-1200:]}")
        try:
            scenes = json.loads(result.stdout)["scenes"]
            for scene in scenes:
                for key in scene:
                    scene[key] = " ".join(scene[key].split())
                if not scene["speech"].endswith((".", "!", "?")):
                    scene["speech"] += "."
            return check_draft({**data, "scenes": scenes})
        except (ValueError, KeyError) as e:
            if attempt:
                raise
            direction += f"\nPerbaiki masalah sebelumnya — {e}. Gunakan kalimat pendek."
