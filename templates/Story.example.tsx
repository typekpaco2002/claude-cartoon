import React from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { STAND, Stick, blinkAt, lerpPose, walk } from "./Stick";
import { Captions } from "./Captions";
import words from "../public/words.json";

// A minimal story: shots cut on word times, a camera on every shot, a punch-in on every cut, and a loop where the last
// shot is the first shot running up to its own frame 0. Register it in Root.tsx:
// <Composition id="Story" component={Story} durationInFrames={Math.round(END_S * FPS)} fps={FPS} width={1080} height={1920} />

export const FPS = 30;
export const END_S = words[words.length - 1].e + 0.3; // end ~0.3 s after the last word
const F = (s: number) => Math.round(s * FPS);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const k = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

// time of the n-th occurrence of a word in the narration: cuts and pops land on words
const at = (w: string, n = 0) => words.filter((x) => x.w.toLowerCase().replace(/[^a-z0-9']/g, "") === w)[n].s;

type Cam = { s?: number; cx?: number; cy?: number; rot?: number };
const Shot: React.FC<{ tau: number; cam?: Cam; bg?: string; punch?: boolean; children: React.ReactNode }> = ({ tau, cam = {}, bg = "#0B1026", punch = true, children }) => {
  const s = (cam.s ?? 1) * (punch ? 1 + 0.07 * (1 - k(tau, 0, 0.22)) : 1);
  return (
    <AbsoluteFill style={{ background: bg }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        {/* background layer moves less than the scene: parallax */}
        <g transform={`translate(${-(cam.cx ?? 540) * 0.1} 0)`}>
          {[...Array(40)].map((_, i) => (
            <circle key={i} cx={(i * 263) % 1300} cy={(i * 487) % 1920} r={2 + (i % 3)} fill="#fff" opacity={0.5} />
          ))}
        </g>
        <g transform={`translate(540 960) scale(${s}) rotate(${cam.rot ?? 0}) translate(${-(cam.cx ?? 540)} ${-(cam.cy ?? 960)})`}>{children}</g>
      </svg>
    </AbsoluteFill>
  );
};

type SP = { tau: number }; // seconds since the shot started (negative in the loop shot)

// Shot 1 = the best moment, already happening on frame 0. It also works for negative tau (the loop).
const Hook: React.FC<SP> = ({ tau }) => (
  <Shot tau={tau} cam={{ s: 1 + 0.04 * tau, cx: 540 + 8 * tau, cy: 960 }} punch={false}>
    <g transform="translate(540 1300) scale(1.4)">
      <Stick pose={lerpPose(STAND, { ...STAND, aL: [150, 10], aR: [-150, -10] }, 0.5 + 0.5 * Math.sin(tau * 8))} mouth="scream" brow={-1} blink={blinkAt(tau * FPS, [40])} />
    </g>
  </Shot>
);

const Walk: React.FC<SP> = ({ tau }) => (
  // the camera follows the walker a little slower than he walks, so he drifts across the frame and the stars slide past
  <Shot tau={tau} cam={{ s: 1.1 + 0.02 * tau, cx: 440 + 120 * tau }}>
    <g transform={`translate(${300 + 140 * tau} 1300) scale(1.3)`}>
      <Stick pose={walk(tau * 0.9)} mouth="smile" blink={blinkAt(tau * FPS, [20])} />
    </g>
  </Shot>
);

const SHOTS: React.FC<SP>[] = [Hook, Walk, Hook];
// shot start times: 0, then word times from words.json (replace these words with words from your own story)
const CUTS = [0, at("so"), at("back"), END_S];

export const Story: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: "#05070F" }}>
      {SHOTS.map((S, i) => (
        <Sequence key={i} from={F(CUTS[i])} durationInFrames={F(CUTS[i + 1]) - F(CUTS[i])} layout="none">
          <S tau={i === SHOTS.length - 1 ? t - END_S : t - CUTS[i]} />
        </Sequence>
      ))}
      <Captions words={words} />
      <Audio src={staticFile("vo.wav")} />
    </AbsoluteFill>
  );
};
