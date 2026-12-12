// Kola example, shots 5 + 6: the roller-cone bit grinding at the bottom, rock heating to 180 °C; then it stops.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { Cam, V3, add3 } from "../../templates/three/cam";
import { useEnv } from "../../templates/three/env";
import { dotTex } from "../../templates/three/tex";
import { hotRockTex, rollerGeo } from "./parts";
import { CUTS, FPS, clamp, easeInOut, easeOut, fbm, ramp, rng, shake, wf, wfEnd } from "./story";

const RB = 2.7;
/** temperature (°C) shown in shot 5 */
export const tempAt = (f: number) => 25 + 155 * easeInOut(ramp(f, CUTS[4] + 6, wfEnd("180") - 3));
/** 0..1 heat look; flares after "hotter", dies in shot 6 */
export const heatAt = (f: number) => {
  if (f >= CUTS[5]) return (1.25 * (1 - easeOut(ramp(f, CUTS[5], CUTS[5] + 16))));
  const h = (tempAt(f) - 25) / 155;
  return h * (1 + 0.25 * easeOut(ramp(f, wf("hotter") - 4, wf("hotter") + 10)));
};
const spinSpeed = (f: number) => (f >= CUTS[5] ? 1 - easeOut(ramp(f, CUTS[5], CUTS[5] + 20)) : 1);

// the camera sits outside the shaft: the wall is BackSide-only, so the near half is culled (cutaway view)
const orbit = (t: number) => {
  const th = 0.5 + 0.45 * (t / 4.4);
  const r = 6.2 - 0.8 * easeOut(t / 4.4);
  return { th, r, y: 2.6 - 0.35 * (t / 4.4) };
};
export const cam5 = (f: number): Cam => {
  const t = (f - CUTS[4]) / FPS;
  const o = orbit(t);
  const k = easeOut(ramp(f, wf("hotter") - 4, wf("hotter") + 6)) * (1 - ramp(f, wf("expected") + 6, wf("expected") + 20));
  const sh = shake(f, 0.05 + 0.06 * k, 7);
  return { pos: add3([Math.sin(o.th) * o.r, o.y, Math.cos(o.th) * o.r], sh), target: [0, 0.85, 0], fov: 55 };
};
export const cam6 = (f: number): Cam => {
  const t5 = (CUTS[5] - CUTS[4]) / FPS;
  const o = orbit(t5);
  const k = easeInOut(ramp(f, CUTS[5], CUTS[6] + 4));
  const r = o.r + 1.6 * k;
  const th = o.th + 0.25 * k;
  const pos: V3 = [Math.sin(th) * r, o.y + 6.5 * k, Math.cos(th) * r];
  return { pos, target: [0, 0.85 - 0.3 * k, 0], fov: 55 - 6 * k };
};

