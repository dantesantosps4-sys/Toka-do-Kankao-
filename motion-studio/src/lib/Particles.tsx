import React from "react";
import { random, useCurrentFrame, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { ease } from "./theme";
import { prog } from "./Layers";

// Explosão de partículas determinística (seed por índice): desacelera e cai
export const Burst: React.FC<{ at: number; x: number; y: number; n?: number; colors: string[]; power?: number; life?: number; seed?: string; size?: number }> = ({ at, x, y, n = 70, colors, power = 520, life = 46, seed = "b", size = 9 }) => {
  const f = useCurrentFrame(); const t = f - at; if (t < 0 || t > life) return null;
  const p = prog(t, 0, life, ease.out);
  return (
    <>{Array.from({ length: n }).map((_, i) => {
      const a = random(`${seed}a${i}`) * Math.PI * 2, v = (0.25 + random(`${seed}v${i}`)) * power;
      const px = x + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p + (t * t) * 0.9;
      const s = size * (0.4 + random(`${seed}s${i}`)) * (1 - t / life);
      const sq = random(`${seed}q${i}`) > 0.5;
      return <div key={i} style={{ position: "absolute", left: px, top: py, width: s, height: sq ? s * 2.2 : s, borderRadius: sq ? 2 : "50%", background: colors[i % colors.length], transform: `rotate(${a * 57 + t * 9}deg)`, opacity: 1 - t / life }} />;
    })}</>
  );
};
// Campo de fluxo: partículas seguem ruído suave (fundo vivo)
export const FlowField: React.FC<{ n?: number; colors: string[]; speed?: number; scale?: number; trail?: number }> = ({ n = 120, colors, speed = 1, scale = 0.0016, trail = 14 }) => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig();
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: n }).map((_, i) => {
        let x = random(`fx${i}`) * width, y = random(`fy${i}`) * height; const pts: string[] = [];
        const start = Math.max(0, f - trail * 2);
        for (let k = start; k <= f; k += 2) { const a = noise2D("flow", x * scale, y * scale + k * 0.004) * Math.PI * 2.2; x += Math.cos(a) * 3 * speed; y += Math.sin(a) * 3 * speed; pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); }
        // reinicia a trajetória a cada frame a partir da semente: determinístico, sem estado
        return <polyline key={i} points={pts.join(" ")} fill="none" stroke={colors[i % colors.length]} strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />;
      })}
    </svg>
  );
};
export const Embers: React.FC<{ n?: number; colors: string[]; rise?: number }> = ({ n = 60, colors, rise = 1 }) => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig();
  return (
    <>{Array.from({ length: n }).map((_, i) => {
      const sp = (0.4 + random(`es${i}`)) * rise, x0 = random(`ex${i}`) * width, ph = random(`ep${i}`) * 200;
      const y = height + 20 - ((f * sp * 2.2 + ph * 6) % (height + 60)), x = x0 + Math.sin((f + ph) / 22) * 26;
      const s = 3 + random(`ez${i}`) * 7;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: "50%", background: colors[i % colors.length], filter: `blur(${s > 7 ? 2 : 0.5}px)`, opacity: 0.25 + random(`eo${i}`) * 0.6 }} />;
    })}</>
  );
};
