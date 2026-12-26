"""Character snapshots, cache separation and offline Eleven v4 contract."""

from io import BytesIO
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from motionos import studio, voices, characters


class StudioProfiles(unittest.TestCase):
    def test_snapshot_survives_edit_and_delete(self):
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.object(studio, "OUTPUT", Path(tmp)),
        ):
            jobs = studio.Jobs()
            row = characters.STARTERS[0]
            jobs.add(
                {
                    "topic": "Kenapa bentuk Bulan berubah?",
                    "character": row,
                    "mode": "draft",
                }
            )
            characters.change(
                jobs.root,
                dict(
                    action="save", id=row["id"], character=dict(row, name="Nama baru")
                ),
            )
            characters.change(jobs.root, dict(action="delete", id=row["id"]))
            request = studio.read(next(jobs.root.glob("*/request.json")))
            self.assertEqual(studio.validate_request(request)["character"], row)
            self.assertNotIn(row, characters.library(jobs.root))

    def test_unsafe_values(self):
        for field, value in (
            ("hairColor", '"><script>'),
            ("size", True),
            ("movement", "unknown"),
        ):
            with self.assertRaises(ValueError):
                characters.validate({**characters.BASE, "id": "new", field: value})
        with self.assertRaises(ValueError):
            voices.speech(dict(voices.default("../path"), engine="eleven_v4"))

    def test_voice_cache(self):
        spec = voices.default("F3")
        keys = {
            voices.signature(dict(spec, **change), "Pelangi.")
            for change in (
                {},
                {"engine": "cosy"},
                {"rate": 110},
                {"pitch": -1},
                {"voice": "M4"},
            )
        }
        self.assertEqual(len(keys), 5)

    def test_eleven_offline(self):
        spec = dict(voices.default("mockVoice12345678901"), engine="eleven_v4")
        mp3 = voices.ROOT / "motionos/web/assets/F1.mp3"
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.object(voices, "CACHE", Path(tmp)),
            patch.dict(os.environ, ELEVENLABS_API_KEY="mock-key"),
            patch.object(
                voices, "urlopen", return_value=BytesIO(mp3.read_bytes())
            ) as call,
        ):
            for rate in [100, 110]:
                sample = voices.preview(dict(spec, rate=rate), "Kalimat uji.")
                self.assertGreater(sample.stat().st_size, 1000)
            self.assertEqual(call.call_count, 1)
            request = call.call_args.args[0]
            self.assertTrue(
                request.full_url.startswith(
                    "https://api.elevenlabs.io/v1/text-to-dialogue?"
                )
            )
            data = json.loads(request.data)
            self.assertEqual(data["model_id"], "eleven_v4")
            self.assertEqual(data["language_code"], "id")
            self.assertEqual(
                data["inputs"], [dict(voice_id=spec["voice"], text="Kalimat uji.")]
            )
            self.assertNotIn(b"mock-key", request.data)
