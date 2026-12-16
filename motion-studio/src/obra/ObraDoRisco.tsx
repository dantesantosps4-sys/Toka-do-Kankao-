import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, FONT, spr } from "../lib/theme";
import { Grain, Vignette, prog } from "../lib/Layers";
import cues from "./cues.json";

const F = cues.F; const H = cues.hole; const W = 1280, HH = 720;
const C = { bg: "#1A22B5", bg2: "#121A8A", ink: "#0B0B45", blue: "#2D2DFF", yellow: "#FAFA1B", orange: "#FF7A3D", paper: "#F3EFE4", brick: ["#E4572E", "#D14A27", "#F06A3A", "#BF3F20"] };
const discR = Math.min(H.rx, H.ry) * 0.92;
const wordStyle = (weight = 900): React.CSSProperties => ({ fontFamily: FONT, fontWeight: weight, fontSize: cues.size, letterSpacing: cues.ls });
const dash = (p: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p } as const);

// ——— papel de projeto: quadrícula fina + grossa ———
const Paper: React.FC = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: `radial-gradient(90% 90% at 40% 35%, #2432D8, ${C.bg} 55%, ${C.bg2})` }} />
    <svg width={W} height={HH} style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: 41 }).map((_, i) => <line key={"v" + i} x1={i * 32} y1={0} x2={i * 32} y2={HH} stroke="#fff" strokeOpacity={i % 5 === 0 ? 0.16 : 0.06} strokeWidth={i % 5 === 0 ? 1.4 : 1} />)}
      {Array.from({ length: 24 }).map((_, i) => <line key={"h" + i} x1={0} y1={i * 32} x2={W} y2={i * 32} stroke="#fff" strokeOpacity={i % 5 === 0 ? 0.16 : 0.06} strokeWidth={i % 5 === 0 ? 1.4 : 1} />)}
    </svg>
  </AbsoluteFill>
);

