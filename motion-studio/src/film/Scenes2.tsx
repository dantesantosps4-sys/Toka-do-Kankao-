import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, random, staticFile } from "remotion";
import { C, K, S, dash, ProductCard, eo, eio, prog, L, dims } from "./common";
import { FONT, ease } from "../lib/theme";
import { OPEN, WALL_H } from "./plan.js";

const clampN = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ───────── S6 · corte da parede: tubulação, eletroduto, reboco, pintura, piso ─────────
const Plate: React.FC<{ f: number; at: number; slug: string; x: number; y: number; size?: number }> = ({ f, at, slug, x, y, size = 132 }) => {
  const p = prog(f, at, at + 14, eo);
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: "50%", background: C.paper, boxShadow: "0 8px 0 rgba(11,11,69,.35)", transform: `scale(${0.4 + 0.6 * p})`, opacity: p, overflow: "hidden" }}>
      <Img src={staticFile(`produtos/${slug}.webp`)} style={{ width: "112%", height: "112%", margin: "-6%", objectFit: "contain", mixBlendMode: "multiply" }} />
    </div>
  );
};

export const Scene6: React.FC<{ f: number }> = ({ f }) => {
  const v = L.v;
  const WW = v ? 620 : 800, WH = v ? 700 : 450;
  const s = S.s6.start;
  const open = prog(f, K("dentro") - 8, K("dentro") + 24, eo);
  const water = prog(f, K("agua") - 4, K("agua") + 32, eio), elec = prog(f, K("luz") - 4, K("luz") + 34, eio);
  const reb = prog(f, K("acabamento") - 2, K("acabamento") + 30, eio);
  const pass = (n: number) => prog(f, K("acabamento") + 36 + n * 14, K("acabamento") + 48 + n * 14, eio);
  const passes = [pass(0), pass(1), pass(2)];
  const paintDone = passes[2] >= 1;
  const tilesAt = K("acabamento") + 90;
  const expand = prog(f, S.s6.start + 200, S.s6.start + 236, eio);
  const hold = prog(f, s + 4, s + 18, eo) * (1 - prog(f, K("dentro") - 12, K("dentro") + 2));
  // geometria da janela de corte
  const sc = 1 + (v ? 0.83 : 0.6) * expand;
  const cx = v ? 360 : 800 + (640 - 800) * expand, cy = v ? 640 : 360;
  const waterPath = v ? "M 110 0 V 230 H 500 V 470" : "M 120 0 V 210 H 560 V 318";
  const elecPath = v ? "M 300 0 V 130 H 190 V 480" : "M 330 0 V 120 H 250 V 330";
  // rolo
  const row = passes.findIndex((p) => p < 1); const ri = row === -1 ? 2 : row; const rp = passes[ri];
  const rollX = ri % 2 === 0 ? rp * WW : (1 - rp) * WW; const rollY = (ri + 0.5) * (WH - 80) / 3;
  const rollOn = f >= K("acabamento") + 34 && !paintDone;
  return (
    <AbsoluteFill style={{ background: `rgb(${Math.round(45 - 34 * open)},${Math.round(45 - 34 * open)},${Math.round(255 - 186 * open)})`, overflow: "hidden" }}>
      {/* a tela é a parede pintada: textura de rolo */}
      <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg,rgba(255,255,255,.04) 0 6px,transparent 6px 18px)" }} />
      <div style={{ position: "absolute", left: v ? 48 : 64, top: v ? 420 : 250, fontFamily: FONT, fontWeight: 900, fontSize: v ? 140 : 150, lineHeight: 0.95, color: C.paper, opacity: hold, transform: `translateX(${(1 - prog(f, s + 4, s + 30, eo)) * -80 - prog(f, K("dentro") - 12, K("dentro") + 2) * 60}px)` }}>
        POR<br />DENTRO
      </div>
      {/* cartões de referência (produtos reais) */}
      <div style={{ opacity: open * (1 - expand), position: "relative", zIndex: 3 }}>
        {f < K("luz") && <ProductCard f={f} at={K("agua") - 6} slug="cano-soldavel" title="Tubos e conexões" x={v ? 30 : 52} y={v ? 40 : 150} w={v ? 190 : 228} rot={-4} accent={C.blue} fromX={-300} />}
        {f >= K("luz") && <ProductCard f={f} at={K("luz") - 4} slug="cabo-flexivel" title="Fios e cabos" sub="Cobrecom" x={v ? 30 : 52} y={v ? 40 : 150} w={v ? 190 : 228} rot={4} accent={C.yellow} fromX={-300} />}
      </div>
      <div style={{ position: "absolute", left: cx - (WW * sc) / 2, top: cy - (WH * sc) / 2, width: WW, height: WH, transformOrigin: "0 0", transform: `scale(${sc}) scaleY(${open})`, boxShadow: "0 24px 60px rgba(11,11,69,.5)", outline: `${6 / sc}px solid ${C.paper}`, overflow: "hidden", background: C.navy, display: open > 0 ? "block" : "none" }}>
        <svg width={WW} height={WH} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <pattern id="brk" width={80} height={64} patternUnits="userSpaceOnUse">
              <rect width={80} height={64} fill="#D14A27" />
              <rect x={2} y={2} width={76} height={28} fill="#E4572E" /><rect x={2} y={34} width={36} height={28} fill="#E8633A" /><rect x={42} y={34} width={36} height={28} fill="#BF3F20" />
              <rect width={80} height={3} fill="#F3EFE4" opacity={0.8} /><rect y={32} width={80} height={3} fill="#F3EFE4" opacity={0.8} />
              <rect width={3} height={32} fill="#F3EFE4" opacity={0.8} /><rect x={40} y={32} width={3} height={32} fill="#F3EFE4" opacity={0.8} />
            </pattern>
          </defs>
          <rect width={WW} height={WH} fill="url(#brk)" />
          {/* tubulação de água */}
          <path d={waterPath} fill="none" stroke="#3b2a1c" strokeWidth={26} strokeLinecap="round" opacity={0.35} transform="translate(5 7)" {...dash(water)} />
          <path d={waterPath} fill="none" stroke={C.paper} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" {...dash(water)} />
          {water > 0.98 && <path d={waterPath} fill="none" stroke="#5aa8ff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="16 44" strokeDashoffset={-(f * 3.2)} pathLength={undefined} />}
          {/* eletroduto + fios */}
          <path d={elecPath} fill="none" stroke="#3b2a1c" strokeWidth={22} strokeLinecap="round" opacity={0.35} transform="translate(5 7)" {...dash(elec)} />
          <path d={elecPath} fill="none" stroke={C.orange} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" {...dash(elec)} />
          {elec > 0.98 && <path d={elecPath} fill="none" stroke={C.yellow} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="10 52" strokeDashoffset={-(f * 3.6)} />}
          {/* reboco */}
          <rect x={0} y={0} width={WW * reb} height={WH} fill="#D9C7A5" />
          <rect x={WW * reb - 5} y={0} width={reb > 0 && reb < 1 ? 5 : 0} height={WH} fill="#F3EFE4" />
          {Array.from({ length: 70 }).map((_, i) => { const px = random(`rx${i}`) * WW; return px < WW * reb && <circle key={i} cx={px} cy={random(`ry${i}`) * WH} r={1 + random(`rr${i}`) * 2} fill="#B79F78" opacity={0.6} />; })}
          {/* pintura */}
          {passes.map((p, i) => <rect key={i} x={0} y={(i * WH) / 3 - (i ? 1 : 0)} width={(i % 2 === 0 ? WW * p : WW * p)} height={WH / 3 + 2} fill={C.blue} style={i % 2 ? { transform: `translateX(${WW * (1 - p)}px)` } : undefined} />)}
          {/* rolo */}
          {rollOn && <g transform={`translate(${rollX} ${rollY})`}><rect x={-56} y={-20} width={112} height={40} rx={8} fill="#F3EFE4" stroke={C.navy} strokeWidth={3} /><rect x={-56} y={-20} width={112} height={40} rx={8} fill={C.blue} opacity={0.35} /><path d="M 56 0 H 76 V 38" fill="none" stroke={C.navy} strokeWidth={5} strokeLinecap="round" /><rect x={68} y={36} width={16} height={54} rx={5} fill={C.yellow} stroke={C.navy} strokeWidth={3} /></g>}
        </svg>
        <Plate f={f} at={K("agua") + 26} slug="torneira-abs" x={v ? 500 : 560} y={v ? 515 : 340} />
        <Plate f={f} at={K("luz") + 28} slug="tomada-dupla" x={v ? 190 : 250} y={v ? 520 : 352} size={118} />
        {/* piso: azulejos assentados um a um (foto real do produto como material) */}
        <div style={{ position: "absolute", left: 0, bottom: 0, width: WW, height: 74, display: "flex" }}>
          {Array.from({ length: 10 }).map((_, i) => {
            const t = tilesAt + i * 4; const p = prog(f, t, t + 10, eo);
            return <div key={i} style={{ width: WW / 10, height: 74, boxSizing: "border-box", border: `3px solid ${C.paper}`, background: `#E7E1D2 url(${staticFile("produtos/piso-cascais.webp")}) center/270%`, transform: `translateY(${(1 - p) * -90}px) scale(${0.7 + 0.3 * p})`, opacity: p }} />;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────── transição: trena amarela varre a tela ─────────
export const TapeWipe: React.FC<{ f: number; at: number; dur?: number }> = ({ f, at, dur = 36 }) => {
  const p = prog(f, at - dur / 2, at + dur / 2, eio);
  if (p <= 0 || p >= 1) return null;
  const { W, H } = dims();
  if (L.v) {
    // vertical: a trena amarela sobe varrendo a tela
    const y = H - p * (H + 140);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", top: y, left: 0, height: 110, width: W, background: C.yellow, boxShadow: "0 -12px 30px rgba(11,11,69,.4)" }}>
          {Array.from({ length: Math.ceil(W / 20) + 1 }).map((_, i) => <div key={i} style={{ position: "absolute", bottom: 0, left: i * 20, height: i % 5 === 0 ? 46 : 24, width: 3, background: C.navy }} />)}
          {Array.from({ length: 8 }).map((_, i) => <div key={i} style={{ position: "absolute", top: 12, left: i * 100 + 8, fontFamily: FONT, fontWeight: 900, fontSize: 22, color: C.navy }}>{i}</div>)}
        </div>
      </AbsoluteFill>
    );
  }
  const x = W - p * (W + 140);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: 0, width: 110, height: H, background: C.yellow, boxShadow: "-12px 0 30px rgba(11,11,69,.4)" }}>
        {Array.from({ length: 37 }).map((_, i) => <div key={i} style={{ position: "absolute", right: 0, top: i * 20, width: i % 5 === 0 ? 46 : 24, height: 3, background: C.navy }} />)}
        {Array.from({ length: 8 }).map((_, i) => <div key={i} style={{ position: "absolute", left: 14, top: i * 100 + 6, fontFamily: FONT, fontWeight: 900, fontSize: 22, color: C.navy }}>{i}</div>)}
      </div>
    </AbsoluteFill>
  );
};

// ───────── S7 · casa pronta em isométrica, órbita, luz que acende, janela → site ─────────
const proj = (th: number, cs: number) => (x: number, y: number, z: number): [number, number] => {
  const U7 = L.v ? 33 : 31, OX7 = L.v ? 360 : 640, OY7 = L.v ? 770 : 452;
  const dx = x - 6, dy = y - 4;
  const X = dx * Math.cos(th) - dy * Math.sin(th), Y = dx * Math.sin(th) + dy * Math.cos(th);
  return [OX7 + (X - Y) * 0.866 * U7 * cs, OY7 + ((X + Y) * 0.5 * U7 - z * U7) * cs];
};
const depth = (th: number, x: number, y: number) => { const dx = x - 6, dy = y - 4; return dx * (Math.cos(th) + Math.sin(th)) + dy * (Math.cos(th) - Math.sin(th)); };
export const browserBox = () => (L.v ? { x: 50, y: 100, w: 620, h: 850 } : { x: 160, y: 56, w: 960, h: 584 });

export const Scene7: React.FC<{ f: number }> = ({ f }) => {
  const { W, H } = dims(); const v = L.v; const BROWSER = browserBox();
  const s = S.s7.start;
  const th = (-18 + 48 * prog(f, s - 10, s + 175, eio)) * (Math.PI / 180);
  const cs = 1.0 + 0.1 * prog(f, s, s + 175, eio);
  const pj = proj(th, cs);
  const poly = (a: [number, number, number][]) => a.map(([x, y, z]) => pj(x, y, z).map((v) => v.toFixed(1)).join(",")).join(" ");
  const rise = prog(f, s - 40, s + 10, eo);
  const light = prog(f, K("vida") - 6, K("vida") + 30, eo);
  const wall = C.blue;
  const sOpen = OPEN.filter((o) => o.seg === "S"), eOpen = OPEN.filter((o) => o.seg === "E");
  const faceS = (a: number, b: number, z0: number, z1: number): [number, number, number][] => [[a, 8, z0], [b, 8, z0], [b, 8, z1], [a, 8, z1]];
  const faceE = (a: number, b: number, z0: number, z1: number): [number, number, number][] => [[12, a, z0], [12, b, z0], [12, b, z1], [12, a, z1]];
  const glow = (id: string) => (id === "porta" ? 0 : light);
  // plano do terreno
  const g0 = -5, g1 = 17, h0 = -4, h1 = 12;
  const ro = (k: number) => 0.55 * k;
  const roofF = [
    { id: "N", p: [[-0.6, -0.6, WALL_H], [12.6, -0.6, WALL_H], [8.8, 4, WALL_H + 2.2], [3.2, 4, WALL_H + 2.2]], c: "#a92a2e", d: depth(th, 6, 1) },
    { id: "W", p: [[-0.6, 8.6, WALL_H], [-0.6, -0.6, WALL_H], [3.2, 4, WALL_H + 2.2]], c: "#b82f33", d: depth(th, 1, 4) },
    { id: "S", p: [[-0.6, 8.6, WALL_H], [12.6, 8.6, WALL_H], [8.8, 4, WALL_H + 2.2], [3.2, 4, WALL_H + 2.2]], c: C.red, d: depth(th, 6, 7) },
    { id: "E", p: [[12.6, 8.6, WALL_H], [12.6, -0.6, WALL_H], [8.8, 4, WALL_H + 2.2]], c: "#C83539", d: depth(th, 11, 4) },
  ].sort((a, b) => a.d - b.d);
  const portal = (() => {
    const q = faceE(2.5, 5.5, 1.2, 2.8).map(([x, y, z]) => proj((30) * (Math.PI / 180), 1.1)(x, y, z));
    const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  })();
  const pp = prog(f, S.s7.start + 172, S.s8.start, eio);
  const dim = prog(f, S.s7.start + 180, S.s7.start + 208);
  const sky = `linear-gradient(180deg,#0B0B45 0%,#16168f 62%,#2D2DFF 100%)`;
  const titleP = (i: number) => prog(f, K("vida") - 14 + i * 8, K("vida") + 10 + i * 8, eo);
  const titleOut = prog(f, S.s7.start + 148, S.s7.start + 168);
  return (
    <AbsoluteFill style={{ background: sky, overflow: "hidden" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - rise) * 40}px)`, opacity: rise }}>
        {/* terreno com camadas */}
        <polygon points={poly([[g0, h1, -3], [g1, h1, -3], [g1, h1, 0], [g0, h1, 0]])} fill="#6E7B8B" />
        <polygon points={poly([[g0, h1, -2.4], [g1, h1, -2.4], [g1, h1, -0.6], [g0, h1, -0.6]])} fill="#A5673F" opacity={0.0} />
        {[["#4A3222", 0, 0.6], ["#A5673F", 0.6, 1.6], ["#D9B382", 1.6, 2.4], ["#6E7B8B", 2.4, 3]].map(([c, a, b]: any, i) => (
          <g key={i}>
            <polygon points={poly([[g0, h1, -a], [g1, h1, -a], [g1, h1, -b], [g0, h1, -b]])} fill={c} />
            <polygon points={poly([[g1, h1, -a], [g1, h0, -a], [g1, h0, -b], [g1, h1, -b]])} fill={c} style={{ filter: "brightness(.78)" }} />
          </g>
        ))}
        <polygon points={poly([[g0, h0, 0], [g1, h0, 0], [g1, h1, 0], [g0, h1, 0]])} fill="#7B5A3C" />
        {/* luz derramada no chão */}
        {light > 0 && <polygon points={poly([[8, 8, 0], [10, 8, 0], [11.6, 11.2, 0], [6.4, 11.2, 0]])} fill="#FFE46B" opacity={0.22 * light} />}
        {light > 0 && <polygon points={poly([[12, 2.5, 0], [12, 5.5, 0], [15.4, 6.6, 0], [15.4, 1.4, 0]])} fill="#FFE46B" opacity={0.2 * light} />}
        {/* laje */}
        <polygon points={poly([[-0.4, 8.4, 0], [12.4, 8.4, 0], [12.4, 8.4, 0.25], [-0.4, 8.4, 0.25]])} fill="#B7BCC7" />
        <polygon points={poly([[12.4, 8.4, 0], [12.4, -0.4, 0], [12.4, -0.4, 0.25], [12.4, 8.4, 0.25]])} fill="#B7BCC7" style={{ filter: "brightness(.8)" }} />
        {/* paredes pintadas */}
        <polygon points={poly([[0, 8, 0.25], [12, 8, 0.25], [12, 8, WALL_H], [0, 8, WALL_H]])} fill={wall} />
        <polygon points={poly([[12, 8, 0.25], [12, 0, 0.25], [12, 0, WALL_H], [12, 8, WALL_H]])} fill={wall} style={{ filter: "brightness(.74)" }} />
        <polygon points={poly([[0, 8, 0.25], [12, 8, 0.25], [12, 8, 0.85], [0, 8, 0.85]])} fill="#F3EFE4" opacity={0.92} />
        <polygon points={poly([[12, 8, 0.25], [12, 0, 0.25], [12, 0, 0.85], [12, 8, 0.85]])} fill="#F3EFE4" opacity={0.92} style={{ filter: "brightness(.78)" }} />
        {/* aberturas */}
        {sOpen.map((o) => {
          const door = o.id === "porta";
          return (
            <g key={o.id}>
              <polygon points={poly(faceS(o.a - 0.15, o.b + 0.15, o.z0 === 0 ? 0.25 : o.z0 - 0.15, o.z1 + 0.15))} fill={C.paper} />
              <polygon points={poly(faceS(o.a, o.b, o.z0 === 0 ? 0.25 : o.z0, o.z1))} fill={door ? C.wood : light > 0 ? "#FFE46B" : C.glass} style={!door && light > 0 ? { filter: `drop-shadow(0 0 ${14 * light}px #FFE46B)` } : undefined} />
              {!door && <line x1={pj((o.a + o.b) / 2, 8, o.z0)[0]} y1={pj((o.a + o.b) / 2, 8, o.z0)[1]} x2={pj((o.a + o.b) / 2, 8, o.z1)[0]} y2={pj((o.a + o.b) / 2, 8, o.z1)[1]} stroke={C.paper} strokeWidth={3} />}
              {door && <circle cx={pj(o.b - 0.25, 8, 1.2)[0]} cy={pj(o.b - 0.25, 8, 1.2)[1]} r={3} fill={C.yellow} />}
            </g>
          );
        })}
        {eOpen.map((o) => (
          <g key={o.id}>
            <polygon points={poly(faceE(o.a - 0.15, o.b + 0.15, o.z0 - 0.15, o.z1 + 0.15))} fill={C.paper} style={{ filter: "brightness(.8)" }} />
            <polygon points={poly(faceE(o.a, o.b, o.z0, o.z1))} fill={light > 0 ? "#FFE46B" : C.glass} style={light > 0 ? { filter: `drop-shadow(0 0 ${16 * light}px #FFE46B)` } : undefined} />
            <line x1={pj(12, (o.a + o.b) / 2, o.z0)[0]} y1={pj(12, (o.a + o.b) / 2, o.z0)[1]} x2={pj(12, (o.a + o.b) / 2, o.z1)[0]} y2={pj(12, (o.a + o.b) / 2, o.z1)[1]} stroke={C.paper} strokeWidth={3} />
          </g>
        ))}
        {/* telhado de quatro águas (sobe depois das paredes) */}
        <g transform={`translate(0 ${(1 - prog(f, s - 30, s + 14, eo)) * -220})`} opacity={prog(f, s - 30, s - 22)}>
          {roofF.map((r) => <polygon key={r.id} points={poly(r.p as [number, number, number][])} fill={r.c} stroke="#7e1f23" strokeWidth={1.2} strokeLinejoin="round" />)}
          {roofF.filter((r) => r.id === "S" || r.id === "E").map((r) => Array.from({ length: 7 }).map((_, i) => { const a = r.p[0] as number[], b = r.p[r.p.length === 4 ? 3 : 2] as number[]; const t = (i + 1) / 8; const q1 = pj(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); const e = r.p[1] as number[]; const f2 = r.p.length === 4 ? (r.p[2] as number[]) : (r.p[2] as number[]); const q2 = pj(e[0] + (f2[0] - e[0]) * t, e[1] + (f2[1] - e[1]) * t, e[2] + (f2[2] - e[2]) * t); return <line key={r.id + i} x1={q1[0]} y1={q1[1]} x2={q2[0]} y2={q2[1]} stroke="#7e1f23" strokeWidth={1} opacity={0.5} />; }))}
        </g>
      </svg>
      {/* manchete */}
      <div style={{ position: "absolute", left: v ? 48 : 44, top: v ? 110 : 56, fontFamily: FONT, fontWeight: 900, fontSize: v ? 92 : 56, lineHeight: 1.02, color: C.paper, opacity: 1 - titleOut }}>
        {["Uma obra", "ganhando", "vida."].map((t, i) => (
          <div key={i} style={{ overflow: "hidden", paddingBottom: 4 }}>
            <div style={{ transform: `translateY(${(1 - titleP(i)) * 80}px)`, opacity: titleP(i), color: i === 2 ? C.yellow : C.paper }}>{t}</div>
          </div>
        ))}
      </div>
      {/* a janela acesa vira a tela do navegador */}
      {dim > 0 && <div style={{ position: "absolute", inset: 0, background: C.navy, opacity: dim }} />}
      {pp > 0 && (
        <div style={{ position: "absolute", left: portal.x + (BROWSER.x - portal.x) * pp, top: portal.y + (BROWSER.y - portal.y) * pp, width: portal.w + (BROWSER.w - portal.w) * pp, height: portal.h + (BROWSER.h - portal.h) * pp, background: pp < 0.7 ? "#FFE46B" : `rgb(255,${228 + 27 * ((pp - 0.7) / 0.3)},${107 + 148 * ((pp - 0.7) / 0.3)})`, boxShadow: `0 0 ${60 * (1 - pp)}px #FFE46B` }} />
      )}
    </AbsoluteFill>
  );
};

