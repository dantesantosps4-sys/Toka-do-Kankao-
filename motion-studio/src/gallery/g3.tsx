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
import { ProductCard } from "../film/common";
import { BrickDisc } from "../lib/BrickDisc";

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

// 14 — Showcase de produtos reais (cartões de papel recortado, sem personagens)
export const ProductShowcase: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  const cards = [
    { slug: "cimento-poty", t: "Cimento POTY", s: "Todas as obras · 50 kg", x: 560, y: 70, rot: -5, at: 8, ac: pal.b },
    { slug: "tijolo-furado", t: "Tijolo furado", s: "Arimateia", x: 820, y: 250, rot: 4, at: 18, ac: "#E03A3E" },
    { slug: "tinta-coral", t: "Tintas", s: undefined, x: 1030, y: 40, rot: -3, at: 28, ac: pal.a },
    { slug: "torneira-abs", t: "Torneiras", s: undefined, x: 600, y: 360, rot: 3, at: 38, ac: pal.b },
  ];
  return (
    <Stage pal={pal}>
      {cards.map((c) => <ProductCard key={c.slug} f={f} at={c.at} slug={c.slug} title={c.t} sub={c.s} x={c.x} y={c.y} w={200} rot={c.rot} accent={c.ac} fromX={0} />)}
      <div style={{ position: "absolute", left: 80, top: 190 }}><KineticWords text="TUDO PRA SUA OBRA" size={92} delay={10} style={{ justifyContent: "flex-start", width: 480 }} colors={[pal.text, pal.b]} /></div>
    </Stage>
  );
};

// 15 — Storytelling em 3 atos (parede que cresce, produtos reais, WhatsApp), cortes por íris e fatias
export const Story: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  const act = f < 90 ? 0 : f < 180 ? 1 : 2; const bg = [PALS.night, PALS.sun, PALS.kankao][act];
  const t = f - act * 90;
  const lines = ["Obra parada?", "A gente resolve.", "Fale com a Toca."];
  return (
    <Stage pal={bg}>
      {act === 0 && (
        <svg width={1280} height={720} style={{ position: "absolute", inset: 0, opacity: 0.9 }}>
          {Array.from({ length: 6 }).map((_, r) => Array.from({ length: 12 }).map((__, c) => { const k = r * 12 + c; const show = r < 3 || (r === 3 && c < 5); const p = prog(t, 6 + k * 0.9, 18 + k * 0.9, ease.out); if (!show || p <= 0) return null; return <rect key={k} x={40 + c * 100 + (r % 2 ? 50 : 0)} y={720 - 40 - (r + 1) * 36 - (1 - p) * 40} width={96} height={32} fill={["#E4572E", "#D14A27", "#F06A3A"][k % 3]} opacity={p} />; }))}
        </svg>
      )}
      <AbsoluteFill style={{ ...center, paddingBottom: act ? 150 : 100 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 28, color: bg.dim, opacity: prog(t, 0, 16, ease.out), letterSpacing: 8 }}>{["ATO 1", "ATO 2", "ATO 3"][act]}</div>
          <KineticWords key={act} text={lines[act]} size={130} slam colors={[bg.text, bg.b]} />
        </div>
      </AbsoluteFill>
      {act === 1 && <><ProductCard f={t} at={24} slug="cimento-apodi" title="Cimento" sub="Apodi" x={90} y={420} w={190} rot={-4} accent={PALS.sun.b} fromX={-300} /><ProductCard f={t} at={34} slug="argamassa-ac2" title="Argamassa" sub="Quartzolit" x={1000} y={420} w={190} rot={4} accent="#EE4266" fromX={300} /></>}
      {act === 2 && <div style={{ position: "absolute", left: 640 - 250, top: 560, width: 500, height: 56, borderRadius: 28, background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 800, fontSize: 28, color: "#0B0B45", transform: `translateY(${(1 - prog(t, 20, 44, ease.out)) * 120}px)` }}>WhatsApp (88) 99934-4679</div>}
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

// 18 — Outro / CTA: tijolos formam o disco e revelam o logo oficial
export const Outro: React.FC = () => {
  const f = useCurrentFrame(); const pal = PALS.kankao;
  const wipe = prog(f, 38, 62, ease.inOut);
  return (
    <Stage pal={pal}>
      <BrickDisc t={f} cx={640} cy={250} R={150} fadeAt={44} />
      {wipe > 0 && <div style={{ position: "absolute", left: 640 - 160, top: 250 - 160, width: 320, height: 320, clipPath: `inset(${(1 - wipe) * 100}% 0 0 0)` }}><Img src={staticFile("img/logo.png")} style={{ width: 320, height: 320 }} /></div>}
      <AbsoluteFill style={{ ...center, paddingTop: 330 }}><KineticWords text="Chama no WhatsApp" size={74} delay={54} colors={[pal.text, pal.b, pal.text]} /></AbsoluteFill>
      <Burst at={44} x={640} y={250} colors={[pal.b, pal.a, "#fff"]} n={50} seed="out" />
    </Stage>
  );
};
export const _3 = { Sequence, interpolate, clamp, KineticChars };
