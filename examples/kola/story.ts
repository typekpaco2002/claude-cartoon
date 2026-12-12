// Kola example: the voice's word timings → 7 shots, one per sentence. Plus every helper from the template's util.
import raw from "./words.json";
import { Word, makeTiming } from "../../templates/three/util";

export * from "../../templates/three/util";

const T = makeTiming(raw as Word[]);
export const WORDS = T.WORDS;
export const CUTS = T.CUTS; // cut frames (each 3 frames before a sentence), plus TOTAL
export const TOTAL = T.TOTAL; // 813: ends 0.32 s after "shut." so the loop restarts clean
export const shotOf = T.shotOf;
export const wf = T.wf;
export const wfEnd = T.wfEnd;
