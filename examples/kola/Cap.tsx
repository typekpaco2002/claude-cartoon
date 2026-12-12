// Kola example, shot 7: today. A rusty bolted cap, welded shut, on a cracked concrete pad in the ruined site.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Cam, V3, mixCam } from "../../templates/three/cam";
import { useEnv } from "../../templates/three/env";
import { terrainGeo } from "../../templates/three/geo";
import { Snow } from "./Arctic";
import { blobTex, concreteTex, dotTex, rustTex, snowTex } from "../../templates/three/tex";
import { CUTS, FPS, easeOut, fbm, ramp, rng, smooth, wf } from "./story";

export const CAP_TOP: V3 = [0, 0.9, 0];
/* round 7: low and close, the cap is the hero and the ruin stands behind it */
const A: Cam = { pos: [5.2, 2.3, 7.4], target: [0, 0.75, -0.6], fov: 36 };
const B: Cam = { pos: [3.3, 2.05, 4.5], target: [0, 0.55, -0.4], fov: 36 };
export const cam7 = (f: number): Cam => mixCam(A, B, easeOut(ramp(f, CUTS[6], CUTS[7] + 6)));

/** weld bead: lumpy torus around the cap plate */
const beadGeo = () => {
  const g = new THREE.TorusGeometry(0.7, 0.05, 10, 140);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(y, x);
    const k = 1 + 0.35 * Math.abs(Math.sin(a * 70)) + 0.15 * (fbm(Math.cos(a) * 3, Math.sin(a) * 3, 1, 2) - 0.5);
    const cx = Math.cos(a) * 0.7, cy = Math.sin(a) * 0.7;
    p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, z * k);
  }
  g.computeVertexNormals();
  g.rotateX(-Math.PI / 2);
  return g;
};


