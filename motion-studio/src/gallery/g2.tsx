import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming, springTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { flip } from "@remotion/transitions/flip";
import { clockWipe } from "@remotion/transitions/clock-wipe";
import { PALS, ease, FONT, spr, Pal } from "../lib/theme";
import { Stage, prog, clamp } from "../lib/Layers";
import { KineticWords } from "../lib/Text";
import { Layer } from "../lib/Parallax";
import { Burst, FlowField } from "../lib/Particles";
import { Bars, Donut, LineChart } from "../lib/Chart";
import { Flow } from "../lib/Diagram";

const center: React.CSSProperties = { alignItems: "center", justifyContent: "center" };
const Card: React.FC<{ pal: Pal; word: string; sub: string }> = ({ pal, word, sub }) => (
  <Stage pal={pal}><AbsoluteFill style={center}><div style={{ textAlign: "center" }}><KineticWords text={word} size={150} slam /><div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 30, color: pal.dim, marginTop: 20 }}>{sub}</div></div></AbsoluteFill></Stage>
);

// 07 — Transições entre cenas: slide, wipe, flip, clock-wipe (@remotion/transitions)
export const ShapeTransitions: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={50}><Card pal={PALS.kankao} word="SLIDE" sub="deslize em mola" /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={springTiming({ config: spr.smooth, durationInFrames: 22 })} />
      <TransitionSeries.Sequence durationInFrames={50}><Card pal={PALS.sun} word="WIPE" sub="varredura diagonal" /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={wipe({ direction: "from-top-left" })} timing={linearTiming({ durationInFrames: 22, easing: ease.inOut })} />
      <TransitionSeries.Sequence durationInFrames={50}><Card pal={PALS.mint} word="FLIP" sub="giro em 3D" /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={flip({ direction: "from-bottom" })} timing={springTiming({ config: spr.smooth, durationInFrames: 24 })} />
      <TransitionSeries.Sequence durationInFrames={50}><Card pal={PALS.night} word="RELÓGIO" sub="clock wipe" /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={clockWipe({ width, height })} timing={linearTiming({ durationInFrames: 26, easing: ease.inOut })} />
      <TransitionSeries.Sequence durationInFrames={44}><Card pal={PALS.kankao} word="FIM" sub="de volta ao começo" /></TransitionSeries.Sequence>
    </TransitionSeries>
  );
};

// 08 — Parallax: 5 camadas com profundidade, câmera deslizando
export const ParallaxScene: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.sun;
  const cam = interpolate(f, [0, 150], [0, 420], { ...clamp, easing: ease.inOut });
  const hills = (y: number, amp: number, col: string, ph: number) => {
    let d = `M -200 720`; for (let x = -200; x <= 1900; x += 40) d += ` L ${x} ${y + Math.sin(x / 160 + ph) * amp + Math.sin(x / 70 + ph * 2) * amp * 0.3}`; return <svg width={1900} height={720} style={{ position: "absolute", left: 0, top: 0 }}><path d={d + " L 1900 720 Z"} fill={col} /></svg>;
  };
  const houses = (y: number, s: number, col: string, off: number) => (
    <svg width={1900} height={720} style={{ position: "absolute", left: 0, top: 0 }}>{Array.from({ length: 14 }).map((_, i) => { const x = i * 150 + off, w = 90 * s, h = (60 + ((i * 37) % 50)) * s; return <g key={i}><rect x={x} y={y - h} width={w} height={h} fill={col} /><path d={`M ${x - 6} ${y - h} L ${x + w / 2} ${y - h - 34 * s} L ${x + w + 6} ${y - h} Z`} fill={col} /></g>; })}</svg>
  );
  return (
    <Stage pal={pal} mesh={false}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, #2b1448, ${pal.c}, ${pal.a} 70%, ${pal.b})` }} />
      <div style={{ position: "absolute", left: 820, top: 150 + cam * 0.05, width: 190, height: 190, borderRadius: "50%", background: pal.b, boxShadow: `0 0 120px ${pal.b}` }} />
      <Layer depth={0.15} cam={cam}>{hills(430, 40, "#5a2a5e", 0)}</Layer>
      <Layer depth={0.35} cam={cam}>{hills(500, 36, "#3a1a4a", 2)}{houses(520, 0.6, "#2a1238", 20)}</Layer>
      <Layer depth={0.7} cam={cam}>{hills(590, 24, "#1e0d2b", 4)}{houses(610, 0.9, "#170a22", 60)}</Layer>
      <Layer depth={1.25} cam={cam}>{hills(690, 14, "#0c0512", 1)}</Layer>
      <AbsoluteFill style={{ ...center, transform: "translateY(-120px)" }}><div style={{ opacity: prog(f, 20, 50, ease.out), transform: `translateY(${(1 - prog(f, 20, 50, ease.out)) * 40}px)` }}><div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 84, textAlign: "center", maxWidth: 1000, color: "#fff", letterSpacing: -3, textShadow: "0 6px 40px rgba(0,0,0,.4)" }}>Camadas de profundidade</div></div></AbsoluteFill>
    </Stage>
  );
};

