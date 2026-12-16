import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { Pal } from "./theme";

// Camada 1: malha de gradiente que respira. Nunca fundo chapado.
export const BgMesh: React.FC<{ pal: Pal; speed?: number }> = ({ pal, speed = 1 }) => {
  const f = useCurrentFrame() * speed;
  const p = (i: number, s: number) => 50 + Math.sin(f / (80 / s) + i * 2.1) * 32;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${pal.bg2}, ${pal.bg})` }}>
      <AbsoluteFill style={{ background: `radial-gradient(55% 55% at ${p(0, 1)}% ${p(1, 1.3)}%, ${pal.a}66, transparent 70%), radial-gradient(45% 45% at ${p(2, 0.8)}% ${p(3, 1.1)}%, ${pal.b}33, transparent 72%), radial-gradient(40% 40% at ${p(4, 1.2)}% ${p(5, 0.9)}%, ${pal.c}2b, transparent 70%)` }} />
    </AbsoluteFill>
  );
};
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.09 }) => {
  const f = useCurrentFrame();
  const seed = Math.floor(random(`g${f % 6}`) * 100);
  return (
    <AbsoluteFill style={{ mixBlendMode: "overlay", opacity, pointerEvents: "none" }}>
      <svg width="100%" height="100%"><filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter="url(#gr)" /></svg>
    </AbsoluteFill>
  );
};
export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 120% at 50% 50%, transparent 55%, rgba(0,0,0,${strength}) 100%)`, pointerEvents: "none" }} />
);
export const Grade: React.FC<{ pal: Pal }> = ({ pal }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${pal.a}14, transparent 40%, ${pal.c}12)`, mixBlendMode: "soft-light", pointerEvents: "none" }} />
);
// Pilha de 5 camadas: malha → conteúdo → grade → grão → vinheta
export const Stage: React.FC<{ pal: Pal; children?: React.ReactNode; mesh?: boolean; speed?: number; grain?: number }> = ({ pal, children, mesh = true, speed, grain }) => (
  <AbsoluteFill style={{ background: pal.bg, overflow: "hidden" }}>
    {mesh && <BgMesh pal={pal} speed={speed} />}
    {children}
    <Grade pal={pal} />
    <Grain opacity={grain} />
    <Vignette />
  </AbsoluteFill>
);
export const useT = () => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); return { f, fps, s: f / fps }; };
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const prog = (f: number, a: number, b: number, e?: (t: number) => number) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: e });
