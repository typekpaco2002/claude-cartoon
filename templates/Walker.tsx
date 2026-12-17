import React from "react";
import { Img, staticFile } from "remotion";
import RIG from "./rig.json";

/* claude-cartoon · Walker: a cut-out puppet that walks, made from ONE image-model picture of separate side-view parts (scripts/kit_cut.py).
   Nothing is redrawn per frame: the same 12 cut parts are moved by code, so the face is identical in every frame.
   - legs: the feet are planned on the ground (stance: the foot is planted and slides back exactly as fast as the body moves forward, so it
     never skates; swing: it lifts on an arc), then 2-bone IK finds the knee (knee always bends forward)
   - the hip height comes from the legs (the body is highest when the standing leg is straight under it, lowest at the contact)
   - heel strike (toe up) and toe-off (the shoe rolls over its toe), arms swing opposite to the legs with a little elbow bend
   - far limbs drawn behind and a bit darker, the torso/hem covers the tops of the thighs
   - optional side-view lip-sync (cue from scripts/lipsync.py + painted-out mouth from scripts/head_mouth.py)
   Units: pixels of the kit picture; the component scales them with s. (x, groundY) = hip x and ground level y on screen. */

type J = [number, number];
type Part = { w: number; h: number; joints: Record<string, J> };
const R = RIG as unknown as { parts: Record<string, Part> };
const P = R.parts;
const d2 = (a: J, b: J) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const ang = (a: J, b: J) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const rot = (v: J, th: number): J => [v[0] * Math.cos(th) - v[1] * Math.sin(th), v[0] * Math.sin(th) + v[1] * Math.cos(th)];
const add = (a: J, b: J): J => [a[0] + b[0], a[1] + b[1]];
const sub = (a: J, b: J): J => [a[0] - b[0], a[1] - b[1]];
const DEG = Math.PI / 180;
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export const L1 = d2(P.thigh0.joints.hip, P.thigh0.joints.knee);
export const L2 = d2(P.shin0.joints.knee, P.shin0.joints.ankle);
const SH = P.shoe0.joints;
export const ANKLE_H = SH.heel[1] - SH.ankle[1]; // ankle above the sole
const TOE: J = sub(SH.toe, SH.ankle); // toe from the ankle, in the shoe picture (flat)
const HEEL: J = [SH.heel[0] - SH.ankle[0] - 55, SH.heel[1] - SH.ankle[1]]; // the back of the sole

export type WalkOpts = {
  stride?: number; // how far a foot travels under the body per step, kit px
  period?: number; // seconds per full cycle (two steps)
  duty?: number; // share of the cycle a foot is on the ground
  lift?: number; // how high the swinging foot lifts, kit px
  arm?: number; // arm swing, degrees
  lean?: number; // forward lean, degrees
  reach?: number; // the longest the leg may get, share of L1 + L2 (keeps a soft knee)
  roll?: number; // 0..1 heel strike / toe-off roll (0 when standing still)
};
const DEF: Required<WalkOpts> = { stride: 380, period: 1.05, duty: 0.6, lift: 70, arm: 22, lean: 3, reach: 0.975, roll: 1 };
export const walkSpeed = (o: WalkOpts = {}) => { const q = { ...DEF, ...o }; return q.stride / (q.period * q.duty); }; // kit px per second

/* the foot of one leg at cycle phase u: ankle position relative to the hip's x and to the ground (y = 0 is the ground), plus shoe pitch */
const footAt = (u: number, q: Required<WalkOpts>): { a: J; pitch: number } => {
  const half = q.stride / 2;
  const flat = (rx: number): J => [rx, -ANKLE_H];
  const stance = (s: number): { a: J; pitch: number } => {
    const rx = half - q.stride * s;
    const a0 = flat(rx);
    if (s < 0.14) { // rolling down onto the heel
      const p = -16 * q.roll * (1 - smooth(s / 0.14)) * DEG;
      const heel = add(a0, HEEL);
      return { a: add(heel, rot(sub(a0, heel), p)), pitch: p };
    }
    if (s > 0.62) { // rolling over the toe
      const p = 30 * q.roll * Math.pow((s - 0.62) / 0.38, 1.4) * DEG;
      const toe = add(a0, TOE);
      return { a: add(toe, rot(sub(a0, toe), p)), pitch: p };
    }
    return { a: a0, pitch: 0 };
  };
  if (u < q.duty) return stance(u / q.duty);
  const s = (u - q.duty) / (1 - q.duty);
  const A = stance(0.9999), B = stance(0);
  const e = smooth(s);
  const ax = A.a[0] + (B.a[0] - A.a[0]) * e;
  const ay = A.a[1] + (B.a[1] - A.a[1]) * s - q.lift * Math.sin(Math.PI * Math.pow(s, 0.85));
  const pitch = A.pitch + (B.pitch - A.pitch) * smooth(clamp01(s * 1.25));
  return { a: [ax, ay], pitch };
};

