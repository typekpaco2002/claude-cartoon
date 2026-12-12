// claude-cartoon · example 3D story short (1080x1920, 30 fps): one cut-away world, one shot per sentence of the voice,
// a camera that never stops, one number per shot, the thermal camera on the temperature line, captions on the words.
// Everything is code: no Blender, no image or video generator, no photos.
//
// Needs: public/words.json (scripts/words.py) and public/vo.wav. Register it in Root.tsx:
//   <Composition id="Story3D" component={Story3D} durationInFrames={STORY3D_FRAMES} fps={30} width={1080} height={1920} />
// Then change the world to your story: keep the timing, the camera moves, the Look and the overlay; rebuild the models.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { Captions } from "../Captions";
import words from "../../public/words.json";
import { Cam, Rig, V3, add3, move, orbitCam } from "./cam";
import { Look, LookOpt } from "./Look";
import { ROCK, dotTex, lineGlowTex, rockTex, snowTex } from "./tex";
import { extrudeProfile, latticeTowerGeo } from "./geo";
import { VH, VW, Word, clamp, easeInOut, easeOut, fmtInt, makeTiming, pop, ramp, shake } from "./util";

const TM = makeTiming(words as Word[]);
export const STORY3D_FRAMES = TM.TOTAL;
const { CUTS, SENTENCES } = TM;
const N = SENTENCES.length;

/* The thermal view fades in on this word (a temperature in your script), or null: no thermal shot.
   Only for heat you can't see: rock under ~500 °C does not glow, so never paint it as lava. */
const THERMAL_WORD: string | null = "degrees";
const thermalF = THERMAL_WORD ? TM.find(THERMAL_WORD) : null;
const thermalShot = thermalF === null ? -1 : TM.shotOf(thermalF);

/* the camera move for each shot: the hook shows the whole world (the result), the last shot pulls out (loop),
   the shots between take turns, and a move that comes back mirrors itself: never the same shot twice */
type Move = "wide" | "rig" | "follow" | "slide" | "heat" | "pull";
const MID: Move[] = ["rig", "follow", "slide"];
let mid = 0;
const MOVES: Move[] = SENTENCES.map((_, k) => {
  if (k === 0) return "wide";
  if (k === thermalShot) return "heat";
  if (k === N - 1 && N > 2) return "pull";
  return MID[mid++ % MID.length];
});
/** how many times this shot's move was used before (0 = first time) */
const OCC = MOVES.map((m, k) => MOVES.slice(0, k).filter((x) => x === m).length);

/* per-move look, tuned with scripts/measure_stills.py against reference/3d-look.md
   (first render: brightness 133, warm +34, saturation 80; the rule book wants 100-115, +10-20, 85-100) */
const LOOKS: Record<Move, LookOpt> = {
  wide: { exposure: 0.5, sat: 0.36, bloom: 0.6, dof: 1.5, shadowBox: 40, env: 0.3 },
  rig: { exposure: 0.46, sat: 0.36, bloom: 0.7, dof: 2.5, shadowBox: 16, env: 0.35 },
  follow: { exposure: 0.55, sat: 0.36, bloom: 0.7, dof: 1.5, shadowBox: 40, env: 0.3 },
  slide: { exposure: 0.58, sat: 0.36, bloom: 0.6, dof: 2, shadowBox: 40, env: 0.3 },
  heat: { exposure: 0.65, sat: 0.36, bloom: 0.8, dof: 2.5, shadowBox: 20, env: 0.3 },
  pull: { exposure: 0.5, sat: 0.36, bloom: 0.6, dof: 1.5, shadowBox: 40, env: 0.3 },
};

