import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import soundfile as sf

from motionos.film import script, subtitles, PILOT
from motionos.master import production_docs
from motionos.project import load, ROOT, read, timeline
from motionos.score import mix
from motionos.stage import draw, bounce


class PilotChecks(unittest.TestCase):
    def test_spoken_text_and_timing(self):
        cues = script()
        self.assertEqual(len(cues), 12)
        self.assertEqual(len(subtitles(cues).strip().split("\n\n")), 12)
        end = 0
        for c in cues:
            self.assertLessEqual(end, c["first"])
            self.assertLess(c["first"], c["after"])
            self.assertEqual(" ".join(c["lines"]), c["text"])
            end = c["after"]
        self.assertLessEqual(end, 1800)

    def test_oversize_speech_aborts(self):
        with (
            patch("motionos.film.PILOT", PILOT),
            patch("wave.Wave_read.getnframes", return_value=441000),
        ):
            with self.assertRaisesRegex(ValueError, "melebihi"):
                script()

    def test_documents_consistent(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            brief, board, *_ = load(ROOT / "examples/pilot")
            cues = script()
            production_docs(output, board, cues)
            delivered = read(output / "storyboard.json", "storyboard")
            self.assertEqual(len(timeline(brief, delivered)), 6)
            self.assertEqual(
                " ".join(s["speech"] for s in delivered["scenes"]),
                " ".join(c["text"] for c in cues),
            )

    def test_matching_trajectories(self):
        for n in range(0, 181):
            self.assertEqual(
                bounce(1230 + n, 1230, 60), bounce(1230 + 2 * n, 1230, 120)
            )

    def test_seeking(self):
        cues = script()
        image = draw(1510, cues, None)
        draw(70, cues, None)
        self.assertEqual(image.tobytes(), draw(1510, cues, None).tobytes())

    def test_stems_and_mix(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            hits = mix(output, script())
            self.assertTrue({570, 630, 690, 1590}.issubset(hits))
            summed = np.zeros((1440000, 2))
            for name in ("music", "effects", "voiceover"):
                stem, rate = sf.read(output / (name + ".wav"))
                self.assertEqual(rate, 48000)
                self.assertEqual(stem.shape, summed.shape)
                summed += stem
            total, _ = sf.read(output / "soundtrack.wav")
            self.assertLess(np.max(abs(total)), 0.84)
            self.assertLess(np.max(abs(summed - total)), 0.00011)
