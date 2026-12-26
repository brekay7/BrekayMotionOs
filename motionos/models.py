"""Explicit setup step. Production itself runs offline."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / ".models"
WRITER = "unsloth/Qwen3-4B-Instruct-2507-GGUF"
REV = "a06e946bb6b655725eafa393f4a9745d460374c9"
SPEAKER = "Supertone/supertonic-3"
TTS_REV = "3cadd1ee6394adea1bd021217a0e650ede09a323"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(name, sha):
    path = MODELS / name
    if path.exists():
        if digest(path) != sha:
            raise ValueError(
                f"{path} berbeda dari versi terkunci. Pindahkan dahulu untuk menggantinya."
            )
        return
    if name == "writer.gguf":
        url = f"https://huggingface.co/{WRITER}/resolve/{REV}/Qwen3-4B-Instruct-2507-Q4_K_M.gguf"
    else:
        url = f"https://huggingface.co/{SPEAKER}/resolve/{TTS_REV}/{name.split('/', 1)[1]}"
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        pending = Path(folder) / "download"
        with urlopen(url, timeout=180) as response, pending.open("wb") as sink:
            shutil.copyfileobj(response, sink, length=2**20)
        if digest(pending) != sha:
            raise ValueError(f"Unduhan tidak cocok dengan manifest untuk {name}")
        pending.rename(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=["writer", "voice"])
    args = parser.parse_args()
    for name, sha in json.loads((ROOT / "library/weights.json").read_text()).items():
        if args.only and (args.only == "writer") != (name == "writer.gguf"):
            continue
        print(name, flush=True)
        fetch(name, sha)