// ---------------- the world: a cut-away slab of ground with a borehole ----------------
const W = 11; // slab from x = -W to W
const BOTTOM = -27;
const DEPTH = 9; // slab depth (z)
const FRONT = DEPTH / 2; // the cut face
const HOLE_X = 3;
const MAX_D = 24; // full hole depth in world units
const flat = (x: number) => clamp(Math.abs(x - HOLE_X) / 2.5); // flat ground where the rig stands
const topY = (x: number) => 0.45 + (0.32 * Math.sin(0.5 * x + 0.8) + 0.18 * Math.sin(1.27 * x + 2.1)) * flat(x);
const HOLE_TOP = topY(HOLE_X);
const TOP_X = Array.from({ length: 45 }, (_, i) => W - i * 0.5); // x from W down to -W
const TOP_MAX = Math.max(...TOP_X.map(topY));

const shotRange = (k: number) => [CUTS[k], CUTS[k + 1]] as const;
/** hole depth 0..1: drilled fast in the hook, drilled again in every "follow" shot, full otherwise */
const depthAt = (f: number) => {
  const k = TM.shotOf(f);
  if (k === 0) return 0.3 + 0.7 * easeOut(ramp(f, 0, 56));
  if (MOVES[k] === "follow") return 0.35 + 0.65 * easeInOut(ramp(f, CUTS[k] + 2, CUTS[k + 1] - 8));
  return 1;
};
const tipAt = (f: number): V3 => [HOLE_X, HOLE_TOP - depthAt(f) * MAX_D, FRONT];
const thermalAt = (f: number) => {
  if (thermalF === null || TM.shotOf(f) !== thermalShot) return 0;
  return 0.92 * easeInOut(ramp(f, thermalF - 6, thermalF + 6));
};

// ---------------- cameras: every shot moves from start to cut ----------------
const WIDE_A: Cam = { pos: [34, 13, 70], target: [-0.4, -14.6, 0], fov: 30 };
const WIDE_B: Cam = { pos: [30.5, 11, 63], target: [-0.4, -14.9, 0], fov: 30 };
const MOUTH: Cam = { pos: [HOLE_X + 3.2, HOLE_TOP + 4.6, FRONT + 5.4], target: [HOLE_X - 0.1, HOLE_TOP + 0.5, FRONT - 0.5], fov: 30 };
const camAt = (f: number): Cam => {
  const k = TM.shotOf(f);
  const [f0, f1] = shotRange(k);
  const t = clamp((f - f0) / Math.max(1, f1 - f0));
  switch (MOVES[k]) {
    case "wide":
      return move(f, f0, f1, WIDE_A, WIDE_B);
    case "rig": {
      // orbit the tower and push in (from the other side the second time)
      const side = OCC[k] % 2 ? -1 : 1;
      const c = orbitCam([HOLE_X, HOLE_TOP + 0.9, FRONT - 0.32], side * (1.0 - 0.65 * easeInOut(t)), 7.5 - 2.5 * easeOut(t), 1.8 - 0.8 * t, 36);
      return { ...c, pos: add3(c.pos, shake(f, 0.04, 2)) };
    }
    case "slide": {
      // slide along the cut face, across the rock layers (the other way the second time)
      const dir = OCC[k] % 2 ? -1 : 1;
      const x = -dir * 5 + dir * 8 * easeInOut(t);
      const y = -12 - 6 * ((OCC[k] * 0.37) % 1); // the grey gneiss, not the warm sediment on top
      return { pos: [x, y + 2, FRONT + 20], target: [x - dir * 1.5, y, FRONT], fov: 34 };
    }
    case "follow": {
      // track the drill tip down the cut face, a little handheld shake while it drills
      const tip = tipAt(f);
      return { pos: add3(add3(tip, [5.2, 3.6, 17]), shake(f, 0.2, 4)), target: add3(tip, [0, 1, 0]), fov: 34 };
    }
    case "heat": {
      const tip = tipAt(f);
      // not too close: a 1024 px texture on a 22-unit slab shows its pixels as blocks in a close-up
      return move(f, f0, f1, { pos: add3(tip, [3.2, 2.0, 13]), target: tip, fov: 34 }, { pos: add3(tip, [2.4, 1.3, 9.5]), target: tip, fov: 34 });
    }
    case "pull":
      return move(f, f0, f1, MOUTH, WIDE_B);
  }
};

