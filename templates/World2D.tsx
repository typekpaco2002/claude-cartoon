import React from "react";

/* claude-cartoon · 2.5D story world (from the Boston molasses flood short). A 2.5D world: flat, ink-outlined pieces on planes at real depths, one pinhole camera
   (true parallax + depth zoom), depth blur per plane, warm sun from the left, cool purple shadows. Everything is code, no images. */

export const F = 1000;
export type Cam = { x: number; y: number; z: number; rot?: number };
export const kOf = (d: number, cam: Cam) => F / Math.max(60, d - cam.z);
export const proj = (x: number, y: number, d: number, cam: Cam): [number, number] => {
  const k = kOf(d, cam);
  return [540 + (x - cam.x) * k, 960 + (y - cam.y) * k];
};
export const INK = "#22140D";
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const rnd = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* one plane of the world */
export const DepthFx = React.createContext(true); // false = no depth blur, no haze (to show the difference)
export const Plane: React.FC<{ cam: Cam; d: number; blur?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ cam, d, blur = 0, children, style }) => {
  const fx = React.useContext(DepthFx), k = kOf(d, cam), hz = Math.max(0, Math.min(1, (d - 1150) / 2600));
  const filt = [blur > 0.3 ? `blur(${blur}px)` : "", hz > 0 ? `contrast(${1 - 0.28 * hz}) brightness(${1 + 0.12 * hz}) saturate(${1 - 0.25 * hz})` : ""].join(" ").trim();
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: (fx && filt) || undefined, ...style }}>
      <g transform={`translate(540 960) scale(${k}) translate(${-cam.x} ${-cam.y})`}>{children}</g>
    </svg>
  );
};

/* ---------- sky + far city ---------- */
export const Sky: React.FC<{ t: number; mood?: "day" | "dusk" }> = ({ t, mood = "day" }) => {
  const day = mood === "day";
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          {day ? <><stop offset="0" stopColor="#2F63B5" /><stop offset="0.45" stopColor="#6FA3D8" /><stop offset="0.75" stopColor="#F2D3A6" /><stop offset="1" stopColor="#F7B985" /></>
            : <><stop offset="0" stopColor="#1B1F4A" /><stop offset="0.5" stopColor="#3B3A78" /><stop offset="0.8" stopColor="#B4618A" /><stop offset="1" stopColor="#F29A6B" /></>}
        </linearGradient>
        <radialGradient id="sun" cx="0.18" cy="0.3" r="0.5">
          <stop offset="0" stopColor={day ? "#FFF4D6" : "#FFC79A"} stopOpacity="0.95" /><stop offset="0.25" stopColor={day ? "#FFE2A8" : "#F79A73"} stopOpacity="0.45" /><stop offset="1" stopColor="#FFE2A8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#sky)" />
      <rect width={1080} height={1920} fill="url(#sun)" />
    </svg>
  );
};

