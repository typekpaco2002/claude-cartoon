// Kola example: cross-section of the Earth (ocean + trench on the left, Kola borehole on the right). Shots 1 and 4.
// Scale: 1 unit = 500 m. Trench bottom y=-22 (~11 km), borehole bottom y=-24.524 (12,262 m).
import React, { useMemo } from "react";
import * as THREE from "three";
import { Cam, V3, add3, mixCam } from "../../templates/three/cam";
import { Derrick } from "./Derrick";
import { dotTex, lineGlowTex, snowTex } from "../../templates/three/tex";
import { extrudeProfile } from "../../templates/three/geo";
import { dioramaTex } from "./parts";
import { CUTS, easeInOut, easeOut, ramp, shake, wf, wfEnd } from "./story";

export const LY = 0.45; // land surface
export const HOLE_X = 6;
export const FRONT = 4.5; // front face z (round 5: a chunkier slab, 9 deep)
export const TRENCH: V3 = [-6.65, -22, FRONT];
export const KOLA_D = 24.524;
const DRIFTS: [number, number, number, number][] = [[3.1, 2.6, 1.3, 0.8], [9.4, -2.6, 1.2, 1.4], [8.2, 3.2, 1.6, 0.9], [3.4, -3.1, 1.4, 1.0], [10.2, 0.8, 0.6, 1.2]];
const FLOOR: [number, number][] = [
  [1.2, 0.0], [-0.3, -1.6], [-2.2, -7.2], [-4.6, -8.0], [-5.9, -20.6], [-6.4, -22.0],
  [-6.9, -22.0], [-7.6, -20.4], [-8.6, -9.0], [-11, -8.4],
];

/** hole depth (units) for a frame of shot 1 or shot 4 */
export const holeDepth = (f: number) => {
  if (f < CUTS[1]) return 8 + (KOLA_D - 8) * easeOut(ramp(f, 0, 56));
  return 12 + (KOLA_D - 12) * easeInOut(ramp(f, CUTS[3] + 2, HIT));
};
/** frame the counter lands on 12,262 (end of the spoken number) */
export const HIT = Math.round(wfEnd("12262")) - 4;

// ---- cameras ----
/* round 5: the hook frame is filled. The slab now takes ~90 % of the width (was ~45 %) */
const WIDE1: Cam = { pos: [34, 13, 70], target: [-0.4, -14.6, 0], fov: 30 };
const WIDE1b: Cam = { pos: [30.5, 11, 63], target: [-0.4, -14.9, 0], fov: 30 };
const MOUTH: Cam = { pos: [HOLE_X + 3.2, LY + 4.6, FRONT + 5.4], target: [HOLE_X - 0.1, LY + 0.5, FRONT - 0.5], fov: 30 };
export const cam1 = (f: number): Cam => {
  const push = mixCam(WIDE1, WIDE1b, easeInOut(ramp(f, 0, 86)));
  return mixCam(push, MOUTH, easeInOut(ramp(f, wf("only") - 6, wf("inches") + 4)));
};
const COMPARE: Cam = { pos: [2.5, -14, 60], target: [-0.3, -21.5, 0], fov: 32 };
export const cam4 = (f: number): Cam => {
  const d = holeDepth(Math.min(f, HIT));
  const t: V3 = [HOLE_X, -d + 1.0, FRONT];
  const track: Cam = { pos: add3(t, [5.2, 3.6, 17]), target: t, fov: 34 };
  const k = Math.max(0, 1 - ramp(f, HIT, HIT + 18));
  const sh = shake(f, 0.25 * k, 4);
  track.pos = add3(track.pos, sh);
  return mixCam(track, COMPARE, easeInOut(ramp(f, wf("deeper", 1) - 8, wf("deeper", 1) + 26)));
};

