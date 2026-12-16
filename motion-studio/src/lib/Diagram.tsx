import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { evolvePath } from "@remotion/paths";
import { ease, FONT, spr } from "./theme";
import { prog } from "./Layers";

export type DNode = { x: number; y: number; label: string; sub?: string; color: string };
export const Flow: React.FC<{ nodes: DNode[]; text: string; delay?: number; gap?: number; r?: number }> = ({ nodes, text, delay = 0, gap = 26, r = 74 }) => {
  const f = useCurrentFrame(); const { fps, width, height } = useVideoConfig();
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, fontFamily: FONT }}>
      {nodes.slice(1).map((n, i) => {
        const a = nodes[i], t0 = delay + i * gap + 12; const dx = n.x - a.x; const dir = Math.sign(dx) || 1;
        const sx = a.x + dir * r, ex = n.x - dir * (r + 14), d = `M ${sx} ${a.y} L ${ex} ${n.y}`;
        const ev = evolvePath(prog(f, t0, t0 + 20, ease.inOut), d);
        return <g key={i}><path d={d} fill="none" stroke={text} strokeOpacity={0.18} strokeWidth={5} strokeDasharray="2 14" strokeLinecap="round" /><path d={d} fill="none" stroke={n.color} strokeWidth={7} strokeLinecap="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} /></g>;
      })}
      {nodes.map((n, i) => {
        const p = spring({ frame: f - delay - i * gap, fps, config: spr.bouncy });
        return (
          <g key={i} transform={`translate(${n.x} ${n.y}) scale(${p})`} opacity={Math.min(1, p * 3)}>
            <circle r={r + 14} fill={n.color} opacity={0.18} /><circle r={r} fill={n.color} />
            <text y={-4} textAnchor="middle" fontWeight={900} fontSize={30} fill="#0B0B45">{i + 1}</text>
            <text y={r + 46} textAnchor="middle" fontWeight={800} fontSize={34} fill={text}>{n.label}</text>
            {n.sub && <text y={r + 82} textAnchor="middle" fontWeight={500} fontSize={22} fill={text} opacity={0.65}>{n.sub}</text>}
          </g>
        );
      })}
    </svg>
  );
};
