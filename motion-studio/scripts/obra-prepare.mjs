// Mede a tipografia no Chromium (máscara de pixels da palavra OBRA) e gera src/obra/cues.json:
// tijolos visíveis com horário de assentamento, vão do "O" e marcações de sincronia usadas por animação E áudio.
import fs from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const b64 = fs.readFileSync("public/fonts/montserrat.woff2").toString("base64");
const WORD = "OBRA", SIZE = 340, LS = 6, BASE = 490, BW = 60, BH = 26, G = 4;
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(`<style>@font-face{font-family:K;src:url(data:font/woff2;base64,${b64});font-weight:100 900}</style><canvas id=c width=1280 height=720></canvas>`);
const m = await page.evaluate(async ({ WORD, SIZE, LS, BASE, BW, BH, G }) => {
  await document.fonts.load(`900 ${SIZE}px K`);
  const c = document.getElementById("c"), x = c.getContext("2d", { willReadFrequently: true });
  x.font = `900 ${SIZE}px K`; x.letterSpacing = LS + "px";
  const w = x.measureText(WORD).width; const x0 = Math.round((1280 - w) / 2);
  x.fillStyle = "#000"; x.fillText(WORD, x0, BASE);
  const d = x.getImageData(0, 0, 1280, 720).data; const A = (px, py) => (px < 0 || py < 0 || px >= 1280 || py >= 720 ? 0 : d[(py * 1280 + px) * 4 + 3] > 127 ? 1 : 0);
  let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
  for (let py = 0; py < 720; py++) for (let px = 0; px < 1280; px++) if (A(px, py)) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
  // primeira letra (O): do minX até a primeira coluna vazia
  let ox1 = minX; while (true) { let any = 0; for (let py = minY; py <= maxY; py++) any += A(ox1, py); if (!any) break; ox1++; }
  const cx = Math.round((minX + ox1) / 2);
  let y = minY, runs = []; let inS = false, s0 = 0;
  for (let py = minY; py <= maxY + 1; py++) { const v = A(cx, py); if (v && !inS) { inS = true; s0 = py; } if (!v && inS) { inS = false; runs.push([s0, py - 1]); } }
  const cy = Math.round((runs[0][1] + runs[1][0]) / 2); const hy1 = runs[0][1] + 1, hy2 = runs[1][0] - 1;
  let hx1 = cx; while (!A(hx1 - 1, cy)) hx1--; let hx2 = cx; while (!A(hx2 + 1, cy)) hx2++;
  // tijolos
  const rows = Math.ceil((BASE - minY + 8) / (BH + G)); const bricks = [];
  for (let r = 0; r < rows; r++) {
    const by = BASE - (r + 1) * (BH + G) + 0; const off = r % 2 ? -(BW + G) / 2 : 0;
    for (let k = -1; k < Math.ceil((maxX - minX) / (BW + G)) + 2; k++) {
      const bx = minX - 8 + k * (BW + G) + off; let hit = 0, tot = 0;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { tot++; hit += A(Math.round(bx + (i + 0.5) * BW / 8), Math.round(by + (j + 0.5) * BH / 4)); }
      if (hit / tot >= 0.12) bricks.push({ x: bx, y: by, row: r });
    }
  }
  return { x0, minX, maxX, minY, maxY, hole: { cx, cy, rx: (hx2 - hx1) / 2, ry: (hy2 - hy1) / 2, hx1, hx2, hy1, hy2 }, rows, bricks };
}, { WORD, SIZE, LS, BASE, BW, BH, G });
await b.close();
const F = { s2: 120, lay0: 130, lay1: 250, disc: 254, s3: 270, dive0: 276, dive1: 376, s4: 390, s5: 570, line0: 570, line1: 600, logo: 606, name: 636, stamp: 684, end: 720, pencil0: 6, pencil1: 104 };
// ordem de assentamento: fiadas de baixo p/ cima, sentido alternado
const byRow = {}; m.bricks.forEach((k) => (byRow[k.row] ??= []).push(k));
const ordered = []; Object.keys(byRow).map(Number).sort((a, c) => a - c).forEach((r) => { const L = byRow[r].sort((a, c) => a.x - c.x); if (r % 2) L.reverse(); ordered.push(...L); });
const N = ordered.length; ordered.forEach((k, i) => { k.t = +(F.lay0 + (i * (F.lay1 - F.lay0)) / N).toFixed(2); k.shade = i % 4; });
const rowStart = {}; ordered.forEach((k) => { if (rowStart[k.row] == null) rowStart[k.row] = k.t; });
const rowsOut = Object.entries(rowStart).map(([r, t]) => ({ row: +r, t, y: BASE - (+r + 1) * (BH + G) + BH + G / 2 }));
const out = { word: WORD, size: SIZE, ls: LS, base: BASE, bw: BW, bh: BH, g: G, ...m, bricks: ordered, rowsOut, F };
fs.writeFileSync("src/obra/cues.json", JSON.stringify(out));
console.log({ x0: m.x0, bbox: [m.minX, m.minY, m.maxX, m.maxY], hole: m.hole, bricks: N, rows: m.rows });
