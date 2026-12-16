import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PALS, ease, FONT, spr } from "../lib/theme";
import { Stage, prog, clamp } from "../lib/Layers";
import { KineticWords, KineticChars, Captions } from "../lib/Text";
import { Phone, Chat } from "../lib/Phone";
import { Shockwave, IrisCut, SliceCut } from "../lib/Shapes";
import { Burst, Embers } from "../lib/Particles";
import { LogoReveal } from "../lib/Logo";
import beats from "../beats.json";

const center: React.CSSProperties = { alignItems: "center", justifyContent: "center" };

// 12 — UI: celular com conversa no WhatsApp (texto genérico, sem preços)
export const PhoneUI: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const pal = PALS.kankao;
  const p = spring({ frame: f, fps, config: spr.smooth });
  return (
    <Stage pal={pal}>
      <AbsoluteFill style={{ ...center, flexDirection: "row", gap: 90 }}>
        <div style={{ transform: `translateY(${(1 - p) * 160}px) rotate(${(1 - p) * 6}deg)`, opacity: Math.min(1, p * 2) }}>
          <Phone tilt={-10 + Math.sin(f / 40) * 3} h={600}>
            <Chat head="Toca do Kankão" bubbleMe="#005c4b" bubbleThem="#202c33" msgs={[{ from: "me", text: "Oi! Quero cimento e areia", at: 30 }, { from: "them", text: "Olá! Quantos você precisa?", at: 70 }, { from: "me", text: "Pode mandar a lista?", at: 110 }]} />
          </Phone>
        </div>
        <div style={{ width: 420 }}><KineticWords text="Peça pelo WhatsApp" size={76} delay={14} style={{ justifyContent: "flex-start" }} colors={[pal.text, pal.b]} /></div>
      </AbsoluteFill>
    </Stage>
  );
};

// 13 — Sincronia com música: pulso no kick (grade de 120 BPM), cortes por compasso
export const MusicSync: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const pal = PALS.night;
  const beatF = (60 / beats.bpmEstimate) * fps; const ph = (f % beatF) / beatF; const bar = Math.floor(f / (beatF * 4));
  const kick = Math.exp(-ph * 6); const scenes = [pal.a, pal.c, pal.b, pal.a];
  const words = ["PULSA", "NO", "RITMO", "DA", "OBRA"];
  const w = Math.floor(f / beatF) % words.length;
  return (
    <Stage pal={{ ...pal, a: scenes[bar % 4] }}>
      <Audio src={staticFile("audio/track.wav")} />
      <Shockwave key={Math.floor(f / beatF)} at={Math.floor(f / beatF) * beatF} color={scenes[bar % 4]} max={700} rings={2} />
      <AbsoluteFill style={center}><div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 190, color: "#fff", letterSpacing: -6, transform: `scale(${1 + kick * 0.12}) rotate(${(w % 2 ? 1 : -1) * kick * 2}deg)` }}>{words[w]}</div></AbsoluteFill>
      <div style={{ position: "absolute", bottom: 70, left: 140, right: 140, display: "flex", gap: 8, alignItems: "flex-end", height: 120 }}>
        {Array.from({ length: 32 }).map((_, i) => { const hh = 14 + Math.abs(Math.sin(i * 0.9 + f / 6)) * 46 + kick * (30 + (i % 5) * 8); return <div key={i} style={{ flex: 1, height: hh, borderRadius: 6, background: i % 4 === 0 ? pal.b : "#fff", opacity: 0.35 + kick * 0.6 }} />; })}
      </div>
      <div style={{ position: "absolute", top: 40, left: 50, fontFamily: FONT, fontWeight: 700, fontSize: 22, color: pal.dim }}>{beats.bpmEstimate} BPM · compasso {bar + 1}</div>
    </Stage>
  );
};

// 14 — Showcase com mascote: camadas, flutuação, selos
export const ProductShowcase: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const pal = PALS.kankao;
  const m = spring({ frame: f - 6, fps, config: spr.bouncy });
  const item = (src: string, x: number, y: number, s: number, d: number, rot: number) => { const p = spring({ frame: f - d, fps, config: spr.bouncy }); return <Img src={staticFile(src)} style={{ position: "absolute", left: x, top: y + Math.sin((f + d * 7) / 18) * 10, width: s, transform: `scale(${p}) rotate(${rot * p + Math.sin((f + d) / 25) * 3}deg)`, filter: "drop-shadow(0 20px 30px rgba(0,0,0,.45))" }} />; };
  return (
    <Stage pal={pal}>
      <div style={{ position: "absolute", left: 560, top: 60, width: 560, height: 560, borderRadius: "50%", background: `radial-gradient(circle, ${pal.b}, ${pal.c})`, transform: `scale(${m})`, opacity: 0.95 }} />
      {item("img/joinha.webp", 590, 90, 520, 6, 0)}
      {item("img/tijolo.webp", 1000, 440, 190, 22, 14)}
      {item("img/furadeira.webp", 470, 440, 200, 30, -12)}
      <div style={{ position: "absolute", left: 80, top: 190 }}><KineticWords text="TUDO PRA SUA OBRA" size={92} delay={10} style={{ justifyContent: "flex-start", width: 480 }} colors={[pal.text, pal.b]} /></div>
    </Stage>
  );
};

