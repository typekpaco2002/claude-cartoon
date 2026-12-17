"""Walking character, step 2: paint the drawn mouth line out of the side-view head, so code can draw a talking mouth in profile.
  python scripts/head_mouth.py anim/public/puppet
Finds the mouth line as the dark stroke in the lower front of the face (not the profile outline), fills it with the face's own skin
colour, writes parts/head_nomouth.png and adds head.mouth = {corner, front, skin} to rig.json."""
import json, sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

O = Path(sys.argv[1])
rig = json.loads((O / "rig.json").read_text())
im = Image.open(O / "parts" / "head.png")
a = np.asarray(im).astype(int)
h, w = a.shape[:2]
alpha = a[..., 3] > 200
dark = (a[..., :3].sum(2) < 230) & alpha
outside = ndimage.binary_dilation(~alpha, iterations=7)
inner = dark & ~outside
y0, y1, x0 = int(h * 0.58), int(h * 0.78), int(w * 0.62)
win = np.zeros_like(inner); win[y0:y1, x0:] = inner[y0:y1, x0:]
lab, n = ndimage.label(ndimage.binary_dilation(win, iterations=1))
best = max(range(1, n + 1), key=lambda i: np.ptp(np.where(lab == i)[1]))
m = (lab == best) & dark
ys, xs = np.where(m)
fill = ndimage.binary_dilation(m, iterations=3) & alpha & ~outside
ring = ndimage.binary_dilation(fill, iterations=5) & ~fill & alpha & ~dark
skin = np.median(a[ring][:, :3], axis=0).astype(int)
b = a.copy()
b[fill, :3] = skin
Image.fromarray(b.astype(np.uint8)).save(O / "parts" / "head_nomouth.png")
corner = [float(xs.min()), float(ys[xs == xs.min()].mean())]
front = [float(xs.max()), float(ys[xs == xs.max()].mean())]
rig["parts"]["head"]["mouth"] = {"corner": corner, "front": front, "skin": [int(v) for v in skin]}
(O / "rig.json").write_text(json.dumps(rig, indent=1))
print("wrote head_nomouth.png; mouth", corner, "->", front, "skin", [int(v) for v in skin])
