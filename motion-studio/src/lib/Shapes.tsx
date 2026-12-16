import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, spr } from "./theme";
import { prog } from "./Layers";

// Formas como raio por ângulo: a interpolação de raios dá morph suave entre qualquer par
const N = 96;
export const SHAPES: Record<string, (th: number, R: number) => number> = {
  circle: (_t, R) => R,
  square: (t, R) => (R * 1.18) / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) * 0.74,
  star: (t, R) => R * (0.42 + 0.66 * Math.pow(Math.abs(Math.cos(2.5 * t)), 3)),
  blob: (t, R) => R * (1 + 0.14 * Math.sin(3 * t + 1) + 0.09 * Math.sin(5 * t)),
  tri: (t, R) => (R * 0.95) / Math.max(0.0001, Math.cos(((t + Math.PI / 2 + Math.PI / 3) % ((2 * Math.PI) / 3)) - Math.PI / 3)) * 0.5,
};
export const shapePath = (from: string, to: string, p: number, R: number, cx = 0, cy = 0) => {
  const a = SHAPES[from], b = SHAPES[to]; let d = "";
  for (let i = 0; i < N; i++) { const th = (i / N) * Math.PI * 2; const r = a(th, R) * (1 - p) + b(th, R) * p; const x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r; d += (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2); }
  return d + "Z";
};
export const MorphShape: React.FC<{ seq: string[]; colors: string[]; size?: number; hold?: number; move?: number; rotate?: number; glow?: string }> = ({ seq, colors, size = 220, hold = 18, move = 22, rotate = 0, glow }) => {
  const f = useCurrentFrame(); const cyc = hold + move;
  const i = Math.min(seq.length - 2, Math.floor(f / cyc)); const local = f - i * cyc;
  const p = prog(local, hold, cyc, ease.inOut);
  const col = (k: number) => colors[k % colors.length];
  const mix = (a: string, b: string, t: number) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return `rgb(${c(16)},${c(8)},${c(0)})`; };
  return (
    <svg width={size * 3} height={size * 3} viewBox={`${-size * 1.5} ${-size * 1.5} ${size * 3} ${size * 3}`} style={{ overflow: "visible", transform: `rotate(${rotate + f * 0.6}deg)` }}>
      {glow && <path d={shapePath(seq[i], seq[i + 1], p, size)} fill="none" stroke={glow} strokeWidth={30} opacity={0.35} style={{ filter: "blur(18px)" }} />}
      <path d={shapePath(seq[i], seq[i + 1], p, size)} fill={mix(col(i), col(i + 1), p)} />
    </svg>
  );
};
// Anéis concêntricos que expandem (onda de impacto)
export const Shockwave: React.FC<{ at: number; color: string; max?: number; rings?: number; x?: number | string; y?: number | string }> = ({ at, color, max = 900, rings = 3, x = "50%", y = "50%" }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
      {Array.from({ length: rings }).map((_, i) => {
        const p = prog(f, at + i * 4, at + i * 4 + 30, ease.out);
        return <div key={i} style={{ position: "absolute", width: max * p, height: max * p, left: -max * p / 2, top: -max * p / 2, borderRadius: "50%", border: `${Math.max(1, 14 * (1 - p))}px solid ${color}`, opacity: (1 - p) * 0.9 }} />;
      })}
    </div>
  );
};
// Transição por íris (círculo que cobre/revela a tela) — para cortes de cena
export const IrisCover: React.FC<{ start: number; dur?: number; color: string; x?: string; y?: string; out?: boolean }> = ({ start, dur = 18, color, x = "50%", y = "50%", out }) => {
  const f = useCurrentFrame(); const p = prog(f, start, start + dur, ease.inOut);
  const r = (out ? 1 - p : p) * 1600;
  return <div style={{ position: "absolute", inset: 0, background: color, clipPath: `circle(${r}px at ${x} ${y})`, pointerEvents: "none" }} />;
};
// Fatias que varrem a tela (slice wipe)
export const SliceWipe: React.FC<{ start: number; color: string; n?: number; dur?: number; dir?: "x" | "y" }> = ({ start, color, n = 8, dur = 16, dir = "y" }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: dir === "y" ? "row" : "column", pointerEvents: "none" }}>
      {Array.from({ length: n }).map((_, i) => {
        const p = prog(f, start + i * 2, start + i * 2 + dur, ease.inOut);
        return <div key={i} style={{ flex: 1, background: color, transform: dir === "y" ? `scaleY(${p})` : `scaleX(${p})`, transformOrigin: i % 2 ? "bottom" : "top" }} />;
      })}
    </div>
  );
};
// Corte por íris: cobre até 'at' e descobre depois (some fora da janela)
export const IrisCut: React.FC<{ at: number; dur?: number; color: string }> = ({ at, dur = 14, color }) => {
  const f = useCurrentFrame(); if (f < at - dur || f > at + dur) return null;
  const r = f < at ? prog(f, at - dur, at, ease.inOut) * 1000 : (1 - prog(f, at, at + dur, ease.inOut)) * 1000;
  return <div style={{ position: "absolute", inset: 0, background: color, clipPath: `circle(${r}px at 50% 50%)`, pointerEvents: "none" }} />;
};
// Corte por fatias: barras crescem até 'at' e recolhem depois
export const SliceCut: React.FC<{ at: number; color: string; n?: number; dur?: number }> = ({ at, color, n = 8, dur = 12 }) => {
  const f = useCurrentFrame(); if (f < at - dur - n * 2 || f > at + dur + n * 2) return null;
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", pointerEvents: "none" }}>
      {Array.from({ length: n }).map((_, i) => {
        const a = f < at ? prog(f, at - dur - n * 2 + i * 2, at - n * 2 + i * 2, ease.inOut) : 1 - prog(f, at + i * 2, at + dur + i * 2, ease.inOut);
        return <div key={i} style={{ flex: 1, background: color, transform: `scaleY(${a})`, transformOrigin: f < at ? (i % 2 ? "bottom" : "top") : (i % 2 ? "top" : "bottom") }} />;
      })}
    </div>
  );
};
export const Pop: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const p = spring({ frame: f - at, fps, config: spr.bouncy });
  return <div style={{ opacity: Math.min(1, p * 3), transform: `scale(${0.4 + p * 0.6})`, ...style }}>{children}</div>;
};
export { random };
