"""Voice presets, per-sentence synthesis and a shared, local audition cache."""

import hashlib
import json
import os
import re
import subprocess
import tempfile
import threading
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import numpy as np
import soundfile as sf

from .models import ROOT, MODELS
from . import direction, gemini

LOCAL = ("M4", "M1", "M2", "M3", "M5", "F1", "F2", "F3", "F4", "F5")
COSY_REV = "137ebb78e8bfea084bcdae3b06a591cc0f50a4a9"
PYTHON = MODELS / "cosy-runtime/bin/python"
CACHE = ROOT / "outputs/.voices"
PREVIEW_LOCK = threading.Lock()
SAMPLE = "Pernahkah kamu melihat pelangi setelah hujan?"


def speech(value):
    if not isinstance(value, dict) or set(value) - {"emotion"} != {
        "engine",
        "voice",
        "rate",
        "pitch",
    }:
        raise ValueError("Periksa profil suara.")
    if (
        not isinstance(value.get("emotion", "auto"), str)
        or value.get("emotion", "auto") not in direction.LABELS
    ):
        raise ValueError("Pilih emosi yang tersedia.")
    engine, voice = value["engine"], value["voice"]
    if engine not in ("supertonic", "cosy", "eleven_v4", "gemini") or not isinstance(
        voice, str
    ):
        raise ValueError("Mesin suara tidak dikenal.")
    if engine == "eleven_v4":
        if not re.fullmatch(r"[a-zA-Z0-9_-]{8,64}", voice):
            raise ValueError("Pilih suara ElevenLabs atau isi Voice ID.")
    elif engine == "gemini":
        if voice not in gemini.VOICES:
            raise ValueError("Pilih suara Google AI Studio.")
    elif voice not in LOCAL:
        raise ValueError("Pilih suara lokal.")
    for k, lo, hi in (("pitch", -4, 4), ("rate", 80, 125)):
        if type(value[k]) is not int or not lo <= value[k] <= hi:
            raise ValueError("Tempo atau nada di luar rentang.")
    return value.copy()


def default(voice):
    return dict(engine="supertonic", voice=voice, rate=100, pitch=0)


def available():
    cosy = PYTHON.is_file() and all(
        (MODELS / "cosy-id" / f).is_file()
        for f in (
            ".ready",
            "llm.pt",
            "flow.pt",
            "hift.pt",
            "speech_tokenizer_v2.onnx",
            "campplus.onnx",
            "CosyVoice-BlankEN/model.safetensors",
        )
    )
    return dict(
        cosy=cosy,
        eleven_v4=bool(os.getenv("ELEVENLABS_API_KEY")),
        gemini=bool(os.getenv("GEMINI_API_KEY")),
    )


def require(spec):
    if spec["engine"] == "gemini" and not available()["gemini"]:
        raise ValueError("Hubungkan Google AI Studio di Voice Studio.")
    if spec["engine"] == "cosy" and not available()["cosy"]:
        raise ValueError("CosyVoice2 Indonesia belum siap. Jalankan pemasangan model.")
    if spec["engine"] == "eleven_v4" and not available()["eleven_v4"]:
        raise ValueError("Hubungkan ElevenLabs di Voice Studio.")


def eleven(path, payload=None, key=None):
    key = key or os.getenv("ELEVENLABS_API_KEY")
    if not key or not re.fullmatch(r"[!-~]{8,256}", key):
        raise ValueError("Periksa kunci API ElevenLabs.")
    request = Request(
        "https://api.elevenlabs.io" + path,
        data=json.dumps(payload).encode() if payload else None,
        headers={"Content-Type": "application/json"},
    )
    request.add_unredirected_header("xi-api-key", key)

    try:
        with urlopen(request, timeout=60) as response:
            return response.read(8 * 1024**2)
    except HTTPError as err:
        raise ValueError(
            {
                401: "ElevenLabs menolak kunci atau kuota tidak cukup.",
                403: "Periksa izin kunci dan akses model Eleven v4.",
                429: "Batas permintaan ElevenLabs tercapai. Coba lagi nanti.",
            }.get(
                err.code,
                f"ElevenLabs gagal (HTTP {err.code}). Periksa akses v4 dan Voice ID.",
            )
        ) from None
    except OSError:
        raise ValueError("Koneksi ElevenLabs gagal. Periksa jaringan.") from None