export const Diorama: React.FC<{ f: number; depth: number; compare: number; cam: Cam }> = ({ f, depth, compare }) => {
  const rockGeo = useMemo(
    () => extrudeProfile([[-11, -27], [11, -27], [11, LY], [1.6, LY], ...FLOOR], FRONT * 2, 0.18),
    [],
  );
  const waterGeo = useMemo(() => {
    const g = extrudeProfile([[-11, 0], ...FLOOR], FRONT * 2);
    const p = g.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const top = new THREE.Color("#62d0f2"), deep = new THREE.Color("#1d5a9a");
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = Math.min(1, Math.max(0, -p.getY(i) / 22));
      c.copy(top).lerp(deep, Math.pow(t, 0.6));
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return g;
  }, []);
  const tex = useMemo(() => {
    const t = dioramaTex().clone();
    t.repeat.set(1 / 22, 1 / 27.5);
    t.offset.set(0.5, 27 / 27.5);
    t.needsUpdate = true;
    return t;
  }, []);
  const dashes = useMemo(() => {
    const out: number[] = [];
    for (let x = TRENCH[0] + 0.3; x < HOLE_X + 1.4; x += 0.85) out.push(x);
    return out;
  }, []);
  const ticks = useMemo(() => Array.from({ length: 13 }, (_, i) => -(i + 1) * 2), []);
  /* extrude groups: 0 = the cut faces (strata), 1 = the outer sides (plain weathered rock, no stretched bands) */
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74 }), [tex]); // no bump: it turned into bricks up close
  const sideMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8d7768", bumpMap: tex, bumpScale: 1.2, roughness: 0.9 }), [tex]);
  const tipY = -depth;
  const pulse = 0.75 + 0.25 * Math.sin(f * 0.45);
  const spin = f * 0.35;
  return (
    <group>
      {/* round 3: bright warm studio, soft fill from everywhere, one warm key */}
      <hemisphereLight args={["#fff1e4", "#9a7a66", 2.1]} />
      <directionalLight position={[-10, 14, 22]} intensity={3.0} color="#fff3e8" />
      <directionalLight position={[14, 6, -18]} intensity={0.6} color="#bcd2ff" />
      <pointLight position={[HOLE_X, tipY, FRONT + 1.2]} intensity={14} distance={9} decay={2} color="#ff8a3c" />

      {/* rock slab */}
      <mesh geometry={rockGeo} material={[capMat, sideMat]} />
      {/* ocean */}
      <mesh geometry={waterGeo}>
        <meshStandardMaterial vertexColors transparent opacity={0.86} roughness={0.15} emissive="#0b3e70" emissiveIntensity={0.35} />
      </mesh>
      {/* ocean surface sheen */}
      <mesh position={[-4.9, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.2, FRONT * 2]} />
        <meshStandardMaterial color="#8fdcff" transparent opacity={0.55} roughness={0.1} emissive="#2a8ccc" emissiveIntensity={0.25} />
      </mesh>
      {/* snow on land */}
      <mesh position={[(1.6 + 11) / 2, LY + 0.13, 0]}>
        <boxGeometry args={[11 - 1.6, 0.26, FRONT * 2]} />
        <meshStandardMaterial map={snowTex()} bumpMap={snowTex()} bumpScale={6} color="#cbd3dc" roughness={0.62} />
      </mesh>
      {/* round 5: low drifts on the snow, so the top isn't a flat sheet */}
      {DRIFTS.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, LY + 0.2, z]} scale={[sx, 0.22, sz]}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial map={snowTex()} bumpMap={snowTex()} bumpScale={6} color="#cbd3dc" roughness={0.62} />
        </mesh>
      ))}
      {/* a few site buildings */}
      <mesh position={[8.6, LY + 0.5, 0.6]}>
        <boxGeometry args={[1.6, 0.5, 1.1]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.7} />
      </mesh>
      <mesh position={[3.8, LY + 0.42, -1.2]}>
        <boxGeometry args={[1.2, 0.34, 0.9]} />
        <meshStandardMaterial color="#b14a3a" roughness={0.7} />
      </mesh>
      {/* tower over the hole */}
      <group position={[HOLE_X, LY + 0.26, FRONT - 0.32]} scale={0.12}>
        <Derrick f={f} spin={spin} />
      </group>
      {/* hole mouth */}
      <mesh position={[HOLE_X, LY + 0.265, FRONT - 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.1, 24]} />
        <meshBasicMaterial color="#060403" />
      </mesh>

      {/* borehole on the cut face: dark groove + glowing core + halo */}
      <mesh position={[HOLE_X, (LY + tipY) / 2, FRONT + 0.012]}>
        <boxGeometry args={[0.3, LY - tipY, 0.02]} />
        <meshBasicMaterial color="#0d0806" />
      </mesh>
      <mesh position={[HOLE_X, (LY + tipY) / 2, FRONT + 0.04]}>
        <boxGeometry args={[0.07, LY - tipY, 0.02]} />
        <meshBasicMaterial color="#ffb070" toneMapped={false} />
      </mesh>
      <mesh position={[HOLE_X, (LY + tipY) / 2, FRONT + 0.06]}>
        <planeGeometry args={[1.1, LY - tipY]} />
        <meshBasicMaterial map={lineGlowTex()} color="#ff7a2e" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* drill tip */}
      <mesh position={[HOLE_X, tipY + 0.18, FRONT + 0.08]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.16, 0.38, 12]} />
        <meshStandardMaterial color="#d9dde2" metalness={0.6} roughness={0.3} emissive="#ff7a2e" emissiveIntensity={0.5} />
      </mesh>
      <sprite position={[HOLE_X, tipY, FRONT + 0.12]} scale={[2.6 * pulse, 2.6 * pulse, 1]}>
        <spriteMaterial map={dotTex()} color="#ff8a3c" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>

      {/* depth ticks every 1 km on the right edge of the cut */}
      {ticks.map((y) => (
        <mesh key={y} position={[10.55, y, FRONT + 0.02]}>
          <boxGeometry args={[y % 10 === 0 ? 0.9 : 0.5, 0.06, 0.02]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
        </mesh>
      ))}

      {/* comparison: dashed line at the trench bottom + bracket to the drill tip */}
      {compare > 0 &&
        dashes.map((x) => (
          <mesh key={x} position={[x, TRENCH[1], FRONT + 0.07]}>
            <boxGeometry args={[0.48, 0.09, 0.02]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={compare} toneMapped={false} />
          </mesh>
        ))}
      {compare > 0 && (
        <group position={[HOLE_X + 0.75, 0, FRONT + 0.08]}>
          <mesh position={[0, (TRENCH[1] + tipY) / 2, 0]} scale={[1, Math.max(0.001, compare), 1]}>
            <boxGeometry args={[0.08, Math.abs(TRENCH[1] - tipY), 0.02]} />
            <meshBasicMaterial color="#ffd27a" transparent opacity={compare} toneMapped={false} />
          </mesh>
          {[TRENCH[1], tipY].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[0.45, 0.08, 0.02]} />
              <meshBasicMaterial color="#ffd27a" transparent opacity={compare} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

/** label anchors (for the 2D overlay) */
export const TIP_AT = (d: number): V3 => [HOLE_X, -d, FRONT];
export const MOUTH_AT: V3 = [HOLE_X, LY + 0.27, FRONT - 0.1];
