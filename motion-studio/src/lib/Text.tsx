import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, FONT, spr } from "./theme";
import { clamp, prog } from "./Layers";

type Base = { text: string; delay?: number; size?: number; color?: string; weight?: number; style?: React.CSSProperties };

// Palavras que entram com mola, subida, escala e rotação, em cascata
export const KineticWords: React.FC<Base & { stagger?: number; colors?: string[]; slam?: boolean }> = ({ text, delay = 0, size = 120, color = "#fff", weight = 900, stagger = 4, colors, slam, style }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `${size * 0.1}px ${size * 0.22}px`, fontFamily: FONT, fontWeight: weight, fontSize: size, lineHeight: 1, letterSpacing: -size * 0.03, color, ...style }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - delay - i * stagger, fps, config: slam ? spr.slam : spr.bouncy });
        const rot = interpolate(p, [0, 1], [i % 2 ? 14 : -14, 0]);
        return <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p * 3), transform: `translateY(${(1 - p) * size * 0.9}px) scale(${0.6 + p * 0.4}) rotate(${rot}deg)`, color: colors ? colors[i % colors.length] : color }}>{w}</span>;
      })}
    </div>
  );
};
// Letras em cascata com leve overshoot e desfoque que some
export const KineticChars: React.FC<Base & { stagger?: number; track?: number }> = ({ text, delay = 0, size = 96, color = "#fff", weight = 800, stagger = 1.6, track = 0, style }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", fontFamily: FONT, fontWeight: weight, fontSize: size, letterSpacing: track, color, whiteSpace: "pre", ...style }}>
      {[...text].map((c, i) => {
        const p = spring({ frame: f - delay - i * stagger, fps, config: spr.snappy });
        return <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p * 2.5), transform: `translateY(${(1 - p) * size * 0.6}px) rotateX(${(1 - p) * -70}deg)`, filter: `blur(${(1 - p) * 8}px)` }}>{c}</span>;
      })}
    </div>
  );
};
// Linhas reveladas por máscara deslizante (clip) — estilo título editorial
export const MaskLines: React.FC<{ lines: string[]; delay?: number; size?: number; color?: string; lineGap?: number; align?: "left" | "center"; weight?: number }> = ({ lines, delay = 0, size = 110, color = "#fff", lineGap = 8, align = "left", weight = 900 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: FONT, fontWeight: weight, fontSize: size, lineHeight: 1.02, letterSpacing: -size * 0.035, color, textAlign: align }}>
      {lines.map((l, i) => {
        const p = prog(f, delay + i * 6, delay + i * 6 + 24, ease.out);
        return <div key={i} style={{ overflow: "hidden", paddingBottom: lineGap }}><div style={{ transform: `translateY(${(1 - p) * 105}%) skewY(${(1 - p) * 5}deg)`, transformOrigin: "left bottom" }}>{l}</div></div>;
      })}
    </div>
  );
};
export const Counter: React.FC<{ to: number; from?: number; delay?: number; dur?: number; size?: number; color?: string; prefix?: string; suffix?: string; decimals?: number }> = ({ to, from = 0, delay = 0, dur = 50, size = 160, color = "#fff", prefix = "", suffix = "", decimals = 0 }) => {
  const f = useCurrentFrame();
  const p = prog(f, delay, delay + dur, ease.out);
  const v = from + (to - from) * p;
  return <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, color, fontVariantNumeric: "tabular-nums", letterSpacing: -size * 0.04 }}>{prefix}{v.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
};
// Legendas animadas: palavra ativa destacada em pílula
export const Captions: React.FC<{ words: { w: string; t: number }[]; hi: string; size?: number; color?: string }> = ({ words, hi, size = 64, color = "#fff" }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const s = f / fps;
  const active = words.reduce((a, w, i) => (s >= w.t ? i : a), -1);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, fontFamily: FONT, fontWeight: 800, fontSize: size, color, maxWidth: 1000 }}>
      {words.map((w, i) => {
        const on = i === active; const p = spring({ frame: f - w.t * fps, fps, config: spr.snappy });
        const show = s >= w.t;
        return <span key={i} style={{ padding: "2px 14px", borderRadius: 14, background: on ? hi : "transparent", color: on ? "#0B0B45" : color, opacity: show ? 1 : 0.18, transform: `scale(${on ? 1 + (1 - Math.min(1, p)) * -0.12 + 0.06 : 1}) translateY(${show ? (1 - Math.min(1, p)) * 18 : 18}px)`, transition: "none" }}>{w.w}</span>;
      })}
    </div>
  );
};
export const Ramp = clamp;
