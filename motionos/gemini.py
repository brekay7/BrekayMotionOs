"""Google AI Studio TTS. The key stays out of request URLs and project snapshots."""

from base64 import b64decode
from binascii import Error as Base64Error
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import io
import json
import os
import re
import wave

MODEL = "gemini-3.8-flash-tts"
BASE = "https://generativelanguage.googleapis.com/v1beta/"
VOICES = {
    "Kore": "Tegas",
    "Zephyr": "Cerah",
    "Puck": "Bersemangat",
    "Charon": "Informatif",
    "Fenrir": "Antusias",
    "Leda": "Muda",
    "Orus": "Tegas",
    "Aoede": "Ringan",
    "Callirrhoe": "Santai",
    "Autonoe": "Cerah",
    "Enceladus": "Berdesah",
    "Iapetus": "Jelas",
    "Umbriel": "Santai",
    "Algieba": "Halus",
    "Despina": "Halus",
    "Erinome": "Jelas",
    "Algenib": "Serak",
    "Rasalgethi": "Informatif",
    "Laomedeia": "Bersemangat",
    "Achernar": "Lembut",
    "Alnilam": "Tegas",
    "Schedar": "Stabil",
    "Gacrux": "Dewasa",
    "Pulcherrima": "Lugas",
    "Achird": "Ramah",
    "Zubenelgenubi": "Kasual",
    "Vindemiatrix": "Lembut",
    "Sadachbia": "Hidup",
    "Sadaltager": "Berwawasan",
    "Sulafat": "Hangat",
}
DELIVERY = {
    "neutral": "clear and conversational",
    "curious": "curious and inquisitive, lifting the last syllable naturally",
    "happy": "bright, warm and smiling",
    "excited": "enthusiastic, energetic with crisp articulation",
    "amazed": "with genuine wonder and a gentle surprised lift",
    "calm": "calm, reassuring and soft",
    "serious": "focused and serious with a firm falling cadence",
    "sad": "subdued, tender and slightly sorrowful",
}


def request(path, payload=None, key=None):
    key = key or os.getenv("GEMINI_API_KEY")
    if not key or not re.fullmatch(r"[!-~]{8,256}", key):
        raise ValueError("Periksa API key Google AI Studio.")
    req = Request(
        BASE + path,
        data=json.dumps(payload).encode() if payload else None,
        headers={"Content-Type": "application/json"},
    )
    req.add_unredirected_header("x-goog-api-key", key)
    try:
        with urlopen(req, timeout=70) as response:
            result = json.loads(response.read(8 * 1024**2))
            if not isinstance(result, dict):
                raise ValueError
            return result
    except HTTPError as exc:
        message = {
            400: "Periksa API key dan konfigurasi Gemini TTS.",
            401: "Google menolak API key.",
            403: "Periksa izin API key dan akses Gemini TTS.",
            404: "Model Gemini TTS tidak tersedia untuk akun ini.",
            429: "Batas kuota Google AI Studio tercapai.",
        }
        raise ValueError(
            message.get(exc.code, f"Gemini TTS gagal (HTTP {exc.code}).")
        ) from None
    except (OSError, ValueError):
        raise ValueError("Gagal membaca respons Google AI Studio.") from None


def check(key):
    if request("models/" + MODEL, key=key).get("name") != "models/" + MODEL:
        raise ValueError("Model Gemini TTS tidak tersedia.")


def synthesize(spec, text):
    style = (
        "Native Indonesian (Bahasa Indonesia), natural short-form narration, "
        + DELIVERY[spec["emotion"]]
        + "."
    )
    payload = {
        "model": MODEL,
        "store": False,
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": text,
                        "annotations": [{"type": "speech_metadata", "style": style}],
                    }
                ],
            }
        ],
        "response_format": {
            "type": "audio",
            "mime_type": "audio/wav",
            "sample_rate": 24000,
        },
        "generation_config": {"speech_config": [{"voice": spec["voice"]}]},
    }
    data = request("interactions", payload)
    try:
        block = next(
            part
            for step in reversed(data["steps"])
            if step["type"] == "model_output"
            for part in reversed(step["content"])
            if part["type"] == "audio"
        )
        result = b64decode(block["data"], validate=True)
        with wave.open(io.BytesIO(result), "rb") as wav:
            if (
                wav.getnchannels() != 1
                or wav.getsampwidth() != 2
                or wav.getframerate() != 24000
                or not 0 < wav.getnframes() <= 24000 * 45
            ):
                raise ValueError
        return result
    except (
        StopIteration,
        KeyError,
        TypeError,
        Base64Error,
        ValueError,
        EOFError,
        wave.Error,
    ):
        raise ValueError(
            "Gemini tidak menghasilkan audio WAV yang valid. Periksa teks dan suara."
        ) from None
