"""File-based review page with the original media and an editable story copy."""

import json
from pathlib import Path
from base64 import b64encode
from io import BytesIO
from PIL import Image


def viewer(out):
    board = json.loads((out / "storyboard.json").read_text())
    story = json.loads((out / "story.json").read_text())
    with Image.open(out / "overview.jpg") as sheet:
        previews = []
        # Closest representative frames to each five-second chapter centre.
        for idx in (2, 5, 9, 12, 14, 16):
            x = idx % 6 * 144
            y = idx // 6 * 272
            buf = BytesIO()
            sheet.crop((x, y, x + 144, y + 256)).save(buf, "JPEG", quality=90)
            previews.append(
                "data:image/jpeg;base64," + b64encode(buf.getvalue()).decode()
            )
    data = json.dumps(
        dict(style=board["style"], images=previews, story=story), ensure_ascii=True
    ).replace("<", "\\u003c")
    template = Path(__file__).with_name("review.html").read_text()
    (out / "review.html").write_text(
        template.replace("__EPISODE_JSON__", data), encoding="utf-8"
    )


def library(root):
    """Rebuild the local index without editing previous versions."""
    import hashlib
    import re
    from tempfile import NamedTemporaryFile

    items = []
    for m in sorted(root.glob("episode-*/film/v*/manifest.json")):
        rel = m.parent.relative_to(root).as_posix()
        if not re.fullmatch("episode-[a-z0-9-]+/film/v[0-9]+", rel):
            continue
        try:
            meta = json.loads(m.read_text())
            active = meta["status"] == "technical_pass"
            if not active and meta["status"] != "draft":
                continue
            files = ["thumbnail.png", "story.json"]
            if active:
                files += ["review.html", "final-video.mp4", "soundtrack.wav"]
            if not all((m.parent / f).is_file() for f in files):
                continue
            key = hashlib.sha256()
            if active:
                for file in ["story.json", "soundtrack.wav"]:
                    key.update((m.parent / file).read_bytes())
            items.append(
                dict(
                    topic=meta["topic"],
                    style=meta["style"],
                    voice=meta["voice"],
                    folder=rel,
                    version=m.parent.name,
                    ready=active,
                    match=key.hexdigest() if active else "",
                )
            )
        except (OSError, ValueError, KeyError):
            continue
    template = Path(__file__).with_name("library.html").read_text()
    page = template.replace("__PROJECTS__", json.dumps(items).replace("<", "\\u003c"))
    with NamedTemporaryFile("w", dir=root, encoding="utf-8", delete=False) as tmp:
        tmp.write(page)
    Path(tmp.name).replace(root / "index.html")


if __name__ == "__main__":
    library(Path(__file__).resolve().parents[1] / "outputs")
