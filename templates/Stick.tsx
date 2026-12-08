import React from "react";

// Stickman rig drawn as SVG. Pure (no hooks). Every limb is two nested <g> groups rotated at the joint
// (shoulder/elbow, hip/knee), so a limb can never come loose from the body.
export const NAVY = "#0B1026";
export const DEEP = "#05070F";
export const WHITE = "#FFFFFF";
export const CORAL = "#D97757";
export const CYAN = "#5EE6FF";

export type Pose = { aL: [number, number]; aR: [number, number]; lL: [number, number]; lR: [number, number]; lean?: number; head?: number };
export type Mouth = "smile" | "flat" | "o" | "scream" | "worried" | "grin";

export const lerpPose = (a: Pose, b: Pose, t: number): Pose => {
  const m = (x: number, y: number) => x + (y - x) * t;
  const p = (x: [number, number], y: [number, number]): [number, number] => [m(x[0], y[0]), m(x[1], y[1])];
  return { aL: p(a.aL, b.aL), aR: p(a.aR, b.aR), lL: p(a.lL, b.lL), lR: p(a.lR, b.lR), lean: m(a.lean ?? 0, b.lean ?? 0), head: m(a.head ?? 0, b.head ?? 0) };
};

export const STAND: Pose = { aL: [14, 6], aR: [-14, -6], lL: [7, 0], lR: [-7, 0] };
// walk cycle: phase in turns (1 = two steps). Legs swing opposite, the knee bends on the back swing, arms counter-swing.
export const walk = (ph: number): Pose => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  return { lL: [30 * s, Math.max(0, -c) * 42], lR: [-30 * s, Math.max(0, c) * 42], aL: [-34 * s, -18 - 10 * s], aR: [34 * s, -18 + 10 * s], lean: -5, head: 2 };
};
// blink: closed for ~4 frames at each listed frame
export const blinkAt = (f: number, at: number[]) => Math.max(0, ...at.map((a) => 1 - Math.abs(f - a - 2) / 2.5));

// one limb segment along +y, optional noodle wobble that is zero at both ends (joints stay attached)
const Seg: React.FC<{ L: number; wob?: number; ph?: number; waves?: number; c: string; sw: number }> = ({ L, wob = 0, ph = 0, waves = 1.5, c, sw }) => {
  const N = wob ? 18 : 1;
  let d = "M0 0";
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    d += ` L${(wob * Math.sin(Math.PI * t) * Math.sin(Math.PI * 2 * waves * t + ph)).toFixed(1)} ${(L * t).toFixed(1)}`;
  }
  return <path d={d} stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
};

export type StickProps = {
  pose?: Pose;
  stretch?: number; // 0 = normal. Tidal stretch: lower legs grow most, the head least ("feet pulled harder than the head")
  wob?: number; // noodle wobble amplitude in px
  wobPh?: number;
  c?: string; // line colour
  bg?: string; // head fill (hides lines behind the head)
  blink?: number;
  mouth?: Mouth;
  eye?: number; // eye size, 1 = normal
  look?: [number, number];
  brow?: number; // -1 worried .. 1 angry, 0 none
  squash?: number; // 1 = none; <1 squashed, >1 stretched, volume kept
  anchor?: "feet" | "head";
  handR?: React.ReactNode;
  handL?: React.ReactNode;
  neck?: React.ReactNode; // drawn at the shoulders (the friend's scarf)
  sw?: number;
  headOnly?: boolean;
};

export const dims = (k: number) => ({
  legU: 75 * (1 + 1.5 * k),
  legL: 75 * (1 + 2.2 * k),
  torso: 130 * (1 + 0.9 * k),
  arm: 62 * (1 + 0.35 * k),
  rx: 54 * Math.max(0.72, 1 - 0.07 * k),
  ry: 54 * (1 + 0.22 * k),
});
export const bodyLen = (k: number) => { const d = dims(k); return d.legU + d.legL + d.torso + d.ry * 2; };

