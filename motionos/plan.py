"""Produce one editable production document from approved project inputs."""

from .project import ROOT


def production_plan(brief, scenes, catalog):
    lines = [
        "# " + brief["topic"],
        "",
        "**Draf produksi · " + brief["project"] + "**",
        "",
        brief["audience"] + ". " + brief["goal"],
        "",
        f"{brief['width']} × {brief['height']} · {brief['fps']} fps · {brief['duration_seconds']} detik · {brief['style']}",
        "",
        "## Naskah dan arahan adegan",
        "",
        "Durasi yang tersedia untuk tiap adegan masih perlu diuji dengan rekaman suara.",
        "",
    ]
    for i, scene in enumerate(scenes.values(), 1):
        t0, t1 = (scene[key] / brief["fps"] for key in ("start_frame", "end_frame"))
        lines += [
            f"### {i}. {scene['subject']} · {t0:g}–{t1:g} detik",
            "",
            "> " + scene["speech"],
            "",
            scene["action"],
            "",
            f"- **Kamera** · {scene['camera']}",
            f"- **Suara** · {scene['sound']}",
            f"- **Transisi** · {scene['handoff']}",
            "",
        ]
    lines += ["## Panduan untuk tim produksi", ""]
    for name in ("production", brief["style"], "quality-control"):
        text = (ROOT / "skills" / name / "SKILL.md").read_text().strip()
        lines += [
            f"### {name} · {catalog[name]['version']}",
            "",
            text.partition("\n")[2].strip(),
            "",
        ]
    return "\n".join(lines)
