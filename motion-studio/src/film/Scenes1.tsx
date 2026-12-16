import React from "react";
import { AbsoluteFill, Img, random, staticFile } from "remotion";
import { C, K, S, dash, ProductCard, eo, eio, prog, L, dims } from "./common";
import { FONT } from "../lib/theme";

const BPLINE = "rgba(243,239,228,";

// ───────── S1 · planta baixa desenhada sobre papel de projeto ─────────
export const Scene1: React.FC<{ f: number }> = ({ f }) => {
  const { W, H } = dims(); const v = L.v;
  const PX = v ? 84 : 636, PY = v ? 520 : 176, k = v ? 46 : 44;
  const stX = v ? 48 : 832, stY = v ? 398 : 622;
  const X = (x: number) => PX + x * k, Y = (y: number) => PY + y * k;
  const guide = prog(f, 14, 80, eio), walls = prog(f, K("risco") + 2, K("risco") + 52, eio), inner = prog(f, K("risco") + 30, K("risco") + 70, eio);
  const gaps = prog(f, K("planta") + 6, K("planta") + 30, eo), cotas = prog(f, K("medidas") - 4, K("medidas") + 36, eio);
  const label = prog(f, K("planta") - 2, K("planta") + 18, eo);
  const fillP = prog(f, 178, 190, eo), grow = prog(f, 186, 209, eio);
  const line = (t: number, a: number, b: number) => prog(f, a + t * 0, b);
  const heads = ["Toda obra", "começa com", "uma ideia."];
  const stroke = { stroke: C.paper, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  const sc = 1 + (v ? 3.9 : 3.2) * grow * grow;
  return (
    <AbsoluteFill style={{ background: C.bp }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: Math.ceil(W / 20) + 1 }).map((_, i) => <line key={"v" + i} x1={i * 20} x2={i * 20} y1={0} y2={H} stroke={BPLINE + (i % 5 ? 0.07 : 0.16) + ")"} strokeWidth={1} />)}
        {Array.from({ length: Math.ceil(H / 20) + 1 }).map((_, i) => <line key={"h" + i} y1={i * 20} y2={i * 20} x1={0} x2={W} stroke={BPLINE + (i % 5 ? 0.07 : 0.16) + ")"} strokeWidth={1} />)}
        {/* linhas-guia de lápis */}
        <g opacity={0.5 * (1 - walls * 0.7)}>
          <path d={`M ${X(-1.5)} ${Y(0)} H ${X(13.5)} M ${X(-1.5)} ${Y(8)} H ${X(13.5)} M ${X(0)} ${Y(-1.5)} V ${Y(9.5)} M ${X(12)} ${Y(-1.5)} V ${Y(9.5)}`} strokeWidth={1.2} strokeDasharray="10 7" {...stroke} opacity={guide} />
        </g>
        {/* paredes: contorno externo e interno (espessura 0,5 m) */}
        <path d={`M ${X(0)} ${Y(0)} H ${X(12)} V ${Y(8)} H ${X(0)} Z`} strokeWidth={5} {...stroke} {...dash(walls)} />
        <path d={`M ${X(0.5)} ${Y(0.5)} H ${X(11.5)} V ${Y(7.5)} H ${X(0.5)} Z`} strokeWidth={2} {...stroke} {...dash(inner)} />
        <path d={`M ${X(5.75)} ${Y(0.5)} V ${Y(7.5)} M ${X(6.25)} ${Y(0.5)} V ${Y(7.5)}`} strokeWidth={3} {...stroke} {...dash(inner)} />
        {/* vãos: porta (sul, com giro), janelas (sul e leste) */}
        {gaps > 0 && (
          <g opacity={gaps}>
            <rect x={X(4.5)} y={Y(7.9)} width={1.6 * k} height={0.7 * k} fill={C.bp} />
            <path d={`M ${X(4.5)} ${Y(8)} V ${Y(6.4)} A ${1.6 * k} ${1.6 * k} 0 0 1 ${X(6.1)} ${Y(8)}`} strokeWidth={2} {...stroke} />
            <rect x={X(8)} y={Y(7.9)} width={2 * k} height={0.7 * k} fill={C.bp} />
            <path d={`M ${X(8)} ${Y(7.82)} H ${X(10)} M ${X(8)} ${Y(8)} H ${X(10)} M ${X(8)} ${Y(8.18)} H ${X(10)}`} strokeWidth={1.8} {...stroke} />
            <rect x={X(11.9)} y={Y(2.5)} width={0.7 * k} height={3 * k} fill={C.bp} />
            <path d={`M ${X(11.82)} ${Y(2.5)} V ${Y(5.5)} M ${X(12)} ${Y(2.5)} V ${Y(5.5)} M ${X(12.18)} ${Y(2.5)} V ${Y(5.5)}`} strokeWidth={1.8} {...stroke} />
          </g>
        )}
        {/* cotas */}
        <g opacity={cotas > 0 ? 1 : 0}>
          <path d={`M ${X(0)} ${Y(8) + 38} H ${X(12)} M ${X(0)} ${Y(8) + 28} V ${Y(8) + 48} M ${X(12)} ${Y(8) + 28} V ${Y(8) + 48}`} strokeWidth={2} stroke={C.yellow} fill="none" {...dash(cotas)} />
          <path d={`M ${X(12) + 38} ${Y(0)} V ${Y(8)} M ${X(12) + 28} ${Y(0)} H ${X(12) + 48} M ${X(12) + 28} ${Y(8)} H ${X(12) + 48}`} strokeWidth={2} stroke={C.yellow} fill="none" {...dash(cotas)} />
          <text x={X(6)} y={Y(8) + 32} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={20} fill={C.yellow} opacity={prog(f, K("medidas") + 14, K("medidas") + 30)} stroke={C.bp} strokeWidth={6} paintOrder="stroke">12,00 m</text>
          <text x={X(12) + 32} y={Y(4)} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={20} fill={C.yellow} opacity={prog(f, K("medidas") + 18, K("medidas") + 34)} transform={`rotate(-90 ${X(12) + 32} ${Y(4)})`} stroke={C.bp} strokeWidth={6} paintOrder="stroke">8,00 m</text>
        </g>
        {/* rótulo da planta */}
        <g opacity={label} transform={`translate(0 ${(1 - label) * 8})`}>
          <text x={X(0)} y={Y(0) - 22} fontFamily={FONT} fontWeight={800} fontSize={17} letterSpacing={3} fill={C.paper}>PLANTA BAIXA</text>
        </g>
        {/* selo / carimbo de projeto */}
        <g opacity={prog(f, 28, 52, eo)}>
          <rect x={stX} y={stY} width={376} height={66} fill="none" stroke={C.paper} strokeWidth={2} />
          <line x1={stX + 72} x2={stX + 72} y1={stY} y2={stY + 66} stroke={C.paper} strokeWidth={2} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: stX + 6, top: stY + 3, width: 60, height: 60, opacity: prog(f, 34, 54, eo) }}>
        <Img src={staticFile("img/logo.png")} style={{ width: 58, height: 58, margin: "1px 0" }} />
      </div>
      <div style={{ position: "absolute", left: stX + 84, top: stY + 4, fontFamily: FONT, color: C.paper, opacity: prog(f, 38, 58, eo) }}>
        <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: 1 }}>PLANTA ILUSTRATIVA</div>
        <div style={{ fontWeight: 500, fontSize: 14, opacity: 0.85, marginTop: 4 }}>Toca do Kankão · 12,00 × 8,00 m</div>
        <div style={{ fontWeight: 500, fontSize: 13, opacity: 0.6, marginTop: 3 }}>Monsenhor Tabosa · CE</div>
      </div>
      {/* manchete integrada à folha */}
      <div style={{ position: "absolute", left: v ? 48 : 64, top: v ? 96 : 96, fontFamily: FONT, fontWeight: 900, fontSize: v ? 88 : 70, lineHeight: 1.04, color: C.paper }}>
        {heads.map((t, i) => {
          const p = prog(f, 14 + i * 12, 40 + i * 12, eo);
          const last = i === 2;
          return (
            <div key={i} style={{ overflow: "hidden", paddingBottom: 6 }}>
              <div style={{ transform: `translateY(${(1 - p) * 90}px)`, opacity: p, position: "relative", display: "inline-block" }}>
                {t}
                {last && <div style={{ position: "absolute", left: 0, bottom: 2, height: 10, width: `${prog(f, K("ideia") - 8, K("ideia") + 14, eo) * 100}%`, background: C.yellow, mixBlendMode: "screen", opacity: 0.9, zIndex: -1 }} />}
              </div>
            </div>
          );
        })}
      </div>
      {/* a pegada da planta vira terreno e cresce até cobrir a tela */}
      {fillP > 0 && (
        <div style={{ position: "absolute", left: X(0), top: Y(0), width: 12 * k, height: 8 * k, background: "#7B5A3C", opacity: fillP, transform: `scale(${sc})`, transformOrigin: "50% 50%", boxShadow: "0 0 0 2px #F3EFE4" }} />
      )}
    </AbsoluteFill>
  );
};