export const Stick: React.FC<StickProps> = ({ pose = STAND, stretch = 0, wob = 0, wobPh = 0, c = WHITE, bg = NAVY, blink = 0, mouth = "smile", eye = 1, look = [0, 0], brow = 0, squash = 1, anchor = "feet", handR, handL, neck, sw: sw0 = 17, headOnly = false }) => {
  const d = dims(stretch);
  const sw = Math.max(12, sw0 * (1 - 0.08 * stretch));
  const hipY = -(d.legU + d.legL);
  const headCy = -d.torso - d.ry + 4;
  const sx = 1 / Math.sqrt(squash);
  const off = anchor === "head" ? -(hipY + headCy) : 0;
  const leg = (side: -1 | 1, a: [number, number], ph: number) => (
    <g transform={`translate(${side * 10} 0) rotate(${a[0]})`}>
      <Seg L={d.legU} wob={wob} ph={wobPh + ph} c={c} sw={sw} />
      <g transform={`translate(0 ${d.legU}) rotate(${a[1]})`}>
        <Seg L={d.legL} wob={wob * 1.3} ph={wobPh + ph + 1.3} waves={2} c={c} sw={sw} />
        <path d={`M0 ${d.legL} l${side * 4 + 22} 0`} stroke={c} strokeWidth={sw} strokeLinecap="round" />
      </g>
    </g>
  );
  const arm = (side: -1 | 1, a: [number, number], hand?: React.ReactNode) => (
    <g transform={`translate(0 ${-d.torso + 34}) rotate(${a[0]})`}>
      <Seg L={d.arm} wob={wob * 0.25} ph={wobPh + side} c={c} sw={sw} />
      <g transform={`translate(0 ${d.arm}) rotate(${a[1]})`}>
        <Seg L={d.arm} wob={wob * 0.25} ph={wobPh + side + 2} c={c} sw={sw} />
        <g transform={`translate(0 ${d.arm})`}>
          <circle r={sw * 0.78} fill={c} />
          {hand}
        </g>
      </g>
    </g>
  );
  const ey = 9.5 * eye * Math.max(0.08, 1 - blink);
  return (
    <g transform={`translate(0 ${off})`}>
      <g transform={`scale(${sx} ${squash})`}>
        <g transform={`translate(0 ${hipY})`}>
          {headOnly ? null : leg(-1, pose.lL, 0)}
          {headOnly ? null : leg(1, pose.lR, 2.1)}
          <g transform={`rotate(${pose.lean ?? 0})`}>
            {headOnly ? null : arm(-1, pose.aL, handL)}
            <g transform="rotate(180)" opacity={headOnly ? 0 : 1}>
              <Seg L={d.torso} wob={wob * 0.8} ph={wobPh + 0.7} waves={1.5} c={c} sw={sw} />
            </g>
            {headOnly ? null : arm(1, pose.aR, handR)}
            {neck ? <g transform={`translate(0 ${-d.torso + 8})`}>{neck}</g> : null}
            <g transform={`translate(0 ${headCy}) rotate(${pose.head ?? 0})`}>
              <ellipse rx={d.rx} ry={d.ry} fill={bg} stroke={c} strokeWidth={sw} />
              <ellipse cx={-18 + look[0]} cy={-8 + look[1]} rx={6.5 * eye} ry={ey} fill={c} />
              <ellipse cx={18 + look[0]} cy={-8 + look[1]} rx={6.5 * eye} ry={ey} fill={c} />
              {brow !== 0 ? (
                <g stroke={c} strokeWidth={5} strokeLinecap="round">
                  <path d={`M-28 ${-28 - brow * 6} L-10 ${-28 + brow * 6}`} />
                  <path d={`M28 ${-28 - brow * 6} L10 ${-28 + brow * 6}`} />
                </g>
              ) : null}
              <g stroke={c} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" transform={`translate(${look[0] * 0.5} ${look[1] * 0.5})`}>
                {mouth === "smile" ? <path d="M-16 16 Q0 31 16 16" /> : null}
                {mouth === "flat" ? <path d="M-14 22 L14 22" /> : null}
                {mouth === "worried" ? <path d="M-15 27 Q0 14 15 27" /> : null}
                {mouth === "o" ? <ellipse cx={0} cy={23} rx={8} ry={10} /> : null}
                {mouth === "scream" ? <ellipse cx={0} cy={24} rx={13} ry={17 + stretch * 3} fill={CORAL} /> : null}
                {mouth === "grin" ? <path d="M-18 14 Q0 40 18 14 Z" fill={c} /> : null}
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  );
};