// 09 — Partículas: campo de fluxo + explosões sincronizadas
export const ParticlesScene: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.night; const hit = [20, 60, 100];
  return (
    <Stage pal={pal}>
      <FlowField colors={[pal.a, pal.b, pal.c]} n={110} trail={16} />
      {hit.map((h, i) => <Burst key={i} at={h} x={300 + i * 340} y={300 + (i % 2) * 90} colors={[pal.a, pal.b, pal.c, "#fff"]} seed={`s${i}`} n={60} />)}
      <AbsoluteFill style={{ ...center }}><div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 110, color: "#fff", letterSpacing: -3, opacity: prog(f, 4, 26, ease.out), mixBlendMode: "screen" }}>Partículas vivas</div></AbsoluteFill>
    </Stage>
  );
};

// 10 — Infográficos: barras, linha que se desenha e rosca
export const Infographic: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  return (
    <Stage pal={pal}>
      <div style={{ position: "absolute", left: 70, top: 56, fontFamily: FONT, fontWeight: 900, fontSize: 52, color: pal.text, opacity: prog(f, 0, 20, ease.out) }}>Dados que se desenham</div>
      <div style={{ position: "absolute", left: 80, top: 200 }}><Bars data={[{ label: "Jan", v: 40 }, { label: "Fev", v: 62 }, { label: "Mar", v: 55 }, { label: "Abr", v: 88 }]} colors={[pal.a, pal.b, pal.c, pal.a]} w={520} h={300} delay={8} text={pal.text} /></div>
      <div style={{ position: "absolute", left: 700, top: 160 }}><LineChart values={[20, 34, 28, 52, 46, 70, 64, 90]} w={500} h={190} color={pal.b} fill={pal.b} delay={14} /></div>
      <div style={{ position: "absolute", left: 800, top: 410 }}><Donut parts={[{ v: 50, c: pal.a }, { v: 30, c: pal.b }, { v: 20, c: pal.c }]} size={250} delay={30} stroke={40} /></div>
    </Stage>
  );
};

// 11 — Diagrama animado (fluxo de uso do site)
export const DiagramScene: React.FC = () => {
  const pal = PALS.mint;
  return (
    <Stage pal={pal}>
      <Flow text={pal.text} delay={6} nodes={[{ x: 190, y: 330, label: "Escolha", sub: "no catálogo", color: pal.a }, { x: 483, y: 330, label: "Monte", sub: "a lista", color: pal.b }, { x: 797, y: 330, label: "Envie", sub: "no WhatsApp", color: pal.c }, { x: 1090, y: 330, label: "Combine", sub: "com a loja", color: pal.a }]} />
    </Stage>
  );
};
export const _2 = { Img, staticFile, spring };