// ───────── transição: tijolo furado gigante atravessa a tela ─────────
export const BrickWipe: React.FC<{ f: number; at: number; dur?: number }> = ({ f, at, dur = 30 }) => {
  const p = prog(f, at - dur / 2, at + dur / 2, eio);
  if (p <= 0 || p >= 1) return null;
  if (L.v) {
    // vertical: o tijolo furado sobe atravessando a tela
    const y = 1900 - p * 3800;
    const holes = [0, 1].flatMap((c) => [0, 1, 2].map((r) => ({ c, r })));
    return (
      <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: -30, top: y, width: 780, height: 1800, background: "linear-gradient(90deg,#F06A3A,#D14A27 60%,#BF3F20)", boxShadow: "0 -30px 60px rgba(11,11,69,.35), 0 0 0 6px #F3EFE4 inset" }}>
          {holes.map(({ c, r }) => <div key={c + "-" + r} style={{ position: "absolute", left: 70 + c * 350, top: 130 + r * 560, width: 290, height: 400, background: C.navy, borderRadius: 14, boxShadow: "inset 10px 12px 0 rgba(0,0,0,.35)" }} />)}
          <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 3px,transparent 3px 11px)" }} />
        </div>
      </AbsoluteFill>
    );
  }
  const x = -1900 + p * 3800;
  const holes = [0, 1, 2].flatMap((c) => [0, 1].map((r) => ({ c, r })));
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: x, top: -30, width: 1800, height: 780, background: "linear-gradient(180deg,#F06A3A,#D14A27 60%,#BF3F20)", boxShadow: "-30px 0 60px rgba(11,11,69,.35), 0 0 0 6px #F3EFE4 inset" }}>
        {holes.map(({ c, r }) => <div key={c + "-" + r} style={{ position: "absolute", left: 150 + c * 520, top: 130 + r * 300, width: 400, height: 190, background: C.navy, borderRadius: 14, boxShadow: "inset 10px 12px 0 rgba(0,0,0,.35)" }} />)}
        <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 3px,transparent 3px 11px)" }} />
      </div>
    </AbsoluteFill>
  );
};

