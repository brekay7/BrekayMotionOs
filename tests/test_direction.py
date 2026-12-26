"""Regression checks for direction, mixed scenes and local previews."""

from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from unittest.mock import patch

import numpy as np
import soundfile as sf

from motionos import characters, clay, direction, effects, voices
from motionos.create import storyboard
from motionos.motion import frame
from motionos.stage import ROOT
from motionos.story import STYLES, validate_episode
from motionos.styles import STAGES, plate


class DirectionTests(unittest.TestCase):
    def setUp(self):
        self.story = json.loads((ROOT / "examples/langit/story.json").read_text())

    def test_auto_and_manual_direction(self):
        self.assertEqual(direction.choose("Kenapa begitu?", 3), "curious")
        self.assertEqual(direction.choose("Waspada banjir!", 1), "serious")
        self.assertEqual(direction.choose("Dia merasa sedih.", 5), "sad")
        self.story["scenes"][0]["emotion"] = "excited"
        story = direction.direct(self.story, "calm")
        self.assertEqual(
            [s["emotion"] for s in story["scenes"]], ["excited"] + ["calm"] * 5
        )
        self.assertNotIn("emotion", self.story["scenes"][1])
        validate_episode(story)

    def test_invalid_direction(self):
        for field in ("emotion", "style"):
            bad = {
                **self.story,
                "scenes": [dict(s, **{field: "../bad"}) for s in self.story["scenes"]],
            }
            with self.assertRaises(ValueError):
                validate_episode(bad)
        with self.assertRaises(ValueError):
            voices.speech(dict(voices.default("F3"), emotion=["serious"]))

    def test_emotion_never_changes_raw_cache_key(self):
        spec = dict(voices.default("F2"), engine="cosy")
        text = "Suara uji coba."
        with (
            TemporaryDirectory() as folder,
            patch.object(voices, "CACHE", Path(folder)),
            patch.object(voices, "require"),
            patch.object(voices, "cosy_batch") as synth,
        ):
            raw = Path(folder) / ("raw-" + voices.signature(spec, text) + ".wav")
            sf.write(
                raw, 0.5 * np.sin(2 * np.pi * 220 * np.arange(44100) / 44100), 44100
            )
            paths = []
            for tone in ["sad", "excited", "neutral"]:
                v = dict(spec, emotion=tone)
                self.assertEqual(
                    voices.signature(voices.raw_spec(v), text),
                    voices.signature(spec, text),
                )
                paths.append(voices.preview(v, text))
            self.assertEqual(len(set(paths)), 3)
            self.assertGreater(sf.info(paths[0]).duration, sf.info(paths[1]).duration)
            self.assertTrue(all(p.is_file() for p in paths))
            synth.assert_not_called()

    def test_both_framings_and_legacy(self):
        old = dict(characters.STARTERS[1])
        old.pop("framing")
        self.assertEqual(characters.validate(old)["framing"], "bust")
        for framing, height in [("full", 840), ("bust", 480)]:
            actor = dict(old, framing=framing)
            for portrait in (
                lambda tone: characters.portrait(
                    characters.avatar(actor, emotion=tone)
                ),
                lambda tone: clay.model(actor, emotion=tone),
            ):
                a, b = portrait("sad"), portrait("amazed")
                self.assertEqual((a.width(), a.height()), (480, height))
                self.assertNotEqual(a.tobytes(), b.tobytes())
                alpha = a.toarray()[:, :, 3]
                self.assertFalse(alpha[-1].any())
                self.assertTrue(alpha[-70:].any())

    def test_scenes_choose_their_own_style(self):
        self.story["scenes"][1]["style"] = "blender"
        story = direction.direct(validate_episode(self.story))
        board = storyboard(story, "threejs")
        self.assertEqual(
            [s["style"] for s in board["scenes"]],
            ["threejs", "blender"] + ["threejs"] * 4,
        )
        self.assertEqual(set(STYLES), set(effects.LOOKS))
        self.assertEqual(effects.describe(board["scenes"][1])["sfx"], "wood")
        for key in STAGES:
            image = frame(
                story, key, 1, 71, [], character=characters.STARTERS[0], mouth=2
            )
            self.assertEqual((image.width(), image.height()), (1080, 1920))
        for key in ("blender", "threejs"):
            self.assertEqual(
                len(list((ROOT / "motionos/loops" / key).glob("*.webp"))), 72
            )
            img = plate(key, 0).toarray()
            self.assertTrue(img[:, :, 3].any())
            self.assertFalse(np.array_equal(img, plate(key, 35).toarray()))

    def test_foley_contacts_are_in_sync(self):
        board = storyboard(direction.direct(self.story), "threejs")
        for i, s in enumerate(board["scenes"]):
            s["style"] = list(STAGES)[i % len(STAGES)]
        fx, hits = effects.foley(board["scenes"], 48000, 800, 1440000)
        self.assertEqual(fx.shape, (1440000, 2))
        self.assertTrue(np.isfinite(fx).all())
        self.assertLess(np.max(np.abs(fx)), 1)
        self.assertNotEqual(fx[:, 0].tobytes(), fx[:, 1].tobytes())
        self.assertEqual(
            hits,
            [
                300 * i + f
                for i, s in enumerate(board["scenes"])
                for f in effects.describe(s)["hits"]
            ],
        )
        for h in hits:
            self.assertGreater(np.std(fx[h * 800 : h * 800 + 800]), 0.001)
