// claude-cartoon · 3D story world: procedural geometry, built once and cached. Model the real thing: look up what it
// looks like (a drill bit has three cones with teeth, a 1970 rig was plain steel) before you build it.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, noise3, rng } from "./util";

type V = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);
const cache = new Map<string, unknown>();
export const once = <T,>(key: string, make: () => T): T => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
};
/** normalise attributes so different primitives can be merged */
const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") n.deleteAttribute(k);
  return n;
};
/** many small parts → one mesh (one draw call) */
export const merge = (gs: THREE.BufferGeometry[]) => {
  const m = mergeGeometries(gs.map(clean), false);
  if (!m) throw new Error("merge failed");
  return m;
};

/** a box beam from a to b, t thick */
export const beam = (a: V, b: V, t: number) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  const g = new THREE.BoxGeometry(t, len, t);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(va.add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
};

/** The cut-away slab: a 2D profile (x, y) extruded `depth` deep along z, centred on z = 0, with a soft bevel.
 *  Material groups: 0 = the two cut faces (put the rock texture here), 1 = the outer sides.
 *  The cut face's UVs are its x, y in world units: map a texture with repeat (1 / width, 1 / height). */
export const extrudeProfile = (pts: [number, number][], depth: number, bevel = 0) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(
    s,
    bevel > 0
      ? { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 1 }
      : { depth, bevelEnabled: false, curveSegments: 1 },
  );
  if (bevel > 0) g.translate(0, 0, bevel);
  g.translate(0, 0, -depth / 2);
  return g;
};

/** lattice tower (drill derrick, mast, pylon): legs, rings and X braces in alternating bands `a` / `b`, H tall.
 *  Give the two bands two close steel tones; a red/white paint job reads as a toy. */
export const latticeTowerGeo = (H = 12, base = 2.1, top = 0.55, levels = 9) =>
  once(`tower-${H}-${base}-${top}-${levels}`, () => {
    const a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [];
    const half = (y: number) => base + (top - base) * (y / H);
    const corners = (y: number): V[] => {
      const s = half(y);
      return [[s, y, s], [-s, y, s], [-s, y, -s], [s, y, -s]];
    };
    const ys = [0, ...Array.from({ length: levels + 1 }, (_, i) => 0.9 + (i / levels) * (H - 0.9))];
    for (let i = 0; i < ys.length - 1; i++) {
      const dst = i % 2 === 0 ? a : b;
      const lo = corners(ys[i]), hi = corners(ys[i + 1]);
      for (let c = 0; c < 4; c++) {
        const n = (c + 1) % 4;
        dst.push(beam(lo[c], hi[c], 0.2)); // leg
        dst.push(beam(hi[c], hi[n], 0.11)); // ring
        if (i > 0) {
          dst.push(beam(lo[c], hi[n], 0.07)); // X braces
          dst.push(beam(lo[n], hi[c], 0.07));
        }
      }
    }
    const crown = new THREE.BoxGeometry(1.7, 0.6, 1.7);
    crown.translate(0, H + 0.3, 0);
    b.push(crown);
    const floor = new THREE.BoxGeometry(5.6, 0.3, 5.6);
    floor.translate(0, 0.9, 0);
    a.push(floor);
    const mid = new THREE.BoxGeometry(2.6, 0.12, 2.6);
    mid.translate(0, H * 0.62, 0);
    b.push(mid);
    return { a: merge(a), b: merge(b), H };
  });

/** wavy ground (XZ plane), height from fbm, flat near the centre where the story happens */
export const terrainGeo = (key: string, size: number, seg: number, amp: number, flatR: number, seed: number) =>
  once(`terrain-${key}`, () => {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x, z);
      const k = Math.min(1, Math.max(0, (d - flatR) / (flatR * 2)));
      const h = (fbm(x * 0.03, z * 0.03, seed, 4) - 0.45) * amp * (0.15 + k * k * 2.5) + (fbm(x * 0.3, z * 0.3, seed + 1, 2) - 0.5) * 0.25;
      p.setY(i, h);
    }
    g.computeVertexNormals();
    return g;
  });

/** a ring of distant low-poly mountains with snow caps, one geometry with vertex colours.
 *  rMin..rMax = distance, n = count, center/spread = the arc (radians) they stand on */
export const mountainsGeo = (seed: number, rMin: number, rMax: number, n: number, center: number, spread: number) =>
  once(`mtn-${seed}-${rMin}-${rMax}-${n}-${center}-${spread}`, () => {
    const r = rng(seed);
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const a = center + (r() - 0.5) * spread;
      const d = rMin + r() * (rMax - rMin);
      const h = 18 + r() * 38;
      const rad = h * (0.9 + r() * 0.8);
      const g = new THREE.ConeGeometry(rad, h, 5 + Math.floor(r() * 3), 3).toNonIndexed();
      const p = g.attributes.position;
      // jitter by position (not by vertex order) so shared corners stay welded
      const sd = i * 17.3;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        if (y > -h / 2 + 0.01 && y < h / 2 - 0.01) {
          const j1 = noise3(x * 0.7 + sd, y * 0.7, z * 0.7), j2 = noise3(x * 0.7, y * 0.7 + sd, z * 0.7 + 3);
          p.setX(k, x * (0.85 + 0.3 * j1));
          p.setZ(k, z * (0.85 + 0.3 * j2));
          p.setY(k, y + (j1 - 0.5) * h * 0.12);
        }
      }
      g.rotateY(r() * Math.PI);
      g.translate(Math.cos(a) * d, h / 2 - 3, Math.sin(a) * d);
      const cols = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k += 3) {
        const ymid = (p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3;
        const c = ymid > h * 0.18 - 3 ? [0.86, 0.9, 0.97] : [0.2, 0.24, 0.32];
        for (let j = 0; j < 3; j++) cols.set(c, (k + j) * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      g.deleteAttribute("uv");
      parts.push(g);
    }
    const m = mergeGeometries(parts, false)!;
    m.computeVertexNormals();
    return m;
  });
