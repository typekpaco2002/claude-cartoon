"""Talking character, step 1: turn your pose pictures into a rig that never jumps.
Input: one picture per pose on a flat green background (#00B140), all of the same character, front-facing, mouth closed.
For every pose it:
  1. keys out the green (alpha from "how much greener than red and blue", edge despill),
  2. lines the head up on the eyes (eye midpoint and eye distance fixed),
  3. refines on the whole head (hair, ears, jaw) against the first pose, because the eye landmarks drift when he looks sideways,
  4. paints the drawn mouth out with the skin colour around it (the mouth is drawn in code later, at the same spot on every pose),
and writes public/poses/pose_<name>.png (1400x1300, transparent) + public/poses/poses.json (mouth spot and width, eyes, skin colour).
  pip install opencv-python mediapipe numpy
  python scripts/poses_cut.py poses_raw/ anim/public/poses   (the first file alphabetically, or --ref <name>, is the reference pose)"""
import argparse, json, urllib.request
from pathlib import Path

import cv2
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("out"); ap.add_argument("--ref", default="")
a = ap.parse_args()
SRC, OUT = Path(a.src), Path(a.out)
OUT.mkdir(parents=True, exist_ok=True)
MODEL = Path(__file__).resolve().parent / "face_landmarker.task"
if not MODEL.exists():
    urllib.request.urlretrieve("https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", MODEL)

W, H = 1400, 1300
EYE, GAP = (700, 400), 130          # where the eye midpoint lands and how far apart the eyes are, on every pose
MR = (82, 34)                       # radii of the painted-out mouth area (widen it if a drawn mouth peeks out)
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
EYES = {"r": [33, 133, 159, 145], "l": [263, 362, 386, 374]}


def key(bgr):
    b, g, r = [c.astype(np.float32) for c in cv2.split(bgr)]
    ex = g - np.maximum(b, r)
    bg = float(np.median(np.concatenate([ex[:30].ravel(), ex[-30:].ravel(), ex[:, :30].ravel(), ex[:, -30:].ravel()])))
    al = np.clip(1 - (ex - 0.10 * bg) / (0.62 * bg), 0, 1)
    al = cv2.GaussianBlur(al, (0, 0), 0.7)
    al = np.clip((al - 0.12) / 0.8, 0, 1)
    return cv2.merge([b, np.minimum(g, np.maximum(b, r) + 4), r]), al


def head_fit(ref, cur):
    """similarity transform cur -> ref from ORB matches inside the head box (mouth masked out)"""
    g = lambda im: cv2.cvtColor(np.where(im[:, :, 3:4] > 128, im[:, :, :3], 0).astype(np.uint8), cv2.COLOR_BGR2GRAY)
    mask = np.zeros((H, W), np.uint8); mask[140:640, 470:930] = 255; mask[470:570, 620:790] = 0
    orb = cv2.ORB_create(3000)
    k1, d1 = orb.detectAndCompute(g(cur), mask)
    k2, d2 = orb.detectAndCompute(g(ref), mask)
    if d1 is None or d2 is None:
        return None
    m = sorted(cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(d1, d2), key=lambda x: x.distance)[:400]
    if len(m) < 12:
        return None
    M, _ = cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]), np.float32([k2[x.trainIdx].pt for x in m]), method=cv2.RANSAC, ransacReprojThreshold=4)
    return M


