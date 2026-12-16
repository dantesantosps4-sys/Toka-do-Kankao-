import React from "react";
import { AbsoluteFill, interpolate, random } from "remotion";
import { C, K, S, dash, ProductCard, eo, eio, prog, L as LAY, dims } from "./common";
import { FONT } from "../lib/theme";
import { U, UT, C30, OX, OY, PLOT, WALL_H, COURSE, OPEN, SEGS, RING, RING_LEN, ringPoint, INNER, makeBricks } from "./plan.js";

const s2 = S.s2.start, s3 = S.s3.start, s4 = S.s4.start, s4e = s4 + S.s4.dur;
const TILT0 = s3 + 4, TILT1 = s3 + 58;
export const BR = makeBricks(K("tijolo") - 24, K("tijolo") + 112);
const BR_END = K("tijolo") + 112 + 9;

// matriz do plano do chão: interpola vista de topo → isométrica
export const mat = (p: number, pan: [number, number]) => {
  const v = LAY.v, ut = v ? 46 : UT, u = v ? 30 : U, ox = v ? 360 : OX, oy = v ? 560 : OY, cy0 = v ? 620 : 360;
  const a0 = ut, b0 = 0, c0 = 0, d0 = ut, e0 = ox - 6 * ut + pan[0], f0 = cy0 - 4 * ut + pan[1];
  const a1 = C30 * u, b1 = 0.5 * u, c1 = -C30 * u, d1 = 0.5 * u, e1 = ox - 2 * C30 * u, f1 = oy - 5 * u;
  const L = (x: number, y: number) => x + (y - x) * p;
  return { a: L(a0, a1), b: L(b0, b1), c: L(c0, c1), d: L(d0, d1), e: L(e0, e1), f: L(f0, f1), zk: u * p };
};
export type M = ReturnType<typeof mat>;
export const P = (m: M, x: number, y: number, z = 0): [number, number] => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f - z * m.zk];
export const pts = (m: M, arr: [number, number, number][]) => arr.map(([x, y, z]) => P(m, x, y, z).map((v) => v.toFixed(1)).join(",")).join(" ");

const Stroke = ({ id, ...r }: any) => <path {...r} />;

