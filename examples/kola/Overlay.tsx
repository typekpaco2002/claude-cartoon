// Kola example: the 2D layer over the 3D: word-timed captions, one number per shot, two marks in the hook, flashes, grain.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Cam, V3, project } from "../../templates/three/cam";
import { FRONT, HIT, KOLA_D, MOUTH_AT, TIP_AT, TRENCH, holeDepth } from "./Diorama";
import { tempAt } from "./Bit";
import { CUTS, FPS, TOTAL, WORDS, clamp, easeOut, fmtInt, pop, ramp, wf, wfEnd } from "./story";

// load Inter Tight first (@remotion/google-fonts/InterTight or a local file); these are only the family names
const TIGHT = "'Inter Tight', 'Arial Black', sans-serif";
const MONO = "'JetBrains Mono', Consolas, monospace";

const AMBER = "#FFB43B";
const outline = (r: number, c = "#000") => {
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    out.push(`${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 ${c}`);
  }
  out.push(`0 ${r + 4}px ${r * 3}px rgba(0,0,0,0.55)`);
  return out.join(",");
};
const OUT6 = outline(6);
const OUT4 = outline(4);

// ---------------- captions ----------------
const GROUPS = [
  "This hole", "goes deeper", "than the ocean,", "and it's only", "nine inches wide.",
  "In 1970,", "Soviet scientists", "started drilling into", "the Arctic rock.",
  "Six kilometers down,", "they found fossils", "of tiny plankton.",
  "After 19 years,", "the drill hit", "12,262 meters,", "deeper than", "the deepest point", "of any ocean.",
  "Down there,", "the rock hit", "180 degrees Celsius,", "way hotter", "than expected.",
  "They never", "went deeper.",
  "Today,", "the deepest hole", "on Earth", "is a rusty cap,", "welded shut.",
];
type G = { words: { w: string; s: number; e: number }[]; from: number; to: number };
const CAPS: G[] = (() => {
  let i = 0;
  const gs: G[] = GROUPS.map((g) => {
    const n = g.split(" ").length;
    const words = WORDS.slice(i, i + n).map((w) => ({ w: w.w, s: w.s * FPS, e: w.e * FPS }));
    i += n;
    return { words, from: 0, to: 0 };
  });
  if (i !== WORDS.length) console.warn("caption groups do not cover all words", i, WORDS.length);
  gs.forEach((g, k) => {
    g.from = g.words[0].s - 2;
    const next = gs[k + 1];
    const lastE = g.words[g.words.length - 1].e;
    g.to = next ? (next.words[0].s - lastE < 18 ? next.words[0].s - 2 : lastE + 8) : TOTAL;
  });
  return gs;
})();

const Captions: React.FC<{ f: number }> = ({ f }) => {
  const g = CAPS.find((c) => f >= c.from && f < c.to);
  if (!g) return null;
  const chars = g.words.reduce((a, w) => a + w.w.length + 1, 0);
  const size = Math.min(104, 1500 / chars + 30);
  const k = pop(ramp(f, g.from, g.from + 6));
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1335, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${size * 0.34}px`, maxWidth: 960,
          transform: `translateY(${(1 - k) * 26}px) scale(${0.82 + 0.18 * k})`, opacity: clamp(k * 1.5),
        }}
      >
        {g.words.map((w, i) => {
          const active = f >= w.s - 1 && f < w.e + 1;
          const said = f >= w.s - 1;
          const num = /\d/.test(w.w);
          const kk = active ? pop(ramp(f, w.s - 1, w.s + 3)) : 1;
          return (
            <span
              key={i}
              style={{
                fontFamily: TIGHT, fontWeight: 900, fontSize: size, lineHeight: 1.05, letterSpacing: -1.5, textTransform: "uppercase",
                color: active ? AMBER : num ? "#FFD7A0" : "#fff",
                opacity: said ? 1 : 0.92,
                textShadow: OUT6,
                display: "inline-block",
                transform: `scale(${active ? 1 + 0.05 * kk : 1}) rotate(${active ? -1.5 : 0}deg)`,
              }}
            >
              {w.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// ---------------- HUD pieces ----------------
const BigStat: React.FC<{ value: string; unit?: string; f: number; appear: number; y?: number; color?: string; punch?: number }> = ({ value, unit, f, appear, y = 250, color = "#fff", punch = 0 }) => {
  const k = pop(ramp(f, appear, appear + 8));
  if (k <= 0.001) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${(0.6 + 0.4 * k) * (1 + 0.12 * punch)})`, opacity: clamp(k * 1.4) }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontFamily: TIGHT, fontWeight: 900, fontSize: 168, letterSpacing: -5, color, textShadow: OUT6, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{value}</span>
        {unit && <span style={{ fontFamily: TIGHT, fontWeight: 900, fontSize: 84, color, textShadow: OUT6 }}>{unit}</span>}
      </div>
    </div>
  );
};

// ---------------- per-shot HUD ----------------
/* round 4, text diet: the picture tells it. Only the one number per shot stays, plus the two ocean/hole marks
   the hook needs to read in one second. Titles, chips, rings, the thermometer and the stamp are gone. */