const World: React.FC<{ f: number; thermal: number }> = ({ f, thermal }) => {
  const rockGeo = useMemo(() => extrudeProfile([[-W, BOTTOM], [W, BOTTOM], ...TOP_X.map((x) => [x, topY(x)] as [number, number])], DEPTH, 0.18), []);
  const snowGeo = useMemo(
    () => extrudeProfile([...TOP_X.map((x) => [x, topY(x) + 0.26] as [number, number]), ...[...TOP_X].reverse().map((x) => [x, topY(x) - 0.04] as [number, number])], DEPTH - 0.1),
    [],
  );
  const tex = useMemo(() => {
    const t = rockTex({ w: 1024, h: 1536, seed: 11, pal: ROCK.crust, heat: 0.35 }).clone();
    t.repeat.set(1 / (2 * W), 1 / (TOP_MAX - BOTTOM)); // the cut face's UVs are world x, y
    t.offset.set(0.5, -BOTTOM / (TOP_MAX - BOTTOM));
    t.needsUpdate = true;
    return t;
  }, []);
  // group 0 = the cut faces (rock texture, no bump: it turned into bricks up close), group 1 = the outer sides
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74 }), [tex]);
  const sideMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8d7768", bumpMap: tex, bumpScale: 1.2, roughness: 0.9 }), [tex]);
  const tower = latticeTowerGeo();
  const d = depthAt(f);
  const tipY = HOLE_TOP - d * MAX_D;
  const len = HOLE_TOP - tipY;
  const pulse = 0.75 + 0.25 * Math.sin(f * 0.45);
  const dim = 1 - 0.7 * thermal; // in the thermal view the cold rock goes dark (purple) and the heat source stays bright
  return (
    <group>
      {/* bright studio: soft neutral fill from everywhere, one warm key (the shadow key), a cool rim. The rock is
          already warm; warm fill on top of it measured +34 (rule book: +10 to +20) */}
      <hemisphereLight args={["#e2e9f5", "#727680", 2.1 * dim]} />
      <directionalLight position={[-10, 14, 22]} intensity={3.0 * dim} color="#fff3e8" />
      <directionalLight position={[14, 6, -18]} intensity={1.2} color="#bcd2ff" />
      <pointLight position={[HOLE_X, tipY, FRONT + 1.2]} intensity={5} distance={9} decay={2} color="#ff8a3c" />
      {/* the heat source for the thermal view: brightest at the tip, falling off up the hole */}
      <pointLight position={[HOLE_X, tipY + 0.2, FRONT + 0.6]} intensity={18 * thermal} distance={9} decay={2} color="#ffffff" />

      <mesh geometry={rockGeo} material={[capMat, sideMat]} />
      <mesh geometry={snowGeo}>
        <meshStandardMaterial map={snowTex()} bumpMap={snowTex()} bumpScale={6} color="#cbd3dc" roughness={0.62} />
      </mesh>
      {/* a few low drifts and site buildings for scale */}
      {([[-6.5, -2.4, 1.4, 0.9], [8.6, 2.6, 1.2, 1.2], [-2.4, 2.9, 1.6, 0.8]] as const).map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, topY(x) + 0.2, z]} scale={[sx, 0.22, sz]}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial map={snowTex()} color="#cbd3dc" roughness={0.62} />
        </mesh>
      ))}
      <mesh position={[HOLE_X + 2.4, HOLE_TOP + 0.5, 0.4]}>
        <boxGeometry args={[1.6, 0.5, 1.1]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.7} />
      </mesh>
      <mesh position={[HOLE_X - 1.9, HOLE_TOP + 0.42, -1.4]}>
        <boxGeometry args={[1.2, 0.34, 0.9]} />
        <meshStandardMaterial color="#b14a3a" roughness={0.7} />
      </mesh>

      {/* the tower over the hole: plain steel, a spinning pipe */}
      <group position={[HOLE_X, HOLE_TOP + 0.26, FRONT - 0.32]} scale={0.14}>
        <mesh geometry={tower.a}>
          <meshStandardMaterial color="#5c6670" roughness={0.55} metalness={0.55} />
        </mesh>
        <mesh geometry={tower.b}>
          <meshStandardMaterial color="#7d858c" roughness={0.6} metalness={0.5} />
        </mesh>
        <mesh position={[0, (tower.H - 1) / 2 + 0.2, 0]} rotation={[0, f * 0.35, 0]}>
          <cylinderGeometry args={[0.13, 0.13, tower.H - 1, 6, 1]} />
          <meshStandardMaterial color="#8d939a" roughness={0.35} metalness={0.6} flatShading />
        </mesh>
      </group>

      {/* the borehole on the cut face: dark groove, glowing core, soft halo, the drill tip */}
      <mesh position={[HOLE_X, (HOLE_TOP + tipY) / 2, FRONT + 0.012]}>
        <boxGeometry args={[0.3, len, 0.02]} />
        <meshBasicMaterial color="#0d0806" />
      </mesh>
      <mesh position={[HOLE_X, (HOLE_TOP + tipY) / 2, FRONT + 0.04]}>
        <boxGeometry args={[0.07, len, 0.02]} />
        <meshBasicMaterial color="#ffb070" toneMapped={false} />
      </mesh>
      <mesh position={[HOLE_X, (HOLE_TOP + tipY) / 2, FRONT + 0.06]}>
        <planeGeometry args={[1.1, len]} />
        <meshBasicMaterial map={lineGlowTex()} color="#ff7a2e" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[HOLE_X, tipY + 0.18, FRONT + 0.08]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.16, 0.38, 12]} />
        <meshStandardMaterial color="#d9dde2" metalness={0.6} roughness={0.3} emissive="#ff7a2e" emissiveIntensity={0.5} />
      </mesh>
      <sprite position={[HOLE_X, tipY, FRONT + 0.12]} scale={[2.6 * pulse, 2.6 * pulse, 1]}>
        <spriteMaterial map={dotTex()} color="#ff8a3c" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>

      {/* depth ticks on the right edge of the cut */}
      {Array.from({ length: 12 }, (_, i) => -(i + 1) * 2).map((y) => (
        <mesh key={y} position={[W - 0.45, y, FRONT + 0.02]}>
          <boxGeometry args={[y % 10 === 0 ? 0.9 : 0.5, 0.06, 0.02]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------- one number per shot, only numbers the voice says ----------------
/* The number on screen is taken from the sentence itself, so Claude can't put an unsourced number on screen
   (reference/3d-look.md, rule 6). It's the longest number in the sentence (12,262 beats 19); a sentence without a
   digit gets no number. */
const UNITS: Record<string, string> = { meters: "m", metres: "m", kilometers: "km", kilometres: "km", feet: "ft", miles: "mi", inches: "in", percent: "%", tons: "t", tonnes: "t", years: "years" };
type Stat = { from: number; land: number; value: number; prefix: string; unit: string; year: boolean };
const STATS: (Stat | null)[] = SENTENCES.map((ws) => {
  const digits = (w: Word) => w.w.replace(/[^\d]/g, "").length;
  const i = ws.reduce((best, w, j) => (digits(w) > (best < 0 ? 0 : digits(ws[best])) ? j : best), -1);
  if (i < 0) return null;
  const tok = ws[i].w.replace(/[.,!?;:]+$/, "");
  const prefix = tok.match(/^[^\d]*/)?.[0] ?? "";
  const value = Number(tok.slice(prefix.length).replace(/,/g, "").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(value)) return null;
  const next = (ws[i + 1]?.w ?? "").toLowerCase().replace(/[^a-z]/g, "");
  const after = (ws[i + 2]?.w ?? "").toLowerCase().replace(/[^a-z]/g, "");
  const unit = next === "degrees" ? (after === "celsius" ? "°C" : after === "fahrenheit" ? "°F" : "°") : UNITS[next] ?? "";
  const year = /^\d{4}$/.test(tok.slice(prefix.length)) && value >= 1000 && value <= 2100 && unit === "";
  // it comes in as the word is said (never before) and counts up while it's spoken
  return { from: ws[i].s * TM.FPS - 2, land: ws[i].e * TM.FPS + 2, value, prefix, unit, year };
});

const BigNumber: React.FC<{ f: number; s: Stat }> = ({ f, s }) => {
  const k = pop(ramp(f, s.from, s.from + 8));
  if (k <= 0.001) return null;
  const count = s.year ? s.value : s.value * easeOut(ramp(f, s.from, s.land));
  const decimals = Number.isInteger(s.value) ? 0 : 1;
  const text = s.year ? String(s.value) : decimals ? count.toFixed(decimals) : fmtInt(count);
  const landed = f >= s.land;
  const punch = landed ? 1 - ramp(f, s.land, s.land + 10) : 0;
  const font = "'Inter Tight', 'Arial Black', sans-serif";
  const stroke = { WebkitTextStroke: "14px #000", paintOrder: "stroke fill" } as React.CSSProperties;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 230, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 10,
      transform: `scale(${(0.6 + 0.4 * k) * (1 + 0.12 * punch)})`, opacity: clamp(k * 1.4) }}>
      <span style={{ fontFamily: font, fontWeight: 900, fontSize: 168, letterSpacing: -5, lineHeight: 1, color: landed ? "#FFB43B" : "#fff", fontVariantNumeric: "tabular-nums", ...stroke }}>{s.prefix + text}</span>
      {s.unit && <span style={{ fontFamily: font, fontWeight: 900, fontSize: 84, color: landed ? "#FFB43B" : "#fff", ...stroke }}>{s.unit}</span>}
    </div>
  );
};

const Grain: React.FC<{ f: number }> = ({ f }) => (
  <svg width={VW} height={VH} style={{ position: "absolute", inset: 0, mixBlendMode: "overlay", opacity: 0.14 }}>
    <filter id="grain3d">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 97} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#grain3d)" />
  </svg>
);

