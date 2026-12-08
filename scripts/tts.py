"""Narration with Kokoro (kokoro-onnx), fully local on the CPU. Free.

  python tts.py <story.txt> <voice> <speed> <out.wav>
  python tts.py story.txt am_michael 1.1 vo_am_michael.wav

Good English voices: am_michael, am_puck, am_fenrir, af_heart, af_bella, bm_george.
The model files (~340 MB) are downloaded into ./kokoro next to this script on the first run.
Reads one sentence at a time, trims silence at each sentence edge, caps pauses inside a sentence at 0.16 s and puts
0.12 s between sentences, so there is no dead air.
"""
import re
import sys
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).parent
K = HERE / "kokoro"
BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
THR, CAP, GAP = 0.012, 0.16, 0.12


def ensure_model():
    K.mkdir(exist_ok=True)
    for name in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
        p = K / name
        if not p.exists():
            print("downloading", name)
            urllib.request.urlretrieve(BASE + name, p)


def cap_pauses(a, sr):
    win = int(0.01 * sr)
    n = len(a) // win
    quiet = np.abs(a[: n * win]).reshape(n, win).max(axis=1) < THR
    keep = np.ones(n, bool)
    run = 0
    for i, q in enumerate(quiet):
        run = run + 1 if q else 0
        if run > CAP / 0.01:
            keep[i] = False
    return np.concatenate([a[: n * win].reshape(n, win)[keep].ravel(), a[n * win:]]), int((~keep).sum()) * 0.01


def main():
    story, voice, speed, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
    ensure_model()
    k = Kokoro(str(K / "kokoro-v1.0.onnx"), str(K / "voices-v1.0.bin"))
    lines = [l.strip() for l in Path(story).read_text(encoding="utf-8").splitlines() if l.strip()]
    sents = [s for l in lines for s in re.split(r"(?<=[.?!])\s+", l) if s]
    parts, cut, sr = [], 0.0, 24000
    for i, s in enumerate(sents):
        a, sr = k.create(s, voice=voice, speed=speed, lang="en-us")
        idx = np.where(np.abs(a) > THR)[0]
        a = a[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.05 * sr)]
        a, c = cap_pauses(a, sr)
        cut += c
        parts.append(a)
        if i < len(sents) - 1:
            parts.append(np.zeros(int(GAP * sr), dtype=a.dtype))
    y = np.concatenate(parts)
    sf.write(out, y, sr)
    print(voice, f"{len(y) / sr:.2f}s", f"{len(sents)} sentences", f"inner pauses cut {cut:.2f}s", "->", out)


if __name__ == "__main__":
    main()
