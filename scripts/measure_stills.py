"""Measure your own frames against the 3D rule book (reference/3d-look.md).

  python scripts/measure_stills.py <folder of stills> [glob=*.png]
  python scripts/measure_stills.py out/v1.mp4 [fps=1]          # samples a rendered video
  python scripts/measure_stills.py a.png b.png c.png

Prints one row per frame and the median, then the median against the rule book's targets (ok / LOW / HIGH).
Same maths as scripts/measure.py (frames scaled to 360 px on the long side), so the numbers compare directly:
  luma      mean brightness 0-255                  target 100-115 (top 3D shorts: 108)
  contrast  std of brightness                      target 38-45   (41)
  sat       mean saturation 0-255 (HSV)            target 85-100  (93)
  warm      mean(R) - mean(B), > 0 = warm grade     target +10 to +20 (+16)
  edges     share of edge pixels (Canny 80/160)    reference only (0.066)
  dark      share of pixels below 40 (deep shadow) target under 0.08 (0.05)
  hi        share of pixels above 220 (highlights) reference only (0.005)
Needs: pip install opencv-python numpy
"""
import glob
import sys
from pathlib import Path

import cv2
import numpy as np

TARGETS = {  # (low, high) from reference/3d-look.md; None = no limit on that side
    "luma": (100, 115),
    "contrast": (38, 45),
    "sat": (85, 100),
    "warm": (10, 20),
    "dark": (None, 0.08),
}
REF = {"luma": 108, "contrast": 41, "sat": 93, "warm": 16, "edges": 0.066, "dark": 0.05, "hi": 0.005}
K = ["luma", "contrast", "sat", "warm", "edges", "dark", "hi"]
VIDEO = {".mp4", ".mov", ".webm", ".mkv", ".avi"}


def look(im):
    h, w = im.shape[:2]
    s = 360 / max(h, w)
    im = cv2.resize(im, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    return dict(luma=g.mean(), contrast=g.std(), sat=hsv[..., 1].mean(), warm=im[..., 2].mean() - im[..., 0].mean(),
                edges=(cv2.Canny(g, 80, 160) > 0).mean(), dark=(g < 40).mean(), hi=(g > 220).mean())


def from_video(path, fps):
    cap = cv2.VideoCapture(str(path))
    src = cap.get(cv2.CAP_PROP_FPS) or 30
    step = max(1, round(src / fps))
    i = 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i % step == 0:
            yield f"{i / src:6.1f}s", f
        i += 1
    cap.release()


def frames(args):
    p = Path(args[0])
    if p.is_dir():
        pat = args[1] if len(args) > 1 else "*.png"
        for f in sorted(glob.glob(str(p / pat))):
            yield Path(f).stem[-12:], cv2.imread(f)
    elif p.suffix.lower() in VIDEO:
        yield from from_video(p, float(args[1]) if len(args) > 1 else 1.0)
    else:
        for f in args:
            yield Path(f).stem[-12:], cv2.imread(f)


def fmt(k, v):
    return f"{v:>9.3f}" if k in ("edges", "dark", "hi") else f"{v:>9.1f}"


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    rows = []
    print(f"{'frame':12}" + "".join(f"{k:>9}" for k in K))
    for name, im in frames(sys.argv[1:]):
        if im is None:
            print(f"{name:12} (could not read)")
            continue
        r = look(im)
        rows.append(r)
        print(f"{name:12}" + "".join(fmt(k, r[k]) for k in K))
    if not rows:
        sys.exit("no frames found")
    med = {k: float(np.median([r[k] for r in rows])) for k in K}
    print(f"{'MEDIAN':12}" + "".join(fmt(k, med[k]) for k in K))
    print(f"\nagainst the rule book ({len(rows)} frames):")
    fails = 0
    for k in K:
        lo, hi = TARGETS.get(k, (None, None))
        state = "ok"
        if lo is not None and med[k] < lo:
            state = "LOW"
        elif hi is not None and med[k] > hi:
            state = "HIGH"
        if k not in TARGETS:
            state = "(reference)"
        fails += state in ("LOW", "HIGH")
        rng = "" if k not in TARGETS else f"under {hi}" if lo is None else f"{lo} to {hi}"
        print(f"  {k:9}{fmt(k, med[k])}   target {rng:12} top 3D shorts {REF[k]:<7} {state}")
    print("\nall in range" if not fails else f"\n{fails} out of range: fix the light and the scene, then measure again")


if __name__ == "__main__":
    main()
