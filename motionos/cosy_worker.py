"""Isolated CPU inference. One model load for all missing sentences."""

import json
import sys
from pathlib import Path

import soundfile as sf
import torch
from cosyvoice.cli.cosyvoice import CosyVoice2
from cosyvoice.utils.common import set_all_random_seed


def main():
    root = Path(__file__).resolve().parents[1]
    torch.set_num_threads(3)
    engine = CosyVoice2(str(root / ".models/cosy-id"))
    prompts = {}
    for i, line in enumerate(sys.stdin, 1):
        voice, text, seed, destination = json.loads(line)
        ref = str(root / f"motionos/web/assets/{voice}.mp3")
        script = "Kenapa bentuk bulan berubah setiap malam?"
        if voice not in prompts:
            engine.add_zero_shot_spk(script, ref, voice)
            prompts[voice] = True
        set_all_random_seed(seed)
        parts = engine.inference_zero_shot(
            text, script, ref, zero_shot_spk_id=voice, text_frontend=False
        )
        audio = torch.cat([item["tts_speech"] for item in parts], dim=1)
        sf.write(
            destination,
            audio.flatten().cpu().numpy(),
            engine.sample_rate,
            subtype="PCM_24",
        )
        print(f"Sintesis {i}", flush=True)


if __name__ == "__main__":
    main()
