import React from "react";
import { random } from "remotion";
import { prog } from "./Layers";
import { ease } from "./theme";

const BRICK = ["#E4572E", "#D14A27", "#F06A3A", "#BF3F20", "#E8633A"];
export const makeDisc = (cx: number, cy: number, R: number, bw = 36, bh = 16, gap = 3) => {
  const out: { x: number; y: number; sx: number; sy: number; r0: number; d: number; c: string }[] = []; let n = 0;
  for (let row = -Math.floor(R / (bh + gap)); row <= Math.floor(R / (bh + gap)); row++) {
    const y = cy + row * (bh + gap), dy = Math.abs(row * (bh + gap)) + bh / 2; if (dy > R) continue;
    const half = Math.sqrt(R * R - dy * dy), off = row % 2 ? bw / 2 : 0;
    for (let x = cx - half - bw; x < cx + half; x += bw + gap) {
      const xx = x + off; if (xx < cx - half + 2 || xx + bw > cx + half - 2) continue;
      const a = random(`bda${n}`) * Math.PI * 2, rr = 900 + random(`bdr${n}`) * 400;
      out.push({ x: xx, y, sx: cx + Math.cos(a) * rr, sy: cy + Math.sin(a) * rr * 0.7, r0: (random(`bdq${n}`) - 0.5) * 540, d: random(`bdd${n}`) * 22, c: BRICK[n % 5] }); n++;
    }
  }
  return out;
};
/** Tijolos voam e se assentam formando um disco (material de entrada do logo). `t` = quadros desde o início. */
export const BrickDisc: React.FC<{ t: number; cx?: number; cy?: number; R?: number; fadeAt?: number }> = ({ t, cx = 640, cy = 300, R = 190, fadeAt }) => {
  const bricks = React.useMemo(() => makeDisc(cx, cy, R), [cx, cy, R]);
  const op = fadeAt === undefined ? 1 : 1 - prog(t, fadeAt, fadeAt + 26);
  return (
    <svg width={1280} height={720} style={{ position: "absolute", inset: 0 }} opacity={op}>
      {bricks.map((b, i) => { const p = prog(t, b.d, b.d + 28, ease.out); if (t < b.d) return null; const x = b.sx + (b.x - b.sx) * p, y = b.sy + (b.y - b.sy) * p; return <rect key={i} x={x} y={y} width={36} height={16} fill={b.c} stroke="#F3EFE4" strokeOpacity={0.5} transform={`rotate(${b.r0 * (1 - p)} ${x + 18} ${y + 8})`} />; })}
    </svg>
  );
};
