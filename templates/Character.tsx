import React from "react";

// Flat 2D rig drawn as SVG. Pure (no Remotion hooks) so it can also be exported to a static .svg file.
// Origin = between the feet. Every limb is its own <g> rotated around its joint (shoulder, elbow, hip, knee).

export const INK = "#1F1A17";
export const CREAM = "#FBF3E6";
export const CORAL = "#D97757";
export const PEACH = "#F8DFD1";
export const SKIN = "#FFD9B8";
export const MUSTARD = "#E9B44C";
export const TEAL = "#2E6F73";
export const NAVY = "#2C3E66";
export const BRONZE = "#8A5A44";
export const CASH = "#7FB069";

export type Pose = {
  armL?: number; // shoulder angle in degrees, 0 = hanging down, + = forward/up (towards facing)
  armR?: number;
  elbowL?: number;
  elbowR?: number;
  legL?: number; // hip angle
  legR?: number;
  kneeL?: number;
  kneeR?: number;
};

export type CharacterProps = {
  x: number;
  y: number;
  s?: number;
  facing?: 1 | -1;
  coat?: string;
  hat?: "top" | "bowler" | "kepi" | "none";
  mustache?: boolean;
  pose?: Pose;
  bob?: number; // body offset (px, up is negative)
  lean?: number; // degrees
  squash?: number; // 1 = normal; <1 squashed, >1 stretched (volume kept)
  blink?: number; // 0 open .. 1 closed
  wink?: number; // right eye only
  mouth?: "smile" | "grin" | "o" | "flat" | "worried";
  talk?: number; // 0..1 mouth open
  blush?: number; // 0..1
  brow?: number; // raise in px
  hand?: React.ReactNode; // drawn in the right hand
  handL?: React.ReactNode;
};

const LIMB = 17;

const Limb: React.FC<{ a: number; b: number; l1: number; l2: number; color?: string; end?: React.ReactNode }> = ({
  a,
  b,
  l1,
  l2,
  color = INK,
  end,
}) => (
  <g transform={`rotate(${a})`}>
    <line x1={0} y1={0} x2={0} y2={l1} stroke={color} strokeWidth={LIMB} strokeLinecap="round" />
    <g transform={`translate(0 ${l1}) rotate(${b})`}>
      <line x1={0} y1={0} x2={0} y2={l2} stroke={color} strokeWidth={LIMB} strokeLinecap="round" />
      <g transform={`translate(0 ${l2})`}>{end}</g>
    </g>
  </g>
);