// ───────── S8 · site real → tijolos formam o disco → logo oficial ─────────
const makeBricks8 = (cx: number, cy: number, R: number, vert: boolean) => {
  const out: { x: number; y: number; sx: number; sy: number; r0: number; d: number; shade: number }[] = [];
  const bh = 16, bw = 36, gap = 3;
  let n = 0;
  for (let row = -Math.floor(R / (bh + gap)); row <= Math.floor(R / (bh + gap)); row++) {
    const y = cy + row * (bh + gap), dy = Math.abs(row * (bh + gap)) + bh / 2; if (dy > R) continue;
    const half = Math.sqrt(R * R - dy * dy), off = row % 2 ? bw / 2 : 0;
    for (let x = cx - half - bw; x < cx + half; x += bw + gap) {
      const xx = x + off; if (xx < cx - half + 2 || xx + bw > cx + half - 2) continue;
      const a = random(`ba${n}`) * Math.PI * 2, rr = 900 + random(`br${n}`) * 400;
      out.push({ x: xx, y, sx: cx + Math.cos(a) * rr * (vert ? 0.75 : 1), sy: cy + Math.sin(a) * rr * (vert ? 1.2 : 0.7), r0: (random(`bq${n}`) - 0.5) * 540, d: random(`bd${n}`) * 20, shade: n % 5 }); n++;
    }
  }
  return out;
};
const BRICKS_H = makeBricks8(640, 300, 190, false), BRICKS_V = makeBricks8(360, 500, 218, true);

