import json
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
import numpy as np

from motionos.story import source_for, style_for, plan, validate_episode
from motionos.create import slug, storyboard
from motionos.episode_audio import fit, caption_rows
from motionos.motion import frame
from motionos.project import skills


class EpisodeTests(unittest.TestCase):
    def setUp(self):
        self.moon = source_for("Kenapa bentuk Bulan berubah?")
        self.scenes = [
            {
                "headline": "Contoh " + str(i),
                "speech": f"Ini penjelasan gambar nomor {i}.",
            }
            for i in range(6)
        ]
        self.story = plan(self.moon)
        self.story["scenes"] = self.scenes

    def test_topic_routing(self):
        self.assertEqual(style_for(self.moon, "auto"), "orbital")
        self.assertEqual(
            style_for(self.moon, "kinetic-typography"), "kinetic-typography"
        )
        sky = source_for("Kenapa langit berwarna biru?")
        self.assertEqual(style_for(sky, "auto"), "kinetic-typography")
        with self.assertRaises(ValueError):
            style_for(sky, "orbital")
        self.assertEqual(source_for("Cara membaca peta")["sources"], [])
        self.assertIn("story-writer", skills())

    def test_invalid_brief(self):
        for value in ["", "  ", "x" * 161, "..."]:
            with self.assertRaises(ValueError):
                source_for(value)
        self.assertRegex(slug("Awan ../!$(pwd)"), "^episode-[a-z0-9-]+$")
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "notes.txt"
            p.write_text("Fakta\n" * 7)
            with self.assertRaises(ValueError):
                source_for("Pelangi", p)

    def test_repeated_or_unsafe_text(self):
        for bad in ["", self.scenes[0]["speech"], "Kalimat\nbaru di sini.", "x" * 101]:
            self.scenes[2]["speech"] = bad
            with self.assertRaises(ValueError):
                validate_episode(self.story)

    @patch("motionos.story.subprocess.run")
    @patch("pathlib.Path.is_file", return_value=True)
    def test_model_transport(self, exists, run):
        self.story = plan(self.moon)
        self.scenes = self.story["scenes"]
        run.return_value.returncode = 0
        run.return_value.stdout = json.dumps({"scenes": self.scenes})
        actual = plan({k: v for k, v in self.moon.items() if k != "headlines"})
        self.assertEqual(actual, self.story)
        self.assertEqual(
            json.loads(run.call_args.kwargs["input"])["input"]["topic"],
            self.moon["topic"],
        )
        self.assertNotIn(self.moon["topic"], run.call_args.args[0])

    def test_timing(self):
        board = storyboard(self.story, "orbital")
        self.assertEqual(
            [
                f
                for s in board["scenes"]
                for f in range(s["start_frame"], s["end_frame"])
            ],
            list(range(1800)),
        )
        line = "Ketika Bulan mengelilingi Bumi, kita melihat bagian terang dari sudut yang berbeda."
        caps = caption_rows(line, 12, 259)
        self.assertEqual(" ".join(" ".join(row["lines"]) for row in caps), line)
        self.assertEqual((caps[0]["first"], caps[-1]["after"]), (12, 259))
        self.assertTrue(all(len(c["lines"]) <= 2 for c in caps))

    def test_bad_audio(self):
        for data in [np.zeros(44100), np.random.default_rng(1).normal(size=44100 * 7)]:
            with self.assertRaises(ValueError):
                fit(data, 44100)

    def test_motion_follows_script_and_style(self):
        a = frame(self.story, "orbital", 0, 120, []).tobytes()
        b = frame(self.story, "kinetic-typography", 0, 120, []).tobytes()
        self.assertNotEqual(a, b)
        self.assertEqual(a, frame(self.story, "orbital", 0, 120, []).tobytes())
        self.story["scenes"][0]["headline"] = "Cerita lain"
        self.assertNotEqual(
            b, frame(self.story, "kinetic-typography", 0, 120, []).tobytes()
        )

    def test_match_normalizes_before_deciding_offset(self):
        from motionos.media import contact_offsets

        # A much louder note 20 ms later must not move the estimated sync.
        data = np.zeros((26000, 2))
        data[12100] = 0.04
        data[12800] = 0.07
        data[16042] = 1
        job = {"settings": {"impacts": [15]}, "start_frame": 0}
        for delay in [0, 96, -500, 1050]:
            m = contact_offsets(data, np.roll(data, delay, axis=0), job)[0]
            self.assertEqual(m["offset_samples"], delay)
            self.assertEqual(m["correlation"], 1)

    def test_reuse_voice_and_scene(self):
        import soundfile as sf
        import hashlib
        from motionos.episode_audio import narrate
        from motionos.film import frames_key
        from motionos.create import preferences
        from motionos.__main__ import save

        with (
            tempfile.TemporaryDirectory() as d,
            patch("motionos.episode_audio.ROOT", Path(d)),
        ):
            base = Path(d)
            prior = base / "old"
            (prior / "voice").mkdir(parents=True)
            out = base / "new"
            out.mkdir()
            save(
                prior / "manifest.json",
                dict(topic=self.story["topic"], voice="M2", style="kinetic-typography"),
            )
            rows = []
            for n, sc in enumerate(self.scenes):
                key = hashlib.sha256(
                    json.dumps(
                        ["supertonic-3", "M2", sc["speech"], "v1"], ensure_ascii=False
                    ).encode()
                ).hexdigest()
                rows.append({"key": key})
                sf.write(
                    prior / "voice" / f"{n:02d}.wav",
                    0.12 * np.sin(np.arange(44100) * 0.07),
                    44100,
                )
            save(prior / "cues.json", rows)
            style, voice = preferences(prior, self.story, "auto", None)
            self.assertEqual((style, voice), ("kinetic-typography", "M2"))
            self.assertEqual(
                preferences(prior, self.story, "orbital", "M3"), ("orbital", "M3")
            )
            lines, caps = narrate(self.story, out, voice, prior)
            self.assertEqual(len(lines), 6)
            for path in (prior / "voice").glob("*.wav"):
                self.assertEqual(
                    path.read_bytes(), (out / "voice" / path.name).read_bytes()
                )

            def keys():
                return [
                    frames_key({**s, "style": style}, caps)
                    for s in storyboard(self.story, style)["scenes"]
                ]

            old = keys()
            self.story["scenes"][3]["headline"] = "Revisi judul"
            self.assertEqual(
                [i for i, (x, y) in enumerate(zip(old, keys())) if x != y], [3]
            )

    def test_review_and_index_escape_text(self):
        from motionos.viewer import viewer, library
        from motionos.__main__ import save
        from PIL import Image

        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            out = root / "episode-example-1/film/v001"
            out.mkdir(parents=True)
            title = "Teks </script><b> di halaman"
            self.story["topic"] = title
            save(out / "story.json", self.story)
            save(out / "storyboard.json", storyboard(self.story, "kinetic-typography"))
            Image.new("RGB", (864, 816)).save(out / "overview.jpg")
            viewer(out)
            self.assertNotIn(title, (out / "review.html").read_text())
            (out / "thumbnail.png").touch()
            save(
                out / "manifest.json",
                dict(
                    topic=title, voice="M3", style="kinetic-typography", status="draft"
                ),
            )
            library(root)
            index = (root / "index.html").read_text()
            self.assertIn("episode-example-1", index)
            self.assertNotIn(title, index)
            save(out / "manifest.json", dict(status="failed"))
            library(root)
            self.assertNotIn("episode-example-1", (root / "index.html").read_text())

    def test_model_unsubstantiated_number(self):
        from motionos.story import check_draft

        story = plan(self.moon)
        check_draft(story)
        story["scenes"][1]["headline"] = "Cahaya 230 kali"
        with self.assertRaisesRegex(ValueError, "angka"):
            check_draft(story)
        story["scenes"][1]["headline"] = "Cahaya"
        story["scenes"][0]["speech"] = "Ini kalimat pembuka."
        with self.assertRaisesRegex(ValueError, "pertanyaan"):
            check_draft(story)
