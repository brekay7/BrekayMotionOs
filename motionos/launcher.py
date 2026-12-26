"""Start the loopback-only studio on demand from a desktop shortcut."""

from pathlib import Path
import json
import subprocess
import sys
import time
from urllib.request import build_opener, ProxyHandler
from urllib.error import URLError
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
LOCAL = "http://127.0.0.1:3000/"


def ready():
    try:
        opener = build_opener(ProxyHandler({}))
        with opener.open(LOCAL + "api/state", timeout=2) as res:
            result = json.load(res)
        return (
            isinstance(result, dict) and {"jobs", "projects", "engine"} <= result.keys()
        )
    except (URLError, ValueError, OSError):
        return False


def launch():
    if not ready():
        logs = ROOT / "outputs/.studio"
        logs.mkdir(parents=True, exist_ok=True)
        with (logs / "server.log").open("ab") as log:
            server = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "motionos.studio",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "3000",
                ],
                cwd=ROOT,
                stdin=subprocess.DEVNULL,
                stdout=log,
                stderr=log,
                start_new_session=True,
            )
        for _ in range(120):
            if ready():
                break
            if server.poll() is not None:
                raise RuntimeError(
                    "Studio belum berjalan. Periksa outputs/.studio/server.log."
                )
            time.sleep(0.25)
        else:
            raise RuntimeError("Studio belum siap.")
    return webbrowser.open_new_tab(LOCAL)


if __name__ == "__main__":
    launch()