const Mark: React.FC<{ x: number; y: number; text: string; f: number; appear: number; out?: number; align?: "l" | "r"; color?: string }> = ({ x, y, text, f, appear, out, align = "l", color = "#fff" }) => {
  const k = easeOut(ramp(f, appear, appear + 8));
  const o = out !== undefined ? 1 - ramp(f, out, out + 6) : 1;
  if (k <= 0.001 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(${align === "r" ? "-100%" : "0%"}, -50%)`, opacity: k * o, display: "flex", alignItems: "center", gap: 14, flexDirection: align === "r" ? "row-reverse" : "row" }}>
      <div style={{ width: 70 * k, height: 4, background: color, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.4)" }} />
      <span style={{ fontFamily: TIGHT, fontWeight: 900, fontSize: 46, letterSpacing: 0.5, color, textShadow: OUT4, whiteSpace: "nowrap" }}>{text}</span>
    </div>
  );
};

const Hud: React.FC<{ f: number; shot: number; cam: Cam }> = ({ f, shot, cam }) => {
  const P = (p: V3) => project(cam, p);
  if (shot === 0) {
    const sea = P([-9.2, -4, FRONT]);
    const rig = P(MOUTH_AT);
    const out = wf("only") - 4;
    return (
      <>
        <Mark x={sea.x} y={sea.y} text="OCEAN" appear={2} f={f} out={out} color="#ffffff" />
        <Mark x={rig.x - 24} y={rig.y - 40} text="THIS HOLE" appear={2} f={f} out={out} align="r" color={AMBER} />
      </>
    );
  }
  if (shot === 1) return <BigStat value="1970" f={f} appear={wf("1970") - 2} y={230} />;
  if (shot === 2) {
    const v = 6000 * easeOut(ramp(f, CUTS[2] + 2, wfEnd("down") + 2));
    return <BigStat value={fmtInt(Math.round(v / 10) * 10)} unit="m" f={f} appear={CUTS[2]} y={230} />;
  }
  if (shot === 3) {
    const d = holeDepth(Math.min(f, HIT));
    const punch = Math.max(0, 1 - ramp(f, HIT, HIT + 10)) * (f >= HIT ? 1 : 0);
    const cmp = wf("deeper", 1) + 12;
    const tr = P(TRENCH);
    const tip = P(TIP_AT(KOLA_D));
    return (
      <>
        <BigStat value={fmtInt(d >= KOLA_D - 0.001 ? 12262 : Math.round((d * 500) / 10) * 10)} unit="m" f={f} appear={CUTS[3]} y={230} color={f >= HIT ? AMBER : "#fff"} punch={punch} />
        <Mark x={tr.x + 30} y={tr.y} text="OCEAN ~11 km" appear={cmp} f={f} color="#d9f3ff" />
        <Mark x={tip.x - 30} y={tip.y} text="12.3 km" appear={cmp + 8} f={f} align="r" color={AMBER} />
      </>
    );
  }
  if (shot === 4) {
    const t = tempAt(f);
    const punch = Math.max(0, 1 - ramp(f, wfEnd("180") - 3, wfEnd("180") + 8)) * (f >= wfEnd("180") - 3 ? 1 : 0);
    const hot = clamp((t - 60) / 120);
    const col = `rgb(255,${Math.round(255 - 150 * hot)},${Math.round(255 - 215 * hot)})`;
    const tv = easeOut(ramp(f, wf("180") - 2, wf("180") + 8));
    return (
      <>
        <BigStat value={`${Math.round(t)}`} unit="°C" f={f} appear={CUTS[4]} y={230} color={col} punch={punch} />
        <div style={{ position: "absolute", top: 440, left: 0, right: 0, textAlign: "center", opacity: tv, fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 4, color: "#fff", textShadow: OUT4 }}>THERMAL VIEW</div>
      </>
    );
  }
  return null;
};

// ---------------- grade, grain, flashes ----------------
const Grain: React.FC<{ f: number }> = ({ f }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, mixBlendMode: "overlay", opacity: 0.16 }}>
    <filter id="kolag">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 97} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#kolag)" />
  </svg>
);

export const Overlay: React.FC<{ f: number; shot: number; cam: Cam; heat: number; clean?: boolean }> = ({ f, shot, cam, heat, clean }) => {
  const cut = CUTS[shot];
  const flash = shot > 0 ? 1 - ramp(f, cut, cut + 5) : 0;
  const hitFlash = shot === 3 ? Math.max(0, 1 - ramp(f, HIT, HIT + 8)) * (f >= HIT ? 1 : 0) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* heat tint in shot 5 */}
      {heat > 0 && <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 60%, rgba(255,90,20,0) 30%, rgba(255,70,10,${0.28 * heat}) 100%)` }} />}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.22) 100%)" }} />
      {/* top/bottom scrims so text reads on any shot */}
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.16), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.22) 82%, rgba(0,0,0,0.1))" }} />
      <Grain f={f} />
      <Hud f={f} shot={shot} cam={cam} />
      {!clean && <Captions f={f} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: 0.38 * flash * flash }} />}
      {hitFlash > 0 && <AbsoluteFill style={{ background: AMBER, opacity: 0.35 * hitFlash, mixBlendMode: "screen" }} />}
    </AbsoluteFill>
  );
};
