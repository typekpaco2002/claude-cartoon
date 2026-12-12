// claude-cartoon · 3D story world: procedural textures drawn on canvases. No photos, no files, no network.
// Each one is made once per set of options and cached; clone() it to change repeat/offset per mesh.
import * as THREE from "three";
import { clamp, fbm, hash2, noise3, rng } from "./util";

const cache = new Map<string, THREE.Texture>();
const mk = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const finish = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};
const once = (key: string, make: () => THREE.Texture) => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** palettes for rockTex: zones from the top of the texture to the bottom, a few colours per zone */
export const ROCK = {
  crust: [
    ["#8c6c4f", "#a3815c", "#6e5643", "#b8946a"], // sediment
    ["#7d7a82", "#9b8f8b", "#5f5d67", "#b29a8d", "#8a7f86"], // gneiss
    ["#6f6a74", "#a08c86", "#54505c", "#8d7b7a"], // granite
    ["#5b5260", "#74605f", "#4a4450", "#866a63"],
  ],
  wall: [["#7a7078", "#9b8c86", "#5d5862", "#b09a8c", "#6c666e", "#8a7670"]], // one zone: tiles well
  sandstone: [["#c08a5a", "#d4a273", "#a8744a", "#e0b98c", "#b98058"]],
  dark: [["#3d3536", "#4a3f3c", "#2e2a2e", "#55463f", "#3a3134"]],
};

export type RockOpt = {
  w?: number; h?: number; seed?: number;
  pal?: string[][]; // ROCK.crust, ROCK.wall or your own
  fold?: number; // how much the bands fold (0 = flat layers)
  bandMin?: number; bandMax?: number; // band thickness in px
  heat?: number; // 0..1: a dull warm tint at the bottom (keep it dull: an orange bottom pushed a whole grade to +97 warm)
};
/** Real-looking rock, not cake layers: folded bands (low-frequency warp), fine foliation inside each band (the stripes of
 *  old metamorphic rock), soft-edged mineral grains (pale feldspar, dark mica), thin white quartz veins, a slow tone drift.
 *  Use it as `map` only. As a bump map it turned into a brick wall in close-ups. */
export const rockTex = ({ w = 1024, h = 1024, seed = 11, pal = ROCK.crust, fold = 1, bandMin = 24, bandMax = 140, heat = 0 }: RockOpt = {}) =>
  once(`rock-${JSON.stringify([w, h, seed, pal, fold, bandMin, bandMax, heat])}`, () => {
    const c = mk(w, h);
    const g = c.getContext("2d")!;
    const img = g.createImageData(w, h);
    const r = rng(seed);
    const pad = 400;
    // the band sequence: a lookup table of colours along y (zones top → bottom)
    const lut: [number, number, number][] = new Array(h + pad * 2);
    let y = 0;
    while (y < h + pad * 2) {
      const zone = pal[Math.min(pal.length - 1, Math.max(0, Math.floor(((y - pad) / h) * pal.length)))];
      const col = hex(zone[Math.floor(r() * zone.length)]);
      const k = 0.9 + r() * 0.2;
      const th = bandMin + Math.floor(r() * (bandMax - bandMin));
      for (let i = 0; i < th && y < h + pad * 2; i++, y++) lut[y] = [col[0] * k, col[1] * k, col[2] * k];
      if (r() < 0.3) for (let i = 0; i < 3 && y < h + pad * 2; i++, y++) lut[y] = [col[0] * 0.62, col[1] * 0.6, col[2] * 0.6];
    }
    const sc = 1024 / w;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const X = px * sc, Y = py * sc;
        // folds: warp the band lookup with slow noise
        const wy = (fbm(X * 0.0035, Y * 0.0035, seed, 3) - 0.5) * 2;
        const yf = clamp(py + pad + (fold * (95 * wy + 22 * Math.sin(X * 0.008 + wy * 2.0))) / sc, 0, h + pad * 2 - 1.001);
        const y0 = Math.floor(yf), fr = yf - y0;
        const la = lut[y0], lb = lut[y0 + 1];
        let R = la[0] + (lb[0] - la[0]) * fr, G = la[1] + (lb[1] - la[1]) * fr, B = la[2] + (lb[2] - la[2]) * fr;
        // foliation + large tone drift
        const fol = 0.5 + 0.5 * Math.sin(yf * sc * 0.55 + 7 * fbm(X * 0.012, Y * 0.03, seed + 5, 2));
        const tone = 0.86 + 0.28 * fbm(X * 0.006, Y * 0.006, seed + 2, 3);
        let m = tone * (0.9 + 0.16 * fol);
        // soft-edged grains (a hard threshold turned into square blocks in close-ups)
        const gr = noise3(X * 0.3, Y * 0.3, seed + 9);
        const lite = clamp((gr - 0.72) / 0.14), dark = clamp((0.24 - gr) / 0.14);
        R += 40 * lite; G += 33 * lite; B += 29 * lite;
        m *= 1 - 0.36 * dark;
        R *= m; G *= m; B *= m;
        // thin white quartz veins along a noise contour
        const v = Math.abs(fbm(X * 0.0045 + 3.1, Y * 0.0045 - 1.7, seed + 17, 3) - 0.5);
        if (v < 0.0065) {
          const q = 1 - v / 0.0065;
          R += (232 - R) * 0.8 * q; G += (226 - G) * 0.8 * q; B += (214 - B) * 0.8 * q;
        }
        if (heat > 0) {
          const hk = heat * 0.75 * Math.pow(py / h, 4.5);
          const n = 0.8 + 0.4 * fbm(X * 0.02, Y * 0.02, seed + 3, 2);
          R = R * (1 - hk) + 150 * hk * n;
          G = G * (1 - hk) + 70 * hk * n;
          B = B * (1 - hk) + 50 * hk * n;
        }
        const o = (py * w + px) * 4;
        img.data[o] = clamp(R, 0, 255);
        img.data[o + 1] = clamp(G, 0, 255);
        img.data[o + 2] = clamp(B, 0, 255);
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return finish(c);
  });

