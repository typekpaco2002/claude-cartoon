import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import WS from "./words.json"; // [{w, s, e}] from scripts/words.py

const lin = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const eo = (t: number, a: number, b: number, from = 0, to = 1) => from + (to - from) * (1 - Math.pow(1 - lin(t, a, b), 3));
import { Buildings, Cam, Clouds, El, FarCity, Grade, INK, Lamp, PDef, Person, Plane, Sky, Street, TANK, Tank, Wave, clamp, proj, rnd } from "./World2D";

/* claude-cartoon · example story short (1080x1920): "In 1919, a wave of syrup killed 21 people in Boston."
   Six shots on the voice, one world, a camera that never stops moving. Facts: Britannica / History.com (Great Molasses Flood). */

type Wd = { w: string; s: number; e: number };
export const SW = WS as Wd[];
export const SHORT_END = SW[SW.length - 1].e + 0.55;
const nw = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const idx = (w: string) => { const i = SW.findIndex((x) => nw(x.w) === w); if (i < 0) throw new Error(`story short: no word "${w}" in words.json`); return i; };
export const T = {
  s2: SW[idx("steel") - 1].s - 0.05, s3: SW[idx("on")].s - 0.05, s4: SW[idx("brown") - 1].s - 0.05,
  s5: SW[idx("thick") - 3].s - 0.05, s6: SW[idx("company") - 2].s - 0.05,
  split: SW[idx("split")].s, brown: SW[SW.length - 1].s,
};

const COATS = ["#3F5E8C", "#8C3F3F", "#5E7A3A", "#6A4A86", "#A0703A", "#2F6B6B"];
const SKINS = ["#F2C9A0", "#E0A97E", "#C98E66", "#F5D2B0"];
const crowd = (n: number, x0: number, step: number, d: number, run: number, dir: 1 | -1, scared: boolean, seed = 0): PDef[] =>
  Array.from({ length: n }).map((_, i) => ({
    x: x0 + i * step + rnd(i + seed) * step * 0.4, d, coat: COATS[(i + seed) % COATS.length], skin: SKINS[(i * 3 + seed) % SKINS.length],
    hat: (["bowler", "cap", "bonnet", "bowler", "cap"] as const)[(i + seed) % 5], dress: (i + seed) % 5 === 2, run, dir, scared, ph: rnd(i * 7 + seed) * 6,
  }));

const run3 = (x0: number, offs: number[], seed: number): PDef[] => offs.map((o, i) => ({
  x: x0 + o, d: 0, coat: COATS[(i + seed) % COATS.length], skin: SKINS[(i * 3 + seed) % SKINS.length], hat: (["bowler", "cap", "bonnet", "bowler"] as const)[(i + seed) % 4],
  dress: (i + seed) % 4 === 2, run: 1, dir: -1, scared: true, ph: rnd(i * 7 + seed) * 6,
}));

const People: React.FC<{ cam: Cam; t: number; ps: PDef[]; d: number; blur?: number }> = ({ cam, t, ps, d, blur }) => (
  <Plane cam={cam} d={d} blur={blur}>{ps.map((p, i) => <Person key={i} p={p} t={t} />)}</Plane>
);

/* street world, wave or calm */
const StreetShot: React.FC<{ t: number; cam: Cam; front: number | null; H?: number; walkers?: PDef[]; runners?: PDef[]; fg?: PDef[]; split?: number; bend?: boolean; debris?: boolean; noBld?: boolean; lamp?: boolean; nearWave?: boolean; el?: boolean }> = ({ t, cam, front, H = 760, walkers = [], runners = [], fg = [], split = 0, bend, debris, noBld, lamp = true, nearWave = true, el = true }) => {
  const bendF = bend && front != null ? (x: number) => -24 * clamp((x - front + 120) / 260) : undefined;
  return (
    <AbsoluteFill>
      <Sky t={t} />
      <Clouds cam={cam} t={t} />
      <FarCity cam={cam} />
      <Tank cam={cam} split={split} />
      {!noBld && <Buildings cam={cam} blur={0.3} />}
      <Street cam={cam} t={t} flood={front} />
      {walkers.length > 0 && <People cam={cam} t={t} ps={walkers} d={1060} />}
      {front != null && <Wave cam={cam} d={1100} front={front + 60} H={H} t={t} debris={debris} />}
      {runners.length > 0 && <People cam={cam} t={t} ps={runners} d={980} />}
      {front != null && nearWave && <Wave cam={cam} d={900} front={front} H={H * 0.62} t={t + 0.4} lip={false} />}
      {el && <El cam={cam} bend={bendF} />}
      {fg.length > 0 && <People cam={cam} t={t} ps={fg} d={720} blur={4} />}
      {lamp && <Lamp cam={cam} x={cam.x - 380} blur={5} />}
    </AbsoluteFill>
  );
};

