"""Measure the look of reference videos: the numbers behind reference/3d-look.md.

  python scripts/measure.py <video.mp4> [more.mp4 ...] [--json out.json]

Use it on the top shorts of the style you want (download them at 480p with yt-dlp, for measuring only; never reuse
their footage), then run it on your own render to compare. Samples frames at 10 fps (cuts) and 2 fps (look),
scaled to 360 px on the long side. Prints one row per video and the median of all of them.
  dur        length in seconds                  cuts      hard cuts (frame-difference peaks at 10 fps)
  shot_s     average shot length                luma      mean brightness 0-255
  contrast   std of brightness                  sat       mean saturation 0-255 (HSV)
  warm       mean(R) - mean(B), > 0 = warm      edges     share of edge pixels (Canny), detail on screen
  vignette   centre / edge brightness           motion    mean abs change between frames 0.5 s apart
  dark_pct   share of pixels below 40           hi_pct    share of pixels above 220
  depth      sharpest third / softest third (Laplacian variance), > 1 = depth of field
Needs: pip install opencv-python numpy
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

KEYS = ["dur", "cuts", "shot_s", "luma", "contrast", "sat", "warm", "edges", "vignette", "motion", "dark_pct", "hi_pct", "depth"]


def frames(path, fps):
    cap = cv2.VideoCapture(str(path))
    src = cap.get(cv2.CAP_PROP_FPS) or 30
    step = max(1, round(src / fps))
    i = 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i % step == 0:
            h, w = f.shape[:2]
            s = 360 / max(h, w)
            yield cv2.resize(f, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
        i += 1
    cap.release()


def measure(path):
    fr10 = list(frames(path, 10))
    if len(fr10) < 5:
        return None
    g = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) for f in fr10]
    d = np.array([np.mean(np.abs(g[k] - g[k - 1])) for k in range(1, len(g))])
    thr = max(18.0, np.median(d) * 4)
    cuts = [k for k in range(1, len(d) - 1) if d[k] > thr and d[k] >= d[k - 1] and d[k] >= d[k + 1]]
    dur = len(fr10) / 10.0
    L, C, S, W, E, V, M, DK, HI, DP = [], [], [], [], [], [], [], [], [], []
    prev = None
    for f in fr10[::5]:  # 2 fps for the look
        gr = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
        L.append(gr.mean())
        C.append(gr.std())
        S.append(hsv[..., 1].mean())
        W.append(f[..., 2].mean() - f[..., 0].mean())
        E.append((cv2.Canny(gr, 80, 160) > 0).mean())
        h, w = gr.shape
        c = gr[h // 4:3 * h // 4, w // 4:3 * w // 4].mean()
        edge = np.concatenate([gr[:h // 8].ravel(), gr[-h // 8:].ravel(), gr[:, :w // 8].ravel(), gr[:, -w // 8:].ravel()]).mean()
        V.append(c / max(edge, 1))
        DK.append((gr < 40).mean())
        HI.append((gr > 220).mean())
        thirds = [cv2.Laplacian(gr[k * h // 3:(k + 1) * h // 3], cv2.CV_64F).var() for k in range(3)]
        DP.append(max(thirds) / max(min(thirds), 1e-3))
        if prev is not None:
            M.append(np.mean(np.abs(gr.astype(np.float32) - prev)))
        prev = gr.astype(np.float32)

    def med(a):
        return float(np.median(a)) if len(a) else 0.0

    return dict(file=Path(path).name, dur=round(dur, 1), cuts=len(cuts), shot_s=round(dur / (len(cuts) + 1), 2),
                luma=round(med(L), 1), contrast=round(med(C), 1), sat=round(med(S), 1), warm=round(med(W), 1),
                edges=round(med(E), 3), vignette=round(med(V), 2), motion=round(med(M), 1),
                dark_pct=round(med(DK), 3), hi_pct=round(med(HI), 3), depth=round(min(med(DP), 99), 1))


def main():
    args = sys.argv[1:]
    out = None
    if "--json" in args:
        i = args.index("--json")
        out = Path(args[i + 1])
        args = args[:i] + args[i + 2:]
    if not args:
        print(__doc__)
        sys.exit(1)
    rows = []
    for p in args:
        r = measure(p)
        if r is None:
            print(f"{Path(p).name}: too short or unreadable, skipped")
            continue
        rows.append(r)
    print(f"{'file':16}" + "".join(f"{k:>9}" for k in KEYS))
    for r in rows:
        print(f"{r['file'][:16]:16}" + "".join(f"{r[k]:>9}" for k in KEYS))
    if len(rows) > 1:
        print(f"{'MEDIAN':16}" + "".join(f"{round(float(np.median([r[k] for r in rows])), 3):>9}" for k in KEYS))
    if out:
        out.write_text(json.dumps(rows, indent=1), encoding="utf-8")
        print("wrote", out)


if __name__ == "__main__":
    main()
