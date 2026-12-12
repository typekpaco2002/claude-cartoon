// Kola example, shot 3: falling down the borehole to 6 km, the wall lights up with plankton microfossils.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Cam, V3, mix3 } from "../../templates/three/cam";
import { dotTex } from "../../templates/three/tex";
import { foramGeo, radioGeo, shaftTex } from "./parts";
import { CUTS, FPS, easeInOut, easeOut, fbm, ramp, rng, smooth, wf } from "./story";

const R0 = 2.8;
const wallR = (th: number, y: number) =>
  R0 + 0.36 * fbm(Math.cos(th) * 1.4 + 10, y * 0.2, Math.sin(th) * 1.4, 3) + 0.1 * fbm(Math.cos(th) * 6 + 3, y * 1.1, Math.sin(th) * 6, 2);
const HERO_Y = -64;
const HERO_TH = Math.PI / 2; // +x side (three cylinders: x = r sin(th), z = r cos(th))
const atWall = (th: number, y: number, inset: number): V3 => {
  const r = wallR(th, y) - inset;
  return [Math.sin(th) * r, y, Math.cos(th) * r];
};
export const HERO_AT: V3 = atWall(HERO_TH, HERO_Y, 0.2);

export const cam3 = (f: number): Cam => {
  const t = (f - CUTS[2]) / FPS;
  const y = -6 - 58 * easeOut(ramp(t, 0, 1.55)) + 0.15 * Math.sin(t * 1.3);
  const turn = easeInOut(ramp(t, 1.05, 1.95));
  const push = easeInOut(ramp(t, 1.6, 3.4));
  const x = 0.78 * push;
  const z = -0.25 * push;
  const pos: V3 = [x, y, z];
  const down: V3 = [pos[0] + 0.7, pos[1] - 6, pos[2] + 0.2];
  const hero: V3 = [HERO_AT[0], HERO_AT[1] + 0.05, HERO_AT[2]];
  return { pos, target: mix3(down, hero, turn), up: mix3([1, 0, 0], [0, 1, 0], turn), fov: 58 - 6 * push };
};

type Fossil = { p: V3; q: THREE.Quaternion; s: number; kind: 0 | 1; delay: number; spin: number };

export const Shaft: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  const t = (f - CUTS[2]) / FPS;
  const wall = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 160, 90, 320, true);
    g.translate(0, -80, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const th = Math.atan2(x, z);
      const r = wallR(th, y);
      p.setXYZ(i, Math.sin(th) * r, y, Math.cos(th) * r);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const tex = useMemo(() => {
    const tx = shaftTex().clone();
    tx.repeat.set(6, 40);
    tx.needsUpdate = true;
    return tx;
  }, []);
  const fossils = useMemo<Fossil[]>(() => {
    const r = rng(303);
    const out: Fossil[] = [];
    for (let i = 0; i < 70; i++) {
      const th = HERO_TH + (r() - 0.5) * 2.4;
      const y = HERO_Y + (r() - 0.5) * 9;
      if (Math.abs(th - HERO_TH) < 0.22 && Math.abs(y - HERO_Y) < 0.9) continue;
      const s = 0.07 + r() * 0.12;
      const p = atWall(th, y, s * 0.45);
      const n = new THREE.Vector3(-Math.sin(th), 0, -Math.cos(th));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6.28));
      out.push({ p, q, s, kind: r() < 0.6 ? 0 : 1, delay: r() * 0.5, spin: 0 });
    }
    return out;
  }, []);
  const heroQ = useMemo(() => {
    const n = new THREE.Vector3(-Math.sin(HERO_TH), 0, -Math.cos(HERO_TH));
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  }, []);
  const motes = useMemo(() => {
    const r = rng(8);
    const n = 700;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2, rr = Math.sqrt(r()) * 2.5;
      a.set([Math.sin(th) * rr, -r() * 90, Math.cos(th) * rr], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, []);
  const foundT = (wf("fossils") - CUTS[2]) / FPS - 0.15;
  const glow = (d: number) => smooth(ramp(t, foundT + d, foundT + d + 0.35));
  const heroGlow = smooth(ramp(t, foundT, foundT + 0.3));
  const tiny = smooth(ramp(t, (wf("tiny") - CUTS[2]) / FPS, (wf("tiny") - CUTS[2]) / FPS + 0.3));
  const foram = foramGeo();
  const fall = 1 - smooth(ramp(t, 1.2, 1.9));
  const radio = radioGeo();
  return (
    <group>
      {/* round 3: warm, lit rock instead of a black tube */}
      <fog attach="fog" args={["#6b4630", 4, 34]} />
      <ambientLight intensity={1.1} color="#e0b38c" />
      <pointLight position={cam.pos} intensity={4 + 6 * fall} distance={0} decay={2} color="#ffe3c6" />
      <pointLight position={[cam.pos[0], cam.pos[1] - 4, cam.pos[2]]} intensity={16 * fall} distance={0} decay={2} color="#ffc896" />
      <pointLight position={[HERO_AT[0] - 1.1, HERO_AT[1] + 1.4, HERO_AT[2] + 1.3]} intensity={5 * heroGlow + 1} distance={0} decay={2} color="#fff1dc" />
      <pointLight position={[cam.pos[0] - 0.4, cam.pos[1] + 1.5, cam.pos[2] + 0.8]} intensity={5} distance={0} decay={2} color="#9fc0ff" />
      <pointLight position={[HERO_AT[0] - 0.9, HERO_AT[1] + 0.4, HERO_AT[2] + 0.4]} intensity={2.5 * heroGlow} distance={6} decay={2} color="#ffe7c2" />

      <mesh geometry={wall}>
        <meshStandardMaterial map={tex} bumpMap={tex} bumpScale={4} side={THREE.BackSide} roughness={0.95} flatShading />
      </mesh>
      <points geometry={motes}>
        <pointsMaterial map={dotTex()} size={0.035} sizeAttenuation transparent opacity={0.55} depthWrite={false} color="#e8dccb" />
      </points>

      {fossils.map((fo, i) => {
        const g = glow(fo.delay);
        return (
          <group key={i} position={fo.p} quaternion={fo.q} scale={fo.s}>
            <mesh geometry={fo.kind === 0 ? foram : radio}>
              <meshStandardMaterial color="#efe3cb" roughness={0.5} emissive="#ffe2b0" emissiveIntensity={0.25 * g} />
            </mesh>
            <sprite scale={[2.6, 2.6, 1]}>
              <spriteMaterial map={dotTex()} color="#ffd9a0" transparent opacity={0.12 * g} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
          </group>
        );
      })}

      {/* hero foraminifera */}
      <group position={HERO_AT} quaternion={heroQ}>
        <group rotation={[0, 0, t * 0.35]} scale={0.21 * (1 + 0.1 * tiny)}>
          <mesh geometry={foram}>
            <meshStandardMaterial color="#f1e6d0" roughness={0.45} emissive="#ffe2b0" emissiveIntensity={0.12 * heroGlow} />
          </mesh>
        </group>
        <sprite scale={[1.5, 1.5, 1]} position={[0, 0, -0.12]}>
          <spriteMaterial map={dotTex()} color="#ffd9a0" transparent opacity={0.1 * heroGlow} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
};