// 15 — Storytelling: 3 atos com cortes por íris e fatias
export const Story: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  const act = f < 90 ? 0 : f < 180 ? 1 : 2; const bg = [PALS.night, PALS.sun, PALS.kankao][act];
  const t = f - act * 90;
  const lines = ["Obra parada?", "A gente resolve.", "Fale com a Toca."];
  return (
    <Stage pal={bg}>
      <AbsoluteFill style={{ ...center, paddingBottom: act ? 150 : 0 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 28, color: bg.dim, opacity: prog(t, 0, 16, ease.out), letterSpacing: 8 }}>{["ATO 1", "ATO 2", "ATO 3"][act]}</div>
          <KineticWords key={act} text={lines[act]} size={130} slam colors={[bg.text, bg.b]} />
        </div>
      </AbsoluteFill>
      {act === 1 && t > 24 && <Img src={staticFile("img/entrega.webp")} style={{ position: "absolute", right: 70, bottom: 30, height: 300, transform: `translateX(${(1 - prog(t, 24, 50, ease.out)) * 400}px)` }} />}
      {act === 2 && <Img src={staticFile("img/celular.webp")} style={{ position: "absolute", left: 70, bottom: 30, height: 300, transform: `translateY(${(1 - prog(t, 10, 40, ease.out)) * 400}px)` }} />}
      <IrisCut at={90} color={PALS.sun.a} />
      <SliceCut at={180} color={PALS.kankao.a} n={9} />
    </Stage>
  );
};

// 16 — Túnel tipográfico: palavras em profundidade (z), câmera avançando
export const TypeTunnel: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.night;
  const words = ["OBRA", "TIJOLO", "CIMENTO", "AREIA", "TINTA", "TELHA"];
  const spots = [[-300, -150], [280, 110], [-260, 160], [300, -170], [-60, 210], [90, -200]];
  const L = 360;
  return (
    <Stage pal={pal}>
      <AbsoluteFill style={center}>
        {words.map((w, i) => {
          const z = (((i * L) / words.length - f * 2.4) % L + L) % L; const k = 1 - z / L; // 0 longe → 1 perto
          const sc = 0.12 + k * k * 1.9; const op = Math.min(1, k * 4) * Math.min(1, z / 50);
          return <div key={i} style={{ position: "absolute", fontFamily: FONT, fontWeight: 900, fontSize: 92, color: [pal.a, pal.b, pal.c][i % 3], transform: `translate(${spots[i][0] * k * 1.5}px, ${spots[i][1] * k * 1.5}px) scale(${sc})`, opacity: op, letterSpacing: -2, zIndex: Math.round(k * 100), filter: `blur(${(1 - k) * 3}px)` }}>{w}</div>;
        })}
      </AbsoluteFill>
      <AbsoluteFill style={center}><div style={{ width: 14, height: 14, borderRadius: 7, background: pal.text, opacity: 0.8 }} /></AbsoluteFill>
    </Stage>
  );
};

// 17 — Lower third + legendas animadas
export const LowerThird: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const pal = PALS.kankao;
  const a = prog(f, 8, 30, ease.out); const b = prog(f, 14, 40, ease.out); const out = prog(f, 100, 118, ease.in);
  return (
    <Stage pal={pal}>
      <AbsoluteFill style={{ ...center, paddingBottom: 200 }}>
        <Captions hi={pal.b} size={70} words={[{ w: "Aqui", t: 0.2 }, { w: "tem", t: 0.55 }, { w: "tudo", t: 0.9 }, { w: "pra", t: 1.25 }, { w: "obra", t: 1.6 }, { w: "toda", t: 1.95 }]} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 70, bottom: 80, transform: `translateX(${-(1 - Math.max(0, a - out)) * 600}px)`, opacity: 1 - out }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 10 * a, background: pal.b, borderRadius: 5 }} />
        <div style={{ paddingLeft: 28, overflow: "hidden" }}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 52, color: "#fff", transform: `translateY(${(1 - b) * 60}px)` }}>Toca do Kankão</div>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 28, color: pal.b, transform: `translateY(${(1 - b) * 40}px)` }}>Monsenhor Tabosa · CE</div>
        </div>
      </div>
    </Stage>
  );
};

// 18 — Outro / CTA
export const Outro: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  return (
    <Stage pal={pal}>
      <Embers colors={[pal.b, "#fff"]} n={40} />
      <AbsoluteFill style={{ ...center, transform: "translateY(-80px)" }}><LogoReveal accent={pal.b} size={240} at={2} /></AbsoluteFill>
      <AbsoluteFill style={{ ...center, paddingTop: 330 }}><KineticWords text="Chama no WhatsApp" size={74} delay={26} colors={[pal.text, pal.b, pal.text]} /></AbsoluteFill>
      <Burst at={18} x={640} y={250} colors={[pal.b, pal.a, "#fff"]} n={50} seed="out" />
    </Stage>
  );
};
export const _3 = { Sequence, interpolate, clamp, KineticChars };
