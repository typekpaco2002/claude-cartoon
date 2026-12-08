import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

// 2-3 word captions on one line, bottom-anchored below the action. The spoken word turns the accent colour, upcoming
// words are dimmed. `words` comes from scripts/words.py: [{ w, s, e }] in seconds.
// Load a heavy font first (for example @remotion/google-fonts/InterTight, or a local file with @remotion/fonts).

type W = { w: string; s: number; e: number };

// a group ends after 3 words, at punctuation, or before a long next word
export const groupWords = (words: W[]) => {
  const groups: W[][] = [];
  let cur: W[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const punct = /[.,!?:]$/.test(w.w);
    const len = cur.reduce((a, x) => a + x.w.length, 0);
    const nextLong = next && len + next.w.length > 15;
    if (cur.length >= 3 || punct || !next || (cur.length === 2 && nextLong)) {
      groups.push(cur);
      cur = [];
    }
  });
  if (cur.length) groups.push(cur);
  return groups;
};

export const Captions: React.FC<{
  words: W[];
  bottom?: number; // px from the bottom edge; keep the text inside the 9:16 safe area and below the characters' feet
  font?: string;
  accent?: string;
  outline?: string;
  maxSize?: number;
}> = ({ words, bottom = 250, font = "'Inter Tight', 'Arial Black', sans-serif", accent = "#D97757", outline = "#05070F", maxSize = 96 }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = f / fps;
  const groups = groupWords(words);
  const gi = groups.findIndex((g, i) => t >= g[0].s - 0.03 && (i === groups.length - 1 || t < groups[i + 1][0].s - 0.03));
  if (gi < 0) return null;
  const g = groups[gi];
  const chars = g.reduce((a, x) => a + x.w.replace(/[.,!?:]$/, "").length, 0);
  // auto-size so a long word still fits on one line
  const size = Math.min(maxSize, (width * 0.87) / (chars * 0.64 + (g.length - 1) * 0.42));
  const pop = spring({ frame: f - Math.round((g[0].s - 0.03) * fps), fps, config: { damping: 12, stiffness: 260 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        whiteSpace: "nowrap",
        // the gap must be wider than the outline, or the words run together
        gap: `0 ${size * 0.42}px`,
        transformOrigin: "50% 100%",
        transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])}) translateY(${(1 - pop) * 30}px)`,
      }}
    >
      {g.map((w, i) => {
        const active = t >= w.s - 0.03;
        return (
          <span
            key={i}
            style={{
              fontFamily: font,
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1.1,
              textTransform: "uppercase",
              color: active ? (t < w.e + 0.05 ? accent : "#FFFFFF") : "rgba(255,255,255,0.5)",
              WebkitTextStroke: `${size * 0.13}px ${outline}`,
              paintOrder: "stroke fill",
              display: "inline-block",
            }}
          >
            {w.w.replace(/[.,!?:]$/, "")}
          </span>
        );
      })}
    </div>
  );
};
