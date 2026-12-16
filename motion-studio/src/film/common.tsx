import React from "react";
import { AbsoluteFill, Img, spring, staticFile } from "remotion";
import { ease, FONT, spr } from "../lib/theme";
import { prog } from "../lib/Layers";
import T from "./timings.json";

export const K = (k: keyof typeof T.kw) => T.kw[k] as number;
export const S = T.scenes;
export const C = { navy: "#0B0B45", bp: "#1A22B5", bp2: "#121A8A", blue: "#2D2DFF", yellow: "#FAFA1B", red: "#E03A3E", paper: "#F3EFE4", soil: "#7B5A3C", soil2: "#5E4430", concrete: "#A8AFBC", steel: "#C9CFD8", brick: ["#E4572E", "#D14A27", "#F06A3A", "#BF3F20", "#E8633A"], wood: "#C58B52", glass: "#BFE3FF", orange: "#FF7A3D" };
export const W = 1280, H = 720;
// layout: a mesma animação, recomposta para 16:9 (1280×720) ou 9:16 (720×1280). Definido por <Film vertical/> antes das cenas renderizarem.
export const L = { v: false };
export const dims = () => (L.v ? { W: 720, H: 1280 } : { W: 1280, H: 720 });
export const dash = (p: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - Math.min(1, Math.max(0, p)) } as const);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// Cartão de produto REAL: foto original (multiply sobre papel, sem alterar o produto) + legenda técnica + linha de chamada
export const ProductCard: React.FC<{ f: number; at: number; slug: string; title: string; sub?: string; x: number; y: number; w?: number; rot?: number; accent?: string; fromX?: number }> = ({ f, at, slug, title, sub, x, y, w = 250, rot = -4, accent = C.yellow, fromX = 400 }) => {
  const p = spring({ frame: f - at, fps: 30, config: spr.smooth });
  if (p <= 0.001) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, transform: `translateX(${(1 - p) * fromX}px) rotate(${rot * p}deg)`, opacity: Math.min(1, p * 2.5) }}>
      <div style={{ position: "absolute", inset: 0, transform: "translate(9px,11px)", background: "rgba(11,11,69,.4)" }} />
      <div style={{ position: "relative", background: C.paper, padding: 12 }}>
        <div style={{ height: 6, width: 54, background: accent, marginBottom: 8 }} />
        <Img src={staticFile(`produtos/${slug}.webp`)} style={{ width: "100%", height: w - 30, objectFit: "contain", mixBlendMode: "multiply" }} />
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 21, color: C.navy, lineHeight: 1.1, marginTop: 4 }}>{title}</div>
        {sub && <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 15, color: "#4a4a7a", marginTop: 3 }}>{sub}</div>}
      </div>
    </div>
  );
};
export const eo = ease.out, eio = ease.inOut;
export { prog };
export const Fill: React.FC<{ color: string }> = ({ color }) => <AbsoluteFill style={{ background: color }} />;
