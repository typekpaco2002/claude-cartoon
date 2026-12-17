"""Walking character, step 1: cut a puppet kit (one picture of separate side-view parts on green #00B140) into parts with pivots.
  pip install pillow numpy scipy
  python scripts/kit_cut.py kit.png anim/public/puppet
Writes <out>/parts/<name>.png (cropped RGBA) and <out>/rig.json: per part its size and the joint points in its own pixels.
Parts are found as the connected blobs on the green and told apart by colour and place:
head (hair + skin), torso (biggest top part), upper arms (sleeve, no hand), forearms (sleeve + hand), thighs (trousers only),
shins (trousers + shoe). Each shin is split at the hem into the shin and a separate shoe, so the foot can stay flat on the ground
while the leg swings. Joints sit at the centre of each rounded end (a circle as wide as the limb), and decap() erases the outline
around internal joint caps so knees and elbows meet without a seam line."""
import json, sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def stats(a, m):
    px = a[m]
    return {
        "navy": float(((px[:, 2] > px[:, 0] + 30) & (px[:, 2] < 140)).mean()),
        "yel": float(((px[:, 0] > 180) & (px[:, 1] > 130) & (px[:, 2] < 90)).mean()),
        "white": float((px.min(1) > 200).mean()),
        "skin": float(((px[:, 0] > 140) & (px[:, 0] < 215) & (px[:, 1] > 70) & (px[:, 1] < 140) & (px[:, 2] < 110)).mean()),
        "dark": float((px.sum(1) < 150).mean()),
    }


def decap(a, m, joint, w, end):
    """erase the outline of a rounded end (knee, elbow) so two parts meet without a line across the limb: the outline pixels
    beyond the joint line, inside the end circle, get the part's own fill colour"""
    cx, cy = joint
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    zone = m & (np.hypot(xx - cx, yy - cy) <= w / 2 + 6) & ((yy > cy) if end == "bottom" else (yy < cy))
    core = ndimage.binary_erosion(m, iterations=12) & (np.hypot(xx - cx, yy - cy) <= w)
    if core.sum() == 0:
        return 0
    fill = np.median(a[core], axis=0)
    dk = zone & (a.sum(2) < fill.sum() * 0.72)
    a[dk] = fill.astype(int)
    return int(dk.sum())


def mid_x(m, y):
    xs = np.where(m[y])[0]
    return float((xs.min() + xs.max()) / 2), int(xs.max() - xs.min() + 1)


def end_joint(m, top=True):
    """centre of the rounded end: the limb's width w, then w/2 in from the end"""
    ys = np.where(m.any(1))[0]
    y0, y1 = ys[0], ys[-1]
    probe = y0 + int((y1 - y0) * 0.2) if top else y1 - int((y1 - y0) * 0.2)
    cx, w = mid_x(m, probe)
    y = y0 + w / 2 if top else y1 - w / 2
    cx2, _ = mid_x(m, int(round(y)))
    return [round(cx2, 1), round(float(y), 1)], w