const Cloud: React.FC<{ x: number; y: number; s: number; tint?: string }> = ({ x, y, s, tint = "#FFFFFF" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-160 40 C-170 0 -120 -20 -90 -5 C-80 -60 0 -70 20 -25 C40 -60 110 -50 115 -5 C160 -10 180 30 160 40 Z" fill={tint} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    <path d="M-150 38 C-100 25 60 25 158 38" fill="none" stroke="#B9C8E6" strokeWidth={14} strokeLinecap="round" opacity={0.7} />
  </g>
);
export const Clouds: React.FC<{ cam: Cam; t: number; dusk?: boolean }> = ({ cam, t, dusk }) => (
  <Plane cam={cam} d={9000} blur={1.2}>
    {[[-5200, -5200, 6], [1800, -6400, 7], [7600, -5000, 5.5], [-9800, -6900, 6.5]].map(([x, y, s], i) => (
      <Cloud key={i} x={x + t * 60} y={y} s={s} tint={dusk ? "#F6C9C4" : "#FFFFFF"} />
    ))}
  </Plane>
);

export const FarCity: React.FC<{ cam: Cam; dusk?: boolean }> = ({ cam, dusk }) => {
  const c1 = dusk ? "#5B4F8A" : "#8FA6CF", c2 = dusk ? "#6E5D98" : "#A9BBDB";
  const blocks: React.ReactNode[] = [];
  for (let i = 0; i < 26; i++) {
    const x = -7000 + i * 560 + rnd(i) * 200, w = 380 + rnd(i + 3) * 300, h = 700 + rnd(i + 7) * 900;
    blocks.push(<rect key={i} x={x} y={-h} width={w} height={h + 40} fill={i % 2 ? c1 : c2} />);
  }
  return (
    <Plane cam={cam} d={3600} blur={2.2}>
      {blocks}
      {/* a church steeple and two smokestacks: the North End skyline */}
      <path d="M-900 -1500 L-830 -2500 L-760 -1500 Z" fill={c1} /><rect x={-960} y={-1500} width={260} height={1540} fill={c1} />
      <rect x={2500} y={-2300} width={110} height={2340} fill={c1} /><rect x={2800} y={-2050} width={100} height={2090} fill={c2} />
      <ellipse cx={2560} cy={-2450} rx={200} ry={90} fill={dusk ? "#8E7FAF" : "#DCE4F2"} opacity={0.8} />
    </Plane>
  );
};

/* ---------- the tank ---------- */
export const TANK = { x: 2300, w: 2600, h: 1500, d: 1750 };
export const Tank: React.FC<{ cam: Cam; color?: "brown" | "grey"; blur?: number; split?: number }> = ({ cam, color = "brown", blur = 0.6, split = 0 }) => {
  const { x, w, h, d } = TANK;
  const id = `tankg_${color}`;
  const rows = 9, cols = 7;
  return (
    <Plane cam={cam} d={d} blur={blur}>
      <defs>
        <linearGradient id="spillg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5A2A0E" /><stop offset="0.4" stopColor="#2E1206" /><stop offset="1" stopColor="#170803" /></linearGradient>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {color === "brown" ? <><stop offset="0" stopColor="#9A5A3C" /><stop offset="0.22" stopColor="#D08E62" /><stop offset="0.5" stopColor="#A2643F" /><stop offset="1" stopColor="#5A3020" /></>
            : <><stop offset="0" stopColor="#7E8490" /><stop offset="0.22" stopColor="#B9BEC6" /><stop offset="0.5" stopColor="#868B95" /><stop offset="1" stopColor="#45474F" /></>}
        </linearGradient>
      </defs>
      <ellipse cx={x} cy={-h} rx={w / 2} ry={120} fill={color === "brown" ? "#7A4630" : "#6A6E77"} stroke={INK} strokeWidth={8} />
      <path d={`M${x - w / 2} ${-h} L${x - w / 2} 0 Q${x} 140 ${x + w / 2} 0 L${x + w / 2} ${-h} Q${x} ${-h + 120} ${x - w / 2} ${-h} Z`} fill={`url(#${id})`} stroke={INK} strokeWidth={9} />
      {Array.from({ length: rows }).map((_, r) => {
        const y = -h + ((r + 1) * h) / (rows + 1);
        return (
          <g key={r}>
            <path d={`M${x - w / 2} ${y} Q${x} ${y + 120} ${x + w / 2} ${y}`} fill="none" stroke="rgba(30,15,8,.55)" strokeWidth={6} />
            {Array.from({ length: 40 }).map((__, i) => {
              const u = -1 + (2 * (i + 0.5)) / 40, px = x + (u * w) / 2, py = y + 120 * (1 - u * u) - 14;
              return <circle key={i} cx={px} cy={py} r={7} fill="rgba(255,235,200,.35)" />;
            })}
          </g>
        );
      })}
      {Array.from({ length: cols }).map((_, i) => {
        const u = -0.86 + (1.72 * i) / (cols - 1);
        return <line key={i} x1={x + (u * w) / 2} y1={-h + 60} x2={x + (u * w) / 2} y2={60} stroke="rgba(30,15,8,.35)" strokeWidth={5} />;
      })}
      {/* ladder */}
      <g stroke={INK} strokeWidth={9}>
        <line x1={x - w * 0.32} y1={-h - 30} x2={x - w * 0.32} y2={30} /><line x1={x - w * 0.32 + 70} y1={-h - 30} x2={x - w * 0.32 + 70} y2={30} />
        {Array.from({ length: 22 }).map((_, i) => <line key={i} x1={x - w * 0.32} y1={-h + i * 70} x2={x - w * 0.32 + 70} y2={-h + i * 70} strokeWidth={6} />)}
      </g>
      <text x={x + 80} y={-h * 0.56} textAnchor="middle" fontFamily="Inter Tight" fontWeight={900} fontSize={150} letterSpacing={18} fill={color === "brown" ? "rgba(255,226,190,.55)" : "rgba(255,255,255,.6)"}>PURITY</text>
      {/* light from the left, shadow side on the right */}
      <path d={`M${x + w * 0.1} ${-h + 80} L${x + w / 2} ${-h} L${x + w / 2} 0 Q${x + w * 0.3} 90 ${x + w * 0.1} 120 Z`} fill="rgba(40,20,70,.28)" />
      {split > 0 && (() => {
        const tw = 520 * split, top = -h * 0.82, mid = -h * 0.38;
        const N = 9, L: string[] = [], Rr: string[] = [];
        for (let i = 0; i <= N; i++) { const f = i / N, y = top + (60 - top) * f, wv = tw * (0.15 + 0.85 * f) * (0.75 + 0.5 * rnd(i + 3)); L.push(`L${x - wv} ${y}`); Rr.unshift(`L${x + wv * (0.8 + 0.4 * rnd(i + 9))} ${y + 30 * (rnd(i) - 0.5)}`); }
        const tear = `M${x} ${top - 40} ${L.join(" ")} ${Rr.join(" ")} Z`;
        const fan = 1500 * split;
        return (
          <g>
            <path d={tear} fill="#1A0904" stroke={INK} strokeWidth={10} strokeLinejoin="round" />
            <path d={`M${x - tw * 0.5} ${mid} C${x - tw * 0.9} ${-h * 0.18} ${x - fan * 0.7} -80 ${x - fan} 70 L${x + fan} 70 C${x + fan * 0.7} -80 ${x + tw * 0.9} ${-h * 0.18} ${x + tw * 0.5} ${mid} Q${x} ${mid - 90} ${x - tw * 0.5} ${mid} Z`} fill="url(#spillg)" stroke={INK} strokeWidth={10} strokeLinejoin="round" />
            {[-0.55, -0.2, 0.15, 0.5].map((f, i) => <path key={i} d={`M${x + tw * f * 0.6} ${mid + 20} C${x + tw * f} ${-h * 0.2} ${x + fan * f * 0.7} -60 ${x + fan * f * 1.1} 40`} fill="none" stroke="#F6B877" strokeWidth={12 - i * 2} strokeLinecap="round" opacity={0.7} />)}
          </g>
        );
      })()}
    </Plane>
  );
};

/* ---------- buildings across the street ---------- */
type B = { x: number; w: number; h: number; c: string; sign: string; aw: [string, string] };
export const BLD: B[] = [
  { x: -3400, w: 760, h: 1080, c: "#A8503A", sign: "BAKERY", aw: ["#D9483B", "#F6E7D3"] },
  { x: -2620, w: 620, h: 1260, c: "#C46A3E", sign: "HARDWARE", aw: ["#2F7D5B", "#F6E7D3"] },
  { x: -1980, w: 700, h: 960, c: "#8F4B3B", sign: "FISH MARKET", aw: ["#2F5FA8", "#F6E7D3"] },
  { x: -1260, w: 640, h: 1180, c: "#B85B3F", sign: "TAILOR", aw: ["#E0A325", "#F6E7D3"] },
  { x: -600, w: 720, h: 1020, c: "#9C543E", sign: "GROCER", aw: ["#D9483B", "#F6E7D3"] },
  { x: 140, w: 600, h: 880, c: "#C2774A", sign: "SALOON", aw: ["#2F7D5B", "#F6E7D3"] },
  { x: 760, w: 520, h: 700, c: "#8A4A3A", sign: "STABLE", aw: ["#7A4A9A", "#F6E7D3"] },
  { x: 3600, w: 700, h: 1150, c: "#A8503A", sign: "OFFICE", aw: ["#2F5FA8", "#F6E7D3"] },
  { x: 4320, w: 760, h: 980, c: "#B85B3F", sign: "WAREHOUSE", aw: ["#D9483B", "#F6E7D3"] },
];
const Building: React.FC<{ b: B; i: number; dusk?: boolean }> = ({ b, i, dusk }) => {
  const { x, w, h, c } = b, floors = Math.max(2, Math.round((h - 330) / 230));
  const fh = (h - 330) / floors, cols = Math.max(2, Math.round(w / 190));
  const win: React.ReactNode[] = [];
  for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) {
    const wx = x + (w / cols) * (k + 0.5) - 42, wy = -h + 90 + f * fh + 28;
    const lit = dusk && rnd(i * 31 + f * 7 + k) > 0.45;
    win.push(
      <g key={`${f}_${k}`}>
        <rect x={wx - 10} y={wy - 10} width={104} height={fh - 56 + 20} fill="#EADBC2" stroke={INK} strokeWidth={4} />
        <rect x={wx} y={wy} width={84} height={fh - 56} fill={lit ? "#FFC56A" : dusk ? "#2A2C55" : "#2E4C77"} />
        {!lit && <path d={`M${wx + 10} ${wy + fh - 70} L${wx + 60} ${wy + 6} L${wx + 80} ${wy + 6} L${wx + 30} ${wy + fh - 70} Z`} fill="rgba(200,225,255,.35)" />}
        <line x1={wx} y1={wy + (fh - 56) / 2} x2={wx + 84} y2={wy + (fh - 56) / 2} stroke="#EADBC2" strokeWidth={5} />
      </g>,
    );
  }
  const ax = x + 20, aw = w - 40, stripes = 8;
  return (
    <g>
      <rect x={x} y={-h} width={w} height={h} fill={c} stroke={INK} strokeWidth={7} />
      <rect x={x} y={-h} width={w} height={h} fill="url(#brick)" opacity={0.5} />
      <rect x={x - 18} y={-h - 26} width={w + 36} height={56} fill={dusk ? "#5B3A4F" : "#6E3A2C"} stroke={INK} strokeWidth={6} />
      {Array.from({ length: Math.floor(w / 46) }).map((_, k) => <rect key={k} x={x + k * 46 + 6} y={-h + 30} width={22} height={18} fill="rgba(0,0,0,.25)" />)}
      {win}
      {/* shop floor */}
      <rect x={x + 30} y={-300} width={w - 60} height={300} fill={dusk ? "#3A2E45" : "#4A3530"} stroke={INK} strokeWidth={5} />
      <rect x={x + 60} y={-250} width={w * 0.55} height={190} fill={dusk ? "#FFB862" : "#5E7FA8"} stroke={INK} strokeWidth={4} />
      <rect x={x + w * 0.72} y={-240} width={w * 0.18} height={240} fill="#5A3322" stroke={INK} strokeWidth={4} />
      <rect x={x + 60} y={-372} width={w - 120} height={66} rx={8} fill="#1F2A3A" stroke={INK} strokeWidth={5} />
      <text x={x + w / 2} y={-326} textAnchor="middle" fontFamily="Instrument Serif" fontStyle="italic" fontSize={50} fill="#F4D58D">{b.sign}</text>
      {Array.from({ length: stripes }).map((_, k) => (
        <path key={k} d={`M${ax + (aw / stripes) * k} -300 L${ax + (aw / stripes) * (k + 1)} -300 L${ax + (aw / stripes) * (k + 1) + 6} -232 L${ax + (aw / stripes) * k + 6} -232 Z`} fill={k % 2 ? b.aw[1] : b.aw[0]} />
      ))}
      <path d={`M${ax} -300 L${ax + aw} -300 L${ax + aw + 6} -232 L${ax + 6} -232 Z`} fill="none" stroke={INK} strokeWidth={5} />
      {/* sun from the left: lit edge + shadow side */}
      <rect x={x} y={-h} width={w * 0.16} height={h} fill="rgba(255,214,150,.22)" />
      <rect x={x + w * 0.8} y={-h} width={w * 0.2} height={h} fill="rgba(40,20,80,.22)" />
    </g>
  );
};
export const Buildings: React.FC<{ cam: Cam; blur?: number; dusk?: boolean }> = ({ cam, blur = 0.4, dusk }) => (
  <Plane cam={cam} d={1200} blur={blur}>
    <defs>
      <pattern id="brick" width={60} height={30} patternUnits="userSpaceOnUse">
        <rect width={60} height={30} fill="none" /><path d="M0 0 H60 M0 15 H60 M30 0 V15 M0 15 V30" stroke="rgba(255,235,210,.55)" strokeWidth={2} />
      </pattern>
    </defs>
    {BLD.map((b, i) => <Building key={i} b={b} i={i} dusk={dusk} />)}
    {/* sidewalk under the facades */}
    <rect x={-5000} y={0} width={12000} height={60} fill={dusk ? "#7D6A86" : "#C9B49A"} stroke={INK} strokeWidth={5} />
  </Plane>
);

