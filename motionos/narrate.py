"""Optional offline synthesis of the supplied Indonesian pilot cues."""

import argparse
import json
from pathlib import Path

import numpy as np
import soundfile as sf

PILOT = Path(__file__).resolve().parents[1] / "pilot"


def synthesize(model_dir, target, preset):
    from supertonic import TTS

    tts = TTS(
        model_dir=model_dir,
        model="supertonic-3",
        auto_download=False,
        intra_op_num_threads=3,
    )
    style = tts.get_voice_style(voice_name=preset)
    target.mkdir(parents=True, exist_ok=False)
    for i, line in enumerate(json.loads((PILOT / "dialogue.json").read_text())):
        text = line.get("say", line["text"])
        seed = line.get("seed", 121 + i)
        np.random.seed(seed)
        signal, _ = tts.synthesize(
            text,
            voice_style=style,
            lang="id",
            speed=line.get("speed", 1.055),
            total_steps=12,
        )
        data = signal.flatten()
        active = np.flatnonzero(abs(data) > 0.006)
        if not len(active):
            raise ValueError("Tidak ada sinyal narasi")
        data = data[max(active[0] - 1100, 0) : active[-1] + 2850]
        print(
            i,
            text,
            round(len(data) / tts.sample_rate, 3),
            round(line["until"] - line["at"], 2),
            flush=True,
        )
        sf.write(target / f"{i:02d}.wav", data, tts.sample_rate, subtype="PCM_24")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("model", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--preset", default="M4")
    args = parser.parse_args()
    synthesize(args.model, args.output, args.preset)