// ───────── S5 · materiais e produtos reais sobre painéis de materiais ─────────
const PANELS: { name: string; css: React.CSSProperties }[] = [
  { name: "concreto", css: { background: "radial-gradient(circle at 20% 30%,rgba(255,255,255,.18) 0 2px,transparent 3px) 0 0/23px 29px,radial-gradient(circle at 70% 60%,rgba(0,0,0,.16) 0 2px,transparent 3px) 0 0/31px 27px,linear-gradient(160deg,#B9BFCB,#8E94A3)" } },
  { name: "madeira", css: { background: "repeating-linear-gradient(90deg,rgba(60,30,10,.18) 0 2px,transparent 2px 9px),repeating-linear-gradient(90deg,#C58B52 0 40px,#B77C44 40px 78px,#CF9760 78px 120px)" } },
  { name: "ceramica", css: { background: "linear-gradient(rgba(255,255,255,.35) 2px,transparent 2px) 0 0/64px 64px,linear-gradient(90deg,rgba(255,255,255,.35) 2px,transparent 2px) 0 0/64px 64px,linear-gradient(150deg,#E4572E,#BF3F20)" } },
  { name: "aco", css: { background: "linear-gradient(90deg,#8d96a6,#dde2ea 18%,#9aa3b3 34%,#eef1f6 52%,#8d96a6 70%,#cfd5df 88%,#8d96a6)" } },
  { name: "vidro", css: { background: "linear-gradient(115deg,transparent 30%,rgba(255,255,255,.45) 34%,transparent 40%,transparent 58%,rgba(255,255,255,.3) 61%,transparent 66%),linear-gradient(170deg,#BFE3FF,#5aa8e6)" } },
];
const CARDS = [
  { slug: "cimento-apodi", title: "Cimento", sub: "Apodi", at: () => K("cimento5"), x: 52, y: 70, rot: -4, accent: C.yellow },
  { slug: "argamassa-ac2", title: "Argamassa", sub: "Quartzolit", at: () => K("argamassa"), x: 292, y: 236, rot: 3, accent: C.red },
  { slug: "tinta-coral", title: "Tintas", sub: undefined, at: () => K("tinta"), x: 532, y: 64, rot: -3, accent: C.blue },
  { slug: "piso-cascais", title: "Pisos", sub: undefined, at: () => K("piso"), x: 772, y: 236, rot: 4, accent: C.yellow },
  { slug: "porcelanato-olimpo", title: "Porcelanato", sub: undefined, at: () => K("piso") + 22, x: 1004, y: 70, rot: -3, accent: C.red },
];
const WORDS = [
  { t: "CIMENTO", a: () => K("cimento5") - 4, c: C.yellow },
  { t: "ARGAMASSA", a: () => K("argamassa") - 4, c: C.paper },
  { t: "TINTA", a: () => K("tinta") - 4, c: C.yellow },
  { t: "PISO", a: () => K("piso") - 4, c: C.paper },
  { t: "NUM SÓ LUGAR", a: () => K("piso") + 34, c: C.yellow },
];

