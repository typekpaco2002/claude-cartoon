// Kola example: the models and textures only this story needs. Each was rebuilt after a fix round because v1's
// version was wrong in real life (blob fossils, a bit that read as a bucket).
import * as THREE from "three";
import { merge, once } from "../../templates/three/geo";
import { ROCK, layersTex, rockTex } from "../../templates/three/tex";

const UP = new THREE.Vector3(0, 1, 0);

/** the cross-section: sediment on top, gneiss and granite below, a dull warm tint at the bottom */
export const dioramaTex = () => rockTex({ w: 1024, h: 1536, seed: 11, pal: ROCK.crust, heat: 1 });
/** the borehole walls (tiling) */
export const shaftTex = () => rockTex({ w: 1024, h: 1024, seed: 23, fold: 0.7, pal: ROCK.wall });
/** dark rock at the bottom of the hole */
export const hotRockTex = () => layersTex({ w: 512, h: 512, seed: 41, wob: 10, pal: ROCK.dark });

/** foraminifera: planispiral shell of growing chambers, radius ~1, facing +z */
export const foramGeo = () =>
  once("foram", () => {
    const parts: THREE.BufferGeometry[] = [];
    /* round 6: distinct globular chambers growing along a spiral (v1's 12 small ones melted into one blob) */
    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = i * 1.05;
      const r = 0.1 * Math.exp(0.27 * i);
      const cr = 0.6 * r + 0.025;
      const g = new THREE.SphereGeometry(cr, 32, 24);
      g.scale(1, 0.94, 0.78);
      g.translate(Math.cos(a) * r, Math.sin(a) * r, 0);
      parts.push(g);
    }
    const m = merge(parts);
    m.computeBoundingSphere();
    const s = 1 / (m.boundingSphere!.radius || 1);
    m.scale(s, s, s);
    m.center();
    return m;
  });

/** radiolarian: lattice ball with spines, radius ~1 */
export const radioGeo = () =>
  once("radio", () => {
    /* round 6: an open lattice shell (struts along the edges) instead of a solid ball */
    const parts: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(0.22, 1)];
    const shell = new THREE.IcosahedronGeometry(0.58, 1);
    const sp = shell.attributes.position;
    const edges = new Set<string>();
    for (let i = 0; i < sp.count; i += 3) {
      for (const [x, y] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]]) {
        const A = new THREE.Vector3().fromBufferAttribute(sp, x), B = new THREE.Vector3().fromBufferAttribute(sp, y);
        const key = [A, B].map((v) => v.toArray().map((n) => n.toFixed(3)).join(",")).sort().join("|");
        if (edges.has(key)) continue;
        edges.add(key);
        const len = A.distanceTo(B);
        const strut = new THREE.CylinderGeometry(0.022, 0.022, len, 6);
        strut.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize()));
        strut.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
        parts.push(strut);
      }
    }
    const base = new THREE.IcosahedronGeometry(1, 0);
    const p = base.attributes.position;
    const seen = new Set<string>();
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
      const k = v.toArray().map((x) => x.toFixed(3)).join(",");
      if (seen.has(k)) continue;
      seen.add(k);
      const c = new THREE.ConeGeometry(0.035, 0.8, 6);
      c.translate(0, 0.4 + 0.55, 0);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v));
      parts.push(c);
    }
    const m = merge(parts);
    m.scale(0.9, 0.9, 0.9);
    return m;
  });

/** roller cone with carbide teeth, axis +y, apex up */
export const rollerGeo = () =>
  once("roller", () => {
    const parts: THREE.BufferGeometry[] = [];
    /* round 6: an open cone with a domed back (the flat disc read as a plate) and a gauge row of teeth on the rim */
    const cone = new THREE.ConeGeometry(0.5, 0.78, 32, 1, true);
    parts.push(cone);
    const back = new THREE.SphereGeometry(0.5, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    back.scale(1, 0.32, 1);
    back.translate(0, -0.39, 0);
    parts.push(back);
    const teeth: THREE.BufferGeometry[] = [];
    const rows = [
      { y: -0.43, r: 0.47, n: 18 },
      { y: -0.3, r: 0.44, n: 14 },
      { y: -0.05, r: 0.3, n: 11 },
      { y: 0.18, r: 0.17, n: 8 },
    ];
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        const a = (i / row.n) * Math.PI * 2 + row.y;
        const dir = new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)).normalize();
        const t = new THREE.ConeGeometry(0.05, 0.12, 6);
        t.translate(0, 0.05, 0);
        t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
        t.translate(Math.cos(a) * row.r, row.y, Math.sin(a) * row.r);
        teeth.push(t);
      }
    }
    return { cone: merge(parts), teeth: merge(teeth) };
  });