export const Story3D: React.FC<{ voice?: string | null }> = ({ voice = "vo.wav" }) => {
  const f = useCurrentFrame();
  const k = TM.shotOf(f);
  const cam = camAt(f);
  const thermal = thermalAt(f);
  const stat = STATS[k];
  const flash = k > 0 ? 1 - ramp(f, CUTS[k], CUTS[k] + 5) : 0;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* a cool backdrop behind the cut-away, so the warm rock pops and the grade stays near +16 warm */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 38%, #BCC5D0 0%, #919EAF 60%, #66758B 100%)" }} />
      <AbsoluteFill style={{ background: "#1a0630", opacity: thermal }} />
      <ThreeCanvas width={VW} height={VH} gl={{ antialias: true, alpha: true }} dpr={1} flat shadows>
        <Rig cam={cam} />
        <Look cam={cam} o={{ ...LOOKS[MOVES[k]], thermal }} />
        <World f={f} thermal={thermal} />
      </ThreeCanvas>
      {/* scrims so the number and the captions read on any shot, light grain */}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.16), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.22) 82%, rgba(0,0,0,0.1))" }} />
      <Grain f={f} />
      {stat && <BigNumber f={f} s={stat} />}
      {thermal > 0.05 && (
        <div style={{ position: "absolute", top: 440, left: 0, right: 0, textAlign: "center", opacity: thermal, fontFamily: "monospace", fontWeight: 700, fontSize: 34, letterSpacing: 4, color: "#fff" }}>THERMAL VIEW</div>
      )}
      <Captions words={TM.WORDS} bottom={420} accent="#FFB43B" />
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: 0.3 * flash * flash }} />}
      {voice && <Audio src={staticFile(voice)} />}
    </AbsoluteFill>
  );
};
