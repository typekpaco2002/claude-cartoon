"""Talking character, step 3: mouth cues from the voice with Rhubarb Lip Sync (free, MIT, runs offline).
Get Rhubarb 1.14 from https://github.com/DanielSWolf/rhubarb-lip-sync/releases and pass its path (or put rhubarb on PATH).
Giving it the script as the dialog file matters: without it, Rhubarb guesses the words and the mouth gets sloppy on fast parts.
  python scripts/lipsync.py voice.mp3 script.txt anim/public/cues.json [--rhubarb path/to/rhubarb]
Writes [{start, end, value}] with the nine shapes A-H + X (extended shapes G, H, X on)."""
import argparse, json, shutil, subprocess, tempfile, time
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("voice"); ap.add_argument("script"); ap.add_argument("out"); ap.add_argument("--rhubarb", default=shutil.which("rhubarb") or "rhubarb")
a = ap.parse_args()
with tempfile.TemporaryDirectory() as d:
    wav, dialog, raw = Path(d) / "v.wav", Path(d) / "dialog.txt", Path(d) / "rh.json"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.voice, "-ar", "16000", "-ac", "1", str(wav)], check=True)
    dialog.write_text(" ".join(Path(a.script).read_text(encoding="utf-8").split()), encoding="utf-8")
    t = time.time()
    subprocess.run([a.rhubarb, "-q", "-f", "json", "--extendedShapes", "GHX", "-d", str(dialog), "-o", str(raw), str(wav)], check=True)
    cues = [{"start": c["start"], "end": c["end"], "value": c["value"]} for c in json.loads(raw.read_text())["mouthCues"]]
Path(a.out).write_text(json.dumps(cues), encoding="utf-8")
print(f"{len(cues)} mouth cues in {time.time() - t:.0f} s -> {a.out}")
