"""Install the pinned Indonesian CPU voice independently of the main environment."""

import os
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.request import urlopen
import shutil

from .models import ROOT, MODELS, digest
from .voices import COSY_REV, PYTHON

FILES = {
    "campplus.onnx": "a6ac6a63997761ae2997373e2ee1c47040854b4b759ea41ec48e4e42df0f4d73",
    "speech_tokenizer_v2.onnx": "d43342aa12163a80bf07bffb94c9de2e120a8df2f9917cd2f642e7f4219c6f71",
    "flow.pt": "ff4c2f867674411e0a08cee702996df13fa67c1cd864c06108da88d16d088541",
    "hift.pt": "3386cc880324d4e98e05987b99107f49e40ed925b8ecc87c1f4939432d429879",
    "llm.pt": "8ec64e290461d7da92aa2daed3e92e2edc989ee6c6f2032a66b7c69bf3f9f2ed",
    "cosyvoice2.yaml": "0af2c0d010c477187c39f3e8fd5f1ae2e4e6f90ad03ba37c10ed6c6a87b05959",
    "CosyVoice-BlankEN/config.json": "168aa1bd401abc3bc262ba15ba4e499627a8b4e006e9d050b47c22de20660185",
    "CosyVoice-BlankEN/generation_config.json": "e558847a8b4402616f1273797b015104dc266fe4b520056fca88823ba8f8ebe6",
    "CosyVoice-BlankEN/merges.txt": "ac8ff86a72bee70828fbc1119bc4398c6f3a9a6e490d7b0dbe917be025478bd0",
    "CosyVoice-BlankEN/model.safetensors": "130282af0dfa9fe5840737cc49a0d339d06075f83c5a315c3372c9a0740d0b96",
    "CosyVoice-BlankEN/tokenizer_config.json": "482bd979881423375ca5414e4e0d94cd7c5349dbb17fffd46b4d36d71e62a1bc",
    "CosyVoice-BlankEN/vocab.json": "ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910",
}
SOURCES = {
    "CosyVoice": (
        "QwenAudio/CosyVoice",
        "06becc8476ae40d1cb9afe8143e7311e650a301c",
        "7b311c902a4a7a0024ef23104354e690517bab13f2f7e1ab6967f2e01c74af10",
    ),
    "Matcha": (
        "shivammehta25/Matcha-TTS",
        "dd9105b34bf2be2230f4aa1e4769fb586a3c824e",
        "59c43afae79110e4057eaa43f45b5558b556435da8fc85eab83f0c819ba3358d",
    ),
}


def download(url, file, sha):
    if file.exists():
        if digest(file) != sha:
            raise ValueError(f"Periksa berkas {file} sebelum melanjutkan.")
        return
    file.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=file.parent) as tmp:
        part = Path(tmp) / "download"
        with urlopen(url, timeout=300) as src, part.open("wb") as dst:
            shutil.copyfileobj(src, dst, 1024 * 1024)
        if digest(part) != sha:
            raise ValueError(f"Checksum salah untuk {file.name}")
        part.replace(file)


def install():
    env = dict(
        os.environ,
        UV_SYSTEM_CERTS="1",
        UV_CACHE_DIR=str(ROOT / ".qa/uv"),
        CC="gcc",
        CXX="g++",
    )
    MODELS.mkdir(exist_ok=True)
    if not PYTHON.exists():
        subprocess.run(
            ["uv", "venv", "--python", sys.executable, str(PYTHON.parents[1])],
            check=True,
            env=env,
        )
    command = ["uv", "pip", "install", "--python", str(PYTHON)]
    subprocess.run(
        command
        + [
            "--index-url",
            "https://download.pytorch.org/whl/cpu",
            "--no-deps",
            "torch==2.8.0+cpu",
            "torchaudio==2.8.0+cpu",
        ],
        check=True,
        env=env,
    )
    subprocess.run(
        command + ["-r", str(ROOT / "requirements-cosy.txt")], check=True, env=env
    )
    for name, (repo, rev, sha) in SOURCES.items():
        archive = MODELS / ("cosy.tar.gz" if name == "CosyVoice" else "matcha.tar.gz")
        download(f"https://codeload.github.com/{repo}/tar.gz/{rev}", archive, sha)
        if not (MODELS / name).exists():
            with (
                tempfile.TemporaryDirectory(dir=MODELS) as tmp,
                tarfile.open(archive) as tar,
            ):
                tar.extractall(tmp, filter="data")
                (next(Path(tmp).iterdir())).rename(MODELS / name)
    directory = MODELS / "cosy-id"
    for name, sha in FILES.items():
        print(name, flush=True)
        download(
            f"https://huggingface.co/Nugrozz/CosyVoice2-0.5B-id/resolve/{COSY_REV}/CosyVoice2-0.5B-id/{name}",
            directory / name,
            sha,
        )
    (directory / ".ready").write_text(COSY_REV)


if __name__ == "__main__":
    install()
