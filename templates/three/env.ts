// claude-cartoon · 3D story world: soft studio reflections and bounce light without any image file
// (three's RoomEnvironment, prefiltered once per renderer). Look.tsx puts it on every PBR material.
import { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const envs = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
export const useEnv = () => {
  const gl = useThree((s) => s.gl) as THREE.WebGLRenderer;
  return useMemo(() => {
    let t = envs.get(gl);
    if (!t) {
      const pm = new THREE.PMREMGenerator(gl);
      t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
      envs.set(gl, t);
    }
    return t;
  }, [gl]);
};
