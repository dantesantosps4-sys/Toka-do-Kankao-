import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PALS, ease, FONT, spr } from "../lib/theme";
import { Stage, prog, clamp } from "../lib/Layers";
import { KineticWords, KineticChars, MaskLines, Counter } from "../lib/Text";
import { MorphShape, Shockwave, Pop } from "../lib/Shapes";
import { Embers } from "../lib/Particles";
import { LogoReveal } from "../lib/Logo";

const P = PALS.kankao;
const center: React.CSSProperties = { alignItems: "center", justifyContent: "center" };

// 01 — Tipografia cinética: palavras com mola, rotação alternada e onda de choque
export const KineticType: React.FC = () => {
  const f = useCurrentFrame();
  const out = prog(f, 128, 146, ease.in);
  return (
    <Stage pal={P}>
      <Shockwave at={4} color={P.b} />
      <AbsoluteFill style={{ ...center, opacity: 1 - out, transform: `scale(${1 + out * 0.15})` }}>
        <div style={{ width: 1000 }}>
          <KineticWords text="CONSTRUA COM QUEM ENTENDE" size={128} slam colors={[P.text, P.b, P.text, P.c]} stagger={5} />
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

// 02 — Editorial: linhas em máscara, filete que se desenha, legenda
export const EditorialMask: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.paper;
  const line = prog(f, 30, 70, ease.inOut);
  return (
    <Stage pal={pal} mesh={false} grain={0.14}>
      <AbsoluteFill style={{ background: `radial-gradient(60% 80% at 80% 20%, ${pal.b}22, transparent 70%)` }} />
      <AbsoluteFill style={{ padding: "110px 110px", justifyContent: "center" }}>
        <MaskLines lines={["Tijolo,", "cimento e", "bom papo."]} size={150} color={pal.text} delay={4} />
        <div style={{ height: 8, width: 760 * line, background: pal.b, marginTop: 26, borderRadius: 4 }} />
        <div style={{ marginTop: 24, fontFamily: FONT, fontWeight: 600, fontSize: 30, color: pal.dim, opacity: prog(f, 60, 82, ease.out), transform: `translateY(${(1 - prog(f, 60, 82, ease.out)) * 20}px)` }}>Toca do Kankão · Monsenhor Tabosa, CE</div>
      </AbsoluteFill>
      <div style={{ position: "absolute", right: 110, top: 100, width: 150 * prog(f, 10, 50, ease.out), height: 150 * prog(f, 10, 50, ease.out), borderRadius: "50%", background: pal.a }} />
    </Stage>
  );
};

// 03 — Título cinematográfico: letterbox, tracking que abre, feixe de luz, brasas
export const CinematicTitle: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.sun;
  const bars = prog(f, 0, 24, ease.out); const track = interpolate(f, [8, 140], [26, 6], { ...clamp, easing: ease.out });
  const beam = prog(f, 20, 100, ease.inOut);
  return (
    <Stage pal={pal}>
      <Embers colors={[pal.b, pal.a, pal.c]} n={70} />
      <AbsoluteFill style={{ ...center, transform: `scale(${1 + f * 0.0007})` }}>
        <div style={{ position: "absolute", top: "40%", height: 3, left: `${50 - beam * 40}%`, width: `${beam * 80}%`, background: `linear-gradient(90deg, transparent, ${pal.b}, transparent)`, filter: "blur(1px)", boxShadow: `0 0 40px ${pal.b}` }} />
        <KineticChars text="TOCA DO KANKÃO" size={88} weight={900} track={track} delay={14} color={pal.text} style={{ textShadow: `0 6px 40px ${pal.a}88` }} />
        <div style={{ marginTop: 18, fontFamily: FONT, fontWeight: 500, fontSize: 28, letterSpacing: 14, color: pal.dim, opacity: prog(f, 60, 90, ease.out) }}>MATERIAIS DE CONSTRUÇÃO</div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 86 * bars, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 86 * bars, background: "#000" }} />
    </Stage>
  );
};

// 04 — Números animados: contadores em cascata com cartões
export const AnimatedNumbers: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const pal = PALS.night;
  const items = [{ to: 12480, label: "contador de exemplo", c: pal.b, suf: "" }, { to: 87.5, label: "percentual de exemplo", c: pal.a, suf: "%", dec: 1 }, { to: 365, label: "inteiro de exemplo", c: pal.c, suf: "" }];
  return (
    <Stage pal={pal}>
      <AbsoluteFill style={{ ...center, flexDirection: "row", gap: 36 }}>
        {items.map((it, i) => {
          const p = spring({ frame: f - i * 8, fps, config: spr.smooth });
          return (
            <div key={i} style={{ width: 340, padding: "46px 20px", borderRadius: 32, background: "rgba(255,255,255,.05)", boxShadow: `inset 0 0 0 1.5px ${it.c}55, 0 30px 70px rgba(0,0,0,.5)`, textAlign: "center", opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 90}px) scale(${0.85 + p * 0.15})` }}>
              <Counter to={it.to} size={84} color={it.c} delay={10 + i * 8} dur={60} suffix={it.suf} decimals={it.dec ?? 0} />
              <div style={{ marginTop: 14, fontFamily: FONT, fontWeight: 600, fontSize: 26, color: pal.dim }}>{it.label}</div>
              <div style={{ margin: "26px auto 0", height: 6, width: 200, borderRadius: 3, background: "rgba(255,255,255,.1)", overflow: "hidden" }}><div style={{ height: "100%", width: `${prog(f, 14 + i * 8, 80 + i * 8, ease.out) * 100}%`, background: it.c }} /></div>
            </div>
          );
        })}
      </AbsoluteFill>
    </Stage>
  );
};

// 05 — Logo reveal da loja
export const LogoRevealComp: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage pal={P}>
      <LogoReveal accent={P.b} size={340} at={4} />
      <AbsoluteFill style={{ ...center, paddingTop: 480 }}>
        <KineticChars text="Toca do Kankão" size={64} delay={34} color={P.text} track={2} />
      </AbsoluteFill>
      <div style={{ position: "absolute", bottom: 60, width: "100%", textAlign: "center", fontFamily: FONT, fontWeight: 500, fontSize: 24, color: P.dim, letterSpacing: 8, opacity: prog(f, 60, 85, ease.out) }}>MONSENHOR TABOSA · CE</div>
    </Stage>
  );
};

// 06 — Morphing: círculo → quadrado → estrela → blob → triângulo
export const Morphing: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.mint;
  const seq = ["circle", "square", "star", "blob", "tri"];
  const lbl = ["círculo", "quadrado", "estrela", "blob", "triângulo"]; const i = Math.min(4, Math.floor((f + 12) / 40));
  return (
    <Stage pal={pal}>
      <AbsoluteFill style={center}><MorphShape seq={seq} colors={[pal.a, pal.b, pal.c, pal.a, pal.b]} size={190} hold={16} move={24} glow={pal.a} /></AbsoluteFill>
      <div style={{ position: "absolute", bottom: 70, width: "100%", textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 44, color: pal.text }}>{lbl[i]}</div>
    </Stage>
  );
};
export const _ = { Img, staticFile, Pop };
