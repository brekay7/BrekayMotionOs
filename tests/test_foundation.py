from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from unittest.mock import patch
import wave

import numpy as np
import yaml
from jsonschema import Draft202012Validator

from motionos.media import contact_offsets
from motionos.plan import production_plan
from motionos.__main__ import allocate, main
from motionos.project import ROOT, load, read, render_job, skills, timeline, validate
from motionos.render import draw_frames
from motionos.sound import score, RATE, SPF


class FoundationTests(unittest.TestCase):
    def setUp(self):
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.tmp = Path(self.folder.name)
        self.brief, self.board, self.config, self.scenes, self.catalog = load(
            ROOT / "examples/pilot"
        )
        self.style = self.catalog[self.brief["style"]]
        self.job = render_job(self.brief, self.scenes, self.style)

    def test_schemas(self):
        for schema in (ROOT / "schemas").glob("*.json"):
            Draft202012Validator.check_schema(json.loads(schema.read_text()))

    def test_reference_matches_prd(self):
        doc = (ROOT / "docs/PRD.md").read_text()
        self.assertEqual(
            self.brief, yaml.safe_load(doc.split("```yaml")[1].split("```")[0])
        )
        self.assertEqual(len(self.scenes), 6)
        self.assertEqual(
            sum(s["end_frame"] - s["start_frame"] for s in self.scenes.values()), 1800
        )
        self.assertEqual(self.job["end_frame"] - self.job["start_frame"], 240)

    def test_bad_inputs(self):
        errors = {
            "topic": " ",
            "width": 1920,
            "style": "unknown",
            "project": "../evil",
            "platforms": ["tiktok", "tiktok"],
            "fps": 24,
            "unknown": "x",
        }
        for field, value in errors.items():
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate("brief", {**self.brief, field: value})
        with self.assertRaisesRegex(ValueError, "goal"):
            validate("brief", {k: v for k, v in self.brief.items() if k != "goal"})

    def test_bad_input_aborts_before_render(self):
        (self.tmp / "brief.yaml").write_text(
            yaml.safe_dump({**self.brief, "topic": ""})
        )
        with (
            patch("sys.argv", ["motionos", "preview", str(self.tmp)]),
            patch("motionos.__main__.draw_frames") as draw,
        ):
            with self.assertRaisesRegex(ValueError, "topic"):
                main()
            draw.assert_not_called()

    def test_duplicate_yaml_keys(self):
        file = self.tmp / "brief.yaml"
        file.write_text("topic: a\ntopic: b")
        with self.assertRaisesRegex(ValueError, "ganda"):
            read(file, "brief")

    def test_project_policy(self):
        for key, value in (
            ("allow_external", True),
            ("budget", -1),
            ("providers", ["remote"]),
            ("output", "../a"),
        ):
            with self.subTest(field=key), self.assertRaises(ValueError):
                validate("config", {**self.config, key: value})

    def test_gaps_overlaps_and_duplicate_ids(self):
        for key, value in (
            ("start_frame", 479),
            ("start_frame", 481),
            ("end_frame", 480),
            ("id", "hook"),
        ):
            scene = self.scenes["flip"]
            before = scene[key]
            scene[key] = value
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                timeline(self.brief, self.board)
            scene[key] = before

    def test_unsupported_timing(self):
        self.scenes["closing"]["end_frame"] = 1799
        with self.assertRaises(ValueError):
            timeline(self.brief, self.board)
        self.style["settings"]["turns"][1] = 510
        with self.assertRaises(ValueError):
            render_job(self.brief, self.scenes, self.style)

    def test_incomplete_skill(self):
        folder = self.tmp / "broken"
        folder.mkdir()
        (folder / "skill.json").write_text(
            '{"role":"director","id":"broken","version":"0.1.0"}'
        )
        (folder / "SKILL.md").write_text(" ")
        with self.assertRaises(ValueError):
            skills(self.tmp)

    def test_version_preserved(self):
        v1 = allocate(self.tmp)
        marker = v1 / "keep.txt"
        marker.write_text("approved")
        self.assertEqual(allocate(self.tmp).name, "v002")
        self.assertEqual(marker.read_text(), "approved")

    def test_reuse_only_valid_frames(self):
        # Exercise the real cache without starting a browser or changing real outputs.
        job = {**self.job, "end_frame": 483}
        with (
            patch("subprocess.check_output", return_value="chromium"),
            patch("motionos.render.camera") as camera,
        ):
            draw = camera.return_value.__enter__.return_value
            draw.side_effect = lambda f: b"\xff\xd8" + str(f).encode() + b"\xff\xd9"
            folder, reused = draw_frames(job, self.tmp)
            self.assertEqual(reused, 0)
            draw.reset_mock()
            self.assertEqual(draw_frames(job, self.tmp)[1], 3)
            draw.assert_not_called()
            (folder / "0481.jpg").write_bytes(b"broken")
            self.assertEqual(draw_frames(job, self.tmp)[1], 2)
            self.assertEqual(draw.call_args_list[0].args, (481,))
            self.assertEqual(draw_frames({**job, "width": 540}, self.tmp)[1], 0)

    def test_audio_grid(self):
        score(self.job, self.tmp)
        for name in ("soundtrack", "effects", "music"):
            with wave.open(str(self.tmp / (name + ".wav"))) as wav:
                self.assertEqual(
                    (wav.getframerate(), wav.getnframes(), wav.getnchannels()),
                    (RATE, 4 * RATE, 2),
                )
                audio = (
                    np.frombuffer(wav.readframes(4 * RATE), dtype="<i2").reshape(-1, 2)
                    / 32768
                )
                self.assertLess(np.max(abs(audio)), 1)
                if name == "effects":
                    for f in self.job["settings"]["impacts"]:
                        idx = (f - 480) * SPF
                        self.assertGreater(np.max(abs(audio[idx : idx + SPF])), 0.3)

    def test_measure_late_mix(self):
        audio = np.random.default_rng(1).normal(size=(192000, 2))
        offsets = contact_offsets(audio, np.roll(audio, SPF + 5, axis=0), self.job)
        self.assertEqual([m["offset_samples"] for m in offsets], [805] * 3)

    def test_readable_production_plan(self):
        doc = production_plan(self.brief, self.scenes, self.catalog)
        for scene in self.scenes.values():
            self.assertIn(scene["speech"], doc)
        for key in self.catalog:
            self.assertIn(key, doc)

    def test_duplicate_json_object(self):
        file = self.tmp / "storyboard.json"
        file.write_text('{"project":"x","project":"y"}')
        with self.assertRaisesRegex(ValueError, "ganda"):
            read(file, "storyboard")