// ——— cena 1–3: planta, tijolos, mergulho ———
const World: React.FC<{ f: number }> = ({ f }) => {
  const ex = cues.minX, ey = cues.maxX, top = cues.minY, base = cues.base;
  const guide = prog(f, 6, 70, ease.inOut), outline = prog(f, 18, 108, ease.inOut), title = prog(f, 84, 112, ease.out);
  const dive = prog(f, F.dive0, F.dive1, ease.inOut);
  const K = Math.hypot(W, HH) / 2 / discR * 1.08;
  const scale = Math.exp(Math.log(K) * dive) * (1 + 0.05 * prog(f, 0, F.s3));
  const follow = interpolate(f, [F.lay0, F.lay1], [34, -34], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fillFade = 1 - 0.55 * prog(f, F.s2, F.s2 + 20);
  const disc = spring({ frame: f - F.disc, fps: 30, config: spr.bouncy });
  const rot = dive * 2.5;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, transformOrigin: `${H.cx}px ${H.cy}px`, transform: `translate(${follow * (1 - dive)}px, 0) scale(${scale}) rotate(${rot}deg)` }}>
        <Paper />
        <svg width={W} height={HH} style={{ position: "absolute", inset: 0 }}>
          <defs><clipPath id="word"><text x={cues.x0} y={base} style={wordStyle()}>{cues.word}</text></clipPath></defs>
          {/* guias e cotas desenhadas a lápis */}
          <g stroke={C.paper} strokeWidth={1.6} fill="none" strokeOpacity={0.85}>
            <path d={`M 50 ${base} H 1230`} {...dash(guide)} />
            <path d={`M 50 ${top} H 1230`} {...dash(prog(f, 12, 76, ease.inOut))} />
            <path d={`M ${ex} 120 V 640`} {...dash(prog(f, 18, 80, ease.inOut))} />
            <path d={`M ${ey} 120 V 640`} {...dash(prog(f, 22, 84, ease.inOut))} />
            <path d={`M ${ex} ${base + 54} H ${ey} M ${ex} ${base + 44} v 20 M ${ey} ${base + 44} v 20`} {...dash(prog(f, 40, 96, ease.inOut))} />
            <path d={`M ${ex - 46} ${top} V ${base} M ${ex - 56} ${top} h 20 M ${ex - 56} ${base} h 20`} {...dash(prog(f, 48, 100, ease.inOut))} />
          </g>
          <g fill={C.paper} fontFamily={FONT} fontWeight={600} fontSize={17} opacity={title}>
            <text x={(ex + ey) / 2} y={base + 86} textAnchor="middle">OBRA 01 · ESCALA 1:50</text>
            <text x={ex - 62} y={(top + base) / 2} textAnchor="middle" transform={`rotate(-90 ${ex - 62} ${(top + base) / 2})`}>ELEVAÇÃO</text>
          </g>
          {/* quadro de legenda do projeto */}
          <g opacity={title} fontFamily={FONT} fill={C.paper}>
            <rect x={900} y={600} width={330} height={78} fill="none" stroke={C.paper} strokeWidth={1.6} />
            <path d="M 900 628 H 1230" stroke={C.paper} strokeWidth={1.2} />
            <text x={914} y={621} fontSize={15} fontWeight={700} letterSpacing={2}>TOCA DO KANKÃO</text>
            <text x={914} y={652} fontSize={14} fontWeight={500}>PROJETO: OBRA</text><text x={914} y={670} fontSize={14} fontWeight={500}>FOLHA 01 — MONSENHOR TABOSA · CE</text>
          </g>
          {/* argamassa + tijolos, só dentro das letras (máscara tipográfica real) */}
          <g clipPath="url(#word)">
            {cues.rowsOut.map((r) => <rect key={r.row} x={ex - 10} y={r.y - 3} width={(ey - ex + 20) * prog(f, r.t - 6, r.t + 14, ease.out)} height={5} fill={C.paper} opacity={0.9} />)}
            {cues.bricks.map((k, i) => {
              const p = prog(f, k.t, k.t + 9, ease.back); const o = prog(f, k.t, k.t + 3);
              if (o <= 0) return null;
              return <rect key={i} x={k.x} y={k.y} width={cues.bw} height={cues.bh} rx={2} fill={C.brick[k.shade]} stroke={C.paper} strokeOpacity={0.45} strokeWidth={1.2} opacity={o} style={{ transform: `translateY(${(1 - p) * -70}px)` }} />;
            })}
          </g>
          {/* contorno amarelo do lápis */}
          <text x={cues.x0} y={base} style={wordStyle()} fill="none" stroke={C.yellow} strokeWidth={3} strokeLinejoin="round" strokeDasharray={9000} strokeDashoffset={9000 * (1 - outline)} opacity={fillFade}>{cues.word}</text>
          {/* sol amarelo nasce no vão do O */}
          {disc > 0.01 && <g><circle cx={H.cx} cy={H.cy} r={discR * disc} fill={C.yellow} /><circle cx={H.cx} cy={H.cy} r={discR * disc * 0.72} fill="none" stroke={C.orange} strokeWidth={3} opacity={0.5} /></g>}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ——— cena 4: colagem de recorte sobre papel amarelo ———
