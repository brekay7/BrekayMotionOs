"""Run with unittest. No installed weights or real encoding are required."""

import json
from contextlib import closing
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch
from motionos import studio
from motionos.story import plan, source_for

MOON = "Kenapa bentuk Bulan berubah?"


class StudioTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.output = Path(tmp.name)
        self.patch = patch.object(studio, "OUTPUT", self.output)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.jobs = studio.Jobs()

    def server(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), studio.Handler)
        server.jobs = self.jobs
        self.addCleanup(server.server_close)
        Thread(
            target=server.serve_forever, kwargs={"poll_interval": 0.025}, daemon=True
        ).start()
        self.addCleanup(server.shutdown)

        def query(path, method="GET", data=None, headers=None):
            with closing(HTTPConnection(*server.server_address, timeout=5)) as c:
                c.request(
                    method,
                    path,
                    body=json.dumps(data) if data else None,
                    headers=headers or {},
                )
                response = c.getresponse()
                return response.status, response.headers, response.read()

        return query

    def example(self):
        path = self.output / "episode-moon" / "film" / "v012"
        path.mkdir(parents=True)
        (path / "thumbnail.png").write_bytes(b"png")
        (path / "final-video.mp4").write_bytes(b"0123456789")
        studio.save(path / "story.json", plan(source_for(MOON)))
        studio.save(
            path / "manifest.json",
            dict(
                status="technical_pass",
                created="2026-01-01",
                topic=MOON,
                voice="M4",
                style="cosmic",
            ),
        )
        return path

    def test_wrong_inputs(self):
        for arg in (
            {"topic": "  "},
            {"topic": MOON, "voice": "abc"},
            {"topic": "Contoh", "style": "orbital"},
            {"source": "../stories"},
            {"topic": "Contoh", "notes": "Satu\n" * 7},
            {"topic": "Contoh", "mode": "publish"},
            {"topic": MOON, "scenes": []},
        ):
            with self.assertRaises(ValueError):
                self.jobs.add(arg)
        self.assertEqual(self.jobs.snapshot(), [])

    def test_jobs_survive_restart(self):
        a = self.jobs.add(dict(topic="Awan gelap"))
        b = self.jobs.add(dict(topic=MOON, mode="draft"))
        self.jobs.update(self.jobs.jobs[a["id"]], status="running")
        restored = studio.Jobs()
        self.assertEqual(
            [j["status"] for j in restored.snapshot()], ["queued", "failed"]
        )
        self.assertEqual(restored.action(b["id"], "cancel")["status"], "cancelled")
        again = restored.action(b["id"], "retry")
        self.assertEqual(again["mode"], "draft")
        self.assertNotEqual(again["id"], b["id"])

    def test_http_validation_and_cancel(self):
        req = self.server()
        path = "/api/jobs"
        data = {"topic": MOON, "voice": "M4"}
        headers = {"X-Brekay": "studio", "Content-Type": "application/json"}
        self.assertEqual(req(path, "POST", data)[0], 403)
        self.assertEqual(
            req(path, "POST", data, {**headers, "Sec-Fetch-Site": "cross-site"})[0], 403
        )
        self.assertEqual(
            req(path, "POST", {"topic": MOON, "publish": True}, headers)[0], 400
        )
        code, _, body = req(path, "POST", data, headers)
        self.assertEqual(code, 202)
        url = path + "/" + json.loads(body)["id"] + "/cancel"
        self.assertEqual(req(url, "POST", data, headers)[0], 202)
        self.assertEqual(
            json.loads(req("/api/state")[2])["jobs"][0]["status"], "cancelled"
        )

    def test_media_access(self):
        req = self.server()
        item = self.example()
        ref = studio.reference(item)
        url = "/media/" + ref + "/final-video.mp4"
        code, h, body = req(url, headers={"Range": "bytes=2-5"})
        self.assertEqual(
            (code, h["Content-Range"], body), (206, "bytes 2-5/10", b"2345")
        )
        self.assertEqual(req(url, headers={"Range": "bytes=-2"})[2], b"89")
        self.assertEqual(req(url, headers={"Range": "bytes=22-"})[0], 416)
        self.assertEqual(req(url, "HEAD")[2], b"")
        self.assertIn("attachment", req(url + "?download")[1]["Content-Disposition"])
        for p in [
            "/media/" + ref + "/manifest.json",
            "/assets/../studio.py",
            "/../.models/writer.gguf",
            "/assets/../../README.md",
        ]:
            self.assertEqual(req(p)[0], 404)
        self.assertEqual(studio.projects()[0]["ref"], ref)
        studio.save(item / "manifest.json", {"status": "failed"})
        self.assertEqual(studio.projects(), [])
        self.assertEqual(req(url)[0], 404)

    def test_revision_is_a_copy(self):
        original = self.example()
        story = studio.read(original / "story.json")
        story["scenes"][1]["speech"] = "Bulan memantulkan sinar Matahari."
        inputs = studio.validate_request(
            dict(
                source=studio.reference(original),
                scenes=story["scenes"],
                voice="M3",
                style="papercut",
            )
        )
        folder = self.jobs.root / "example"
        folder.mkdir()
        command = self.jobs.command(folder, inputs)
        self.assertIn("--from-story", command)
        self.assertNotEqual(
            (folder / "story.json").read_bytes(), (original / "story.json").read_bytes()
        )
        self.assertEqual(studio.read(folder / "story.json"), story)

    def test_topic_is_one_argument(self):
        text = "--style papercut"
        args = studio.validate_request(dict(topic=text))
        command = self.jobs.command(self.jobs.root, args)
        self.assertEqual(command[-2:], ["--", text])
        self.assertEqual(args["style"], "cosmic")

    def test_real_draft(self):
        # Use an isolated working directory for the real CLI, even when the
        # developer has already generated an episode with this title.
        import shutil

        root = self.output / "copy"
        shutil.copytree(studio.ROOT / "motionos", root / "motionos")
        for name in ["library", "node_modules", "schemas", "skills"]:
            (root / name).symlink_to(studio.ROOT / name)
        with (
            patch.object(studio, "ROOT", root),
            patch.object(studio, "OUTPUT", root / "outputs"),
        ):
            jobs = studio.Jobs()
            record = jobs.add(dict(topic=MOON, mode="draft", style="cosmic"))
            job = jobs.jobs[record["id"]]
            jobs.execute(job)
            self.assertEqual(studio.projects()[0]["ref"], job["ref"])
            self.assertEqual(
                studio.read(studio.location(job["ref"]) / "manifest.json")["status"],
                "draft",
            )
