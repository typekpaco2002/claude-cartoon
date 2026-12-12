// claude-cartoon · worked example: "The Kola Superdeep Borehole", the 3D story short after 8 fix rounds
// (1080x1920, 30 fps, 813 frames, 7 shots, one per sentence). Every number on screen is in the script; the script was
// checked on Wikipedia ("Kola Superdeep Borehole") and its sources. Words and timings: ./words.json.
//
// Register it in Root.tsx (it needs the template next to it, as in this repo: templates/three and examples/kola):
//   <Composition id="Kola" component={Kola} durationInFrames={KOLA_FRAMES} fps={30} width={1080} height={1920} />
// The voice isn't included. To hear it: voice the script (the words in words.json) with scripts/tts.py, time that take
// with scripts/words.py into a new words.json, put the audio in public/ and pass voice="kola_vo.wav".
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { Cam, Rig } from "../../templates/three/cam";
import { Look, LookOpt } from "../../templates/three/Look";
import { Arctic, cam2 } from "./Arctic";
import { Bit, cam5, cam6, heatAt } from "./Bit";
import { Cap, cam7 } from "./Cap";
import { Diorama, cam1, cam4, holeDepth } from "./Diorama";
import { Overlay } from "./Overlay";
import { Shaft, cam3 } from "./Shaft";
import { CUTS, TOTAL, VH, VW, easeInOut, ramp, shotOf, wf } from "./story";

export const KOLA_FRAMES = TOTAL;

/* per-shot look: exposure, bloom, depth of field, shadow box, reflections (tuned with measure_stills.py) */
const LOOK: LookOpt[] = [
  { exposure: 0.64, bloom: 0.6, dof: 1.5, shadowBox: 40, env: 0.3 },
  { exposure: 0.74, bloom: 0.9, dof: 3, shadowBox: 30, env: 0.3 },
  { exposure: 1.15, bloom: 0.8, dof: 3, shadowBox: 20, env: 0.3 },
  { exposure: 0.64, bloom: 0.7, dof: 1.5, shadowBox: 40, env: 0.3 },
  { exposure: 1.0, bloom: 1.1, dof: 3, shadowBox: 15, env: 0.3 },
  { exposure: 1.75, bloom: 0.8, dof: 3, shadowBox: 15, env: 0.5 },
  { exposure: 0.85, bloom: 0.6, dof: 3, shadowBox: 25, env: 0.3 },
];

/* round 6: the thermal view comes in on "180" and leaves as the bit stops */
const thermalAt = (f: number, shot: number) => {
  if (shot === 4) return 0.92 * easeInOut(ramp(f, wf("180") - 6, wf("180") + 6));
  if (shot === 5) return 0.92 * (1 - easeInOut(ramp(f, CUTS[5] + 4, CUTS[5] + 22)));
  return 0;
};

const camFor = (f: number, shot: number): Cam => [cam1, cam2, cam3, cam4, cam5, cam6, cam7][shot](f);

/* round 8: a cool backdrop for the cut-away, so the warm rock pops and the grade drops to the rule book */
const BG = [
  "radial-gradient(ellipse at 50% 38%, #D9E0E8 0%, #B2BECB 60%, #8796A8 100%)",
  "#6f7fae",
  "#5a3a26",
  "radial-gradient(ellipse at 50% 38%, #D9E0E8 0%, #B2BECB 60%, #8796A8 100%)",
  "#5a2410",
  "#6c7684",
  "linear-gradient(to bottom, #8c9cad 0%, #b7c2cd 45%, #cdd5dd 100%)",
];

/** clean = no captions (b-roll); voice = a file in public/ with your read of the script */
export const Kola: React.FC<{ clean?: boolean; voice?: string | null }> = ({ clean, voice = null }) => {
  const f = useCurrentFrame();
  const shot = shotOf(f);
  const cam = camFor(f, shot);
  const heat = shot === 4 || shot === 5 ? Math.min(1, heatAt(f)) : 0;
  const compare = shot === 3 ? easeInOut(ramp(f, wf("deeper", 1) - 4, wf("deeper", 1) + 14)) : 0;
  return (
    <AbsoluteFill style={{ background: BG[shot], overflow: "hidden" }}>
      <ThreeCanvas width={VW} height={VH} gl={{ antialias: true, alpha: true }} dpr={1} flat shadows>
        <Rig cam={cam} />
        <Look cam={cam} o={{ ...LOOK[shot], thermal: thermalAt(f, shot) }} />
        {shot === 0 && <Diorama f={f} depth={holeDepth(f)} compare={0} cam={cam} />}
        {shot === 1 && <Arctic f={f} />}
        {shot === 2 && <Shaft f={f} cam={cam} />}
        {shot === 3 && <Diorama f={f} depth={holeDepth(Math.min(f, CUTS[4]))} compare={compare} cam={cam} />}
        {(shot === 4 || shot === 5) && <Bit f={f} cam={cam} />}
        {shot === 6 && <Cap f={f} />}
      </ThreeCanvas>
      <Overlay f={f} shot={shot} cam={cam} heat={heat} clean={clean} />
      {voice && <Audio src={staticFile(voice)} />}
    </AbsoluteFill>
  );
};