def catalogue(key=None):
    data = json.loads(eleven("/v2/voices?page_size=100", key=key))
    return [
        dict(id=v["voice_id"], name=v["name"][:64])
        for v in data["voices"]
        if re.fullmatch(r"[a-zA-Z0-9_-]{8,64}", v["voice_id"])
    ]


def signature(spec, text):
    engine, voice = spec["engine"], spec["voice"]
    if engine == "supertonic":
        value = ["supertonic-3", voice, text, "v1"]
    elif engine == "cosy":
        ref = ROOT / f"motionos/web/assets/{voice}.mp3"
        value = [
            engine,
            COSY_REV,
            voice,
            hashlib.sha256(ref.read_bytes()).hexdigest(),
            text,
        ]
    else:
        value = [engine, voice, text, "id"]
        if engine == "gemini":
            value.extend(
                [gemini.MODEL, gemini.DELIVERY.get(spec.get("emotion"), "auto")]
            )
    if spec["rate"] != 100 or spec["pitch"]:
        value.extend([spec["rate"], spec["pitch"]])
    if spec.get("emotion", "neutral") != "neutral":
        value.extend(["contour-v1", spec["emotion"]])
    return hashlib.sha256(json.dumps(value, ensure_ascii=False).encode()).hexdigest()


def cosy_batch(items):
    env = dict(
        os.environ,
        PYTHONPATH=os.pathsep.join(str(MODELS / p) for p in ["CosyVoice", "Matcha"]),
        HF_HUB_OFFLINE="1",
        XDG_CACHE_HOME=str(MODELS / "cosy-cache"),
        MPLCONFIGDIR=str(MODELS / "cosy-cache/mpl"),
        MODELSCOPE_CACHE=str(MODELS / "cosy-cache"),
        OPENBLAS_NUM_THREADS="1",
        OMP_NUM_THREADS="3",
        NUMBA_CACHE_DIR=str(MODELS / "cosy-cache/numba"),
    )
    env.pop("ELEVENLABS_API_KEY", None)
    env.pop("GEMINI_API_KEY", None)
    subprocess.run(
        [PYTHON, ROOT / "motionos/cosy_worker.py"],
        env=env,
        cwd=ROOT,
        input="".join(json.dumps(item) + "\n" for item in items),
        text=True,
        check=True,
        timeout=900,
    )


def raw_spec(spec):
    return dict(
        spec,
        rate=100,
        pitch=0,
        emotion=spec.get("emotion", "neutral")
        if spec["engine"] == "gemini"
        else "neutral",
    )


def process(source, spec):
    emotion = (
        "neutral" if spec["engine"] == "gemini" else spec.get("emotion", "neutral")
    )
    _, speed, notes, _, _ = direction.CUES[emotion]
    pitch = 2 ** ((spec["pitch"] + np.mean(notes)) / 12)
    filters = f"aresample=44100,asetrate={round(44100 * pitch)},aresample=44100,atempo={spec['rate'] * speed / 100 / pitch}"
    data = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            "pipe:0",
            "-ac",
            "1",
            "-af",
            filters,
            "-f",
            "f32le",
            "-",
        ],
        input=source,
        timeout=25,
    )
    return direction.perform(np.frombuffer(data, dtype="<f4"), emotion)