export const Character: React.FC<CharacterProps> = ({
  x,
  y,
  s = 1,
  facing = 1,
  coat = CORAL,
  hat = "none",
  mustache = false,
  pose = {},
  bob = 0,
  lean = 0,
  squash = 1,
  blink = 0,
  wink = 0,
  mouth = "smile",
  talk = 0,
  blush = 0,
  brow = 0,
  hand,
  handL,
}) => {
  const p = { armL: 8, armR: -8, elbowL: 8, elbowR: -8, legL: 4, legR: -4, kneeL: 0, kneeR: 0, ...pose };
  const sx = 1 / Math.sqrt(squash);
  const eyeY = -405;
  const eye = (cx: number, closed: number) =>
    closed > 0.6 ? (
      <path d={`M ${cx - 13} ${eyeY} Q ${cx} ${eyeY + 9} ${cx + 13} ${eyeY}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
    ) : (
      <g>
        <ellipse cx={cx} cy={eyeY} rx={12} ry={17 * (1 - closed)} fill={INK} />
        <circle cx={cx + 4} cy={eyeY - 6 * (1 - closed)} r={4} fill="#fff" />
      </g>
    );
  const mo = 6 + talk * 22;
  const mouthEl =
    mouth === "o" ? (
      <ellipse cx={12} cy={-350} rx={13} ry={10 + talk * 10} fill={INK} />
    ) : mouth === "flat" ? (
      <line x1={-8} y1={-352} x2={30} y2={-352} stroke={INK} strokeWidth={7} strokeLinecap="round" />
    ) : mouth === "worried" ? (
      <path d="M -6 -344 Q 12 -362 32 -344" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
    ) : mouth === "grin" ? (
      <path d={`M -22 -362 Q 12 ${-330 + mo} 46 -362 Z`} fill={INK} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    ) : (
      <path d={`M -14 -360 Q 12 ${-338 + talk * 14} 38 -360`} stroke={INK} strokeWidth={7} fill={talk > 0.2 ? INK : "none"} strokeLinecap="round" />
    );
  const hatEl =
    hat === "top" ? (
      <g>
        <rect x={-62} y={-610} width={124} height={120} rx={8} fill={INK} />
        <rect x={-62} y={-530} width={124} height={22} fill={CORAL} />
        <rect x={-105} y={-500} width={210} height={20} rx={10} fill={INK} />
      </g>
    ) : hat === "bowler" ? (
      <g>
        <path d="M -78 -488 Q -78 -585 0 -585 Q 78 -585 78 -488 Z" fill={BRONZE} stroke={INK} strokeWidth={7} />
        <rect x={-104} y={-498} width={208} height={20} rx={10} fill={BRONZE} stroke={INK} strokeWidth={7} />
      </g>
    ) : hat === "kepi" ? (
      <g>
        <path d="M -72 -488 L -62 -568 L 62 -568 L 72 -488 Z" fill={NAVY} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <rect x={-72} y={-516} width={144} height={16} fill={MUSTARD} />
        <path d="M -10 -488 L 100 -488 Q 90 -470 -10 -472 Z" fill={INK} />
      </g>
    ) : null;
  return (
    <g transform={`translate(${x} ${y}) scale(${s * facing * sx} ${s * squash})`}>
      <ellipse cx={0} cy={4} rx={90} ry={14} fill={INK} opacity={0.18} />
      {/* legs */}
      <g transform={`translate(0 ${bob}) rotate(${lean} 0 -150)`}>
        <g transform="translate(-22 -160)">
          <Limb a={p.legL} b={p.kneeL} l1={78} l2={78} end={<ellipse cx={14} cy={2} rx={28} ry={13} fill={INK} />} />
        </g>
        <g transform="translate(22 -160)">
          <Limb a={p.legR} b={p.kneeR} l1={78} l2={78} end={<ellipse cx={14} cy={2} rx={28} ry={13} fill={INK} />} />
        </g>
        {/* back arm */}
        <g transform="translate(-40 -282)">
          <Limb a={-p.armL} b={-p.elbowL} l1={72} l2={66} end={<g>{handL}<circle r={15} fill={SKIN} stroke={INK} strokeWidth={6} /></g>} />
        </g>
        {/* torso */}
        <path d="M -58 -300 Q -64 -230 -56 -150 L 56 -150 Q 64 -230 58 -300 Q 0 -318 -58 -300 Z" fill={coat} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <path d="M -18 -304 L 0 -262 L 18 -304" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <circle cx={0} cy={-232} r={6} fill={INK} />
        <circle cx={0} cy={-198} r={6} fill={INK} />
        {/* head */}
        <g>
          <circle cx={0} cy={-395} r={98} fill={SKIN} stroke={INK} strokeWidth={7} />
          <ellipse cx={-88} cy={-392} rx={16} ry={24} fill={SKIN} stroke={INK} strokeWidth={6} />
          {eye(-18, blink)}
          {eye(44, Math.max(blink, wink))}
          <path d={`M -36 ${-440 - brow} Q -18 ${-452 - brow} 0 ${-442 - brow}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d={`M 28 ${-442 - brow} Q 46 ${-454 - brow} 64 ${-444 - brow}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d="M 18 -392 Q 34 -378 20 -372" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
          {blush > 0 ? (
            <g opacity={blush}>
              <ellipse cx={-38} cy={-366} rx={24} ry={13} fill="#E8574A" opacity={0.75} />
              <ellipse cx={70} cy={-366} rx={20} ry={12} fill="#E8574A" opacity={0.75} />
            </g>
          ) : null}
          {mustache ? (
            <path d="M -16 -372 Q 12 -392 42 -372 Q 56 -360 66 -372 Q 52 -350 14 -364 Q -22 -350 -30 -370 Q -24 -362 -16 -372 Z" fill={INK} />
          ) : null}
          {mouthEl}
          {hatEl}
        </g>
        {/* front arm */}
        <g transform="translate(40 -282)">
          <Limb a={-p.armR} b={-p.elbowR} l1={72} l2={66} end={<g>{hand}<circle r={15} fill={SKIN} stroke={INK} strokeWidth={6} /></g>} />
        </g>
      </g>
    </g>
  );
};

// Walk cycle helper: phase in radians -> pose + bob
export const walk = (ph: number, amp = 1): { pose: Pose; bob: number } => ({
  pose: {
    legL: 28 * amp * Math.sin(ph),
    legR: -28 * amp * Math.sin(ph),
    kneeL: -Math.max(0, 40 * amp * Math.sin(ph + 1.4)),
    kneeR: -Math.max(0, 40 * amp * Math.sin(ph + 1.4 + Math.PI)),
    armL: -30 * amp * Math.sin(ph),
    armR: 30 * amp * Math.sin(ph),
    elbowL: 25 * amp,
    elbowR: 25 * amp,
  },
  bob: -10 * amp * Math.abs(Math.cos(ph)),
});

// Blink: closed for ~4 frames every `every` frames, offset by seed
export const blinkAt = (frame: number, seed = 0, every = 84) => {
  const f = (frame + seed * 37) % every;
  return f < 2 ? f / 2 + 0.5 : f < 4 ? 1 - (f - 2) / 4 : 0;
};
