"""The private connection is limited to the studio's explicit routes."""

import unittest
from cloudflare.renderer import local_request


class RenderLink(unittest.TestCase):
    def test_allow_list(self):
        for path in [
            "/api/state",
            "/avatar.svg?c=%7B%7D&emotion=happy",
            "/assets/threejs.mp4",
            "/media/episode-pilot~v001/final-video.mp4?download",
        ]:
            with self.subTest(path=path):
                job = dict(
                    method="GET",
                    path=path,
                    range="bytes=3-12",
                    headers={"Cookie": "do-not-forward"},
                )
                self.assertEqual(
                    local_request(job), ("GET", path, None, {"Range": "bytes=3-12"})
                )

    def test_blocks_unrelated_requests(self):
        for path in [
            "/.env.renderer",
            "/api/google",
            "/assets/../.env",
            "//example.org/",
            "/media/episode-a~v001/manifest.json",
            "http://localhost:3000/api/state",
        ]:
            with self.assertRaises(ValueError):
                local_request(dict(method="GET", path=path))
        with self.assertRaises(ValueError):
            local_request(dict(method="POST", path="/api/jobs", body="x" * 32769))

    def test_studio_post(self):
        _, _, body, headers = local_request(
            dict(method="POST", path="/api/jobs", body="{}")
        )
        self.assertEqual(body, b"{}")
        self.assertEqual(
            headers, {"X-Brekay": "studio", "Content-Type": "application/json"}
        )
