import json
import subprocess
import wave

import numpy as np
from PIL import Image

from .sound import RATE, SPF


def encode(frames, out, job):
    # Chromium JPEGs are full-range BT.601. Convert matrix as well as range.
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-n",
            "-framerate",
            "60",
            "-start_number",
            str(job["start_frame"]),
            "-i",
            str(frames / "%04d.jpg"),
            "-i",
            str(out / "soundtrack.wav"),
            "-vf",
            "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
            "-x264-params",
            "colorprim=bt709:transfer=bt709:colormatrix=bt709",
            "-c:v",
            "libx264",
            "-threads",
            "4",
            "-crf",
            "15",
            "-preset",
            "fast",
            "-colorspace",
            "bt709",
            "-color_trc",
            "bt709",
            "-color_primaries",
            "bt709",
            "-c:a",
            "aac",
            "-b:a",
            "224k",
            "-movflags",
            "+faststart",
            str(out / "preview.mp4"),
        ],
        check=True,
    )


def contact_offsets(reference, decoded, job):
    """Match the decoded mix against each 100 ms source window within two frames."""
    template = reference.mean(axis=1).astype(np.float64)
    actual = decoded.mean(axis=1).astype(np.float64)
    matches = []
    margin = 2 * SPF
    for f in job["settings"]["impacts"]:
        pos = (f - job["start_frame"]) * SPF
        left, right = pos - SPF, pos + 5 * SPF
        signal = template[left:right]
        window = actual[left - margin : right + margin]
        if len(window) != len(signal) + 2 * margin or not len(signal):
            return []
        corr = np.correlate(window, signal, mode="valid")
        # Normalize every candidate *before* selecting the maximum. A louder
        # syllable just outside the window can otherwise win over a perfect match.
        energy = np.cumsum(np.r_[0.0, window * window])
        power = energy[len(signal) :] - energy[: -len(signal)]
        denom = np.linalg.norm(signal) * np.sqrt(np.maximum(0, power))
        scores = np.divide(corr, denom, out=np.zeros_like(corr), where=denom > 0)
        idx = int(np.argmax(scores))
        matches.append(
            {
                "frame": f,
                "offset_samples": idx - margin,
                "correlation": round(float(scores[idx]), 4),
            }
        )
    return matches


def check(video, job, *, write_sheet=False):
    probe = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-show_entries",
                "packet=stream_index,pts_time",
                "-of",
                "json",
                str(video),
            ]
        )
    )
    if [s["codec_type"] for s in probe["streams"]] != ["video", "audio"]:
        raise ValueError(
            "Pratinjau memerlukan satu aliran gambar dan satu aliran suara"
        )
    v, a = probe["streams"]
    timestamps = sorted(
        float(p["pts_time"])
        for p in probe["packets"]
        if p["stream_index"] == v["index"]
    )
    start = job["start_frame"]
    count = job["end_frame"] - start
    png = video.with_name("frames.jpg")
    checks = {}

    def record(key, result, evidence):
        checks[key] = {"status": "pass" if result else "fail", "evidence": evidence}

    fmt = [
        v.get(k)
        for k in (
            "width",
            "height",
            "codec_name",
            "pix_fmt",
            "avg_frame_rate",
            "color_space",
            "color_transfer",
            "color_primaries",
        )
    ]
    record(
        "video_format",
        fmt
        == [
            job["width"],
            job["height"],
            "h264",
            "yuv420p",
            "60/1",
            "bt709",
            "bt709",
            "bt709",
        ],
        fmt,
    )
    drift = max((abs(t - i / 60) for i, t in enumerate(timestamps)), default=1)
    record(
        "frame_clock",
        len(timestamps) == count and drift < 0.00001,
        {
            "packets": len(timestamps),
            "max_error_seconds": drift,
            "duration_seconds": v["duration"],
        },
    )
    fmt = [a["codec_name"], a["sample_rate"], a["channels"]]
    wav = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-i",
            str(video),
            "-vn",
            "-f",
            "f32le",
            "-",
        ]
    )
    data = np.frombuffer(wav, dtype="<f4").reshape(-1, a["channels"])
    error = abs(len(data) / RATE - count / 60)
    peak = float(np.max(np.abs(data), initial=0))
    record(
        "audio",
        fmt == ["aac", "48000", 2] and error <= 0.05 and 0.02 < peak < 1,
        {"format": fmt, "decoded_seconds": len(data) / RATE, "peak": peak},
    )
    beats = []
    for f in job["settings"]["impacts"]:
        pos = (f - start) * SPF
        signal = data[pos - SPF : pos + SPF]
        beats.append(
            {
                "frame": f,
                "peak_in_window": round(float(np.max(np.abs(signal), initial=0)), 4),
            }
        )
    record("impact_audio", all(row["peak_in_window"] > 0.23 for row in beats), beats)

    with wave.open(str(video.with_name("soundtrack.wav"))) as wav_file:
        if (
            wav_file.getframerate(),
            wav_file.getnchannels(),
            wav_file.getsampwidth(),
        ) != (RATE, 2, 2):
            raise ValueError("Format sumber soundtrack tidak sesuai")
        raw = wav_file.readframes(wav_file.getnframes())
    ref = np.frombuffer(raw, dtype="<i2").reshape(-1, 2) / 32768
    matches = contact_offsets(ref, data, job)
    record(
        "audio_alignment",
        len(ref) == count * SPF
        and len(matches) == len(beats)
        and all(
            abs(m["offset_samples"]) <= SPF and m["correlation"] > 0.85 for m in matches
        ),
        matches,
    )

    # Decode the complete video. Inspect the five samples around each impact.
    indices = [
        start,
        *[f + i for f in job["settings"]["impacts"] for i in range(-2, 3)],
        start + count // 2,
        job["end_frame"] - 1,
    ]
    indices.sort()
    pixels = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-i",
            str(video),
            "-an",
            "-vf",
            "scale=180:320",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    images = np.frombuffer(pixels, dtype=np.uint8).reshape(-1, 320, 180, 3)
    duplicates = (
        np.flatnonzero(np.all(images[1:] == images[:-1], axis=(1, 2, 3))) + start + 1
    )
    record(
        "decoded_frames",
        len(images) == count and not len(duplicates),
        {"decoded": len(images), "identical_neighbors": duplicates.tolist()},
    )
    if len(images) != count:
        raise ValueError(f"Dekode menghasilkan {len(images)} frame, seharusnya {count}")
    sheet = Image.new("RGB", (6 * 180, 3 * 320))
    for i, f in enumerate(indices):
        sheet.paste(Image.fromarray(images[f - start]), (i % 6 * 180, i // 6 * 320))
    if write_sheet:
        sheet.save(png, quality=94)
    checks["editorial_review"] = {
        "status": "not_checked",
        "evidence": {
            "sheet": png.name,
            "frames": indices,
            "reason": "Tinjau gerak dan bunyi bersama produser.",
        },
    }
    return {
        "scope": "flip_preview",
        "checks": checks,
        "technical_pass": all(
            item["status"] == "pass"
            for k, item in checks.items()
            if k != "editorial_review"
        ),
    }