def main(src_path, out_dir):
    src = Path(src_path)
    O = Path(out_dir)
    (O / "parts").mkdir(parents=True, exist_ok=True)
    a = np.asarray(Image.open(src).convert("RGB")).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > r + 35) & (g > b + 35)
    # no hole filling: green seen through glasses must go too; despill edge pixels
    fg = ndimage.binary_opening(~green, iterations=1)
    edge = fg & ~ndimage.binary_erosion(fg, iterations=3)
    spill = edge & (g > np.maximum(r, b))
    a = a.copy()
    a[spill, 1] = np.maximum(a[spill, 0], a[spill, 2])
    lab, n = ndimage.label(fg)
    blobs = []
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() < 2000:
            continue
        ys, xs = np.where(m)
        blobs.append({"m": m, "area": int(m.sum()), "x": float(xs.mean()), "y": float(ys.mean()), **stats(a, m)})
    head = max(blobs, key=lambda q: q["dark"] + q["skin"] - q["yel"] - q["navy"])
    torso = max((q for q in blobs if q["yel"] > 0.4), key=lambda q: q["area"])
    yel = [q for q in blobs if q["yel"] > 0.4 and q is not torso]
    uarms = sorted((q for q in yel if q["skin"] < 0.1), key=lambda q: q["x"])
    farms = sorted((q for q in yel if q["skin"] >= 0.1), key=lambda q: q["x"])
    navy = [q for q in blobs if q["navy"] > 0.4]
    thighs = sorted((q for q in navy if q["white"] < 0.05), key=lambda q: q["x"])
    shins = sorted((q for q in navy if q["white"] >= 0.05), key=lambda q: q["x"])
    assert len(uarms) == 2 and len(farms) == 2 and len(thighs) >= 2 and len(shins) >= 2, (len(uarms), len(farms), len(thighs), len(shins))
    rgba = np.dstack([a, np.zeros(a.shape[:2], int)]).astype(np.uint8)
    rig = {"src": src.name, "parts": {}}

    def save(name, m, joints, extra=None):
        ys, xs = np.where(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        im = rgba[y0:y1, x0:x1].copy()
        im[..., 3] = (m[y0:y1, x0:x1] * 255).astype(np.uint8)
        Image.fromarray(im).save(O / "parts" / f"{name}.png")
        rig["parts"][name] = {"w": int(x1 - x0), "h": int(y1 - y0),
                              "joints": {k: [round(v[0] - x0, 1), round(v[1] - y0, 1)] for k, v in joints.items()}, **(extra or {})}

    hm = head["m"]; ys = np.where(hm.any(1))[0]
    nb = ys[-1] - 6
    cx, w = mid_x(hm, nb)
    save("head", hm, {"neck": [cx, float(nb)]})

    tm = torso["m"]
    sock = tm & (r > 150) & (r < 215) & (g > 95) & (g < 150) & (b < 70) & (r - g > 45)
    sock = ndimage.binary_opening(sock, iterations=2)
    sl, sn = ndimage.label(sock)
    big = max(range(1, sn + 1), key=lambda i: (sl == i).sum())
    sy, sx = np.where(sl == big)
    shoulder = [float(sx.mean()), float(sy.mean())]
    ty = np.where(tm.any(1))[0]
    hip_y = ty[-1] - (ty[-1] - ty[0]) * 0.17
    hx, _ = mid_x(tm, int(hip_y))
    tee = tm & (a.min(2) > 200)
    tey, tex = np.where(tee)
    neck = [float(np.median(tex[tey < tey.min() + 30])) - 25, float(tey.min()) + 10]
    save("torso", tm, {"shoulder": shoulder, "hip": [hx, float(hip_y)], "neck": neck}, {"socket_r": round(float(np.sqrt((sl == big).sum() / np.pi)), 1)})

    for k, q in enumerate(uarms):
        top, w = end_joint(q["m"], True); bot, _ = end_joint(q["m"], False)
        decap(a, q["m"], bot, w, "bottom"); rgba[..., :3] = a
        save(f"uarm{k}", q["m"], {"shoulder": top, "elbow": bot}, {"limb_w": w})
    for k, q in enumerate(farms):
        top, w = end_joint(q["m"], True)
        decap(a, q["m"], top, w, "top"); rgba[..., :3] = a
        ys2, xs2 = np.where(q["m"])
        save(f"farm{k}", q["m"], {"elbow": top, "hand": [float(xs2.mean()), float(ys2.max() - w * 0.6)]}, {"limb_w": w})
    for k, q in enumerate(thighs[:2]):
        top, w = end_joint(q["m"], True); bot, _ = end_joint(q["m"], False)
        decap(a, q["m"], bot, w, "bottom"); rgba[..., :3] = a
        save(f"thigh{k}", q["m"], {"hip": top, "knee": bot}, {"limb_w": w})
    for k, q in enumerate(shins[:2]):
        m = q["m"]
        nav = m & (b > r + 30) & (b < 140)
        nav = ndimage.binary_opening(nav, iterations=2)
        top, w = end_joint(m, True)
        widths = nav.sum(1)
        rows = np.where(widths >= 0.8 * widths[np.where(m.any(1))[0][0] + int(w):].max())[0]
        ya = int(rows.max())
        ax, _ = mid_x(nav, ya)
        shin = m & ndimage.binary_dilation(nav, iterations=7)
        shoe = m & ~ndimage.binary_dilation(nav, iterations=1)
        shoe[: ya - 30] = False
        shoe = ndimage.binary_opening(shoe, iterations=1)
        sl2, sn2 = ndimage.label(shoe)
        shoe = sl2 == max(range(1, sn2 + 1), key=lambda i: (sl2 == i).sum())
        sy2, sx2 = np.where(shoe)
        sole = int(sy2.max())
        bottom = sx2[sy2 > sole - 6]
        decap(a, shin, top, w, "top"); rgba[..., :3] = a
        save(f"shin{k}", shin, {"knee": top, "ankle": [ax, float(ya)]}, {"limb_w": w})
        save(f"shoe{k}", shoe, {"ankle": [ax, float(ya)], "heel": [float(bottom.min()), float(sole)], "toe": [float(bottom.max()), float(sole)]})
    (O / "rig.json").write_text(json.dumps(rig, indent=1))
    print("wrote", O / "rig.json", len(rig["parts"]), "parts")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
