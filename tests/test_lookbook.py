"""Shared visual catalog and local renderer. No model or network required."""

import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from motionos import characters, direction, effects, lookbook, voices
from motionos.create import documents, storyboard
from motionos.motion import frame
from motionos.project import ROOT, validate
from motionos.story import STYLES


class LookbookTest(unittest.TestCase):
    def setUp(self):
        story = json.loads((ROOT / "examples/langit/story.json").read_text())
        self.story = direction.direct(story, "auto")

    def test_styles_registered_for_scene_overrides_and_effects(self):
        for style in lookbook.LOOKS:
            with self.subTest(style=style):
                self.assertIn(style, STYLES)
                self.assertIn(style, effects.LOOKS)
                self.story["scenes"][0]["style"] = style
                validate("episode", self.story)
                board = storyboard(self.story, "cosmic")
                self.assertEqual(board["scenes"][0]["style"], style)

    def test_stickman_scene_does_not_change_adjacent_nonstickman_looks(self):
        self.story["scenes"][0]["speech"] = "Nara menendang bola ke sawah."

        def capture(style):
            return bytes(frame(self.story, style, 0, 106, []).encodeToData())

        original = capture("bm-cinema")
        styles = [key for key in lookbook.LOOKS if key.startswith("stick-")]
        self.assertEqual(len({capture(key) for key in styles}), 4)
        self.assertEqual(capture("bm-cinema"), original)

    def test_mixed_project_has_directions_and_preview(self):
        self.story["scenes"][0]["style"] = "bm-cinema"
        self.story["scenes"][1]["style"] = "hf-science"
        profile = characters.STARTERS[0]
        with TemporaryDirectory() as tmp:
            out = Path(tmp)
            board = storyboard(self.story, "rm-code")
            documents(out, self.story, board, "M4", "import", profile, voices.default("M4"))
            guide = (out / "art-direction.md").read_text()
            for collection in ["Bang Motion", "HyperFrames", "Remotion"]:
                self.assertIn(collection, guide)
            self.assertGreater((out / "thumbnail.png").stat().st_size, 1000)

    def test_scene_context_and_seek_work_with_illustration_and_clay(self):
        def still(profile):
            image = frame(self.story, "bm-cinema", 0, 146, [], character=profile)
            return bytes(image.encodeToData())

        self.story["scenes"][0]["speech"] = "Dua teman berbincang di desa."
        for profile in [characters.STARTERS[0], characters.STARTERS[2]]:
            with self.subTest(name=profile["name"]):
                together = still(profile)
                self.assertNotEqual(together, still(dict(profile, show="all")))
                self.assertEqual(together, still(profile))
        self.story["scenes"][0]["speech"] = "Cahaya menembus tetes air."
        self.assertEqual(still(characters.STARTERS[0]), still(None))