/* ---------- the street surface (projected between two depths) ---------- */
export const Street: React.FC<{ cam: Cam; flood?: number | null; t: number; dusk?: boolean }> = ({ cam, flood, t, dusk }) => {
  const dN = 640, dF = 1200;
  const [, yN] = proj(0, 0, dN, cam), [, yF] = proj(0, 0, dF, cam);
  const rows: React.ReactNode[] = [];
  for (let r = 0; r < 26; r++) {
    const d = dF - ((dF - dN) * r) / 25, k = kOf(d, cam);
    const [, y] = proj(0, 0, d, cam);
    const sw = 70, x0 = cam.x - 560 / k - 200, x1 = cam.x + 560 / k + 200;
    for (let x = Math.floor(x0 / sw) * sw; x < x1; x += sw) {
      const off = (r % 2) * 35, [sx] = proj(x + off, 0, d, cam);
      rows.push(<rect key={`${r}_${x}`} x={sx} y={y - 6 * k} width={sw * k * 0.86} height={11 * k * (0.6 + 0.4 * (r / 25))} rx={5 * k} fill={rnd(r * 97 + x) > 0.5 ? "rgba(255,240,220,.18)" : "rgba(40,20,30,.14)"} />);
    }
  }
  let floodEl: React.ReactNode = null;
  if (flood != null) {
    const [aN] = proj(flood, 0, dN, cam), [aF] = proj(flood, 0, dF, cam);
    floodEl = (
      <g>
        <path d={`M${aF} ${yF} L1300 ${yF} L1300 ${yN + 40} L${aN} ${yN + 40} Q${(aF + aN) / 2 - 70} ${(yF + yN) / 2 + 10} ${aF} ${yF} Z`} fill="url(#molFloor)" />
        <path d={`M${aN} ${yN + 40} Q${(aF + aN) / 2 - 70} ${(yF + yN) / 2 + 10} ${aF} ${yF}`} fill="none" stroke={INK} strokeWidth={6} />
        <path d={`M${aF + 30} ${yF + 12} Q${(aF + aN) / 2 - 30} ${(yF + yN) / 2 + 6} ${aN + 30} ${yN + 20}`} fill="none" stroke="#C9803F" strokeWidth={6} opacity={0.6} />
        {Array.from({ length: 7 }).map((_, i) => {
          const d = 700 + i * 70, [sx, sy] = proj(flood + 300 + i * 230 + ((t * 40) % 200), 0, d, cam), k = kOf(d, cam);
          return <ellipse key={i} cx={sx} cy={sy} rx={120 * k} ry={8 * k} fill="rgba(255,200,130,.35)" />;
        })}
      </g>
    );
  }
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dusk ? "#6B5A78" : "#B39A86"} /><stop offset="1" stopColor={dusk ? "#3E3350" : "#7E6658"} />
        </linearGradient>
        <linearGradient id="molFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A1808" /><stop offset="0.5" stopColor="#24100A" /><stop offset="1" stopColor="#170803" />
        </linearGradient>
      </defs>
      <rect x={0} y={yF} width={1080} height={Math.max(0, 1920 - yF)} fill="url(#road)" />
      {rows}
      <rect x={0} y={yF} width={1080} height={Math.max(0, 1920 - yF)} fill="none" />
      {floodEl}
    </svg>
  );
};