export const Scene8: React.FC<{ f: number }> = ({ f }) => {
  const { W, H } = dims(); const v = L.v; const BROWSER = browserBox();
  const BRICKS = v ? BRICKS_V : BRICKS_H;
  const cxL = v ? 360 : 640, cyL = v ? 500 : 300, LS = v ? 460 : 400;
  const s = S.s8.start;
  const chrome = prog(f, s, s + 14, eo);
  const out = prog(f, K("whatsapp") - 22, K("whatsapp") - 4, ease.in);
  const wa = prog(f, K("whatsapp") - 2, K("whatsapp") + 16, eo);
  const logoWipe = prog(f, K("toca") + 6, K("toca") + 38, eio);
  const logoPop = prog(f, K("toca") + 6, K("toca") + 50, eo);
  const line = (i: number) => prog(f, K("toca") + 34 + i * 10, K("toca") + 52 + i * 10, eo);
  const urlGlow = prog(f, K("site") - 4, K("site") + 8) * (1 - prog(f, K("site") + 24, K("site") + 36));
  const shine = prog(f, K("toca") + 60, K("toca") + 96, eio);
  const push = 1 + 0.04 * prog(f, K("toca") + 10, s + S.s8.dur);
  return (
    <AbsoluteFill style={{ background: C.navy, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 38%,#1A22B5 0,#0B0B45 68%)", opacity: prog(f, K("whatsapp") - 10, K("whatsapp") + 24) }} />
      {out < 1 && (
        <div style={{ position: "absolute", left: BROWSER.x, top: BROWSER.y, width: BROWSER.w, height: BROWSER.h, transform: `translateY(${out * (v ? 1300 : 760)}px) rotate(${out * 5}deg)`, boxShadow: "0 30px 80px rgba(0,0,0,.5)", borderRadius: 14, overflow: "hidden", background: "#fff" }}>
          <div style={{ height: 44, background: "#E9E7F2", display: "flex", alignItems: "center", padding: "0 16px", gap: 8, transform: `translateY(${(chrome - 1) * 44}px)` }}>
            {["#E03A3E", "#FAFA1B", "#38C172"].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />)}
            <div style={{ marginLeft: 18, flex: 1, height: 26, borderRadius: 13, background: "#fff", fontFamily: FONT, fontWeight: 600, fontSize: 14, color: "#4a4a7a", display: "flex", alignItems: "center", paddingLeft: 14, boxShadow: `0 0 0 ${3 * urlGlow}px ${C.yellow}` }}>toka-do-kankao.vercel.app</div>
          </div>
          <div style={{ position: "relative", width: BROWSER.w, height: BROWSER.h - 44 }}>
            <Sequence from={s}><OffthreadVideo src={staticFile(v ? "captura/site-mobile.mp4" : "captura/site-busca.mp4")} startFrom={v ? SITE_START_V : SITE_START} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} /></Sequence>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 45%" }}>
        {/* tijolos voam e formam o disco */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {BRICKS.map((b, i) => {
            const t0 = K("whatsapp") - 8 + b.d; const p = prog(f, t0, t0 + 28, eo); if (f < t0) return null;
            const x = b.sx + (b.x - b.sx) * p, y = b.sy + (b.y - b.sy) * p, r = b.r0 * (1 - p);
            return <rect key={i} x={x} y={y} width={36} height={16} fill={C.brick[b.shade]} transform={`rotate(${r} ${x + 18} ${y + 8})`} stroke="#F3EFE4" strokeOpacity={0.5} strokeWidth={1} opacity={1 - prog(f, K("toca") + 14, K("toca") + 40)} />;
          })}
        </svg>
        {/* logo oficial, sem alteração */}
        {logoWipe > 0 && (
          <div style={{ position: "absolute", left: cxL - LS / 2, top: cyL - LS / 2, width: LS, height: LS, clipPath: `inset(${(1 - logoWipe) * 100}% 0 0 0)`, transform: `scale(${0.96 + 0.04 * logoPop})` }}>
            <Img src={staticFile("img/logo.png")} style={{ width: LS, height: LS }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", pointerEvents: "none" }}>
              <div style={{ position: "absolute", top: -40, bottom: -40, width: 90, left: -120 + shine * 640, background: "linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent)", transform: "skewX(-18deg)", opacity: shine > 0 && shine < 1 ? 1 : 0 }} />
            </div>
          </div>
        )}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 780 : 526, textAlign: "center", fontFamily: FONT, color: C.paper }}>
        <div style={{ fontWeight: 800, fontSize: 34, opacity: line(0), transform: `translateY(${(1 - line(0)) * 24}px)` }}>Monsenhor Tabosa · CE</div>
      </div>
      {/* WhatsApp: número real da loja (fica no encerramento) */}
      {wa > 0 && (
        <div style={{ position: "absolute", left: W / 2 - (v ? 290 : 250), top: v ? 852 : 584, width: v ? 580 : 500, height: v ? 62 : 54, borderRadius: 31, background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 800, fontSize: v ? 30 : 26, color: "#0B0B45", transform: `translateY(${(1 - wa) * 70}px)`, opacity: wa }}>
          WhatsApp (88) 99934-4679
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 944 : 654, textAlign: "center", fontFamily: FONT, fontWeight: 500, fontSize: 22, color: C.paper, opacity: line(2) * 0.85 }}>toka-do-kankao.vercel.app</div>
    </AbsoluteFill>
  );
};
export const SITE_START = 214;
export const SITE_START_V = 230;