const Sticker: React.FC<{ src: string; x: number; y: number; w: number; rot: number; at: number; f: number; depth: number; cam: number }> = ({ src, x, y, w, rot, at, f, depth, cam }) => {
  const p = spring({ frame: f - at, fps: 30, config: spr.bouncy });
  return <Img src={staticFile(src)} style={{ position: "absolute", left: x - cam * depth, top: y + Math.sin((f + at) / 20) * 6, width: w, transform: `scale(${p}) rotate(${rot * p}deg)`, filter: "drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(10px 14px 0 rgba(11,11,69,.35))" }} />;
};
const Yellow: React.FC<{ f: number }> = ({ f }) => {
  const t = f - F.s4; const beat = 15;
  const kick = t > 24 ? Math.exp(-((t % beat) / beat) * 5) : 0;
  const cam = t * 0.7; const sc = 1 + t * 0.0004 + kick * 0.014;
  const circ = spring({ frame: t - 4, fps: 30, config: spr.smooth });
  const masc = spring({ frame: t - 16, fps: 30, config: spr.bouncy });
  const strip = "CIMENTO · AREIA · TIJOLO · TINTA · FERRO · TELHA · PISO · ";
  const wt = (a: number) => Math.round(interpolate(prog(t, a, a + 60, ease.out), [0, 1], [200, 900]) + 0 * kick);
  const line = (txt: string, a: number, size: number, weight: number, y: number, x: number, outline = false) => {
    const p = prog(t, a, a + 22, ease.out);
    return <div style={{ position: "absolute", left: x, top: y, overflow: "hidden", height: size * 1.05 }}><div style={{ fontFamily: FONT, fontSize: size, lineHeight: 1.02, fontWeight: weight, letterSpacing: -size * 0.03, color: outline ? "transparent" : C.ink, WebkitTextStroke: outline ? `3px ${C.ink}` : undefined, transform: `translateY(${(1 - p) * 110}%)`, whiteSpace: "nowrap" }}>{txt}</div></div>;
  };
  return (
    <AbsoluteFill style={{ background: C.yellow }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${sc})`, transformOrigin: "60% 55%" }}>
        {/* plano 3: faixa de materiais ao fundo */}
        <div style={{ position: "absolute", left: -cam * 0.25 - ((t * 3) % 900), top: 560, fontFamily: FONT, fontWeight: 900, fontSize: 150, whiteSpace: "nowrap", color: "transparent", WebkitTextStroke: `2px ${C.ink}`, opacity: 0.22 * prog(t, 10, 40) }}>{strip.repeat(3)}</div>
        {/* plano 2: círculo + mascote */}
        <div style={{ position: "absolute", left: 540 - cam * 0.5, top: 80, width: 600, height: 600, borderRadius: "50%", background: C.blue, transform: `scale(${circ})`, boxShadow: `14px 18px 0 ${C.ink}33` }} />
        <Img src={staticFile("img/joinha.webp")} style={{ position: "absolute", left: 590 - cam * 0.6, top: 120, height: 620, transform: `translateY(${(1 - masc) * 520}px) scale(${0.9 + masc * 0.1})`, transformOrigin: "50% 100%", filter: "drop-shadow(0 18px 0 rgba(11,11,69,.25))" }} />
        {/* tipografia assimétrica com peso variável */}
        {line("TUDO PRA", 26, 54, 300, 120, 70)}
        {line("SUA", 34, 230, wt(40), 166, 62)}
        {line("OBRA", 44, 230, wt(52), 372, 62, false)}
        <div style={{ position: "absolute", left: 70, top: 612, width: 330 * prog(t, 80, 104, ease.inOut), height: 8, background: C.ink }} />
        <div style={{ position: "absolute", left: 70, top: 630, fontFamily: FONT, fontWeight: 700, fontSize: 24, color: C.ink, opacity: prog(t, 96, 116) }}>Toca do Kankão · Monsenhor Tabosa · CE</div>
        {/* plano 1: recortes à frente */}
        <Sticker src="img/tijolo.webp" x={1010} y={470} w={200} rot={12} at={60} f={t} depth={1.1} cam={cam} />
        <Sticker src="img/furadeira.webp" x={440} y={500} w={190} rot={-10} at={72} f={t} depth={1.3} cam={cam} />
        <Sticker src="img/sacola.webp" x={1050} y={90} w={150} rot={8} at={84} f={t} depth={0.9} cam={cam} />
      </div>
    </AbsoluteFill>
  );
};

// ——— cena 5: a linha varre, a planta volta, o carimbo bate ———
const Finale: React.FC<{ f: number }> = ({ f }) => {
  const p = prog(f, F.line0, F.line1, ease.inOut);
  const t = f - F.line1;
  const ring = prog(f, F.logo, F.logo + 30, ease.inOut), reveal = prog(f, F.logo + 22, F.logo + 44, ease.out);
  const stamp = spring({ frame: f - F.stamp, fps: 30, config: spr.slam });
  const cta = prog(f, F.name + 16, F.name + 40, ease.out);
  const letters = [..."Toca do Kankão"];
  return (
    <>
      <AbsoluteFill style={{ clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` }}>
        <Paper />
        <svg width={W} height={HH} style={{ position: "absolute", inset: 0 }}>
          <g stroke={C.paper} strokeWidth={1.6} fill="none" strokeOpacity={0.7}>
            <path d="M 60 590 H 1220" {...dash(prog(f, F.line0 + 6, F.line0 + 50, ease.inOut))} />
            <path d="M 60 130 H 1220" {...dash(prog(f, F.line0 + 10, F.line0 + 54, ease.inOut))} />
          </g>
          <circle cx={330} cy={360} r={170} fill="none" stroke={C.yellow} strokeWidth={4} {...dash(ring)} transform="rotate(-90 330 360)" />
        </svg>
        <div style={{ position: "absolute", left: 160, top: 190, width: 340, height: 340, borderRadius: "50%", overflow: "hidden", clipPath: `circle(${reveal * 175}px at 50% 50%)`, transform: `scale(${0.94 + reveal * 0.06})` }}>
          <Img src={staticFile("img/logo.png")} style={{ width: "100%", height: "100%" }} />
        </div>
        <div style={{ position: "absolute", left: 560, top: 240, display: "flex", fontFamily: FONT, fontWeight: 900, fontSize: 92, color: "#fff", letterSpacing: -2, whiteSpace: "pre" }}>
          {letters.map((c, i) => { const q = spring({ frame: f - F.name - i * 1.5, fps: 30, config: spr.snappy }); return <span key={i} style={{ display: "inline-block", opacity: Math.min(1, q * 3), transform: `translateY(${(1 - q) * 70}px)`, WebkitTextStroke: q < 0.95 ? `2px ${C.yellow}` : undefined, color: q < 0.95 ? "transparent" : "#fff" }}>{c}</span>; })}
        </div>
        <div style={{ position: "absolute", left: 564, top: 352, height: 6, width: 560 * prog(f, F.name + 18, F.name + 48, ease.inOut), background: C.yellow }} />
        <div style={{ position: "absolute", left: 564, top: 380, fontFamily: FONT, fontWeight: 600, fontSize: 30, color: C.paper, opacity: cta }}>Monsenhor Tabosa · CE</div>
        <div style={{ position: "absolute", left: 564, top: 440, fontFamily: FONT, fontWeight: 800, fontSize: 40, color: C.yellow, opacity: cta, transform: `translateX(${(1 - cta) * 30}px)` }}>Chama no WhatsApp →</div>
        <div style={{ position: "absolute", left: 790, top: 520, transform: `rotate(-8deg) scale(${stamp})`, opacity: Math.min(1, stamp * 3), border: `7px solid ${C.orange}`, borderRadius: 10, padding: "6px 22px", fontFamily: FONT, fontWeight: 900, fontSize: 50, color: C.orange, letterSpacing: 2, mixBlendMode: "screen" }}>PRONTO PRA OBRA</div>
      </AbsoluteFill>
      {p > 0 && p < 1 && <div style={{ position: "absolute", top: 0, bottom: 0, left: p * W - 4, width: 8, background: "#fff", boxShadow: "0 0 30px 8px rgba(255,255,255,.7)" }} />}
    </>
  );
};

export const ObraDoRisco: React.FC = () => {
  const f = useCurrentFrame(); useVideoConfig();
  const s4 = f >= F.s4 - 1;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Audio src={staticFile("audio/obra.wav")} />
      {f < F.s4 + 2 && <World f={f} />}
      {s4 && f < F.s5 + 40 && <Yellow f={f} />}
      {f >= F.s5 && <Finale f={f} />}
      <Grain opacity={0.1} />
      <Vignette strength={0.45} />
    </AbsoluteFill>
  );
};
