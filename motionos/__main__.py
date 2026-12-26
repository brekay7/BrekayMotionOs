"""Command line entry point for Brekay MotionOS."""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

import yaml
from playwright.sync_api import Error as PlaywrightError

from .media import check, encode
from .plan import production_plan
from .project import ROOT, load, preflight, render_job, skills
from .render import draw_frames
from .sound import score
from .story import STYLES


def save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    tmp.replace(path)


def allocate(folder):
    folder.mkdir(exist_ok=True, parents=True)
    for i in range(1, 10000):
        version = folder / f"v{i:03d}"
        try:
            version.mkdir()
            return version
        except FileExistsError:
            continue
    raise ValueError("Tidak ada slot versi yang tersedia")


def preview(directory, brief, config, scenes, catalog, job):
    preflight()
    base = ROOT / config["output"]
    if (
        base.resolve().parent != ROOT
        or base.is_symlink()
        or base.name
        in {
            "skills",
            "schemas",
            "animation",
            "docs",
            "examples",
            "tests",
            "motionos",
            "node_modules",
        }
    ):
        raise ValueError("Pilih direktori output proyek tersendiri")
    project = base / brief["project"]
    if any(d.is_symlink() for d in [project, base / ".cache", project / "flip"]):
        raise ValueError("Direktori keluaran tidak boleh berupa symlink")
    out = allocate(project / "flip")
    print(f"Lokasi hasil {out}", flush=True)
    manifest = {
        "project": brief["project"],
        "version": out.name,
        "scope": "flip_preview",
        "created": datetime.now(timezone.utc).isoformat(),
        "status": "running",
        "inputs": job,
        "provider": "local",
        "publish": False,
        "skills": {k: s["version"] for k, s in catalog.items()},
        "cost": {
            "currency": config["currency"],
            "provider_charge": 0,
            "budget": config["budget"],
            "infrastructure": None,
        },
        "seconds": {},
    }
    status = out / "manifest.json"
    save(status, manifest)
    try:
        (out / "production-plan.md").write_text(
            production_plan(brief, scenes, catalog), encoding="utf-8"
        )
        for name in ("brief.yaml", "config.yaml", "storyboard.json"):
            shutil.copyfile(directory / name, out / name)
        shutil.copytree(ROOT / "animation", out / "animation")
        shutil.copytree(ROOT / "skills", out / "skills")
        for stage in ["render", "audio", "encode", "check"]:
            manifest["stage"] = stage
            save(status, manifest)
            t = time.perf_counter()
            if stage == "render":
                frames, reused = draw_frames(job, base / ".cache")
                manifest["reused_frames"] = reused
                manifest["cache_key"] = frames.name
                if (frames / "metrics.json").exists():
                    manifest["last_draw"] = json.loads(
                        (frames / "metrics.json").read_text()
                    )
            elif stage == "audio":
                score(job, out)
            elif stage == "encode":
                encode(frames, out, job)
            else:
                report = check(out / "preview.mp4", job, write_sheet=True)
                save(out / "quality-report.json", report)
                if not report["technical_pass"]:
                    raise ValueError("Periksa hasil teknis pada quality-report.json")
            manifest["seconds"][stage] = round(time.perf_counter() - t, 3)
        manifest["status"] = "preview_rendered"
        manifest["outputs"] = sorted(
            file.name for file in out.iterdir() if file.name != "manifest.json"
        )
    except (Exception, KeyboardInterrupt) as error:
        manifest.update(status="failed", reason=str(error) or "interrupted")
        raise
    finally:
        save(status, manifest)
    print(f"Pratinjau selesai · {out / 'preview.mp4'}")


def options(commands):
    p = commands.add_parser(
        "create", help="Buat episode edukasi 30 detik dari topik atau naskah"
    )
    p.add_argument("topic", nargs="?", help="Pertanyaan atau topik Indonesia")
    p.add_argument(
        "--notes", type=Path, help="Berkas berisi maksimum enam baris bahan fakta"
    )
    p.add_argument(
        "--from-story", type=Path, help="Pakai kembali story.json yang telah ditinjau"
    )
    p.add_argument(
        "--draft-only", action="store_true", help="Hanya naskah dan storyboard"
    )
    p.add_argument(
        "--style",
        default="auto",
        choices=["auto", *STYLES],
    )
    from .voices import LOCAL

    p.add_argument("--voice", default=None, choices=LOCAL)
    p.add_argument(
        "--profile", type=Path, help="Salinan karakter dan suara dari studio"
    )
    p.add_argument("--seed", type=int, default=27)


def main():
    parser = argparse.ArgumentParser(
        prog="python -m motionos", description="Brekay MotionOS"
    )
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("skills", help="Daftar skill lokal")
    commands.add_parser("doctor", help="Periksa dependensi render lokal")
    for name in ["validate", "plan", "preview"]:
        command = commands.add_parser(name)
        command.add_argument(
            "directory", type=Path, nargs="?", default=ROOT / "examples/pilot"
        )
    verify = commands.add_parser("check", help="Uji ulang MP4 pratinjau")
    verify.add_argument("video", type=Path)
    options(commands)
    args = parser.parse_args()
    if args.command == "create":
        from .create import create

        return create(args)
    if args.command == "doctor":
        preflight()
        print("Dependensi lokal tersedia.")
    elif args.command == "skills":
        for entry in skills().values():
            print(entry["id"], entry["role"], entry["version"])
    elif args.command == "check":
        data = json.loads(args.video.with_name("manifest.json").read_text())
        result = check(args.video, data["inputs"])
        print(json.dumps(result, indent=2))
        if not result["technical_pass"]:
            return 1
    else:
        brief, _, config, scenes, catalog = load(args.directory)
        if args.command == "plan":
            print(production_plan(brief, scenes, catalog))
            return 0
        print(
            f"{brief['project']} valid · {len(scenes)} adegan · {brief['duration_seconds'] * brief['fps']} frame"
        )
        if args.command == "preview":
            job = render_job(brief, scenes, catalog[brief["style"]])
            preview(args.directory, brief, config, scenes, catalog, job)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (
        ValueError,
        OSError,
        yaml.YAMLError,
        RuntimeError,
        subprocess.SubprocessError,
        KeyError,
        PlaywrightError,
    ) as err:
        print(f"Gagal — {err}", file=sys.stderr)
        sys.exit(1)
