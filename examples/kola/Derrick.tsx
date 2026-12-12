// Kola example: the drill tower (plain steel lattice derrick, blinking lights, spinning pipe)
import React, { useMemo } from "react";
import * as THREE from "three";
import { latticeTowerGeo } from "../../templates/three/geo";
import { dotTex } from "../../templates/three/tex";

export const Derrick: React.FC<{ f: number; spin: number; lights?: boolean; glow?: number }> = ({ f, spin, lights = true, glow = 1 }) => {
  const { a: red, b: white, H } = latticeTowerGeo();
  const blink = Math.floor(f / 18) % 2 === 0 ? 1 : 0.25;
  const pipe = useMemo(() => new THREE.CylinderGeometry(0.13, 0.13, H - 1, 6, 1), [H]);
  return (
    <group>
      <mesh geometry={red}>
        <meshStandardMaterial color="#5c6670" roughness={0.55} metalness={0.55} />
      </mesh>
      <mesh geometry={white}>
        <meshStandardMaterial color="#7d858c" roughness={0.6} metalness={0.5} />
      </mesh>
      {/* kelly / drill pipe (hexagonal, so the spin reads) */}
      <mesh geometry={pipe} position={[0, (H - 1) / 2 + 0.2, 0]} rotation={[0, spin, 0]}>
        <meshStandardMaterial color="#8d939a" roughness={0.35} metalness={0.6} flatShading />
      </mesh>
      {/* travelling block */}
      <mesh position={[0, H - 2.2, 0]} rotation={[0, spin * 0.05, 0]}>
        <boxGeometry args={[0.7, 1.0, 0.5]} />
        <meshStandardMaterial color="#e0b42c" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* round 2: no red star. The 1970 rig was a Uralmash-4E oil derrick, plain steel */}
      {lights &&
        [
          [0.75, H + 0.65, 0.75],
          [-0.75, H + 0.65, -0.75],
        ].map((p, i) => (
          <group key={i} position={p as [number, number, number]}>
            <mesh>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshBasicMaterial color="#ff4030" toneMapped={false} />
            </mesh>
            <sprite scale={[0.45 * blink, 0.45 * blink, 1]}>
              <spriteMaterial map={dotTex()} color="#ff3b2a" transparent opacity={0.9 * blink * glow} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
          </group>
        ))}
    </group>
  );
};