/* knee from hip and ankle (2-bone IK), knee in front (+x) */
const knee = (H: J, A: J): J => {
  const d = Math.min(d2(H, A), L1 + L2 - 0.5);
  const al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const ph = ang(H, A);
  return add(H, [L1 * Math.cos(ph - al), L1 * Math.sin(ph - al)]);
};

export type Pose = {
  hip: J; lean: number; legs: { H: J; K: J; A: J; pitch: number }[]; arms: { S: J; up: number; fore: number }[]; neck: J; head: number; phase: number;
};

/* the whole body at time t (seconds); hip x = 0, ground y = 0 */
export const walkPose = (t: number, o: WalkOpts = {}, phase0 = 0): Pose => {
  const q = { ...DEF, ...o };
  const ph = (((t / q.period + phase0) % 1) + 1) % 1;
  const us = [ph, (ph + 0.5) % 1]; // leg 0 = near, leg 1 = far
  const feet = us.map((u) => footAt(u, q));
  const L = (L1 + L2) * q.reach;
  let hy = -Infinity;
  for (const f of feet) hy = Math.max(hy, f.a[1] - Math.sqrt(Math.max(0, L * L - f.a[0] * f.a[0])));
  const hipY = hy;
  const wk = Math.min(1, q.arm / DEF.arm);
  const lean = (q.lean + 1.2 * wk * Math.sin(4 * Math.PI * ph - 0.6)) * DEG;
  const hip: J = [0, hipY];
  const T = P.torso.joints;
  const fromHip = (j: J) => add(hip, rot(sub(j, T.hip), lean));
  const S = fromHip(T.shoulder);
  const neck = fromHip(T.neck);
  const legs = feet.map((f, i) => {
    const H: J = i === 0 ? hip : add(hip, [-6, -4]);
    return { H, K: knee(H, f.a), A: f.a, pitch: f.pitch };
  });
  const arms = us.map((u) => {
    const sw = Math.cos(2 * Math.PI * u);
    return { S, up: (q.arm * sw - 2) * DEG, fore: -(10 + 22 * wk * Math.max(0, -sw)) * DEG };
  });
  return { hip, lean, legs, arms, neck, head: lean * 0.4 - 1.5 * wk * DEG * Math.sin(4 * Math.PI * ph), phase: ph };
};

const Piece: React.FC<{ name: string; j: string; W: J; th: number; dark?: boolean; dir: string }> = ({ name, j, W, th, dark, dir }) => {
  const p = P[name], J0 = p.joints[j];
  return (
    <Img src={staticFile(`${dir}/parts/${name}.png`)} style={{ position: "absolute", left: W[0] - J0[0], top: W[1] - J0[1], width: p.w, height: p.h,
      transformOrigin: `${J0[0]}px ${J0[1]}px`, transform: `rotate(${th}rad)`, filter: dark ? "brightness(0.8) saturate(0.95)" : undefined }} />
  );
};
const along = (name: string, a: string, b: string, A: J, B: J) => ang(A, B) - ang(P[name].joints[a], P[name].joints[b]);

/* side-view mouth drawn in code on the head picture (the drawn mouth line is painted out: scripts/head_mouth.py).
   Rhubarb cue letters: A/X closed, B slightly open with teeth, C open, D wide, E rounder, F teeth on the lip, G/H in between. */