const Sparks: React.FC<{ t: number; rate: number }> = ({ t, rate }) => {
  const N = 260;
  const base = useMemo(() => {
    const r = rng(55);
    return Array.from({ length: N }, () => ({ ph: r() * 2, life: 0.25 + r() * 0.4, a: r() * 6.283, rad: 0.45 + r() * 0.6, v: 2 + r() * 3.5, u: 1.4 + r() * 3.2 }));
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const c = geo.attributes.color as THREE.BufferAttribute;
    base.forEach((s, i) => {
      const age = (t + s.ph) % s.life;
      const d = s.rad + s.v * age;
      const a = s.a + age * 2.2;
      p.setXYZ(i, Math.cos(a) * d, 0.1 + s.u * age - 7 * age * age, Math.sin(a) * d);
      const b = (1 - age / s.life) * rate;
      c.setXYZ(i, b * 0.62, b * 0.52, b * 0.44);
    });
    p.needsUpdate = true;
    c.needsUpdate = true;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial map={dotTex()} size={0.06} sizeAttenuation vertexColors transparent depthWrite={false} />
    </points>
  );
};

export const Bit: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  const env = useEnv();
  const t = (f - CUTS[4]) / FPS;
  const heat = heatAt(f);
  const sp = spinSpeed(f);
  // integrate spin so it decelerates smoothly in shot 6
  const spin = (() => {
    const base = Math.min(f, CUTS[5]) - CUTS[4];
    let s = base / FPS;
    if (f > CUTS[5]) for (let k = CUTS[5]; k < f; k++) s += spinSpeed(k) / FPS;
    return s * 2.6;
  })();
  const cold = clamp(1 - heat);
  const { cone, teeth } = rollerGeo();

  const wall = useMemo(() => {
    const g = new THREE.CylinderGeometry(RB, RB, 60, 72, 120, true);
    g.translate(0, 29.7, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const th = Math.atan2(x, z);
      const r = RB + 0.22 * fbm(Math.cos(th) * 1.6, y * 0.35, Math.sin(th) * 1.6 + 4, 3);
      p.setXYZ(i, Math.sin(th) * r, y, Math.cos(th) * r);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const floor = useMemo(() => {
    const g = new THREE.CircleGeometry(7, 96, 0, Math.PI * 2);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x, z);
      p.setY(i, 0.12 * fbm(x * 1.5, z * 1.5, 2, 3) - 0.05 + (d < 1.1 ? -0.08 : 0));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  /* round 6: v1 had glowing lava cracks here. Rock at 180 °C doesn't glow (that starts near 500 °C), so the cracks went;
     the heat is the thermal view (Look.tsx) lit by the white point light at the bit */
  const [wallMap, floorMap] = useMemo(() => {
    const a = hotRockTex().clone(); a.repeat.set(4, 10); a.needsUpdate = true;
    const c = hotRockTex().clone(); c.repeat.set(3.5, 3.5); c.needsUpdate = true;
    return [a, c];
  }, []);
  const legs = [0, 1, 2].map((k) => {
    const phi = (k / 3) * Math.PI * 2;
    const c: V3 = [Math.cos(phi) * 0.5, 0.52, Math.sin(phi) * 0.5];
    const dir = new THREE.Vector3(-Math.cos(phi), -0.62, -Math.sin(phi)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { c, q, phi };
  });
  const steel = { color: "#8f979f", metalness: 0.85, roughness: 0.38, envMap: env, envMapIntensity: 0.6 };
  return (
    <group>
      {/* round 3: no black void, the hole glows warm, then cools to slate */}
      <fog attach="fog" args={[heat > 0.05 ? "#5a2410" : "#4a525e", 5, 34]} />
      <ambientLight intensity={0.9 + 0.9 * cold} color={cold > 0.5 ? "#b8c6dc" : "#ffb38a"} />
      <directionalLight position={add3(cam.pos, [0.5, 3, 0])} intensity={0.9 + 0.5 * cold} color={cold > 0.5 ? "#cfe0ff" : "#ffe6cc"} />
      <pointLight position={[cam.pos[0] * 0.5, 3.2, cam.pos[2] * 0.5]} intensity={8} distance={0} decay={2} color="#fff0e0" />
      <pointLight position={[0, 0.25, 0]} intensity={12 * heat} distance={7} decay={2} color="#ff5a14" />
      <pointLight position={[1.4, 1.2, -1.2]} intensity={10 * heat} distance={6} decay={2} color="#ff8a3c" />

      <mesh geometry={wall}>
        <meshStandardMaterial map={wallMap} side={THREE.BackSide} roughness={0.95} />
      </mesh>
      <mesh geometry={floor}>
        <meshStandardMaterial map={floorMap} roughness={0.95} />
      </mesh>
      {/* heat source for the thermal view: brightest at the bit, falling off up the shaft */}
      <pointLight position={[0, 0.4, 0]} intensity={40 * clamp(heat)} distance={9} decay={1.6} color="#ffffff" />

      {/* the bit */}
      <group rotation={[0, spin, 0]}>
        {/* round 6: a narrow body; the three cones are the bit (v1's wide body hid them, it read as a bucket) */}
        <mesh position={[0, 1.45, 0]}>
          <cylinderGeometry args={[0.5, 0.4, 0.7, 28]} />
          <meshStandardMaterial {...steel} />
        </mesh>
        <mesh position={[0, 1.9, 0]}>
          <cylinderGeometry args={[0.55, 0.66, 0.5, 24]} />
          <meshStandardMaterial {...steel} color="#8e969f" />
        </mesh>
        <mesh position={[0, 2.15 + 30, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 60, 20]} />
          <meshStandardMaterial {...steel} color="#7d858e" roughness={0.45} />
        </mesh>
        {[3.2, 12.2, 21.2].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.52, 0.52, 0.45, 20]} />
            <meshStandardMaterial {...steel} color="#9aa2ab" />
          </mesh>
        ))}
        {legs.map(({ c, q, phi }, i) => (
          <group key={i}>
            {/* leg + shirttail: a curved steel skirt over the back of its cone, like a real tricone */}
            <mesh position={[0, 1.05, 0]} rotation={[0, Math.PI / 2 - phi - 0.62, 0]}>
              <cylinderGeometry args={[0.98, 0.86, 1.05, 24, 1, true, 0, 1.24]} />
              <meshStandardMaterial {...steel} color="#8d959e" side={THREE.DoubleSide} />
            </mesh>
            <group position={c} quaternion={q} scale={1.3}>
              <group rotation={[0, spin * 3.1, 0]}>
                <mesh geometry={cone}>
                  <meshStandardMaterial {...steel} color="#6f767d" roughness={0.45} />
                </mesh>
                <mesh geometry={teeth}>
                  <meshStandardMaterial color="#b9b2a6" metalness={0.6} roughness={0.32} envMap={env} envMapIntensity={0.7} />
                </mesh>
              </group>
            </group>
          </group>
        ))}
      </group>
      <Sparks t={t} rate={sp * (0.55 + 0.6 * clamp(heat))} />
    </group>
  );
};
