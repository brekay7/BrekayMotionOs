import json
import shutil

from jsonschema import Draft202012Validator
import yaml

from .render import ROOT, FILES


class UniqueKeys(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        keys = [key.value for key, _ in node.value]
        if any(not isinstance(key, str) for key in keys) or len(set(keys)) != len(keys):
            raise ValueError(
                f"Kunci ganda atau tidak valid di baris {node.start_mark.line + 1}"
            )
        return super().construct_mapping(node, deep)


def validate(name, data):
    schema = json.loads((ROOT / "schemas" / f"{name}.json").read_text())
    issues = list(Draft202012Validator(schema).iter_errors(data))
    if issues:
        raise ValueError(
            "\n".join(f"{name}{e.json_path[1:]} — {e.message}" for e in issues)
        )


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Kunci JSON ganda")
    return result


def read(path, schema):
    text = path.read_text(encoding="utf-8")
    if path.suffix == ".json":
        data = json.loads(text, object_pairs_hook=unique_object)
    else:
        data = yaml.load(text, Loader=UniqueKeys)
    validate(schema, data)
    return data


def skills(root=ROOT / "skills"):
    catalog = {}
    for folder in sorted(root.iterdir()):
        if not folder.is_dir() or folder.name.startswith("."):
            continue
        entry = read(folder / "skill.json", "skill")
        if entry["id"] != folder.name or not (folder / "SKILL.md").read_text().strip():
            raise ValueError(f"Skill tidak lengkap atau id tidak cocok di {folder}")
        catalog[folder.name] = entry
    return catalog


def timeline(brief, board):
    if board["project"] != brief["project"]:
        raise ValueError("storyboard.project harus sama dengan brief.project")
    cursor = 0
    by_id = {}
    for scene in board["scenes"]:
        name = scene["id"]
        if name in by_id:
            raise ValueError(f"ID adegan ganda {name}")
        if scene["start_frame"] != cursor or scene["end_frame"] <= cursor:
            raise ValueError(
                f"Rentang {name} tidak valid, harus dimulai pada frame {cursor}"
            )
        by_id[name] = scene
        cursor = scene["end_frame"]
    if cursor != brief["duration_seconds"] * brief["fps"]:
        raise ValueError("Durasi storyboard dan brief berbeda")
    return by_id


def load(directory):
    brief = read(directory / "brief.yaml", "brief")
    board = read(directory / "storyboard.json", "storyboard")
    config = read(directory / "config.yaml", "config")
    scenes = timeline(brief, board)
    catalog = skills()
    for key, role in [
        (brief["style"], "visual"),
        ("production", "director"),
        ("quality-control", "reviewer"),
    ]:
        if key not in catalog or catalog[key]["role"] != role:
            raise ValueError(f"Skill {key} tidak ditemukan untuk peran {role}")
    return (
        brief,
        board,
        config,
        scenes,
        {
            name: catalog[name]
            for name in ("production", brief["style"], "quality-control")
        },
    )


def render_job(brief, scenes, style):
    scene = scenes.get(style["renderer"])
    if not scene or (scene["start_frame"], scene["end_frame"]) != (480, 720):
        raise ValueError("Pratinjau ini memerlukan adegan flip pada frame 480–719")
    settings = style["settings"]
    turns, impacts = settings["turns"], settings["impacts"]
    if (
        turns[0] < 488
        or turns[-1] != 630
        or impacts != [turns[2], 630, 690]
        or any(
            b - a < (20 if i < 2 else 15 if i == 2 else 12)
            for i, (a, b) in enumerate(zip(turns, turns[1:]))
        )
    ):
        raise ValueError("Penanda putaran atau kontak tidak cocok dengan gerak flip")
    return dict(
        width=brief["width"],
        height=brief["height"],
        start_frame=480,
        end_frame=720,
        settings=settings,
    )


def preflight():
    missing = [
        tool for tool in ("chromium", "ffmpeg", "ffprobe") if not shutil.which(tool)
    ]
    missing.extend(file for file in FILES.values() if not (ROOT / file).is_file())
    if missing:
        raise ValueError("Dependensi belum tersedia — " + ", ".join(missing))
    if shutil.disk_usage(ROOT).free < 512 * 1024**2:
        raise ValueError("Ruang bebas kurang dari 512 MiB")