/** simple wavy sediment layers with grain and speckles (quicker than rockTex; fine for far or dark surfaces) */
export const layersTex = ({ w = 512, h = 512, seed = 41, wob = 10, pal = ROCK.dark }: { w?: number; h?: number; seed?: number; wob?: number; pal?: string[][] } = {}) =>
  once(`layers-${JSON.stringify([w, h, seed, wob, pal])}`, () => {
    const c = mk(w, h);
    const g = c.getContext("2d")!;
    const img = g.createImageData(w, h);
    const r = rng(seed);
    const lut: [number, number, number][] = new Array(h + 64);
    let y = 0;
    while (y < h + 64) {
      const zone = pal[Math.min(pal.length - 1, Math.floor((y / h) * pal.length))];
      const col = hex(zone[Math.floor(r() * zone.length)]);
      const k = 0.9 + r() * 0.2;
      const th = 10 + Math.floor(r() * 50);
      for (let i = 0; i < th && y < h + 64; i++, y++) lut[y] = [col[0] * k, col[1] * k, col[2] * k];
      if (r() < 0.35) for (let i = 0; i < 2 && y < h + 64; i++, y++) lut[y] = [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55];
    }
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const wv = wob * Math.sin(px * 0.017 + py * 0.003) + wob * 1.2 * (fbm(px * 0.012, py * 0.012, seed, 3) - 0.5);
        const yf = clamp(py + wv + 16, 0, h + 62.999);
        const y0 = Math.floor(yf), fr = yf - y0;
        const la = lut[y0], lb = lut[y0 + 1];
        const n = 0.78 + 0.44 * fbm(px * 0.09, py * 0.09, seed + 3, 3);
        const sp = hash2(px * 7 + seed, py * 13);
        const s = sp > 0.992 ? 1.35 : sp < 0.01 ? 0.55 : 1;
        const o = (py * w + px) * 4;
        for (let ch = 0; ch < 3; ch++) img.data[o + ch] = clamp((la[ch] + (lb[ch] - la[ch]) * fr) * n * s, 0, 255);
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return finish(c);
  });

