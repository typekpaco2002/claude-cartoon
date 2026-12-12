// claude-cartoon · 3D story world: the look. Soft shadows, ambient occlusion, studio reflections, depth of field, bloom,
// filmic tone mapping, a grade after tone mapping, the thermal camera, a vignette. Put <Look> inside <ThreeCanvas flat>.
// The post stack only finishes a scene that is already lit and built well: it never fixes a scene that looks like a game
// (reference/3d-look.md, rule 7). Tune the numbers per shot with `measure_stills.py`, not by eye.
import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Bloom, BrightnessContrast, DepthOfField, EffectComposer, HueSaturation, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, Effect, ToneMappingMode } from "postprocessing";
import { useEnv } from "./env";
import { Cam } from "./cam";

/* The thermal camera. Rock at 180 °C does not glow: visible glow starts near 500 °C. So heat you can't see is shown the
   way scientists show it: a thermal-camera palette (ironbow) over the frame, faded in by `amount` (0..1).
   Brightness maps to heat, so light the hot thing brightest (a white point light at the heat source). */
const THERMAL_FRAG = `uniform float amount;
vec3 iron(float t){
  vec3 c0=vec3(0.03,0.0,0.10), c1=vec3(0.30,0.02,0.55), c2=vec3(0.80,0.06,0.38), c3=vec3(1.0,0.42,0.02), c4=vec3(1.0,0.86,0.25), c5=vec3(1.0,1.0,0.92);
  t = clamp(t, 0.0, 1.0);
  if (t < 0.2) return mix(c0, c1, t / 0.2);
  if (t < 0.42) return mix(c1, c2, (t - 0.2) / 0.22);
  if (t < 0.66) return mix(c2, c3, (t - 0.42) / 0.24);
  if (t < 0.86) return mix(c3, c4, (t - 0.66) / 0.2);
  return mix(c4, c5, (t - 0.86) / 0.14);
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
  float l = dot(inputColor.rgb, vec3(0.299, 0.587, 0.114));
  outputColor = vec4(mix(inputColor.rgb, iron(pow(l, 0.85)), amount), inputColor.a);
}`;
class ThermalEffect extends Effect {
  constructor() {
    super("Thermal", THERMAL_FRAG, { uniforms: new Map([["amount", new THREE.Uniform(0)]]) });
  }
}
const thermal = new ThermalEffect();

export type LookOpt = {
  exposure?: number; // tone-mapping exposure (the main brightness knob; aim for luma 100-115)
  sat?: number; // saturation after tone mapping (-1..1); ACES flattens colour, +0.16 brings it back to 85-100
  bright?: number; // brightness after tone mapping (-1..1)
  thermal?: number; // 0..1 thermal-camera view
  bloom?: number; // bloom intensity on anything brighter than white
  bloomThr?: number;
  dof?: number; // depth of field (bokeh scale), focused on cam.target: one sharp subject
  shadowBox?: number; // half-size of the key light's shadow camera, in world units: fit it to the scene
  ao?: number; // ambient-occlusion intensity (soft dark where two things touch)
  aoR?: number; // ambient-occlusion radius, world units
  env?: number; // studio reflections / bounce light on PBR surfaces
};

/** every opaque mesh casts and receives shadows; the brightest directional light becomes the shadow key */
const Shadows: React.FC<{ box: number }> = ({ box }) => {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    let key: THREE.DirectionalLight | null = null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mat = m.material as THREE.Material;
        const basic = mat.type === "MeshBasicMaterial" || mat.type === "ShaderMaterial";
        const big = m.geometry?.boundingSphere ? m.geometry.boundingSphere.radius > 400 : false; // sky domes, huge grounds
        m.castShadow = !basic && !mat.transparent && !big;
        m.receiveShadow = !basic && !big;
      }
      const l = o as THREE.DirectionalLight;
      if (l.isDirectionalLight && (!key || l.intensity > key.intensity)) key = l;
    });
    if (key) {
      const k = key as THREE.DirectionalLight;
      k.castShadow = true;
      k.shadow.mapSize.set(2048, 2048);
      k.shadow.bias = -0.0004;
      k.shadow.normalBias = 0.02;
      k.shadow.radius = 4;
      const c = k.shadow.camera;
      c.left = -box; c.right = box; c.top = box; c.bottom = -box; c.near = 0.5; c.far = 600;
      c.updateProjectionMatrix();
    }
  });
  return null;
};

export const Look: React.FC<{ cam: Cam; o: LookOpt }> = ({ cam, o }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const env = useEnv();
  useLayoutEffect(() => {
    gl.toneMappingExposure = o.exposure ?? 1;
    (thermal.uniforms.get("amount") as THREE.Uniform).value = o.thermal ?? 0;
    // soft reflections and bounce light from a studio environment on every PBR surface (steel looks like steel)
    scene.environment = env;
    scene.environmentIntensity = o.env ?? 0.45;
  });
  const target = new THREE.Vector3(...cam.target);
  return (
    <>
      <Shadows box={o.shadowBox ?? 30} />
      <EffectComposer multisampling={4} frameBufferType={THREE.HalfFloatType}>
        {/* contact shadows in every corner and crevice. It treats every surface as solid: transparent light beams
            (sun shafts, god rays) come out as black wedges, so don't use them with AO on */}
        <N8AO aoRadius={o.aoR ?? 1.2} intensity={o.ao ?? 2.2} distanceFalloff={1} quality="high" color="black" />
        <DepthOfField target={target} focalLength={0.02} bokehScale={o.dof ?? 0} />
        <Bloom intensity={o.bloom ?? 0.9} luminanceThreshold={o.bloomThr ?? 0.85} luminanceSmoothing={0.2} mipmapBlur radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        {/* the grade after tone mapping: ACES flattened colour (saturation 74 vs 85-100) and was too bright (122 vs 100-115) */}
        <HueSaturation saturation={o.sat ?? 0.16} />
        <BrightnessContrast brightness={o.bright ?? -0.05} contrast={0} />
        <primitive object={thermal} dispose={null} />
        <Vignette offset={0.38} darkness={0.3} blendFunction={BlendFunction.NORMAL} />
      </EffectComposer>
    </>
  );
};
