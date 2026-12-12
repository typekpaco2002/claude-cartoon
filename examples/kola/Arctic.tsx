// Kola example, shot 2: the drill tower on the Kola peninsula, 1970. Polar twilight, aurora, snow.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { Cam, add3 } from "../../templates/three/cam";
import { Derrick } from "./Derrick";
import { mountainsGeo, terrainGeo } from "../../templates/three/geo";
import { blobTex, dotTex } from "../../templates/three/tex";
import { CUTS, FPS, easeInOut, easeOut, ramp, rng, shake, wf } from "./story";

const SKY_V = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_F = /* glsl */ `
uniform vec3 cH; uniform vec3 cM; uniform vec3 cZ; varying vec3 vDir;
float hs(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
void main(){
  float y = vDir.y;
  vec3 col = mix(cH, cM, smoothstep(-0.02, 0.22, y));
  col = mix(col, cZ, smoothstep(0.22, 0.8, y));
  vec3 q = floor(vDir * 520.0);
  float s = step(0.9972, hs(q)) * smoothstep(0.08, 0.45, y);
  col += vec3(0.85, 0.9, 1.0) * s * (0.5 + 0.5 * hs(q + 3.1));
  gl_FragColor = vec4(col, 1.0);
}`;
const AUR_V = /* glsl */ `
uniform float uT; uniform float uSeed; varying vec2 vUv;
void main(){
  vUv = uv; vec3 p = position;
  p.z += sin(p.x * 0.035 + uT * 0.5 + uSeed) * 18.0 + sin(p.x * 0.11 - uT * 0.8 + uSeed * 2.0) * 5.0;
  p.y += sin(p.x * 0.02 + uSeed) * 6.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AUR_F = /* glsl */ `
