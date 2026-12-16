import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { evolvePath } from "@remotion/paths";
import { ease, FONT, spr } from "./theme";
import { prog } from "./Layers";

export const Bars: React.FC<{ data: { label: string; v: number }[]; colors: string[]; w?: number; h?: number; delay?: number; text: string; max?: number }> = ({ data, colors, w = 720, h = 360, delay = 0, text, max }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const m = max ?? Math.max(...data.map((d) => d.v)); const bw = w / data.length * 0.62;
  return (
    <svg width={w} height={h + 60} style={{ overflow: "visible", fontFamily: FONT }}>
      {data.map((d, i) => {
        const p = spring({ frame: f - delay - i * 5, fps, config: spr.smooth }); const bh = (d.v / m) * h * p; const x = (i + 0.19) * (w / data.length);
        return <g key={i}><rect x={x} y={h - bh} width={bw} height={bh} rx={10} fill={colors[i % colors.length]} /><text x={x + bw / 2} y={h - bh - 12} textAnchor="middle" fill={text} fontWeight={800} fontSize={26} opacity={Math.min(1, p * 2)}>{Math.round(d.v * p)}</text><text x={x + bw / 2} y={h + 36} textAnchor="middle" fill={text} opacity={0.7} fontWeight={600} fontSize={20}>{d.label}</text></g>;
      })}
      <line x1={0} y1={h} x2={w} y2={h} stroke={text} opacity={0.25} strokeWidth={2} />
    </svg>
  );
};
export const LineChart: React.FC<{ values: number[]; w?: number; h?: number; color: string; fill: string; delay?: number; dur?: number }> = ({ values, w = 720, h = 320, color, fill, delay = 0, dur = 55 }) => {
  const f = useCurrentFrame(); const m = Math.max(...values) * 1.1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - (v / m) * h]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const p = prog(f, delay, delay + dur, ease.inOut); const ev = evolvePath(p, d);
  const idx = Math.min(pts.length - 1, Math.floor(p * (pts.length - 1))); const tip = pts[idx];
  return (
    <svg width={w} height={h + 20} style={{ overflow: "visible" }}>
      <defs><linearGradient id="lf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={fill} stopOpacity={0.55} /><stop offset="1" stopColor={fill} stopOpacity={0} /></linearGradient></defs>
      <path d={`${d} L ${w} ${h} L 0 ${h} Z`} fill="url(#lf)" opacity={p} />
      <path d={d} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} />
      <g opacity={Math.min(1, p * 12)}><circle cx={tip[0]} cy={tip[1]} r={12} fill={color} /><circle cx={tip[0]} cy={tip[1]} r={26} fill={color} opacity={0.25} /></g>
    </svg>
  );
};
export const Donut: React.FC<{ parts: { v: number; c: string }[]; size?: number; delay?: number; stroke?: number }> = ({ parts, size = 320, delay = 0, stroke = 46 }) => {
  const f = useCurrentFrame(); const r = (size - stroke) / 2, C = 2 * Math.PI * r; const tot = parts.reduce((a, b) => a + b.v, 0); let acc = 0;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      {parts.map((pt, i) => { const p = prog(f, delay + i * 8, delay + i * 8 + 34, ease.out); const len = (pt.v / tot) * C * p; if (len < 6) { acc += pt.v; return null; } const off = -acc * C / tot; acc += pt.v; return <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={pt.c} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - 4)} ${C}`} strokeDashoffset={off} strokeLinecap="round" />; })}
    </svg>
  );
};