/* ---------- the elevated railway (foreground steel) ---------- */
export const El: React.FC<{ cam: Cam; blur?: number; bend?: (x: number) => number; dusk?: boolean }> = ({ cam, blur = 0, bend, dusk }) => {
  const steel = dusk ? "#2A3346" : "#2F4A44", hi = dusk ? "#46527A" : "#4E7A6E";
  const cols: React.ReactNode[] = [];
  for (let i = 0; i < 18; i++) {
    const x = -4200 + i * 560, a = bend ? bend(x) : 0;
    cols.push(
      <g key={i} transform={`rotate(${a} ${x} 0)`}>
        <rect x={x - 26} y={-560} width={52} height={560} fill={steel} stroke={INK} strokeWidth={6} />
        <rect x={x - 26} y={-560} width={14} height={560} fill={hi} />
        <path d={`M${x - 26} -540 L${x - 90} -560 L${x + 90} -560 L${x + 26} -540 Z`} fill={steel} stroke={INK} strokeWidth={5} />
        <rect x={x - 46} y={-14} width={92} height={18} fill={steel} stroke={INK} strokeWidth={4} />
      </g>,
    );
  }
  const lat: React.ReactNode[] = [];
  for (let x = -4400; x < 6000; x += 140) lat.push(<path key={x} d={`M${x} -700 L${x + 70} -580 L${x + 140} -700`} fill="none" stroke={steel} strokeWidth={12} />);
  return (
    <Plane cam={cam} d={860} blur={blur}>
      {cols}
      <rect x={-4500} y={-720} width={10500} height={34} fill={steel} stroke={INK} strokeWidth={6} />
      <rect x={-4500} y={-596} width={10500} height={36} fill={steel} stroke={INK} strokeWidth={6} />
      {lat}
      <rect x={-4500} y={-720} width={10500} height={8} fill={hi} />
    </Plane>
  );
};