/** wind-packed snow with soft drifts (colour; it also works as a gentle bump map on flat snow) */
export const snowTex = () =>
  once("snow", () => {
    const w = 512, h = 512, c = mk(w, h), g = c.getContext("2d")!, img = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n = fbm(x * 0.012, y * 0.02, 3, 4) * 0.7 + noise3(x * 0.25, y * 0.25, 8) * 0.3;
        const v = 214 + 38 * n;
        const o = (y * w + x) * 4;
        img.data[o] = clamp(v - 6, 0, 255); img.data[o + 1] = clamp(v - 2, 0, 255); img.data[o + 2] = clamp(v + 4, 0, 255); img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const t = finish(c);
    t.repeat.set(3, 3);
    return t;
  });

/** rusty steel: brown rust with streaks running down, pits, and bare grey metal patches.
 *  On a cylinder, give the side its own clone with repeat (3, 0.4): a square map squashed onto a short side reads as wood. */
export const rustTex = () =>
  once("rust", () => {
    const S = 512;
    const c = mk(S, S);
    const g = c.getContext("2d")!;
    const img = g.createImageData(S, S);
    const cols = ["#3e2c22", "#5a3a28", "#76492f", "#8f5f40", "#a58468"].map(hex);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = fbm(x * 0.018, y * 0.018, 3, 5);
        const m = fbm(x * 0.06, y * 0.06, 9, 3);
        const t = clamp((n - 0.28) * 2.2 + (m - 0.5) * 0.5, 0, 0.999);
        const i = t * (cols.length - 1);
        const a = cols[Math.floor(i)], b = cols[Math.min(cols.length - 1, Math.floor(i) + 1)];
        const f = i - Math.floor(i);
        let R = a[0] + (b[0] - a[0]) * f, G = a[1] + (b[1] - a[1]) * f, B = a[2] + (b[2] - a[2]) * f;
        const k = 0.85 + 0.3 * noise3(x * 0.15, y * 0.008, 4); // streaks
        const pit = hash2(x, y + 99) > 0.993 ? 0.45 : 1;
        const metal = clamp((fbm(x * 0.01, y * 0.01, 21, 3) - 0.55) * 5);
        R = (R * (1 - metal) + 95 * metal) * k * pit;
        G = (G * (1 - metal) + 90 * metal) * k * pit;
        B = (B * (1 - metal) + 86 * metal) * k * pit;
        const o = (y * S + x) * 4;
        img.data[o] = clamp(R, 0, 255);
        img.data[o + 1] = clamp(G, 0, 255);
        img.data[o + 2] = clamp(B, 0, 255);
        img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    return finish(c);
  });

/** stained, cracked concrete */
export const concreteTex = () =>
  once("concrete", () => {
    const S = 512;
    const c = mk(S, S);
    const g = c.getContext("2d")!;
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = fbm(x * 0.02, y * 0.02, 31, 4);
        const fine = hash2(x + 5, y * 3) * 0.12;
        const stain = clamp((fbm(x * 0.008, y * 0.008, 8, 3) - 0.55) * 3);
        const v = (112 + n * 70 + fine * 60) * (1 - stain * 0.35);
        const o = (y * S + x) * 4;
        img.data[o] = v;
        img.data[o + 1] = v * 0.99;
        img.data[o + 2] = v * 0.96 - stain * 10;
        img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const r = rng(5);
    g.strokeStyle = "rgba(30,28,26,0.75)";
    g.lineCap = "round";
    for (let k = 0; k < 9; k++) {
      let x = r() * S, y = r() * S, a = r() * Math.PI * 2;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < 40; i++) {
        a += (r() - 0.5) * 0.8;
        x += Math.cos(a) * 7;
        y += Math.sin(a) * 7;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    return finish(c);
  });

/** soft round sprite for glows, sparks, snowflakes, dust */
export const dotTex = () =>
  once("dot", () => {
    const S = 64;
    const c = mk(S, S);
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.85)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return finish(c, false);
  });

/** dark blob for a cheap contact shadow under an object */
export const blobTex = () =>
  once("blob", () => {
    const S = 128;
    const c = mk(S, S);
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, "rgba(0,0,0,0.75)");
    gr.addColorStop(0.5, "rgba(0,0,0,0.35)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return finish(c, false);
  });

/** horizontal falloff (bright centre line, soft sides) for glowing strokes like a lit borehole or a laser */
export const lineGlowTex = () =>
  once("lineglow", () => {
    const c = mk(64, 4);
    const g = c.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.42, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.5, "rgba(255,255,255,1)");
    gr.addColorStop(0.58, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 4);
    const t = finish(c, false);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