const INK = "#1F1A17", INNER = "#5A1A10", TEETH = "#FFFCF6", TONGUE = "#D9705C";
const MO: Record<string, [number, number, number]> = { B: [5, 0.6, 0], C: [10, 0.35, 0], D: [16, 0.25, 0], E: [11, 0.3, 9], F: [4, 0.8, 0], G: [6, 0.5, 0], H: [9, 0.3, 0] };
export const SideMouth: React.FC<{ v: string }> = ({ v }) => {
  const M = (P.head as unknown as { mouth?: { corner: J; front: J } }).mouth;
  if (!M) return null;
  const [cx, cy] = M.corner, [fx, fy] = M.front;
  const o = MO[v];
  if (!o) return <path d={`M${cx},${cy} Q${(cx + fx) / 2},${fy + 3} ${fx},${fy}`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
  const [h, teeth, narrow] = o;
  const c0 = cx + narrow;
  const top = `M${c0},${cy + 1} Q${(c0 + fx) / 2},${fy - 2} ${fx},${fy - 1}`;
  const shape = `${top} Q${fx - 2},${fy + h} ${(c0 + fx) / 2 + 2},${fy + h * 0.95} Q${c0 + 2},${cy + h * 0.6} ${c0},${cy + 1} Z`;
  return (
    <g>
      <defs><clipPath id={`sm${v}`}><path d={shape} /></clipPath></defs>
      <path d={shape} fill={INNER} />
      <g clipPath={`url(#sm${v})`}>
        <rect x={c0 - 4} y={cy - 6} width={fx - c0 + 8} height={6 + h * teeth} fill={TEETH} />
        {h > 8 ? <ellipse cx={(c0 + fx) / 2} cy={fy + h} rx={(fx - c0) * 0.35} ry={h * 0.35} fill={TONGUE} /> : null}
      </g>
      <path d={shape} fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    </g>
  );
};

const Head: React.FC<{ W: J; th: number; dir: string; cue?: string }> = ({ W, th, dir, cue }) => {
  if (cue === undefined) return <Piece dir={dir} name="head" j="neck" W={W} th={th} />;
  const p = P.head, J0 = p.joints.neck;
  return (
    <div style={{ position: "absolute", left: W[0] - J0[0], top: W[1] - J0[1], width: p.w, height: p.h, transformOrigin: `${J0[0]}px ${J0[1]}px`, transform: `rotate(${th}rad)` }}>
      <Img src={staticFile(`${dir}/parts/head_nomouth.png`)} style={{ position: "absolute", left: 0, top: 0, width: p.w, height: p.h }} />
      <svg width={p.w} height={p.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><SideMouth v={cue} /></svg>
    </div>
  );
};

export const PuppetBody: React.FC<{ pose: Pose; dir?: string; debug?: boolean; cue?: string }> = ({ pose, dir = "puppet", debug, cue }) => {
  const leg = (i: number) => {
    const g = pose.legs[i], k = String(i), dark = i === 1;
    return (
      <React.Fragment key={`leg${i}`}>
        <Piece dir={dir} name={`shoe${k}`} j="ankle" W={g.A} th={g.pitch} dark={dark} />
        <Piece dir={dir} name={`shin${k}`} j="knee" W={g.K} th={along(`shin${k}`, "knee", "ankle", g.K, g.A)} dark={dark} />
        <Piece dir={dir} name={`thigh${k}`} j="hip" W={g.H} th={along(`thigh${k}`, "hip", "knee", g.H, g.K)} dark={dark} />
      </React.Fragment>
    );
  };
  const arm = (i: number) => {
    const a = pose.arms[i], k = String(i), dark = i === 1;
    const ua = P[`uarm${k}`].joints, base = ang(ua.shoulder, ua.elbow);
    const th = Math.PI / 2 - base + a.up + pose.lean * 0.5;
    const E = add(a.S, rot(sub(ua.elbow, ua.shoulder), th));
    const fa = P[`farm${k}`].joints, fbase = ang(fa.elbow, fa.hand);
    const th2 = Math.PI / 2 - fbase + a.up + a.fore + pose.lean * 0.5;
    return (
      <React.Fragment key={`arm${i}`}>
        <Piece dir={dir} name={`farm${k}`} j="elbow" W={E} th={th2} dark={dark} />
        <Piece dir={dir} name={`uarm${k}`} j="shoulder" W={a.S} th={th} dark={dark} />
      </React.Fragment>
    );
  };
  return (
    <>
      {arm(1)}
      {leg(1)}
      {leg(0)}
      <Head dir={dir} W={pose.neck} th={pose.head} cue={cue} />
      <Piece dir={dir} name="torso" j="hip" W={pose.hip} th={pose.lean} />
      {arm(0)}
      {debug ? pose.legs.map((g, i) => [g.H, g.K, g.A].map((p, m) => (
        <div key={`${i}${m}`} style={{ position: "absolute", left: p[0] - 9, top: p[1] - 9, width: 18, height: 18, borderRadius: 9, background: i ? "#2F6BFF" : "#E5352B" }} />
      ))) : null}
    </>
  );
};

/* the puppet on screen: hip at (x, groundY) in screen px, scale s, walking at time t. amt 0..1 blends from standing still to a full walk
   (stride, lift and arm swing scale with it; move x by walkSpeed(o) * amt yourself). cue = Rhubarb mouth letter, or undefined for the
   drawn mouth. */
export const Walker: React.FC<{ t: number; x: number; groundY: number; s: number; o?: WalkOpts; amt?: number; phase0?: number; flip?: boolean; debug?: boolean; dir?: string; cue?: string }> = ({
  t, x, groundY, s, o, amt = 1, phase0 = 0, flip, debug, dir, cue }) => {
  const q = { ...DEF, ...o };
  const k = Math.max(0.0001, amt);
  const pose = walkPose(t, { ...q, stride: q.stride * k, lift: q.lift * k, arm: q.arm * k, roll: Math.min(1, k * 1.2), lean: q.lean * Math.min(1, k * 1.5) }, phase0);
  return (
    <div style={{ position: "absolute", left: x, top: groundY, width: 0, height: 0, transform: `scale(${flip ? -s : s}, ${s})`, transformOrigin: "0 0" }}>
      <PuppetBody pose={pose} debug={debug} dir={dir} cue={cue} />
    </div>
  );
};