// posições dos cartões na versão vertical (4 cartões em zigue-zague; o porcelanato fica só no 16:9)
const CARDS_V = [{ x: 40, y: 60 }, { x: 400, y: 170 }, { x: 40, y: 380 }, { x: 400, y: 490 }];
export const Scene5: React.FC<{ f: number }> = ({ f }) => {
  const { W, H } = dims(); const v = L.v;
  const s = S.s5.start, g = f - s;
  const push = 1 + 0.07 * prog(f, s, s + S.s5.dur);
    return (
    <AbsoluteFill style={{ background: C.navy, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 45%" }}>
        {PANELS.map((p, i) => {
          const rise = 1;
          const wob = Math.sin((g + i * 17) / 40) * 6;
          return v
            ? <div key={p.name} style={{ position: "absolute", top: i * 256, left: 0, height: 257, width: W, transform: `translateX(${(1 - rise) * -W + wob}px)`, ...p.css }} />
            : <div key={p.name} style={{ position: "absolute", left: i * 256, top: 0, width: 257, height: H, transform: `translateY(${(1 - rise) * -H + wob}px)`, ...p.css }} />;
        })}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(11,11,69,.0) 40%,rgba(11,11,69,.82) 86%)" }} />
        {CARDS.slice(0, v ? 4 : 5).map((c, i) => <ProductCard key={c.slug} f={f} at={c.at()} slug={c.slug} title={c.title} sub={c.sub} x={v ? CARDS_V[i].x : c.x} y={v ? CARDS_V[i].y : c.y} w={v ? 210 : 216} rot={c.rot} accent={c.accent} fromX={0} />)}
      </div>
      {/* tipografia cinética: a palavra falada ocupa a faixa inferior */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: v ? 290 : 28, height: v ? 190 : 150, overflow: "hidden" }}>
        {WORDS.map((w, i) => {
          const a = w.a(), inn = prog(f, a, a + 14, eo), out = i < WORDS.length - 1 ? prog(f, WORDS[i + 1].a(), WORDS[i + 1].a() + 8) : 0;
          if (f < a || out >= 1) return null;
          return <div key={w.t} style={{ position: "absolute", left: v ? 40 : 60, bottom: 0, fontFamily: FONT, fontWeight: 900, fontSize: v ? (w.t.length > 10 ? 68 : w.t.length > 8 ? 90 : 112) : 138, lineHeight: 1, color: w.c, transform: `translateY(${(1 - inn) * 150 + out * -150}px)`, letterSpacing: -2 }}>{w.t}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ───────── inundação de tinta azul (S5 → S6) ─────────
export const PaintFlood: React.FC<{ f: number; at: number; dur?: number }> = ({ f, at, dur = 36 }) => {
  const { W, H } = dims();
  const p = prog(f, at, at + dur, eio);
  if (p <= 0 || f > at + dur + 8) return null;
  const y = H - p * (H + 90);
  const wave = Array.from({ length: 17 }).map((_, i) => `${(i / 16) * W},${y + Math.sin(i * 1.3 + f / 5) * 18 * (1 - p * 0.6)}`).join(" L ");
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={W} height={H}><path d={`M ${wave} L ${W},${H} L 0,${H} Z`} fill={C.blue} /><path d={`M ${wave}`} fill="none" stroke="#7a7aff" strokeWidth={5} opacity={0.7} /></svg>
    </AbsoluteFill>
  );
};