uniform float uT; uniform vec3 cA; uniform vec3 cB; uniform float uI; varying vec2 vUv;
void main(){
  float rays = 0.55 + 0.45 * sin(vUv.x * 90.0 + uT * 2.0 + sin(vUv.x * 17.0 + uT) * 3.0);
  rays *= 0.7 + 0.3 * sin(vUv.x * 23.0 - uT * 1.3);
  float fy = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
  float fx = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
  vec3 col = mix(cA, cB, smoothstep(0.25, 0.95, vUv.y));
  gl_FragColor = vec4(col * rays * fy * fx * uI, 1.0);
}`;

const Aurora: React.FC<{ t: number; pos: [number, number, number]; rotY: number; seed: number; a: string; b: string; i: number; w: number; h: number }> = ({ t, pos, rotY, seed, a, b, i, w, h }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: AUR_V,
        fragmentShader: AUR_F,
        uniforms: { uT: { value: 0 }, uSeed: { value: seed }, cA: { value: new THREE.Color(a) }, cB: { value: new THREE.Color(b) }, uI: { value: i } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [seed, a, b, i],
  );
  mat.uniforms.uT.value = t;
  return (
    <mesh position={pos} rotation={[0, rotY, 0]} material={mat} renderOrder={1}>
      <planeGeometry args={[w, h, 200, 1]} />
    </mesh>
  );
};

export const Snow: React.FC<{ t: number; n: number; seed: number; spread: number; top: number; size?: number }> = ({ t, n, seed, spread, top, size = 0.17 }) => {
  const base = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, () => [(r() - 0.5) * spread, r() * top, (r() - 0.5) * spread, 1.1 + r() * 1.4, r() * 6.28]);
  }, [n, seed, spread, top]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
  useLayoutEffect(() => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    base.forEach(([x, y, z, s, ph], i) => {
      const yy = (((y - s * t) % top) + top) % top;
      a.setXYZ(i, x + Math.sin(t * 0.9 + ph) * 0.6, yy, z + Math.cos(t * 0.7 + ph) * 0.4);
    });
    a.needsUpdate = true;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial map={dotTex()} size={size} sizeAttenuation transparent opacity={0.9} depthWrite={false} color="#ffffff" />
    </points>
  );
};

const Dust: React.FC<{ age: number }> = ({ age }) => {
  const N = 160;
  const base = useMemo(() => {
    const r = rng(91);
    return Array.from({ length: N }, () => {
      const a = r() * Math.PI * 2;
      return [Math.cos(a), Math.sin(a), 2 + r() * 5, 1 + r() * 3];
    });
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  const k = easeOut(age / 1.4);
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    base.forEach(([cx, cz, sp, up], i) => {
      const d = 1 + sp * k;
      p.setXYZ(i, cx * d, 0.4 + up * k - 2.5 * k * k, cz * d);
    });
    p.needsUpdate = true;
  });
  if (age < 0 || age > 1.6) return null;
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial map={dotTex()} size={0.55} sizeAttenuation transparent opacity={0.7 * (1 - age / 1.6)} depthWrite={false} color="#e6eef8" />
    </points>
  );
};

const WIN = new THREE.Color("#ffc070").multiplyScalar(3.2);

/* a sodium floodlight on the rig: the light itself, a hot lamp face and a soft visible cone in the snowy air */
const FLOODS: { p: [number, number, number]; aim: [number, number, number]; i: number }[] = [
  { p: [1.15, 8, 1.15], aim: [4.5, 0, 4], i: 300 },
  { p: [-1.15, 8, 1.15], aim: [-4.5, 0, 3], i: 240 },
  { p: [0.62, 11.6, -0.62], aim: [3, 0, -6], i: 240 },
];
/* soft light cone: bright at the lamp, gone at the ground, and its silhouette edges fade so it reads as lit air, not a solid */
const coneMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = uv.y; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uC; uniform float uI; varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float fall = pow(clamp(vY, 0.0, 1.0), 2.4);
      gl_FragColor = vec4(uC * uI * edge * fall, 1.0); }`,
  uniforms: { uC: { value: new THREE.Color("#ffb257") }, uI: { value: 0.12 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

const Flood: React.FC<{ p: [number, number, number]; aim: [number, number, number]; i: number }> = ({ p, aim, i }) => {
  const light = useMemo(() => {
    const l = new THREE.SpotLight("#ffb257", i, 60, 0.55, 0.6, 2);
    l.position.set(...p);
    l.target.position.set(...aim);
    return l;
  }, [p, aim, i]);
  const dir = new THREE.Vector3(...aim).sub(new THREE.Vector3(...p));
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  const mid = new THREE.Vector3(...p).add(dir.clone().multiplyScalar(0.5));
  return (
    <group>
      <primitive object={light} />
      <primitive object={light.target} />
      <mesh position={p}>
        <sphereGeometry args={[0.22, 12, 8]} />
        <meshBasicMaterial color={new THREE.Color("#ffd9a0").multiplyScalar(6)} toneMapped={false} />
      </mesh>
      <mesh position={mid.toArray()} quaternion={q} material={coneMat} renderOrder={2}>
        <coneGeometry args={[len * Math.tan(0.5), len, 48, 1, true]} />
      </mesh>
    </group>
  );
};

const START = () => CUTS[1];
export const cam2 = (f: number): Cam => {
  const t = (f - START()) / FPS;
  /* round 8: the draft held almost still for 4 s; now a clear orbit + push-in */
  const a = 0.85 - 0.75 * easeInOut(t / 4.2);
  const r = 29 - 11 * easeOut(t / 4.2);
  const y = 1.2 + 2.6 * easeInOut(t / 4.2);
  const sh = shake(f, 0.14 * Math.max(0, 1 - ramp(f, wf("drilling"), wf("drilling") + 24)) * (f >= wf("drilling") ? 1 : 0), 2);
  return { pos: add3([Math.sin(a) * r * 1.25, y * 0.7, Math.cos(a) * r * 1.25], sh), target: [0, 9.5, 0], fov: 40 };
};

export const Arctic: React.FC<{ f: number }> = ({ f }) => {
  const t = (f - START()) / FPS;
  const td = (wf("drilling") - START()) / FPS;
  const spin = t * 1.2 + Math.max(0, t - td) * 9;
  const ground = terrainGeo("arctic", 700, 170, 16, 20, 3);
  const mtns = mountainsGeo(9, 170, 300, 34, -Math.PI / 2 - 0.15, 2.8);
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_V,
        fragmentShader: SKY_F,
        uniforms: { cH: { value: new THREE.Color("#f4ab84") }, cM: { value: new THREE.Color("#8796c8") }, cZ: { value: new THREE.Color("#33467f") } },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  return (
    <group>
      <fogExp2 attach="fog" args={["#a6a9c8", 0.0075]} />
      <mesh material={skyMat} renderOrder={-1}>
        <sphereGeometry args={[650, 32, 16]} />
      </mesh>
      <Aurora t={t} pos={[-20, 70, -240]} rotY={0.1} seed={1} a="#38ff9c" b="#6a5cff" i={0.18} w={420} h={110} />
      <Aurora t={t * 1.1} pos={[60, 95, -300]} rotY={-0.25} seed={4} a="#2bffb0" b="#c45cff" i={0.12} w={380} h={120} />

      {/* round 3: polar twilight (bright sky glow at the horizon), was round 2: polar night. Almost no fill, a cold moon rim from behind, and the rig's own warm floodlights as the key */}
      <hemisphereLight args={["#c3cdf0", "#6d6a80", 1.15]} />
      <directionalLight position={[30, 40, -60]} intensity={1.3} color="#9fb8ff" />
      {FLOODS.map((fl, i) => (
        <Flood key={i} p={fl.p} aim={fl.aim} i={fl.i} />
      ))}
      <pointLight position={[-6.2, 2.4, 1.2]} intensity={30} distance={14} decay={2} color="#ffb060" />
      {/* warm uplight from the drill floor so the lattice catches light */}
      <pointLight position={[0.8, 1.2, 2.6]} intensity={120} distance={26} decay={2} color="#ff9e45" />
      <pointLight position={[6.5, 3.6, -2.2]} intensity={14} distance={10} decay={2} color="#ffb060" />

      <mesh geometry={ground}>
        <meshStandardMaterial color="#eef2fa" roughness={0.82} />
      </mesh>
      <mesh geometry={mtns}>
        <meshStandardMaterial vertexColors roughness={0.9} color="#a6b0cc" />
      </mesh>

      {/* blob shadow under the rig */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 11]} />
        <meshBasicMaterial map={blobTex()} transparent depthWrite={false} opacity={0.8} />
      </mesh>
      <Derrick f={f} spin={spin} />

      {/* drill house with lit windows */}
      <group position={[-6.2, 0, -2.5]}>
        <mesh position={[0, 1.7, 0]}>
          <boxGeometry args={[6.5, 3.4, 5]} />
          <meshStandardMaterial color="#8c3a2f" roughness={0.75} flatShading />
        </mesh>
        <mesh position={[0, 3.55, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[6.9, 0.3, 5.4]} />
          <meshStandardMaterial color="#e9eef4" roughness={0.9} />
        </mesh>
        {[-2.1, -0.7, 0.7, 2.1].map((x) => (
          <mesh key={x} position={[x, 2.2, 2.51]}>
            <planeGeometry args={[0.8, 0.6]} />
            <meshBasicMaterial color={WIN} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group position={[6.5, 0, -4.5]}>
        <mesh position={[0, 2.6, 0]}>
          <boxGeometry args={[3.4, 5.2, 3.4]} />
          <meshStandardMaterial color="#6f7a86" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 5.3, 0]}>
          <boxGeometry args={[3.7, 0.25, 3.7]} />
          <meshStandardMaterial color="#eef2f6" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.6, 1.71]}>
          <planeGeometry args={[0.7, 0.9]} />
          <meshBasicMaterial color={WIN} toneMapped={false} />
        </mesh>
      </group>
      {/* pipe rack */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[4.2 + i * 0.32, 0.18 + (i % 2) * 0.28, 4]} rotation={[0, 0.2, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 6, 10]} />
          <meshStandardMaterial color="#5b636b" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}

      <Snow t={t} n={2600} seed={12} spread={60} top={30} />
      <Dust age={t - td} />
    </group>
  );
};