import mediapipe as mp  # noqa: E402
from mediapipe.tasks.python import BaseOptions, vision  # noqa: E402
lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()), num_faces=1))
files = sorted(p for p in SRC.iterdir() if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
if a.ref:
    files.sort(key=lambda p: p.stem != a.ref)
meta = {"w": W, "h": H, "ref": files[0].stem, "poses": {}}
mouth = None
for p in files:
    name = p.stem
    bgr = cv2.imread(str(p))
    h, w = bgr.shape[:2]
    r = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).copy()))
    if not r.face_landmarks:
        print(name, "no face found: skip (use a clearer front-facing take)"); continue
    P = np.array([(q.x * w, q.y * h) for q in r.face_landmarks[0]])
    img, al = key(bgr)
    el, er = P[EYES["l"]].mean(0), P[EYES["r"]].mean(0)
    s = GAP / np.linalg.norm(el - er)
    mid = (el + er) / 2
    A = np.array([[s, 0, EYE[0] - s * mid[0]], [0, s, EYE[1] - s * mid[1]]], np.float32)
    warp = lambda x, A=A: cv2.warpAffine(x, A, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC, borderValue=0)
    a2, wi = np.clip(warp(al.astype(np.float32)), 0, 1), np.clip(warp(np.clip(img, 0, 255).astype(np.float32)), 0, 255)
    ref = OUT / f"pose_{files[0].stem}.png"
    if name != files[0].stem and ref.exists():
        M = head_fit(cv2.imread(str(ref), cv2.IMREAD_UNCHANGED), np.dstack([wi, a2 * 255]).astype(np.uint8))
        if M is not None:
            A = (np.vstack([M, [0, 0, 1]]) @ np.vstack([A, [0, 0, 1]]))[:2].astype(np.float32)
            a2, wi = np.clip(warp(al.astype(np.float32), A), 0, 1), np.clip(warp(np.clip(img, 0, 255).astype(np.float32), A), 0, 255)
    Q = np.hstack([P, np.ones((len(P), 1))]) @ A.T
    if mouth is None:  # the reference pose sets the mouth spot for all poses (face finders drift when a hand is near the chin)
        lips = Q[LIPS]
        mouth = [int(round(lips[:, 0].mean())), int(round(lips[:, 1].mean())), int(round(abs(Q[61][0] - Q[291][0]) * 1.05))]
    cx, cy = mouth[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    e = ((xx - cx) / MR[0]) ** 2 + ((yy - cy) / MR[1]) ** 2
    # skin around the mouth: opaque pixels of the ring minus the dark outline and shading (works for any skin tone)
    px = wi[(e > 1.5) & (e < 3.2) & (a2 > 0.9)]
    lum = px.sum(1)
    col = np.median(px[lum > np.percentile(lum, 35)], axis=0)
    k = np.clip((1.25 - e) / 0.35, 0, 1)[:, :, None]
    cv2.imwrite(str(OUT / f"pose_{name}.png"), np.dstack([wi * (1 - k) + col * k, a2 * 255]).astype(np.uint8))
    def eye(v):
        # the drawn eye white around the landmark centre (cartoon eyes are bigger than the landmarks say); lid = face skin,
        # never a sample under the eye (that hits glasses frames, lashes or shading)
        cx0, cy0 = Q[v].mean(0)
        box = dict(x=float(cx0), y=float(cy0), w=float(abs(Q[v[0]][0] - Q[v[1]][0])), h=float(abs(Q[v[2]][1] - Q[v[3]][1])))
        x0, y0 = int(cx0) - 90, int(cy0) - 90
        win = wi[max(y0, 0):y0 + 181, max(x0, 0):x0 + 181]
        white = ((win.min(2) > 200) & (a2[max(y0, 0):y0 + 181, max(x0, 0):x0 + 181] > 0.9)).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(white, 8)
        if n > 1:
            d = [(np.hypot(cen[i][0] - 90, cen[i][1] - 90), i) for i in range(1, n) if st[i][4] > 150]
            if d and min(d)[0] < 45:  # the lid covers both: the landmark eye and the drawn white (union of the two boxes)
                i = min(d)[1]
                l0, t0 = min(box["x"] - box["w"] / 2, x0 + st[i][0]), min(box["y"] - box["h"] / 2, y0 + st[i][1])
                r0, b0 = max(box["x"] + box["w"] / 2, x0 + st[i][0] + st[i][2]), max(box["y"] + box["h"] / 2, y0 + st[i][1] + st[i][3])
                box = dict(x=float((l0 + r0) / 2), y=float((t0 + b0) / 2), w=float(r0 - l0), h=float(b0 - t0))
        return {k: round(v2, 1) for k, v2 in box.items()} | {"lid": [int(v2) for v2 in col[::-1]]}
    meta["poses"][name] = {"mouth": mouth, "skin": [int(v) for v in col[::-1]], "scale": round(float(s), 3),
                           "eyes": [eye(v) for v in (EYES["r"], EYES["l"])]}
    print(name, "ok")
(OUT / "poses.json").write_text(json.dumps(meta, indent=1))
print("wrote", OUT / "poses.json", len(meta["poses"]), "poses")
