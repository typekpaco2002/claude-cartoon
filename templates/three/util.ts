// claude-cartoon · 3D story world: timing from the voice, easing, seeded randomness and noise.
// Everything is deterministic and driven by the frame number, so every render is the same.

export type Word = { w: string; s: number; e: number }; // from scripts/words.py, seconds
export const FPS = 30;
export const VW = 1080; // frame size (9:16). Change both for 16:9.
export const VH = 1920;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Shot timing from word timings: one shot per sentence, the cut lands `lead` frames before the sentence's first word,
 *  and the video ends `tail` seconds after the last word (so the loop restarts clean). */
export const makeTiming = (words: Word[], { fps = FPS, lead = 3, tail = 0.32 } = {}) => {
  if (!words.length) throw new Error("words.json is empty");
  const starts: number[] = [0];
  words.forEach((w, i) => {
    if (/[.!?]["')\]]*$/.test(w.w) && i + 1 < words.length) starts.push(i + 1);
  });
  const TOTAL = Math.round((words[words.length - 1].e + tail) * fps);
  /** cut frames, plus TOTAL at the end: shot k runs from CUTS[k] to CUTS[k + 1] */
  const CUTS = [...starts.map((i, k) => (k === 0 ? 0 : Math.max(0, Math.round(words[i].s * fps) - lead))), TOTAL];
  /** the words of each sentence (shot) */
  const SENTENCES = starts.map((i, k) => words.slice(i, k + 1 < starts.length ? starts[k + 1] : words.length));
  const shotOf = (f: number) => {
    for (let k = CUTS.length - 2; k >= 0; k--) if (f >= CUTS[k]) return k;
    return 0;
  };
  const find = (word: string, occ = 0, end = false): number | null => {
    let n = 0;
    for (const w of words) {
      if (norm(w.w) === norm(word)) {
        if (n === occ) return (end ? w.e : w.s) * fps;
        n++;
      }
    }
    return null;
  };
  /** start frame of the n-th time a word is said (throws if it isn't in the voice) */
  const wf = (word: string, occ = 0) => {
    const f = find(word, occ);
    if (f === null) throw new Error(`word not in words.json: ${word}`);
    return f;
  };
  /** end frame of the n-th time a word is said */
  const wfEnd = (word: string, occ = 0) => {
    const f = find(word, occ, true);
    if (f === null) throw new Error(`word not in words.json: ${word}`);
    return f;
  };
  return { WORDS: words, FPS: fps, TOTAL, CUTS, SENTENCES, shotOf, find, wf, wfEnd };
};

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (f: number, a: number, b: number) => clamp((f - a) / (b - a));
export const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const easeInOut = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 3);
/** overshoot pop 0..1 (back-out) */
export const pop = (t: number) => {
  const x = clamp(t);
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** mulberry32 seeded PRNG: rng(seed)() gives the same numbers on every render */
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const hash3 = (i: number, j: number, k: number) => {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
};
export const hash2 = (i: number, j: number) => hash3(i, j, 7);

/** smooth value noise 0..1 */
export const noise3 = (x: number, y: number, z: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a: number, b: number, d: number) => hash3(xi + a, yi + b, zi + d);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), u), x10 = lerp(c(0, 1, 0), c(1, 1, 0), u);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), u), x11 = lerp(c(0, 1, 1), c(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
};
/** fractal noise 0..1 (octaves of noise3) */
export const fbm = (x: number, y: number, z = 0, oct = 4) => {
  let a = 0.5, s = 0, n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * noise3(x, y, z);
    n += a;
    x *= 2.03; y *= 2.03; z *= 2.03;
    a *= 0.5;
  }
  return s / n;
};

/** deterministic camera shake (add it to a camera position) */
export const shake = (f: number, amp: number, seed = 1): [number, number, number] => [
  (noise3(f * 0.35, seed, 0) - 0.5) * 2 * amp,
  (noise3(seed, f * 0.35, 3) - 0.5) * 2 * amp,
  (noise3(5, seed, f * 0.35) - 0.5) * 2 * amp,
];

export const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");
