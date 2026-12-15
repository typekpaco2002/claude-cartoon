"""Talking character, step 2: two displacement maps so the head can tilt and nod while the body stays put.
The weight is 1 on the head and 0 on the body, with a smooth fade across the neck, so an SVG feDisplacementMap bends the picture
at the neck (no cut-out head, no seam, no ghost). Values fit poses made by poses_cut.py (eyes at y 400, eye distance 130).
  python scripts/neck_maps.py anim/public/poses     -> map_rot.png, map_nod.png (+ prints the number Talker.tsx needs as ROT_M)"""
import sys
from pathlib import Path

import cv2
import numpy as np

OUT = Path(sys.argv[1])
W, H, PIV = 1400, 1300, (700.0, 650.0)
CHIN, NECK, X0, X1 = 575, 665, 485, 915   # head weight 1 above CHIN, 0 below NECK, 1 between X0 and X1 (fades 55 px outside)


def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
w = (1 - ss(CHIN, NECK, yy)) * ss(X0 - 55, X0, xx) * (1 - ss(X1, X1 + 55, xx))
dx, dy = w * (yy - PIV[1]), -w * (xx - PIV[0])
M = float(max(np.abs(dx).max(), np.abs(dy).max()))
cv2.imwrite(str(OUT / "map_rot.png"), np.clip(np.dstack([np.full_like(w, 0.5), 0.5 + dy / (2 * M), 0.5 + dx / (2 * M)]) * 255 + 0.5, 0, 255).astype(np.uint8))
cv2.imwrite(str(OUT / "map_nod.png"), np.clip(np.dstack([np.full_like(w, 0.5), 0.5 - 0.5 * w, np.full_like(w, 0.5)]) * 255 + 0.5, 0, 255).astype(np.uint8))
print("ROT_M =", round(M, 1))