/* ---------- people ---------- */
export type PDef = { x: number; d: number; coat: string; hat: "bowler" | "cap" | "bonnet" | "none"; dress?: boolean; skin: string; run?: number; ph: number; dir?: 1 | -1; scared?: boolean; s?: number };
export const Person: React.FC<{ p: PDef; t: number }> = ({ p, t }) => {
  const run = p.run ?? 0, dir = p.dir ?? 1, s = p.s ?? 1;
  const cyc = t * (run ? 9 : 4.2) + p.ph;
  const sw = Math.sin(cyc) * (run ? 40 : 16), bob = Math.abs(Math.cos(cyc)) * (run ? 10 : 3);
  const lean = run ? 14 : 0, R = Math.PI / 180;
  const leg = (a: number, back: boolean) => {
    const kx = Math.sin(a * R) * 46, ky = Math.cos(a * R) * 46;
    const knee = run ? Math.max(0, -Math.sin(cyc + (back ? Math.PI : 0))) * 55 : 8;
    const a2 = a - knee, fx = kx + Math.sin(a2 * R) * 44, fy = -78 + ky + Math.cos(a2 * R) * 44;
    return (
      <g>
        <path d={`M0 -80 L${kx} ${-78 + ky} L${fx} ${fy}`} fill="none" stroke={back ? "#241C28" : "#352A38"} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx={fx + 7} cy={fy + 2} rx={13} ry={6.5} fill="#1A1416" stroke={INK} strokeWidth={2.5} transform={`rotate(${a2 * 0.4} ${fx} ${fy})`} />
      </g>
    );
  };
  const arm = (a: number, back: boolean) => {
    const up = p.scared ? -1 : 1;
    const ex = Math.sin(a * R) * 34, ey = up > 0 ? -104 : -150, hx = ex + Math.sin(a * 1.4 * R) * 26 + (p.scared ? 16 : 6), hy = up > 0 ? -76 : -186 + Math.sin(cyc * 2 + (back ? 1 : 0)) * 8;
    return (
      <g>
        <path d={`M0 -136 L${ex} ${ey} L${hx} ${hy}`} fill="none" stroke={back ? "#241C28" : p.coat} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M0 -136 L${ex} ${ey} L${hx} ${hy}`} fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" opacity={0.0} />
        <circle cx={hx} cy={hy} r={7} fill={p.skin} stroke={INK} strokeWidth={3} />
      </g>
    );
  };
  return (
    <g transform={`translate(${p.x} 0) scale(${dir * s} ${s})`}>
      <ellipse cx={34} cy={2} rx={62} ry={9} fill="rgba(50,25,90,.32)" />
      <g transform={`translate(0 ${-bob}) rotate(${-lean} 0 -80)`}>
        {arm(-sw * 1.5, true)}
        {!p.dress && leg(-sw, true)}
        {!p.dress && leg(sw, false)}
        {p.dress && <path d="M-36 -8 L-22 -112 L22 -112 L36 -8 Q0 2 -36 -8 Z" fill={p.coat} stroke={INK} strokeWidth={4} />}
        {p.dress && <g><ellipse cx={-10} cy={-4} rx={11} ry={6} fill="#1A1416" /><ellipse cx={14} cy={-4} rx={11} ry={6} fill="#1A1416" /></g>}
        <path d="M-23 -144 Q-31 -104 -29 -70 Q0 -64 29 -70 Q31 -104 23 -144 Q0 -153 -23 -144 Z" fill={p.coat} stroke={INK} strokeWidth={4} />
        <path d="M7 -148 Q31 -110 29 -70 L15 -68 Q17 -110 7 -148 Z" fill="rgba(40,20,80,.28)" />
        <path d="M-21 -140 Q-27 -110 -26 -78" fill="none" stroke="rgba(255,228,175,.55)" strokeWidth={5} strokeLinecap="round" />
        <path d="M-12 -146 L0 -126 L12 -146" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={3.5} />
        <circle cx={0} cy={-112} r={2.6} fill="rgba(255,230,180,.8)" /><circle cx={0} cy={-96} r={2.6} fill="rgba(255,230,180,.8)" />
        {arm(sw * 1.5, false)}
        <rect x={-6} y={-158} width={12} height={12} fill={p.skin} />
        <g transform="translate(4 -174)">
          <ellipse cx={0} cy={0} rx={18} ry={21} fill={p.skin} stroke={INK} strokeWidth={4} />
          <path d="M5 -17 Q19 -4 11 17 Q17 0 5 -17 Z" fill="rgba(120,40,40,.2)" />
          <path d="M16 -1 Q22 4 16 7" fill={p.skin} stroke={INK} strokeWidth={2.4} />
          <ellipse cx={8} cy={-4} rx={2.6} ry={3.4} fill={INK} />
          <path d={p.scared ? "M3 -13 L13 -16" : "M3 -11 L12 -11"} stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
          {p.scared ? <ellipse cx={10} cy={11} rx={4} ry={5.5} fill="#3A0E0E" stroke={INK} strokeWidth={1.6} /> : <path d="M5 11 Q9 13 13 10" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />}
          <circle cx={-1} cy={6} r={4} fill="rgba(230,110,90,.35)" />
          {p.hat === "bowler" && <g><ellipse cx={0} cy={-15} rx={27} ry={6} fill="#1E1A1F" stroke={INK} strokeWidth={3} /><path d="M-17 -15 Q-17 -40 0 -40 Q17 -40 17 -15 Z" fill="#26212A" stroke={INK} strokeWidth={3} /><path d="M-12 -30 Q-6 -37 4 -37" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={3} /></g>}
          {p.hat === "cap" && <path d="M-20 -10 Q-20 -30 2 -30 Q20 -30 22 -14 L36 -10 L-20 -8 Z" fill="#5A5248" stroke={INK} strokeWidth={3} />}
          {p.hat === "bonnet" && <path d="M-24 6 Q-30 -34 2 -32 Q28 -30 22 -8 Q4 -22 -10 6 Z" fill="#7A3E66" stroke={INK} strokeWidth={3} />}
          {p.hat === "none" && <path d="M-19 -6 Q-18 -26 2 -24 Q16 -24 18 -12 Q6 -18 -6 -12 Z" fill="#3A2418" stroke={INK} strokeWidth={3} />}
        </g>
      </g>
    </g>
  );
};

/* ---------- the molasses wave: a breaking wall with a curling lip ---------- */
const bodyH = (u: number, H: number, len: number, t: number) =>
  H * (u < 700 ? 1.02 - 0.24 * ((u - 300) / 400) : 0.78 - 0.22 * ((u - 700) / (len - 700))) + Math.sin(u * 0.012 + t * 3.1) * 0.035 * H + Math.sin(u * 0.031 - t * 4.3) * 0.015 * H;
export const wavePath = (front: number, H: number, len: number, t: number) => {
  const pts: string[] = [`M${front} 0`,
    `C${front - 60} ${-0.3 * H} ${front - 110} ${-0.6 * H} ${front - 60} ${-0.85 * H}`,
    `C${front - 20} ${-1.0 * H} ${front + 80} ${-1.08 * H} ${front + 220} ${-1.05 * H}`];
  for (let u = 320; u <= len; u += 160) pts.push(`L${front + u} ${-bodyH(u, H, len, t)}`);
  pts.push(`L${front + len} 0 Z`);
  return pts.join(" ");
};
const lipTop = (f: number, H: number, w: number) =>
  `M${f + 180} ${-1.07 * H} C${f - 40} ${-1.16 * H} ${f - 300 - w} ${-1.05 * H} ${f - 350 - w} ${-0.84 * H} C${f - 362 - w} ${-0.7 * H} ${f - 290 - w} ${-0.63 * H} ${f - 250 - w} ${-0.72 * H} C${f - 210} ${-0.86 * H} ${f - 100} ${-0.93 * H} ${f + 20} ${-0.92 * H} Z`;

export const Wave: React.FC<{ cam: Cam; d: number; front: number; H: number; t: number; blur?: number; debris?: boolean; lip?: boolean }> = ({ cam, d, front, H, t, blur = 0, debris, lip = true }) => {
  const gid = `wg_${d}`, w = 14 * Math.sin(t * 2.3);
  return (
    <Plane cam={cam} d={d} blur={blur}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6A3212" /><stop offset="0.12" stopColor="#47200B" /><stop offset="0.55" stopColor="#2C1206" /><stop offset="1" stopColor="#170803" />
        </linearGradient>
        <linearGradient id={`${gid}f`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B86A30" stopOpacity="0.55" /><stop offset="0.05" stopColor="#B86A30" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${gid}s`} cx="0.08" cy="0.22" r="0.22">
          <stop offset="0" stopColor="#E9A764" stopOpacity="0.55" /><stop offset="0.5" stopColor="#B8692E" stopOpacity="0.18" /><stop offset="1" stopColor="#B8692E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gid}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9A5420" /><stop offset="0.4" stopColor="#5A2A0E" /><stop offset="1" stopColor="#261005" />
        </linearGradient>
      </defs>
      <path d={wavePath(front, H, 4400, t)} fill={`url(#${gid})`} stroke={INK} strokeWidth={10} strokeLinejoin="round" />
      <path d={wavePath(front, H, 4400, t)} fill={`url(#${gid}f)`} />
      <path d={wavePath(front, H, 4400, t)} fill={`url(#${gid}s)`} />
      <path d={wavePath(front, H, 4400, t)} fill="none" stroke="#E9A25C" strokeWidth={7} strokeDasharray="0" opacity={0.0} />
      <path d={`M${front + 260} ${-1.04 * H} ${Array.from({ length: 26 }).map((_, i) => { const u = 320 + i * 160; return `L${front + u} ${-bodyH(u, H, 4400, t) + 14}`; }).join(" ")}`} fill="none" stroke="#F2B06A" strokeWidth={10} strokeLinejoin="round" opacity={0.75} />
      
      {/* the shadowed tube under the lip */}
      {lip && <path d={`M${front - 20} ${-0.78 * H} C${front - 90} ${-0.8 * H} ${front - 170} ${-0.8 * H} ${front - 214 - w} ${-0.73 * H} C${front - 180} ${-0.86 * H} ${front - 80} ${-0.92 * H} ${front + 40} ${-0.9 * H} Z`} fill="#160703" />}
      {lip && <path d={lipTop(front, H, w)} fill={`url(#${gid}l)`} stroke={INK} strokeWidth={10} strokeLinejoin="round" />}
      {lip && <path d={`M${front + 120} ${-1.09 * H} C${front - 40} ${-1.13 * H} ${front - 250 - w} ${-1.03 * H} ${front - 312 - w} ${-0.86 * H}`} fill="none" stroke="#FFD29A" strokeWidth={14} strokeLinecap="round" opacity={0.9} />}
      {lip && <path d={`M${front + 40} ${-1.08 * H} C${front - 20} ${-1.09 * H} ${front - 90} ${-1.07 * H} ${front - 130} ${-1.04 * H}`} fill="none" stroke="#FFF1D6" strokeWidth={7} strokeLinecap="round" opacity={0.9} />}
      {lip && <path d={`M${front - 340 - w} ${-0.8 * H} C${front - 340 - w} ${-0.7 * H} ${front - 300 - w} ${-0.66 * H} ${front - 262 - w} ${-0.72 * H}`} fill="none" stroke="#D98A3E" strokeWidth={12} strokeLinecap="round" opacity={0.8} />}
      {/* strands hanging off the lip */}
      {lip && Array.from({ length: 6 }).map((_, i) => {
        const x = front - 340 - w + i * 22, L = 40 + 70 * (0.5 + 0.5 * Math.sin(t * 3 + i * 1.7)), y0 = -0.72 * H + i * 6;
        return <path key={i} d={`M${x} ${y0} q 6 ${L * 0.6} 0 ${L} q -10 12 -4 22`} fill="none" stroke="#3E1A09" strokeWidth={13 - i} strokeLinecap="round" />;
      })}
      {/* flow lines through the body, moving toward the front */}
      {[0.78, 0.56, 0.34].map((f, j) => (
        <path key={`fl${j}`} d={`M${front + 300} ${-f * H} ${Array.from({ length: 22 }).map((_, i) => { const u = 300 + i * 150; return `L${front + u} ${-bodyH(u, H, 4400, t) * f + 18 * Math.sin(u / 260 + t * 2 + j)}`; }).join(" ")}`}
          fill="none" stroke={j === 0 ? "#C77A3A" : "#8E4A1E"} strokeWidth={j === 0 ? 9 : 7} strokeLinecap="round" strokeDasharray="260 190" strokeDashoffset={t * 420 + j * 140} opacity={0.5 - j * 0.1} />
      ))}
      {/* drops falling off the lip */}
      {lip && Array.from({ length: 5 }).map((_, i) => {
        const ph = (t * 1.3 + i * 0.21) % 1, x = front - 330 - w + i * 26, y = -0.68 * H + ph * ph * 0.62 * H;
        return <ellipse key={`dr${i}`} cx={x} cy={y} rx={9} ry={13 + 10 * ph} fill="#3E1A09" stroke={INK} strokeWidth={3} opacity={1 - ph * 0.5} />;
      })}
      {/* glossy face streaks */}
      <path d={`M${front - 30} ${-0.7 * H} C${front - 60} ${-0.5 * H} ${front - 50} ${-0.28 * H} ${front - 20} ${-0.08 * H}`} fill="none" stroke="#E79A55" strokeWidth={12} strokeLinecap="round" opacity={0.55} />
      {Array.from({ length: 8 }).map((_, i) => {
        const u = 500 + i * 460 + ((t * 160 + i * 50) % 400), h = bodyH(u, H, 4400, t);
        return <path key={i} d={`M${front + u} ${-h + 50} q 140 -26 300 -6`} fill="none" stroke="#C9803F" strokeWidth={7} strokeLinecap="round" opacity={0.45} />;
      })}
      {/* splash at the base */}
      {Array.from({ length: 9 }).map((_, i) => {
        const ph = (t * 1.7 + i * 0.137) % 1, x = front - 30 - ph * (120 + 40 * (i % 3)), y = -ph * (90 + 30 * (i % 4)) + ph * ph * 160;
        return <ellipse key={i} cx={x} cy={y} rx={14 + (i % 3) * 6} ry={10 + (i % 2) * 6} fill="#4A230D" stroke={INK} strokeWidth={4} opacity={1 - ph * 0.6} />;
      })}
      {debris && (
        <g>
          <g transform={`translate(${front + 340} ${-1.0 * H}) rotate(${t * 90})`}>
            <rect x={-60} y={-80} width={120} height={160} rx={30} fill="#9C6A3A" stroke={INK} strokeWidth={7} />
            <line x1={-60} y1={-30} x2={60} y2={-30} stroke={INK} strokeWidth={8} /><line x1={-60} y1={30} x2={60} y2={30} stroke={INK} strokeWidth={8} />
          </g>
          <g transform={`translate(${front + 900} ${-0.96 * H}) rotate(${-20 + 12 * Math.sin(t * 2)})`}>
            <rect x={-190} y={-18} width={380} height={36} fill="#C49A62" stroke={INK} strokeWidth={6} />
          </g>
          <g transform={`translate(${front + 1500} ${-0.9 * H}) rotate(${t * -60})`}>
            <circle r={90} fill="none" stroke="#7A4A2A" strokeWidth={18} />
            {[0, 45, 90, 135].map((a) => <line key={a} x1={-90} y1={0} x2={90} y2={0} transform={`rotate(${a})`} stroke="#7A4A2A" strokeWidth={10} />)}
            <circle r={90} fill="none" stroke={INK} strokeWidth={5} />
          </g>
        </g>
      )}
    </Plane>
  );
};

