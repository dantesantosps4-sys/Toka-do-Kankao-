// Geometria e agenda compartilhadas entre a animação (TSX) e o sound design (Node): uma única fonte de verdade.
export const U = 24; // px por unidade no modo isométrico
export const UT = 40; // px por unidade em vista de topo
export const C30 = Math.cos(Math.PI / 6);
export const OX = 640, OY = 396; // centro da casa (6,4) na tela, no iso
export const WALL_T = 0.5, COURSE = 0.4, WALL_H = 4.0, BRICK_L = 1.0;
export const PLOT = { x0: -5, x1: 17, y0: -4, y1: 12, depth: 3 };
export const SEGS = [
  { id: "N", axis: "x", a: 0, b: 12, o: 0 }, { id: "E", axis: "y", a: 0.5, b: 7.5, o: 11.5 },
  { id: "S", axis: "x", a: 0, b: 12, o: 7.5 }, { id: "W", axis: "y", a: 0.5, b: 7.5, o: 0 }, { id: "I", axis: "y", a: 0.5, b: 7.5, o: 5.75 },
];
// aberturas (face externa sul e leste)
export const OPEN = [
  { id: "porta", seg: "S", a: 4.5, b: 6.1, z0: 0, z1: 2.8 },
  { id: "janS", seg: "S", a: 8.0, b: 10.0, z0: 1.2, z1: 2.8 },
  { id: "janE", seg: "E", a: 2.5, b: 5.5, z0: 1.2, z1: 2.8 },
];
const inOpen = (seg, c0, c1, z0, z1) => OPEN.some((o) => o.seg === seg && c1 > o.a + 0.2 && c0 < o.b - 0.2 && z1 > o.z0 + 0.01 && z0 < o.z1 - 0.01);
export function makeBricks(t0, t1) {
  const out = []; const nC = Math.round(WALL_H / COURSE);
  for (let c = 0; c < nC; c++) for (const s of SEGS) {
    const off = c % 2 ? BRICK_L / 2 : 0; const z0 = c * COURSE, z1 = z0 + COURSE;
    for (let p = s.a - off; p < s.b - 0.01; p += BRICK_L) {
      const c0 = Math.max(p, s.a), c1 = Math.min(p + BRICK_L, s.b); if (c1 - c0 < 0.2) continue;
      if (inOpen(s.id, c0, c1, z0, z1)) continue;
      const br = s.axis === "x" ? { x: c0, y: s.o, w: c1 - c0, d: WALL_T } : { x: s.o, y: c0, w: WALL_T, d: c1 - c0 };
      out.push({ ...br, z: z0, h: COURSE, c, seg: s.id });
    }
  }
  // ordem de assentamento: fiada a fiada (cada fiada percorre as paredes), sentido alternado
  out.forEach((b, i) => { b.i = i; b.shade = (i * 7) % 5; });
  const N = out.length; out.forEach((b, i) => { b.t = +(t0 + (i * (t1 - t0)) / N).toFixed(2); });
  // ordem de pintura (fundo → frente) para o iso
  const paint = [...out].sort((a, b) => a.x + a.w / 2 + (a.y + a.d / 2) - (b.x + b.w / 2 + (b.y + b.d / 2)) || a.z - b.z);
  return { bricks: out, paint, courses: nC };
}
// anel de concretagem (linha central das valas) e parede interna
export const RING = [[0.25, 0.25], [11.75, 0.25], [11.75, 7.75], [0.25, 7.75], [0.25, 0.25]];
export const RING_LEN = 2 * (11.5 + 7.5);
export const ringPoint = (u) => { let d = u * RING_LEN; for (let i = 0; i < 4; i++) { const [x0, y0] = RING[i], [x1, y1] = RING[i + 1]; const L = Math.hypot(x1 - x0, y1 - y0); if (d <= L) return [x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L]; d -= L; } return RING[4]; };
export const INNER = [[6, 0.25], [6, 7.75]];
