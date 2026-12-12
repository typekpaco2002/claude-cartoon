// claude-cartoon · 3D story world: a camera driven by the frame, camera moves, and 3D → screen projection for 2D labels.
import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { VH, VW, easeInOut, lerp } from "./util";

export type V3 = [number, number, number];
/** a camera is just data: where it is, what it looks at, its field of view. Mix two of them for a move. */
export type Cam = { pos: V3; target: V3; fov: number; up?: V3 };

const apply = (c: THREE.PerspectiveCamera, cam: Cam) => {
  c.position.set(...cam.pos);
  c.up.set(...(cam.up ?? [0, 1, 0]));
  c.lookAt(...cam.target);
  c.fov = cam.fov;
  c.near = 0.03;
  c.far = 1200;
  c.aspect = VW / VH;
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
};

/** put this inside <ThreeCanvas>: it moves the default camera to `cam` on every frame */
export const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    apply(camera, cam);
  });
  return null;
};

const tmp = new THREE.PerspectiveCamera();
/** screen position (px, full frame) of a world point seen by cam: pin 2D labels to 3D things */
export const project = (cam: Cam, p: V3) => {
  apply(tmp, cam);
  const v = new THREE.Vector3(...p).project(tmp);
  return { x: ((v.x + 1) / 2) * VW, y: ((1 - v.y) / 2) * VH, visible: v.z < 1 && v.z > -1 };
};

export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** blend two cameras (t 0..1): a push, a pan, a crane, anything between two framings */
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  pos: mix3(a.pos, b.pos, t),
  target: mix3(a.target, b.target, t),
  fov: lerp(a.fov, b.fov, t),
  up: a.up && b.up ? mix3(a.up, b.up, t) : a.up ?? b.up,
});

/** orbit around a point: angle in radians (0 = +z), radius, height above the target */
export const orbitCam = (target: V3, angle: number, radius: number, height: number, fov = 38): Cam => ({
  pos: [target[0] + Math.sin(angle) * radius, target[1] + height, target[2] + Math.cos(angle) * radius],
  target,
  fov,
});

/** a move from A to B over [f0, f1], eased, that keeps drifting after it lands: the camera never stops */
export const move = (f: number, f0: number, f1: number, a: Cam, b: Cam, drift = 0.04): Cam => {
  const t = easeInOut((f - f0) / Math.max(1, f1 - f0));
  const c = mixCam(a, b, t);
  const over = Math.max(0, f - f1) / 30;
  const dir: V3 = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
  return { ...c, pos: add3(c.pos, [dir[0] * drift * over, dir[1] * drift * over, dir[2] * drift * over]) };
};
