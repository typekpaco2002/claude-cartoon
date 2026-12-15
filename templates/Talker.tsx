import React from "react";
import { Img, staticFile } from "remotion";
import POSES from "../public/poses/poses.json";

/* claude-cartoon · Talker: a talking character from your own drawing, $0 per video.
   - poses: public/poses/pose_<name>.png + poses.json from scripts/poses_cut.py (heads lined up, mouth painted out)
   - mouth: Rhubarb cues (scripts/lipsync.py) -> nine SVG mouths drawn at the same spot on every pose (no pasted pictures, no flicker)
   - head: an SVG feDisplacementMap bends the picture at the neck (maps from scripts/neck_maps.py), so the head tilts and nods
   - blinks on an irregular rhythm, breathing, a little squash on every pose change
   Usage (inside a composition):
     const st = talkerState(t, CUES, WORDS, PLAN);       // PLAN = [{ at: seconds, pose: "up" }, ...]
     <Talker id="me" st={st} x={960} y={500} s={0.9} />   // (x, y) = where the eye midpoint lands, s = scale of the 1400x1300 pose
   Restyle the mouths (INK, INNER, TONGUE, TEETH, SKIN_LINE) to match your drawing's outline colour and width. */

export type Cue = { start: number; end: number; value: string };
const INK = "#1F1A17", INNER = "#5A1A10", TONGUE = "#E0715E", TEETH = "#FFFCF6", SKIN_LINE = "#D98A62";

export const Mouth: React.FC<{ v: string }> = ({ v }) => {
  const open: Record<string, [number, number, number, number, boolean]> = {
    // w, h, teeth (share of height from the top), tongue (share of height), round
    B: [74, 20, 0.5, 0, false], C: [72, 36, 0.26, 0.3, false], D: [80, 54, 0.2, 0.34, false],
    E: [56, 40, 0.18, 0.3, true], F: [30, 28, 0, 0, true], G: [66, 22, 0.62, 0, false], H: [70, 40, 0.2, 0, false],
  };
  if (v === "A" || v === "X" || !open[v]) {
    const w = v === "A" ? 64 : 78, smile = v === "A" ? 1 : 5;
    return (
      <g>
        <path d={`M${-w / 2},0 Q0,${smile} ${w / 2},0`} stroke={INK} strokeWidth={6.5} fill="none" strokeLinecap="round" />
        <path d={`M-14,15 Q0,19 14,15`} stroke={SKIN_LINE} strokeWidth={4} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const [w, h, teeth, tongue, round] = open[v];
  const shape = round
    ? `M0,${-h / 2} C${w * 0.56},${-h / 2} ${w * 0.56},${h / 2} 0,${h / 2} C${-w * 0.56},${h / 2} ${-w * 0.56},${-h / 2} 0,${-h / 2} Z`
    : `M${-w / 2},${-h * 0.32} Q0,${-h * 0.62} ${w / 2},${-h * 0.32} Q${w / 2 + 3},${h / 2} 0,${h / 2} Q${-w / 2 - 3},${h / 2} ${-w / 2},${-h * 0.32} Z`;
  const id = `m${v}`;
  return (
    <g>
      <defs><clipPath id={id}><path d={shape} /></clipPath></defs>
      <path d={shape} fill={INNER} />
      <g clipPath={`url(#${id})`}>
        {tongue > 0 ? <ellipse cx={0} cy={h / 2} rx={w * 0.34} ry={h * tongue * 1.3} fill={TONGUE} /> : null}
        {v === "H" ? <ellipse cx={0} cy={-h * 0.12} rx={w * 0.2} ry={h * 0.22} fill={TONGUE} /> : null}
        {teeth > 0 ? <rect x={-w} y={-h} width={w * 2} height={h / 2 + h * teeth} fill={TEETH} /> : null}
      </g>
      <path d={shape} fill="none" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      {v === "G" ? <path d={`M${-w * 0.36},${h / 2 + 7} Q0,${h / 2 + 13} ${w * 0.36},${h / 2 + 7}`} stroke={SKIN_LINE} strokeWidth={4} fill="none" strokeLinecap="round" /> : null}
    </g>
  );
};

type PoseMeta = { mouth: number[]; eyes: { x: number; y: number; w: number; h: number; lid: number[] }[]; skin: number[] };
export const PM = POSES as unknown as { w: number; h: number; poses: Record<string, PoseMeta> };
export const POSE_NAMES = Object.keys(PM.poses);
const ROT_M = 650; // printed by scripts/neck_maps.py
const NO_BLINK = new Set<string>([]); // poses whose eyes look sideways, where the drawn lids would not fit

export type ToonState = { pose: string; since: number; cue: string; tilt: number; nod: number; blink: boolean; breathe: number };

export const cueAt = (cues: Cue[], t: number) => {
  let lo = 0, hi = cues.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].end <= t) lo = m + 1; else if (cues[m].start > t) hi = m - 1; else return cues[m].value; }
  return "X";
};

