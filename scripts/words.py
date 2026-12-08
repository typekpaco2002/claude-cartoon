"""Word timings with faster-whisper (small.en, CPU) and a check against the script.

  python words.py <voice.wav> <story.txt> <words.json> ["hint words for rare terms"]

Prints the word error rate (WER 0.000 = every word heard as written), words per minute, the first word's start and the
longest gaps. When the word count matches the script, the script's own spelling is written with Whisper's times, so the
captions read exactly like the script. Output: [{"w": "word", "s": start, "e": end}, ...]
"""
import json
import re
import sys
from pathlib import Path

from faster_whisper import WhisperModel


def norm(t):
    return re.sub(r"[^a-z0-9' ]", "", re.sub(r"\s+", " ", t.lower())).split()


def main():
    wav, story, out = sys.argv[1], sys.argv[2], sys.argv[3]
    hint = sys.argv[4] if len(sys.argv) > 4 else None
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    segs, _ = m.transcribe(wav, word_timestamps=True, initial_prompt=hint)
    words = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
    script = Path(story).read_text(encoding="utf-8")
    ref, hyp = norm(script), norm(" ".join(w["w"] for w in words))
    d = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        p, d[0] = d[0], i
        for j, h in enumerate(hyp, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r != h))
    toks = script.split()
    if len(toks) == len(words):
        for w, tok in zip(words, toks):
            w["w"] = tok
    Path(out).write_text(json.dumps(words, ensure_ascii=False, indent=0), encoding="utf-8")
    dur = words[-1]["e"]
    gaps = sorted(((round(float(b["s"] - a["e"]), 2), a["w"]) for a, b in zip(words, words[1:])), reverse=True)[:4]
    print(wav, f"WER {d[-1] / max(1, len(ref)):.3f}", f"{len(words)} words (script {len(ref)})", f"{dur:.1f}s",
          f"{len(ref) / dur * 60:.0f} wpm", "first word at", words[0]["s"], "longest gaps", gaps)
    if d[-1]:
        print("  heard:", " ".join(hyp))


if __name__ == "__main__":
    main()