export const World: React.FC<{ f: number }> = ({ f }) => {
  const { W, H } = dims(); const v = LAY.v;
  // câmera: viagem pelo terreno, mergulho no tilt, subida acompanhando as paredes
  const tilt = prog(f, TILT0, TILT1, eio);
  const pan: [number, number] = [interpolate(f, [s2, s3], [v ? 70 : 150, v ? -70 : -90], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: eio }) * (1 - tilt), 0];
  const m = mat(tilt, pan);
  const camS = f < s3 ? 1 + 0.12 * prog(f, s2, s3) : 1.12 - 0.17 * prog(f, s3, s4) + 0.08 * prog(f, s4, s4 + 160) - 0.06 * prog(f, s4 + 200, s4e);
  const camY = -28 * prog(f, s4, s4 + 150, eio);
  const fade = (a: number, b: number) => prog(f, a, b, eo);

  // terreno
  const ring = prog(f, s2 + 22, s2 + 92, eio); // fita
  const stakes = [[0, 0], [12, 0], [12, 8], [0, 8]] as [number, number][];
  const stakeAt = (i: number) => s2 + 30 + i * 18;
  const levelled = prog(f, K("preparar") - 4, K("preparar") + 40, eo);
  const dig = prog(f, TILT1, TILT1 + 52, eio), gravel = prog(f, TILT1 + 40, TILT1 + 80, eo);
  const reb = prog(f, K("ferragem") - 6, K("ferragem") + 44, eio);
  const pourStart = K("concreto") + 8, pour = prog(f, pourStart, pourStart + 66, eio), pourI = prog(f, pourStart + 66, pourStart + 86, eio);
  const cured = prog(f, pourStart + 90, pourStart + 125);

  const gt = (label: string, a: number, b: number, c: string) => <ClipText label={label} f={f} a={a} b={b} color={c} />;

  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <div style={{ position: "absolute", inset: 0, transformOrigin: v ? "360px 560px" : "640px 400px", transform: `translateY(${camY}px) scale(${camS})` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <pattern id="gravel" width="0.5" height="0.5" patternUnits="userSpaceOnUse"><rect width="0.5" height="0.5" fill="#3a2a20" /><circle cx="0.12" cy="0.14" r="0.07" fill="#9aa0a8" /><circle cx="0.36" cy="0.3" r="0.06" fill="#c3c6cc" /><circle cx="0.2" cy="0.42" r="0.05" fill="#7b8088" /></pattern>
            <pattern id="furrow" width="0.7" height="0.7" patternUnits="userSpaceOnUse"><rect width="0.7" height="0.7" fill={C.soil} /><rect width="0.7" height="0.22" fill="#6a4c32" /></pattern>
          </defs>
          {/* camadas do terreno (cortes laterais, aparecem com o tilt) */}
          {tilt > 0.02 && <PlotSides m={m} />}
          <g transform={`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`}>
            <rect x={PLOT.x0} y={PLOT.y0} width={PLOT.x1 - PLOT.x0} height={PLOT.y1 - PLOT.y0} fill="url(#furrow)" />
            {Array.from({ length: 90 }).map((_, i) => <circle key={i} cx={PLOT.x0 + random(`px${i}`) * 22} cy={PLOT.y0 + random(`py${i}`) * 16} r={0.05 + random(`pr${i}`) * 0.08} fill={random(`pc${i}`) > 0.5 ? "#9a7a58" : "#4a3626"} />)}
            {/* área nivelada */}
            <rect x={-1} y={-1} width={14} height={10} fill="#8B6A48" opacity={0.85 * levelled} />
            {Array.from({ length: 10 }).map((_, i) => <line key={i} x1={-1} x2={-1 + 14 * levelled} y1={-0.5 + i} y2={-0.5 + i} stroke="#6a4c32" strokeWidth={0.06} />)}
            {/* fita métrica amarela com marcações */}
            <g opacity={1}>
              <path d="M 0 0 H 12 V 8 H 0 Z" fill="none" stroke={C.yellow} strokeWidth={0.34} strokeLinejoin="miter" {...dash(ring)} />
              {Array.from({ length: 13 }).map((_, i) => ring > i / 40 && <text key={i} x={i} y={-0.55} fontSize={0.42} textAnchor="middle" fill={C.paper} fontFamily={FONT} fontWeight={800} opacity={fade(s2 + 40 + i * 2, s2 + 52 + i * 2)}>{i}</text>)}
              <text x={6} y={-1.25} fontSize={0.62} textAnchor="middle" fill={C.paper} fontFamily={FONT} fontWeight={800} opacity={fade(s2 + 80, s2 + 100)}>12,00 m</text>
              <text x={13.1} y={4} fontSize={0.62} textAnchor="middle" fill={C.paper} fontFamily={FONT} fontWeight={800} opacity={fade(s2 + 86, s2 + 106)} transform="rotate(-90 13.1 4)">8,00 m</text>
            </g>
            {/* valas */}
            <path d={`M ${RING.map((p) => p.join(" ")).join(" L ")}`} fill="none" stroke="#2A1B12" strokeWidth={1.25} strokeLinejoin="miter" {...dash(dig)} />
            <path d={`M ${INNER[0].join(" ")} L ${INNER[1].join(" ")}`} fill="none" stroke="#2A1B12" strokeWidth={1.25} {...dash(prog(f, TILT1 + 30, TILT1 + 55, eio))} />
            <path d={`M ${RING.map((p) => p.join(" ")).join(" L ")}`} fill="none" stroke="url(#gravel)" strokeWidth={1.05} {...dash(gravel)} />
            <path d={`M ${INNER[0].join(" ")} L ${INNER[1].join(" ")}`} fill="none" stroke="url(#gravel)" strokeWidth={1.05} {...dash(prog(f, TILT1 + 55, TILT1 + 80, eo))} />
            {/* ferragem */}
            {[-0.32, 0.32].map((o, k) => <path key={k} d={`M ${0.25 + o} ${0.25 + o} H ${11.75 - o} V ${7.75 - o} H ${0.25 + o} Z`} fill="none" stroke={C.steel} strokeWidth={0.1} {...dash(reb)} />)}
            {Array.from({ length: 24 }).map((_, i) => { const p = i / 24; const [x, y] = ringPoint(p); const side = i % 2; const horiz = Math.abs(y - 0.25) < 0.01 || Math.abs(y - 7.75) < 0.01; return reb > p + 0.02 && <line key={i} x1={horiz ? x : x - 0.4} x2={horiz ? x : x + 0.4} y1={horiz ? y - 0.4 : y} y2={horiz ? y + 0.4 : y} stroke={C.yellow} strokeWidth={0.07} opacity={0.9} />; })}
            {/* concreto */}
            <path d={`M ${RING.map((p) => p.join(" ")).join(" L ")}`} fill="none" stroke={cured > 0.5 ? "#B7BCC7" : "#8E94A3"} strokeWidth={1.1} {...dash(pour)} />
            <path d={`M ${INNER[0].join(" ")} L ${INNER[1].join(" ")}`} fill="none" stroke={cured > 0.5 ? "#B7BCC7" : "#8E94A3"} strokeWidth={1.1} {...dash(pourI)} />
            {/* tipografia deitada no chão */}
            {!v && <GroundText f={f} />}
          </g>
          {/* estacas e linha de pedreiro */}
          {stakes.map(([x, y], i) => f >= stakeAt(i) && <Stake key={i} m={m} x={x} y={y} f={f - stakeAt(i)} />)}
          {f > stakeAt(3) + 10 && <polyline points={pts(m, [...stakes, stakes[0]].map(([x, y]) => [x, y, 0.75] as [number, number, number]))} fill="none" stroke={C.paper} strokeWidth={1.4} opacity={prog(f, stakeAt(3) + 10, stakeAt(3) + 30) * (1 - prog(f, K("tijolo") - 30, K("tijolo") - 10))} />}
          {/* jorro de concreto */}
          {f > pourStart - 6 && f < pourStart + 100 && <Stream m={m} f={f} u={pour < 1 ? pour : 1} t0={pourStart} />}
          {/* paredes */}
          {f >= K("tijolo") - 30 && <Walls m={m} f={f} />}
        </svg>
        <div style={{ position: "absolute", left: 0, top: 0 }}>
          <ProductCard f={f} at={K("cimento3")} slug="cimento-poty" title="Cimento POTY" sub="Todas as obras · 50 kg" x={v ? 470 : 880} y={v ? 698 : 150} w={v ? 160 : 230} rot={5} />
          <ProductCard f={f} at={K("tijolo") + 40} slug="tijolo-furado" title="Tijolo furado" sub="Arimateia" x={v ? 60 : 96} y={v ? 698 : 330} w={v ? 160 : 220} rot={-5} accent={C.red} fromX={-400} />
        </div>
      </div>
      {v && <HeadWord f={f} />}
    </AbsoluteFill>
  );
};