/* ---------- foreground lamp post ---------- */
export const Lamp: React.FC<{ cam: Cam; x: number; d?: number; blur?: number; dusk?: boolean }> = ({ cam, x, d = 700, blur = 3, dusk }) => (
  <Plane cam={cam} d={d} blur={blur}>
    <rect x={x - 14} y={-620} width={28} height={620} fill="#20332E" stroke={INK} strokeWidth={6} />
    <path d={`M${x - 46} -700 L${x + 46} -700 L${x + 34} -620 L${x - 34} -620 Z`} fill={dusk ? "#FFC46A" : "#E7E1C8"} stroke={INK} strokeWidth={6} />
    <path d={`M${x - 56} -700 L${x} -746 L${x + 56} -700 Z`} fill="#20332E" stroke={INK} strokeWidth={6} />
    {dusk && <circle cx={x} cy={-660} r={160} fill="rgba(255,190,110,.25)" />}
  </Plane>
);

/* ---------- grade ---------- */
export const Grade: React.FC<{ seed: number; dusk?: boolean; danger?: number; cool?: number }> = ({ seed, dusk, danger = 0, cool = 0 }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
    <defs>
      <radialGradient id="vig" cx="0.5" cy="0.48" r="0.75">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor={dusk ? "#0A0620" : "#1A0A12"} stopOpacity="0.55" />
      </radialGradient>
      <linearGradient id="rays" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE6B0" stopOpacity="0.14" /><stop offset="0.45" stopColor="#FFE6B0" stopOpacity="0.03" /><stop offset="0.6" stopColor="#FFE6B0" stopOpacity="0" /></linearGradient>
      <linearGradient id="leak" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={dusk ? "#FF9A6A" : "#FFC27A"} stopOpacity="0.22" /><stop offset="0.45" stopColor="#FFC27A" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A2418" stopOpacity="0.45" /><stop offset="1" stopColor="#3A2418" stopOpacity="0" /></linearGradient>
      <filter id={`gr${seed}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0" /></filter>
    </defs>
    <rect width={1080} height={1920} fill="url(#leak)" />
    {!dusk && [0, 1, 2, 3].map((i) => <path key={i} d={`M${-200 + i * 120} -100 L${80 + i * 190} -100 L${900 + i * 260} 2100 L${560 + i * 220} 2100 Z`} fill="url(#rays)" opacity={0.6 + 0.3 * (i % 2)} />)}
    <rect width={1080} height={1920} fill="url(#vig)" />
    {danger > 0 && <rect width={1080} height={1920} fill="url(#vig)" opacity={danger} />}
    {danger > 0 && <rect width={1080} height={700} fill="url(#dsky)" opacity={danger} />}
    {cool > 0 && <rect width={1080} height={1920} fill="#9FB8E0" opacity={0.16 * cool} style={{ mixBlendMode: "multiply" }} />}
    <rect width={1080} height={1920} filter={`url(#gr${seed})`} />
  </svg>
);
export const clamp = cl;