/* close-up: the tank wall rips open */
const TankSplit: React.FC<{ t: number; t0: number; tS: number }> = ({ t, t0, tS }) => {
  const u = t - t0, g = eo(t, tS - 0.15, tS + 0.9) * 230, shake = t > tS - 0.6 ? Math.sin(t * 61) * 10 * clamp(1 - (t - tS) / 2.2) : Math.sin(t * 43) * 2;
  const z = 1 + 0.05 * u;
  const rivets: React.ReactNode[] = [];
  for (let r = 0; r < 9; r++) for (let c = -6; c <= 6; c++) {
    if (c === 0) continue;
    const x = 540 + c * 86 + (c > 0 ? g / 2 : -g / 2), y = 300 + r * 170;
    rivets.push(<circle key={`${r}_${c}`} cx={x} cy={y} r={11} fill="#8A5A36" stroke={INK} strokeWidth={4} />);
  }
  const flying: React.ReactNode[] = [];
  for (let i = 0; i < 16; i++) {
    const tp = tS - 1.2 + i * 0.09, a = t - tp;
    if (a < 0 || a > 1.4) continue;
    const side = i % 2 ? 1 : -1, y0 = 300 + (i % 9) * 170, vx = side * (420 + rnd(i) * 500), vy = -300 - rnd(i + 4) * 400;
    const x = 540 + vx * a, y = y0 + vy * a + 900 * a * a;
    flying.push(<g key={i}><line x1={x - vx * 0.05} y1={y - (vy + 1800 * a) * 0.05} x2={x} y2={y} stroke="rgba(255,230,190,.7)" strokeWidth={8} strokeLinecap="round" /><circle cx={x} cy={y} r={14} fill="#B9875A" stroke={INK} strokeWidth={4} /></g>);
  }
  const burst = clamp((t - tS) / 1.2);
  return (
    <AbsoluteFill style={{ background: "#2C1A12" }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake * 0.6}px) scale(${z})` }}>
        <svg width={1080} height={1920}>
          <defs>
            <linearGradient id="plate" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6E4128" /><stop offset="0.3" stopColor="#A6704A" /><stop offset="0.7" stopColor="#7A4A2E" /><stop offset="1" stopColor="#4A2A1A" /></linearGradient>
            <linearGradient id="skyc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B6FBD" /><stop offset="1" stopColor="#9EC2E6" /></linearGradient>
          </defs>
          <rect width={1080} height={210} fill="url(#skyc)" />
          <g transform={`translate(${-g / 2} 0)`}>
            <path d={`M-40 190 L540 210 L520 520 L560 800 L515 1100 L555 1400 L520 1700 L540 2000 L-40 2000 Z`} fill="url(#plate)" stroke={INK} strokeWidth={10} />
          </g>
          <g transform={`translate(${g / 2} 0)`}>
            <path d={`M1120 190 L540 210 L520 520 L560 800 L515 1100 L555 1400 L520 1700 L540 2000 L1120 2000 Z`} fill="url(#plate)" stroke={INK} strokeWidth={10} />
          </g>
          {[460, 800, 1140, 1480].map((y) => <line key={y} x1={-40} y1={y} x2={1120} y2={y + 30} stroke="rgba(30,15,8,.5)" strokeWidth={8} />)}
          {rivets}
          <rect x={0} y={190} width={240} height={1800} fill="rgba(255,214,150,.12)" />
          {/* molasses bursting out of the seam */}
          {burst > 0 && (
            <g>
              <path d={`M${540 - g / 2} 260 C${540 - 120 * burst} 700 ${540 - 380 * burst} 1300 ${540 - 700 * burst} 2000 L${540 + 700 * burst} 2000 C${540 + 380 * burst} 1300 ${540 + 120 * burst} 700 ${540 + g / 2} 260 Z`} fill="#3E1C0A" stroke={INK} strokeWidth={10} />
              <path d={`M${540 - 20} 300 C${540 - 60 * burst} 800 ${540 - 140 * burst} 1300 ${540 - 260 * burst} 2000`} fill="none" stroke="#E79A55" strokeWidth={16} strokeLinecap="round" opacity={0.75} />
              {Array.from({ length: 10 }).map((_, i) => {
                const a = clamp((t - tS - i * 0.06) / 1.1), x = 540 + (i % 2 ? 1 : -1) * (120 + i * 60) * a, y = 500 + i * 120 + 700 * a * a;
                return a > 0 ? <ellipse key={i} cx={x} cy={y} rx={34 + 30 * a} ry={26 + 20 * a} fill="#4A230D" stroke={INK} strokeWidth={6} /> : null;
              })}
            </g>
          )}
          {flying}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* the tank bursts: low angle, no buildings in the way, the flood is born */
const Burst: React.FC<{ t: number }> = ({ t }) => {
  const u = t - T.s3, b = eo(t, T.split - 0.12, T.split + 1.0);
  const shake = t > T.split - 0.5 ? Math.sin(t * 55) * 16 * clamp(1 - (t - T.split) / 1.8) : Math.sin(t * 40) * 1.5;
  const cam: Cam = { x: 2200 + shake, y: -880 + shake * 0.6, z: -330 + 70 * u };
  const front = 2050 - 1500 * b;
  const walkers = crowd(5, 900, 380, 1000, t > T.split ? 1 : 0, t > T.split ? -1 : 1, t > T.split, 6);
  const [cx, cy] = proj(TANK.x, -TANK.h * 0.55, TANK.d, cam), k = 1000 / (TANK.d - cam.z);
  const rivets: React.ReactNode[] = [];
  for (let i = 0; i < 22; i++) {
    const tp = T.split - 0.7 + i * 0.05, a = t - tp;
    if (a < 0 || a > 1.6) continue;
    const side = i % 2 ? 1 : -1, y0 = cy + (rnd(i) - 0.5) * TANK.h * k * 0.9, vx = side * (300 + rnd(i + 2) * 520), vy = -260 - rnd(i + 4) * 420;
    const x = cx + vx * a, y = y0 + vy * a + 1000 * a * a;
    rivets.push(<g key={i}><line x1={x - vx * 0.06} y1={y - (vy + 2000 * a) * 0.06} x2={x} y2={y} stroke="rgba(255,236,200,.8)" strokeWidth={6} strokeLinecap="round" /><circle cx={x} cy={y} r={9} fill="#C9935F" stroke={INK} strokeWidth={3} /></g>);
  }
  return (
    <AbsoluteFill>
      <StreetShot t={t} cam={cam} front={b > 0.02 ? front : null} H={180 + 600 * b} walkers={walkers} split={b} noBld lamp={false} nearWave={false} debris={b > 0.6} el={false} />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>{rivets}</svg>
      <AbsoluteFill style={{ background: "#FFF6E6", opacity: 0.8 * clamp(1 - Math.abs(t - T.split - 0.03) * 9) }} />
    </AbsoluteFill>
  );
};

/* close-up: stuck waist-deep */
const Stuck: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const u = t - t0, cam: Cam = { x: 600 + 30 * u, y: -520, z: -120 + 40 * u };
  const man: PDef = { x: 0, d: 0, coat: "#3F5E8C", hat: "none", skin: "#F2C9A0", run: 0.0001, ph: 1, dir: 1, scared: true, s: 1 };
  const wob = Math.sin(t * 5) * 4 + 26 * clamp(u / 2.3);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: "blur(3.5px)" }}>
        <Sky t={t} />
        <FarCity cam={cam} />
        <Buildings cam={cam} blur={0} />
        <Street cam={cam} t={t} flood={-3000} />
        <El cam={cam} />
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <linearGradient id="mols" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7A3F16" /><stop offset="0.25" stopColor="#4A220C" /><stop offset="1" stopColor="#1E0C05" /></linearGradient>
        </defs>
        <g transform={`translate(520 ${1440 + wob}) scale(${3.4 + 0.06 * u})`}>
          <Person p={man} t={t * 0.6} />
          <ellipse cx={60} cy={-160} rx={22} ry={8} fill="#26212A" stroke={INK} strokeWidth={3} transform={`rotate(${20 + 10 * Math.sin(t * 2)} 60 -160)`} opacity={0} />
        </g>
        <path d={`M0 ${1180 + wob} Q270 ${1150 + wob} 540 ${1175 + wob} T1080 ${1165 + wob} L1080 1920 L0 1920 Z`} fill="url(#mols)" stroke={INK} strokeWidth={8} />
        {[0, 1, 2].map((i) => {
          const r = ((t * 0.8 + i / 3) % 1);
          return <ellipse key={i} cx={560} cy={1190 + wob} rx={120 + 340 * r} ry={18 + 40 * r} fill="none" stroke="#E79A55" strokeWidth={8} opacity={0.6 * (1 - r)} />;
        })}
        <path d="M40 1260 Q300 1235 560 1250 T1040 1245" fill="none" stroke="#F0B06A" strokeWidth={12} strokeLinecap="round" opacity={0.6} />
        <ellipse cx={-200 + ((u * 260) % 1500)} cy={1232 + wob} rx={150} ry={10} fill="#FFE2B0" opacity={0.45} />
        {/* a floating bowler hat */}
        <g transform={`translate(${880 - 20 * u} ${1215 + 6 * Math.sin(t * 2)}) rotate(${-8 + 6 * Math.sin(t * 1.6)})`}>
          <ellipse cx={0} cy={0} rx={80} ry={18} fill="#1E1A1F" stroke={INK} strokeWidth={6} /><path d="M-50 0 Q-50 -70 0 -70 Q50 -70 50 0 Z" fill="#26212A" stroke={INK} strokeWidth={6} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/* the twist: they painted it brown (before the disaster, dusk) */
const Paint: React.FC<{ t: number; t0: number; tB: number }> = ({ t, t0, tB }) => {
  const u = t - t0, z = 1 + 0.035 * u;
  const painted = 220 + 640 * eo(t, t0 + 0.3, tB + 0.4);
  const kid = (x: number, coat: string, ph: number): PDef => ({ x, d: 0, coat, hat: "cap", skin: "#F2C9A0", ph, dir: 1, s: 0.72 });
  const worker: PDef = { x: 0, d: 0, coat: "#3A5A7A", hat: "cap", skin: "#E0A97E", ph: 0, dir: -1 };
  const brushY = -300 - 260 * Math.abs(Math.sin(t * 3.2));
  return (
    <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "50% 60%" }}>
      <Sky t={t} mood="dusk" />
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <linearGradient id="grey" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6E7380" /><stop offset="0.3" stopColor="#A7ACB6" /><stop offset="1" stopColor="#4A4D58" /></linearGradient>
          <linearGradient id="brownp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6A3E24" /><stop offset="0.3" stopColor="#9A6440" /><stop offset="1" stopColor="#4A2A18" /></linearGradient>
        </defs>
        <path d="M120 300 Q560 240 1080 290 L1080 1920 L120 1920 Z" fill="url(#grey)" stroke={INK} strokeWidth={10} />
        {[520, 820, 1120, 1420].map((y) => <path key={y} d={`M120 ${y} Q560 ${y - 50} 1080 ${y - 10}`} fill="none" stroke="rgba(30,25,35,.5)" strokeWidth={7} />)}
        {/* leaks running down from the seams */}
        {[300, 460, 640, 820, 960].map((x, i) => (
          <path key={x} d={`M${x} ${500 + (i % 2) * 300} q 10 120 -4 240 q -8 120 6 260`} fill="none" stroke="#3A1A0A" strokeWidth={18 + (i % 3) * 6} strokeLinecap="round" />
        ))}
        {/* the brown paint creeping up over the leaks */}
        <path d={`M120 1920 L120 ${1920 - painted} ${Array.from({ length: 12 }).map((_, i) => `L${120 + i * 85 + 40} ${1920 - painted - 30 * rnd(i)} L${120 + (i + 1) * 85} ${1920 - painted}`).join(" ")} L1080 1920 Z`} fill="url(#brownp)" stroke={INK} strokeWidth={8} />
        <rect x={120} y={300} width={180} height={1620} fill="rgba(255,170,120,.12)" />
        {/* ladder + worker */}
        <g transform="translate(640 1760) scale(1.25)">
          <g stroke={INK} strokeWidth={9}>
            <line x1={-90} y1={0} x2={-30} y2={-980} /><line x1={30} y1={0} x2={90} y2={-980} />
            {Array.from({ length: 12 }).map((_, i) => <line key={i} x1={-90 + i * 5} y1={-i * 80} x2={30 + i * 5} y2={-i * 80} strokeWidth={7} />)}
          </g>
          <g transform="translate(40 -560) scale(1.7)"><Person p={worker} t={0} /></g>
          <line x1={-10} y1={-800} x2={-180} y2={brushY - 400} stroke="#7A5A3A" strokeWidth={12} strokeLinecap="round" />
          <rect x={-230} y={brushY - 440} width={100} height={60} rx={10} fill="#5A3018" stroke={INK} strokeWidth={6} transform={`rotate(-20 -180 ${brushY - 410})`} />
        </g>
        {/* kids catching the drips */}
        {[[300, "#8C3F3F", 0], [470, "#5E7A3A", 2]].map(([x, c, ph], i) => (
          <g key={i} transform={`translate(${x} 1880) scale(2.1)`}>
            <Person p={kid(0, c as string, ph as number)} t={t * 0.3} />
            <rect x={14} y={-118} width={22} height={26} rx={3} fill="#D9D2C2" stroke={INK} strokeWidth={3} />
          </g>
        ))}
        {[0, 1, 2].map((i) => { const ph = (t * 1.2 + i / 3) % 1; return <ellipse key={i} cx={330 + 30 * 2.1} cy={1300 + ph * 330} rx={8} ry={16} fill="#3A1A0A" opacity={1 - ph * 0.4} />; })}
      </svg>
    </AbsoluteFill>
  );
};

/* captions, story-short style: 2-3 words, current word gold */
const chunks = (() => {
  const out: number[][] = []; let cur: number[] = [];
  SW.forEach((w, i) => { cur.push(i); const end = /[.,?!]$/.test(w.w) || cur.length >= 3; if (end) { out.push(cur); cur = []; } });
  if (cur.length) out.push(cur);
  return out;
})();
const Caps: React.FC<{ t: number }> = ({ t }) => {
  const c = chunks.find((ch, k) => t >= SW[ch[0]].s - 0.05 && t < (chunks[k + 1] ? SW[chunks[k + 1][0]].s - 0.05 : SHORT_END));
  if (!c) return null;
  const k0 = lin(t, SW[c[0]].s - 0.05, SW[c[0]].s + 0.08);
  const chars = c.map((i) => SW[i].w.replace(/[,]/g, "")).join(" ").length;
  const fs = Math.min(96, Math.floor(900 / (chars * 0.64)));
  return (
    <div style={{ position: "absolute", left: 54, right: 54, top: 1080, whiteSpace: "nowrap", textAlign: "center", transform: `scale(${0.9 + 0.1 * k0})` }}>
      {c.map((i) => {
        const on = t >= SW[i].s;
        return (
          <span key={i} style={{ fontFamily: "Inter Tight", fontWeight: 900, fontSize: fs, letterSpacing: -1, margin: "0 10px", color: on && t < SW[i].e + 0.15 ? "#FFD23F" : "#FFFFFF",
            WebkitTextStroke: "14px #160B06", paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(0,0,0,.35)", textTransform: "uppercase" }}>{SW[i].w.replace(/[,]/g, "")}</span>
        );
      })}
    </div>
  );
};

export const ShortScene: React.FC<{ t: number }> = ({ t }) => {
  let scene: React.ReactNode;
  if (t < T.s2) {
    const front = 620 - 230 * t, cam: Cam = { x: front + 60, y: -372 + 8 * Math.sin(t * 1.3), z: 300 + 18 * t };
    scene = <StreetShot t={t} cam={cam} front={front} H={820} runners={run3(front, [-150, -330], 1)} fg={run3(front, [-210], 4)} split={1} debris lamp={false} el={false} nearWave={false} />;
  } else if (t < T.s3) {
    const u = t - T.s2, cam: Cam = { x: 900 + 90 * u, y: -560, z: -300 + 45 * u };
    scene = <StreetShot t={t} cam={cam} front={null} walkers={[...crowd(4, -200, 420, 1060, 0, 1, false, 2), ...crowd(2, 1500, 500, 1060, 0, -1, false, 5)]} fg={[...crowd(1, cam.x - 380, 0, 760, 0, 1, false, 7), ...crowd(1, cam.x + 260, 0, 760, 0, -1, false, 9)]} />;
  } else if (t < T.s4) {
    scene = <Burst t={t} />;
  } else if (t < T.s5) {
    const u = t - T.s4, front = 2100 - 330 * u, cam: Cam = { x: front - 140, y: -600, z: -120 + 40 * u };
    scene = <StreetShot t={t} cam={cam} front={front} H={860} runners={run3(front, [-230, -480, -760, -1040], 3)} fg={run3(front + 40, [-300, -560], 6)} split={1} debris lamp={false} el={false} nearWave={false} />;
  } else if (t < T.s6) {
    scene = <Stuck t={t} t0={T.s5} />;
  } else {
    scene = <Paint t={t} t0={T.s6} tB={T.brown} />;
  }
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      {scene}
      <Grade seed={Math.floor(t * 30) % 50} dusk={t >= T.s6} danger={t < T.s2 || (t >= T.s4 && t < T.s5) ? 1 : t >= T.s3 && t < T.s4 ? lin(t, T.split, T.split + 1) : 0} cool={t >= T.s5 && t < T.s6 ? 1 : 0} />
      <Caps t={t} />
    </AbsoluteFill>
  );
};

export const StoryShort: React.FC = () => {
  const t = useCurrentFrame() / 30;
  return (
    <AbsoluteFill>
      <ShortScene t={t} />
      <Audio src={staticFile("vo.mp3")} />
    </AbsoluteFill>
  );
};
