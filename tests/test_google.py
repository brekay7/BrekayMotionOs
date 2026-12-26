"""The Google AI Studio integration should never need live credits in CI."""

import base64
from io import BytesIO
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import numpy as np
import soundfile as sf
from motionos import gemini, voices, characters, studio


def audio_reply():
    stream = BytesIO()
    sf.write(
        stream,
        0.22 * np.sin(np.arange(24000) * 0.09),
        24000,
        format="WAV",
        subtype="PCM_16",
    )
    block = {"type": "audio", "data": base64.b64encode(stream.getvalue()).decode()}
    return BytesIO(
        json.dumps({"steps": [{"type": "model_output", "content": [block]}]}).encode()
    )


class GoogleVoiceTest(unittest.TestCase):
    def setUp(self):
        self.spec = dict(voices.default("Kore"), engine="gemini", emotion="happy")
        self.key = "fake-local-api-key"

    def test_connection_without_synthesis(self):
        with patch.object(
            gemini,
            "urlopen",
            return_value=BytesIO(
                json.dumps({"name": "models/" + gemini.MODEL}).encode()
            ),
        ) as send:
            gemini.check(self.key)
        req = send.call_args.args[0]
        self.assertEqual(req.get_method(), "GET")
        self.assertNotIn(self.key, req.full_url)
        self.assertEqual(req.get_header("X-goog-api-key"), self.key)
        self.assertEqual(len(gemini.VOICES), 30)
        with self.assertRaises(ValueError):
            voices.speech(dict(self.spec, voice="arbitrary"))

    def test_emotion_and_reuse(self):
        text = "Mengapa langit terlihat biru?"
        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(voices, "CACHE", Path(folder)),
            patch.dict(os.environ, GEMINI_API_KEY=self.key),
            patch.object(
                gemini, "urlopen", side_effect=[audio_reply(), audio_reply()]
            ) as send,
        ):
            for spec in [
                self.spec,
                dict(self.spec, rate=110),
                dict(self.spec, emotion="sad"),
            ]:
                path = voices.preview(spec, text)
                self.assertEqual(sf.info(path).samplerate, 44100)
            self.assertEqual(send.call_count, 2)
            req = send.call_args.args[0]
            data = json.loads(req.data)
            self.assertEqual(req.full_url, gemini.BASE + "interactions")
            self.assertFalse(data["store"])
            block = data["input"][0]["content"][0]
            self.assertEqual(block["text"], text)
            self.assertIn("sorrowful", block["annotations"][0]["style"])
            self.assertEqual(
                data["generation_config"]["speech_config"][0]["voice"], "Kore"
            )
            self.assertNotIn(self.key, req.data.decode())
            args = studio.validate_request(
                {
                    "topic": "Langit malam",
                    "character": dict(characters.STARTERS[0], speech=spec),
                }
            )
            self.assertNotIn(self.key, json.dumps(args))

    def test_bad_key_and_invalid_audio_are_safe(self):
        with patch.object(
            gemini, "urlopen", side_effect=HTTPError("", 403, self.key, None, None)
        ):
            with self.assertRaises(ValueError) as error:
                gemini.check(self.key)
            self.assertNotIn(self.key, str(error.exception))
        with patch.object(gemini, "request", return_value={"steps": []}):
            with self.assertRaisesRegex(ValueError, "audio WAV"):
                gemini.synthesize(self.spec, "Tes.")