// palavra gigante no alto do quadro (versão vertical): substitui o texto deitado no chão
const HeadWord: React.FC<{ f: number }> = ({ f }) => {
  const items = [
    { txt: "TERRENO", a: K("terreno") - 4, b: K("terreno") + 30, hide: S.s3.start + 10 },
    { txt: "FUNDAÇÃO", a: K("fundacao") - 2, b: K("fundacao") + 36, hide: S.s4.start - 8 },
    { txt: "PAREDES", a: K("paredes") - 2, b: K("paredes") + 30, hide: S.s4.start + 190 },
  ];
  return (
    <div style={{ position: "absolute", left: 0, top: 120, width: 720, textAlign: "center" }}>
      {items.map((it) => {
        const p = prog(f, it.a, it.b, eo); const o = (1 - prog(f, it.hide, it.hide + 16)) * (p > 0 ? 1 : 0);
        if (o <= 0) return null;
        return <div key={it.txt} style={{ position: "absolute", left: 0, width: 720, fontFamily: FONT, fontWeight: 900, fontSize: it.txt.length > 7 ? 112 : 128, lineHeight: 1, color: C.yellow, opacity: o, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`, letterSpacing: -2 }}>{it.txt}</div>;
      })}
    </div>
  );
};

const ClipText: React.FC<{ label: string; f: number; a: number; b: number; color: string }> = ({ label, f, a, b, color }) => null;

const GroundText: React.FC<{ f: number }> = ({ f }) => {
  const items = [
    { txt: "TERRENO", a: K("terreno") - 4, b: K("terreno") + 30, hide: S.s3.start + 10 },
    { txt: "FUNDAÇÃO", a: K("fundacao") - 2, b: K("fundacao") + 36, hide: S.s4.start - 8 },
    { txt: "PAREDES", a: K("paredes") - 2, b: K("paredes") + 30, hide: S.s4.start + 190 },
  ];
  return (
    <g>
      {items.map((it, i) => {
        const p = prog(f, it.a, it.b, eo); const o = (1 - prog(f, it.hide, it.hide + 16)) * (p > 0 ? 1 : 0);
        if (o <= 0) return null;
        const tp = { x: -4.4, y: 11.2, fontSize: 2.3, fontFamily: FONT, fontWeight: 900, letterSpacing: 0.1 } as const;
        return <g key={i} opacity={o}><clipPath id={`gt${i}`}><rect x={-4.8} y={8.4} width={23 * p} height={4.4} /></clipPath><text clipPath={`url(#gt${i})`} {...tp} fill={C.yellow} fillOpacity={0.42}>{it.txt}</text></g>;;
      })}
    </g>
  );
};

const Stake: React.FC<{ m: M; x: number; y: number; f: number }> = ({ m, x, y, f }) => {
  const p = Math.min(1, f / 8); const drop = (1 - p) * 1.4;
  const [bx, by] = P(m, x, y, 0), [tx, ty] = P(m, x, y, 0.95 + drop);
  return <g><line x1={bx} y1={by} x2={tx} y2={ty} stroke={C.wood} strokeWidth={4.5} strokeLinecap="round" /><circle cx={tx} cy={ty} r={4.2} fill={C.red} /><ellipse cx={bx} cy={by + 1} rx={7} ry={3} fill="rgba(0,0,0,.35)" /></g>;
};

const Stream: React.FC<{ m: M; f: number; u: number; t0: number }> = ({ m, f, u, t0 }) => {
  const [x, y] = u >= 1 ? ringPoint(0.999) : ringPoint(u); const [sx, sy] = P(m, x, y, 0);
  const sway = Math.sin(f / 3.2) * 3; const on = Math.min(1, (f - t0 + 6) / 8) * (1 - Math.min(1, Math.max(0, (f - (t0 + 70)) / 14)));
  if (on <= 0) return null;
  return (
    <g opacity={on}>
      <rect x={sx - 26 + sway * 0.2} y={sy - 330} width={52} height={22} rx={4} fill={C.steel} />
      <path d={`M ${sx - 16 + sway * 0.2} ${sy - 308} L ${sx - 7 + sway} ${sy - 4} L ${sx + 7 + sway} ${sy - 4} L ${sx + 16 + sway * 0.2} ${sy - 308} Z`} fill="#9097A6" />
      <path d={`M ${sx - 6 + sway * 0.3} ${sy - 306} L ${sx - 2 + sway} ${sy - 4} L ${sx + 1 + sway} ${sy - 4} L ${sx - 1 + sway * 0.3} ${sy - 306} Z`} fill="#d7dbe4" opacity={0.7} />
      <ellipse cx={sx + sway} cy={sy} rx={14 + Math.sin(f / 2) * 2} ry={6} fill="#B7BCC7" opacity={0.9} />
    </g>
  );
};

const PlotSides: React.FC<{ m: M }> = ({ m }) => {
  const bands = [["#4A3222", 0, 0.6], ["#A5673F", 0.6, 1.6], ["#D9B382", 1.6, 2.4], ["#6E7B8B", 2.4, 3.0]] as const;
  const { x0, x1, y0, y1 } = PLOT;
  return (
    <g>
      {bands.map(([c, za, zb], i) => <g key={i}>
        <polygon points={pts(m, [[x0, y1, -za], [x1, y1, -za], [x1, y1, -zb], [x0, y1, -zb]])} fill={c} />
        <polygon points={pts(m, [[x1, y1, -za], [x1, y0, -za], [x1, y0, -zb], [x1, y1, -zb]])} fill={c} style={{ filter: "brightness(.78)" }} />
      </g>)}
    </g>
  );
};

const FACE = (b: string) => b;
const Walls: React.FC<{ m: M; f: number }> = ({ m, f }) => {
  const nowZ = Math.min(WALL_H, Math.max(0, ((f - (K("tijolo") - 24)) / 112) * WALL_H));
  const done = f > BR_END;
  return (
    <g>
      {BR.paint.map((b: any) => {
        if (f < b.t) return null; const p = prog(f, b.t, b.t + 9, eo); const fall = (1 - p) * 2.6;
        const z = b.z + fall; const col = C.brick[b.shade];
        const [x0, y0, x1, y1, h] = [b.x, b.y, b.x + b.w, b.y + b.d, b.h];
        return (
          <g key={b.i} opacity={Math.min(1, p * 4)}>
            <polygon points={pts(m, [[x0, y1, z], [x1, y1, z], [x1, y1, z + h], [x0, y1, z + h]])} fill={col} stroke="#F3EFE4" strokeOpacity={0.4} strokeWidth={0.7} />
            <polygon points={pts(m, [[x1, y1, z], [x1, y0, z], [x1, y0, z + h], [x1, y1, z + h]])} fill={col} style={{ filter: "brightness(.74)" }} stroke="#F3EFE4" strokeOpacity={0.3} strokeWidth={0.7} />
            <polygon points={pts(m, [[x0, y0, z + h], [x1, y0, z + h], [x1, y1, z + h], [x0, y1, z + h]])} fill={col} style={{ filter: "brightness(1.22)" }} stroke="#F3EFE4" strokeOpacity={0.35} strokeWidth={0.7} />
          </g>
        );
      })}
      {OPEN.map((o, i) => <Opening key={o.id} m={m} f={f} o={o} nowZ={nowZ} at={o.id === "porta" ? K("portas") : K("janelas")} />)}
      {done && <path d="M 0 0" />}
    </g>
  );
};

const Opening: React.FC<{ m: M; f: number; o: (typeof OPEN)[number]; nowZ: number; at: number }> = ({ m, f, o, nowZ, at }) => {
  if (f < at - 6) return null;
  const k = prog(f, at - 6, at + 18, eo); const top = Math.min(o.z1, Math.max(o.z0, nowZ)) * 1; if (top <= o.z0 + 0.05) return null;
  const T = 0.55; // face externa
  const face = (a: number, b: number, z0: number, z1: number): [number, number, number][] => o.seg === "S" ? [[a, 8, z0], [b, 8, z0], [b, 8, z1], [a, 8, z1]] : [[12, a, z0], [12, b, z0], [12, b, z1], [12, a, z1]];
  const full = nowZ >= o.z1 - 0.05; const fr = 0.18;
  const gl = full ? prog(f, at + 10, at + 44) : 0;
  return (
    <g opacity={k}>
      {full && <polygon points={pts(m, face(o.a + fr, o.b - fr, o.z0 + (o.z0 ? fr : 0), o.z1 - fr))} fill={o.id === "porta" ? C.wood : C.glass} opacity={0.92} />}
      {full && o.id !== "porta" && <polygon points={pts(m, face(o.a + fr, o.a + fr + (o.b - o.a) * 0.3, o.z0 + fr, o.z1 - fr))} fill="#fff" opacity={0.35 * gl} />}
      <polyline points={pts(m, [[o.a, 8, o.z0], [o.a, 8, top], ...(full ? [[o.b, 8, top]] : []), ...(full ? [[o.b, 8, o.z0]] : [])].map((p) => (o.seg === "S" ? p : [12, p[0], p[2]]) as [number, number, number]))} fill="none" stroke={C.paper} strokeWidth={5} strokeLinejoin="miter" />
      {full && o.id !== "porta" && <polyline points={pts(m, [face(o.a, o.b, o.z0, o.z1)[0], face(o.a, o.b, o.z0, o.z1)[1]])} stroke={C.paper} strokeWidth={5} />}
    </g>
  );
};