def render_missing(spec, missing):
    """Store raw model outputs independently so changing tempo never re-bills a line."""
    if not missing:
        return
    require(spec)
    voice, engine = spec["voice"], spec["engine"]
    base = raw_spec(spec)
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        pending = {}
        for text in dict.fromkeys(missing):
            key = signature(base, text)
            dest = CACHE / ("raw-" + key + ".wav")
            if not dest.exists():
                pending[text] = (key, dest, Path(folder) / (key + ".wav"))
        if engine == "cosy" and pending:
            cosy_batch(
                [
                    (voice, text, int(k[:8], 16), str(p))
                    for text, (k, _, p) in pending.items()
                ]
            )
        if engine == "supertonic" and pending:
            from supertonic import TTS

            tts = TTS(
                model_dir=MODELS / "supertonic-3",
                model="supertonic-3",
                auto_download=False,
                intra_op_num_threads=3,
            )
            style = tts.get_voice_style(voice_name=voice)
        for text, (key, dest, temp) in pending.items():
            if engine == "supertonic":
                np.random.seed(int(key[:8], 16))
                data, _ = tts.synthesize(
                    text, voice_style=style, lang="id", speed=0.85, total_steps=12
                )
                sf.write(temp, data.flatten(), tts.sample_rate, subtype="FLOAT")
            elif engine == "gemini":
                temp.write_bytes(gemini.synthesize(base, text))
            elif engine == "eleven_v4":
                audio = eleven(
                    "/v1/text-to-dialogue?output_format=mp3_44100_128",
                    dict(
                        model_id="eleven_v4",
                        language_code="id",
                        seed=int(key[:8], 16),
                        inputs=[dict(voice_id=voice, text=text)],
                    ),
                )
                sf.write(temp, process(audio, base), 44100, subtype="PCM_24")
            x, sr = sf.read(temp)
            if (
                x.ndim != 1
                or len(x) < sr * 0.25
                or not np.isfinite(x).all()
                or np.std(x) < 0.001
            ):
                raise ValueError("Narasi tidak valid. Coba suara lain.")
            temp.replace(dest)


def audio(spec, text):
    base = raw_spec(spec)
    path = CACHE / ("raw-" + signature(base, text) + ".wav")
    if (
        base == dict(spec, emotion=spec.get("emotion", "neutral"))
        and sf.info(path).samplerate == 44100
    ):
        x = sf.read(path, dtype="float32")[0]
    else:
        x = process(path.read_bytes(), spec)
    active = np.flatnonzero(abs(x) > 0.005)
    if not len(active):
        raise ValueError("Narasi bisu.")
    return x[max(0, active[0] - 1100) : active[-1] + 3600]


def preview(spec, text, index=0, scene=False):
    spec = speech(spec)
    if (
        not isinstance(text, str)
        or not text.isprintable()
        or not 3 <= len(text.strip()) <= 120
    ):
        raise ValueError("Masukkan 3–120 karakter untuk contoh suara.")
    if type(index) is not int or not 0 <= index < 6:
        raise ValueError("Nomor adegan tidak sesuai.")
    spec["emotion"] = direction.choose(text.strip(), index, spec.get("emotion", "auto"))
    key = signature(spec, text)
    if scene:
        key = hashlib.sha256(("scene-" + key).encode()).hexdigest()
    path = CACHE / ("sample-" + key + ".wav")
    if not path.is_file():
        if not PREVIEW_LOCK.acquire(blocking=False):
            raise ValueError("Contoh sebelumnya masih diproses.")
        try:
            base = raw_spec(spec)
            bundled = (
                ROOT / "motionos/web/auditions" / (signature(base, text) + ".flac")
            )
            if (
                text == SAMPLE
                and spec["engine"] in ("supertonic", "cosy")
                and bundled.is_file()
            ):
                x = process(bundled.read_bytes(), spec)
            else:
                render_missing(spec, [text])
                x = audio(spec, text)
            if scene:
                from .episode_audio import fit

                x = fit(x, 44100)
            with tempfile.NamedTemporaryFile(
                dir=CACHE, delete=False, suffix=".wav"
            ) as tmp:
                sf.write(tmp.name, x * 0.88 / abs(x).max(), 44100, subtype="PCM_16")
            Path(tmp.name).replace(path)
        finally:
            PREVIEW_LOCK.release()
    return path