/* the character; (x, y) = where the eye midpoint lands on screen, s = scale of the 1400x1300 pose */
export const Talker: React.FC<{ id: string; st: ToonState; x: number; y: number; s: number; flip?: boolean; mouth?: boolean; src?: (pose: string) => string; shadow?: boolean; o?: number }> = ({
  id, st, x, y, s, flip, mouth = true, src = (p) => `poses/pose_${p}.png`, shadow = true, o = 1 }) => {
  const P = PM.poses[st.pose] ?? PM.poses[POSE_NAMES[0]];
  const squash = Math.max(0, 1 - st.since / 0.2);
  const lid = P.eyes.map((e) => e.lid).reduce((m, l) => (l[0] + l[1] + l[2] > m[0] + m[1] + m[2] ? l : m));
  const rotScale = (Math.max(-3.2, Math.min(3.2, st.tilt)) * Math.PI) / 180 * 2 * ROT_M;
  const fid = `neck_${id}`;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: PM.w, height: PM.h, transformOrigin: "0 0", opacity: o,
      transform: `translate(${x - 700 * s}px, ${y - 400 * s}px) scale(${s})` }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id={fid} x={0} y={0} width={PM.w} height={PM.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={staticFile("poses/map_rot.png")} x={0} y={0} width={PM.w} height={PM.h} preserveAspectRatio="none" result="rot" />
            <feDisplacementMap in="SourceGraphic" in2="rot" scale={rotScale} xChannelSelector="R" yChannelSelector="G" result="r1" />
            <feImage href={staticFile("poses/map_nod.png")} x={0} y={0} width={PM.w} height={PM.h} preserveAspectRatio="none" result="nod" />
            <feDisplacementMap in="r1" in2="nod" scale={st.nod * 2} xChannelSelector="R" yChannelSelector="G" result="r2" />
            <feGaussianBlur in="r2" stdDeviation={0.45} />
          </filter>
        </defs>
      </svg>
      {/* body: breathing + a little squash on a pose change, pivot at the belt */}
      <div style={{ position: "absolute", inset: 0, transformOrigin: "700px 1300px",
        transform: `translateY(${-3 * st.breathe}px) scale(${(1 + 0.02 * squash) * (flip ? -1 : 1)}, ${1 - 0.025 * squash + 0.006 * st.breathe})`,
        filter: shadow ? "drop-shadow(0 18px 30px rgba(10,6,20,.45))" : undefined }}>
        <div style={{ position: "absolute", inset: 0, filter: `url(#${fid})` }}>
          <Img src={staticFile(src(st.pose))} style={{ position: "absolute", width: PM.w, height: PM.h }} />
          <svg width={PM.w} height={PM.h} style={{ position: "absolute", left: 0, top: 0 }}>
            {mouth ? <g transform={`translate(${P.mouth[0]},${P.mouth[1]}) scale(${P.mouth[2] / 84})`}><Mouth v={st.cue} /></g> : null}
            {st.blink && !NO_BLINK.has(st.pose) ? P.eyes.map((e, j) => (
              <g key={j}>
                <ellipse cx={e.x} cy={e.y} rx={e.w / 2 + 8} ry={e.h / 2 + 7} fill={`rgb(${lid.join(",")})`} />
                <path d={`M${e.x - e.w / 2 - 2},${e.y + 2} Q${e.x},${e.y + 10} ${e.x + e.w / 2 + 2},${e.y + 2}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
              </g>
            )) : null}
          </svg>
        </div>
      </div>
    </div>
  );
};

/* the nine Rhubarb shapes, for the "nine mouths" beat */
export const MouthRow: React.FC<{ x: number; y: number; k: number; on?: string; gap?: number; s?: number }> = ({ x, y, k, on, gap = 150, s = 1.3 }) => (
  <svg style={{ position: "absolute", left: x, top: y, overflow: "visible", opacity: k }} width={gap * 9} height={120}>
    {["X", "A", "B", "C", "D", "E", "F", "G", "H"].map((v, i) => (
      <g key={v} transform={`translate(${gap * i + gap / 2},50)`}>
        <rect x={-gap / 2 + 8} y={-50} width={gap - 16} height={120} rx={18} fill={on === v ? "#FFE3D6" : "#FFF7F2"} stroke={on === v ? "#D97757" : "rgba(0,0,0,.08)"} strokeWidth={on === v ? 5 : 2} />
        <g transform={`translate(0,-4) scale(${s})`}><Mouth v={v} /></g>
        <text x={0} y={58} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight={700} fontSize={22} fill="#8A7D74">{v}</text>
      </g>
    ))}
  </svg>
);

/* motion from the voice: tilt and nod on the bigger words, blinks on an irregular rhythm, breathing; all deterministic */
type Wd = { w: string; s: number; e: number };
const KEYW = new Set(["never", "nothing", "every", "free", "exactly", "whole", "same", "only", "stop", "best", "worst", "all", "no"]); // add your script's stressed words
export const motionAt = (t: number, W: Wd[]) => {
  let tilt = 0.9 * Math.sin(t * 0.83) + 0.5 * Math.sin(t * 1.9 + 1.3), nod = 0;
  // stressed words: long ones or key words; each adds a damped bump (alternating side)
  let lo = 0, hi = W.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (W[m].s <= t) lo = m; else hi = m - 1; }
  for (let i = Math.max(0, lo - 4); i <= lo; i++) {
    const w = W[i], d = t - w.s;
    if (d < 0 || d > 1.2) continue;
    const key = KEYW.has(w.w.toLowerCase().replace(/[^a-z]/g, "")) || w.e - w.s > 0.42;
    if (!key) continue;
    const env = Math.sin(Math.min(1, d / 0.18) * Math.PI / 2) * Math.exp(-Math.max(0, d - 0.18) * 3.2);
    tilt += (i % 2 ? 2.2 : -2.2) * env;
    nod += 7 * env;
  }
  return { tilt, nod };
};
const frac = (x: number) => x - Math.floor(x);
const BL: number[] = [];
for (let i = 0, b = 1.3; b < 1500; i++) { BL.push(b); if (frac(Math.sin(i * 91.7) * 43758.5) < 0.2) BL.push(b + 0.3); b += 2.2 + 3.2 * frac(Math.sin(i * 53.3 + 1) * 23421.6); }
export const blinkAt = (t: number) => {
  let lo = 0, hi = BL.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (BL[m] <= t) lo = m; else hi = m - 1; }
  return t >= BL[lo] && t < BL[lo] + 0.13;
};

/* everything the Talker needs at time t */
export const talkerState = (t: number, cues: Cue[], words: Wd[], plan: { at: number; pose: string }[]): ToonState => {
  let i = 0; while (i + 1 < plan.length && plan[i + 1].at <= t) i++;
  const { tilt, nod } = motionAt(t, words);
  return { pose: plan[i].pose, since: t - plan[i].at, cue: cueAt(cues, t), tilt, nod, blink: blinkAt(t), breathe: Math.sin(t * 1.55) };
};