export const Cap: React.FC<{ f: number }> = ({ f }) => {
  const env = useEnv();
  const ground = terrainGeo("site", 160, 110, 3, 9, 6);
  const bead = useMemo(beadGeo, []);
  const rust = useMemo(() => {
    const t = rustTex().clone();
    t.repeat.set(2.5, 2.5);
    t.needsUpdate = true;
    return t;
  }, []);
  const conc = useMemo(() => {
    const t = concreteTex().clone();
    t.repeat.set(1.2, 1.2);
    t.needsUpdate = true;
    return t;
  }, []);
  const debris = useMemo(() => {
    const r = rng(71);
    const pipes = Array.from({ length: 7 }, () => {
      const a = r() * Math.PI * 2, d = 4.5 + r() * 7;
      return { p: [Math.cos(a) * d, 0.12, Math.sin(a) * d] as V3, ry: r() * Math.PI, len: 2 + r() * 4, rad: 0.08 + r() * 0.12 };
    });
    const chunks = Array.from({ length: 16 }, () => {
      const a = r() * Math.PI * 2, d = 4 + r() * 9;
      const s = 0.2 + r() * 0.5;
      return { p: [Math.cos(a) * d, s * 0.3, Math.sin(a) * d] as V3, s, rot: [r() * 3, r() * 3, r() * 3] as V3 };
    });
    const drifts = Array.from({ length: 10 }, () => {
      const a = r() * Math.PI * 2, d = 4.2 + r() * 8;
      return { p: [Math.cos(a) * (d + 2), 0, Math.sin(a) * (d + 2)] as V3, s: [1 + r() * 2, 0.22 + r() * 0.25, 0.8 + r() * 1.3] as V3, ry: r() * 3 };
    });
    return { pipes, chunks, drifts };
  }, []);
  // ruined walls of the drill hall behind the cap
  const walls = useMemo(() => {
    const r = rng(19);
    const out: { p: V3; s: V3; ry: number }[] = [];
    const segs = [
      { c: [-1, -11] as [number, number], len: 16, ry: 0 },
      { c: [-10, -3] as [number, number], len: 12, ry: Math.PI / 2 },
      { c: [9, -6] as [number, number], len: 8, ry: Math.PI / 2 },
    ];
    for (const s of segs) {
      const n = Math.floor(s.len / 1.6);
      for (let i = 0; i < n; i++) {
        const along = -s.len / 2 + (i + 0.5) * (s.len / n);
        const h = r() < 0.25 ? 0.6 + r() * 1.2 : 2.4 + r() * 3.6;
        const dx = s.ry === 0 ? along : 0, dz = s.ry === 0 ? 0 : along;
        if (r() < 0.12) continue;
        out.push({ p: [s.c[0] + dx, h / 2, s.c[1] + dz], s: [s.len / n + 0.02, h, 0.5], ry: s.ry });
      }
    }
    return out;
  }, []);
  const weld = smooth(ramp(f, wf("welded") - 2, wf("welded") + 6)) * (1 - 0.6 * smooth(ramp(f, wf("shut") + 4, wf("shut") + 24)));
  const t = (f - CUTS[6]) / FPS;
  const bolts = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  const metal = { map: rust, color: "#c9b3a2", metalness: 0.5, roughness: 0.85, envMap: env, envMapIntensity: 0.3 };
  /* round 8: on the short cylinder sides the square rust map got squashed into stripes (it read as a wooden barrel) */
  const rustSide = useMemo(() => {
    const t = rustTex().clone();
    t.repeat.set(3, 0.4);
    t.needsUpdate = true;
    return t;
  }, []);
  const sideMetal = { ...metal, map: rustSide };
  return (
    <group>
      {/* round 3: low golden sun, warm air */}
      <fog attach="fog" args={["#dcc6ae", 9, 48]} />
      <hemisphereLight args={["#ffe9d0", "#9a8c7c", 1.7]} />
      <directionalLight position={[-9, 5, 5]} intensity={2.8} color="#ffcf94" />
      <directionalLight position={[6, 4, -8]} intensity={0.6} color="#b9c8dc" />
      <pointLight position={[0.9, 1.0, 0.7]} intensity={1.6 * weld} distance={3} decay={2} color="#ff8a3c" />

      <mesh geometry={ground}>
        <meshStandardMaterial map={snowTex()} color="#eef1f5" roughness={0.8} />
      </mesh>
      {/* sun shafts were tried here and removed: the ambient-occlusion pass treated them as solid walls (dark wedges in the sky) */}
      {/* concrete pad, with a dark ring of grime around the cap */}
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[7, 0.3, 7]} />
        <meshStandardMaterial map={conc} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.296, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.6, 3.6]} />
        <meshBasicMaterial map={blobTex()} transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {/* the cap */}
      <group position={[0, 0.29, 0]}>
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.55, 0.6, 0.34, 40]} />
          <meshStandardMaterial attach="material-0" {...sideMetal} />
          <meshStandardMaterial attach="material-1" {...metal} />
          <meshStandardMaterial attach="material-2" {...metal} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <cylinderGeometry args={[0.92, 0.92, 0.12, 56]} />
          <meshStandardMaterial attach="material-0" {...sideMetal} />
          <meshStandardMaterial attach="material-1" {...metal} />
          <meshStandardMaterial attach="material-2" {...metal} />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.7, 0.7, 0.1, 56]} />
          <meshStandardMaterial {...metal} roughness={0.7} />
        </mesh>
        <mesh geometry={bead} position={[0, 0.455, 0]}>
          <meshStandardMaterial color="#3e2c22" metalness={0.4} roughness={0.8} envMap={env} envMapIntensity={0.25} emissive="#ff7a2a" emissiveIntensity={2.2 * weld} />
        </mesh>
        {/* centre plug, also welded */}
        <mesh position={[0, 0.58, 0]}>
          <cylinderGeometry args={[0.16, 0.18, 0.07, 24]} />
          <meshStandardMaterial {...metal} />
        </mesh>
        {bolts.map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.82, 0.47, Math.sin(a) * 0.82]} rotation={[0, a, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.07, 6]} />
            <meshStandardMaterial {...metal} color="#7d6455" roughness={0.6} />
          </mesh>
        ))}
        {weld > 0.02 && (
          <sprite position={[0.55, 0.5, 0.45]} scale={[0.9 * weld, 0.9 * weld, 1]}>
            <spriteMaterial map={dotTex()} color="#ffb070" transparent opacity={0.9 * weld} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        )}
      </group>

      {/* ruined walls */}
      {walls.map((w, i) => (
        <mesh key={i} position={w.p} rotation={[0, w.ry, 0]}>
          <boxGeometry args={w.s} />
          <meshStandardMaterial map={conc} color="#b9b4ac" roughness={0.95} />
        </mesh>
      ))}
      {debris.pipes.map((p, i) => (
        <mesh key={i} position={p.p} rotation={[0, p.ry, Math.PI / 2]}>
          <cylinderGeometry args={[p.rad, p.rad, p.len, 12]} />
          <meshStandardMaterial {...metal} />
        </mesh>
      ))}
      {debris.chunks.map((c, i) => (
        <mesh key={i} position={c.p} rotation={c.rot} scale={[c.s, c.s * 0.6, c.s]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial map={conc} color="#a8a39b" roughness={0.95} flatShading />
        </mesh>
      ))}
      {debris.drifts.map((d, i) => (
        <mesh key={i} position={d.p} rotation={[0, d.ry, 0]} scale={d.s}>
          <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial map={snowTex()} color="#f4f6f9" roughness={0.75} />
        </mesh>
      ))}
      {/* snow blown in against the pad */}
      {[[-3.6, 0, 1.2, 1.4, 2.6], [3.4, 0, -1.8, 1.2, 2.2], [0.8, 0, 3.7, 2.4, 1.0], [-2.0, 0, -3.7, 2.0, 1.0]].map(([x, y, z, sx, sz], i) => (
        <mesh key={`d${i}`} position={[x, y, z]} scale={[sx, 0.34, sz]}>
          <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial map={snowTex()} color="#f4f6f9" roughness={0.75} />
        </mesh>
      ))}
      {/* light snow drifting */}
      <Snow t={t} n={1400} seed={44} spread={24} top={12} size={0.055} />
    </group>
  );
};
