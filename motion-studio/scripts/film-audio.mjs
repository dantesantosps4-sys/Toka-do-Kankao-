// Sound design de "Uma obra ganhando vida": sintetizado, 100% a partir das MESMAS marcações da animação
// (src/film/timings.json + src/film/plan.js). Sem narração: só cama musical mínima, efeitos e silêncios.
// Saída: public/audio/film.wav (mono 44,1 kHz). Rode: node scripts/film-audio.mjs
import fs from "node:fs";
import { makeBricks } from "../src/film/plan.js";
const T = JSON.parse(fs.readFileSync("src/film/timings.json", "utf8"));
const S = T.scenes, K = T.kw, FPS = T.fps, DUR = T.total / FPS + 0.5, SR = 44100, N = Math.floor(SR * DUR);
const L = new Float32Array(N);
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const at = (fr) => Math.round((fr / FPS) * SR);
const put = (fr, buf, g = 1) => { const o = at(fr); for (let i = 0; i < buf.length && o + i < N; i++) if (o + i >= 0) L[o + i] += buf[i] * g; };
const mk = (sec, fn) => { const n = Math.max(1, Math.floor(sec * SR)), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = fn(i / SR, i, n); return b; };
const lp = (a) => { let y = 0; return (x) => (y += a * (x - y)); };
const hp = (a) => { const l = lp(a); return (x) => x - l(x); };
const env = (i, n, a = 0.1, r = 0.3) => Math.min(1, i / (n * a)) * Math.min(1, (n - i) / (n * r));
const noiseBand = (sec, a1, a2, shape) => { const f1 = lp(a1), f2 = lp(a2); return mk(sec, (t, i, n) => (f1(rnd()) - f2(rnd())) * shape(i / n, t)); };
const swish = (fr0, fr1, g = 0.5, lo = 0.2, hi = 0.02) => put(fr0, noiseBand((fr1 - fr0) / FPS, lo, hi, (p) => Math.sin(Math.PI * p) ** 1.5 * (0.35 + 0.65 * p)), g);
const riser = (fr0, fr1, g = 0.4, f0 = 120, f1 = 1100) => { const n = Math.floor(((fr1 - fr0) / FPS) * SR), b = new Float32Array(n), f = lp(0.25); let ph = 0; for (let i = 0; i < n; i++) { const p = i / n; ph += (2 * Math.PI * (f0 + (f1 - f0) * p * p)) / SR; b[i] = (Math.sin(ph) * 0.5 + f(rnd()) * 0.7) * p * p; } put(fr0, b, g); };
const boom = (fr, g = 0.9, len = 1.2) => put(fr, mk(len, (t) => (Math.sin(2 * Math.PI * (38 + 90 * Math.exp(-t * 18)) * t) + rnd() * Math.exp(-t * 16) * 0.45) * Math.exp(-t * 3.2)), g);
const knock = (fr, f0 = 180, g = 0.6) => put(fr, mk(0.14, (t) => (Math.sin(2 * Math.PI * f0 * t) + 0.5 * rnd() * Math.exp(-t * 200)) * Math.exp(-t * 38)), g);
const tick = (fr, f0 = 2400, g = 0.3) => put(fr, mk(0.03, (t) => (Math.sin(2 * Math.PI * f0 * t) + rnd() * 0.6) * Math.exp(-t * 160)), g);
const clack = (fr, f0 = 900, g = 0.35) => put(fr, mk(0.09, (t) => Math.sin(2 * Math.PI * f0 * t) * Math.exp(-t * 70) * 0.5 + Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 45) * 0.7 + rnd() * Math.exp(-t * 400) * 0.6), g);
const ting = (fr, f0 = 2000, g = 0.3) => put(fr, mk(0.5, (t) => (Math.sin(2 * Math.PI * f0 * t) + 0.4 * Math.sin(2 * Math.PI * f0 * 2.76 * t)) * Math.exp(-t * 9) * Math.min(1, t * 400)), g);
const chime = (fr, notes, g = 0.25, len = 1.8) => notes.forEach((nf, k) => put(fr + k * 2, mk(len, (t) => (Math.sin(2 * Math.PI * nf * t) + 0.35 * Math.sin(2 * Math.PI * nf * 2 * t) + 0.2 * Math.sin(2 * Math.PI * nf * 3 * t)) * Math.exp(-t * 2.4) * Math.min(1, t * 250)), g));
const s2 = S.s2.start, s3 = S.s3.start, s4 = S.s4.start, s5 = S.s5.start, s6 = S.s6.start, s7 = S.s7.start, s8 = S.s8.start;

// ── S1 · papel e lápis ──
for (let fr = K.risco + 2; fr < K.risco + 70; fr += 4 + ((fr * 7) % 3)) { const d = 0.09 + Math.abs(Math.sin(fr)) * 0.06; const a = lp(0.5), b = lp(0.05); put(fr, mk(d, (t, i, n) => (a(rnd()) - b(rnd())) * Math.sin((Math.PI * i) / n)), 0.5); }
for (let fr = 14; fr < 80; fr += 9) { const a = lp(0.6), b = lp(0.1); put(fr, mk(0.07, (t, i, n) => (a(rnd()) - b(rnd())) * Math.sin((Math.PI * i) / n)), 0.18); }
[14, 26, 38].forEach((fr) => swish(fr, fr + 12, 0.28));
swish(K.ideia - 8, K.ideia + 14, 0.34);
tick(28, 900, 0.4); knock(30, 120, 0.4);
for (let fr = K.medidas - 4; fr < K.medidas + 36; fr += 5) tick(fr, 3000, 0.22);
ting(K.planta + 8, 1760, 0.18);
riser(176, 208, 0.55, 60, 300); boom(s2, 0.9);
// ── S2 · fita, estacas, nivelar ──
for (let fr = s2 + 22, k = 0; fr < s2 + 92; fr += 3, k++) tick(fr, 1800 + k * 25, 0.24);
for (let i = 0; i < 4; i++) { const fr = s2 + 30 + i * 18; knock(fr, 150, 0.8); knock(fr + 4, 160, 0.6); knock(fr + 8, 170, 0.5); }
swish(K.preparar - 4, K.preparar + 40, 0.4, 0.12, 0.01);
for (let fr = K.preparar; fr < K.preparar + 38; fr += 3) { const a = lp(0.2); put(fr, mk(0.08, (t, i, n) => a(rnd()) * Math.sin((Math.PI * i) / n)), 0.3); }
// ── tilt e escavação ──
riser(s3 + 2, s3 + 58, 0.45, 70, 500);
for (let fr = s3 + 58; fr < s3 + 110; fr += 3) { const a = lp(0.12); put(fr, mk(0.11, (t, i, n) => a(rnd()) * Math.sin((Math.PI * i) / n) ** 1.2), 0.5); }
for (let fr = s3 + 98; fr < s3 + 138; fr += 2) { put(fr, mk(0.04, (t) => (rnd() * 0.8 + Math.sin(2 * Math.PI * (2200 + (rnd() * 900)) * t) * 0.3) * Math.exp(-t * 90)), 0.34); }
for (let k = 0; k < 14; k++) ting(K.ferragem - 4 + k * 3.2, 2400 + (k % 4) * 380, 0.12);
// concretagem: jorro contínuo com borbulhas
{ const a0 = K.concreto + 8, n = Math.floor((86 / FPS) * SR), f1 = lp(0.08), f2 = lp(0.01), b = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i / n; b[i] = (f1(rnd()) - f2(rnd())) * 2.2 * Math.min(1, i / 4000) * Math.min(1, (n - i) / 5000) * (0.8 + 0.2 * Math.sin(i / 900)); } put(a0, b, 0.6); }
knock(K.concreto + 4, 90, 0.7); ting(K.cimento3, 1568, 0.14);
// ── S4 · tijolos (mesma agenda da animação) ──
const BR = makeBricks(K.tijolo - 24, K.tijolo + 112);
let lastC = -1;
for (const b of BR.bricks) { clack(b.t + 9, 820 + ((b.i * 53) % 480), 0.2); if (b.c !== lastC && b.seg === "N") { lastC = b.c; const f1 = lp(0.25); put(b.t - 4, mk(0.2, (t, i, n) => f1(rnd()) * Math.sin((Math.PI * i) / n)), 0.3); } }
knock(K.portas, 200, 0.7); ting(K.janelas + 10, 2600, 0.2); ting(K.janelas + 16, 3100, 0.14);
// ── cartões de produto (papel) ──
const slap = (fr, g = 0.35) => { put(fr, mk(0.12, (t) => (rnd() * Math.exp(-t * 60) + Math.sin(2 * Math.PI * 130 * t) * Math.exp(-t * 40)) * 0.8), g); swish(fr - 6, fr + 4, 0.2, 0.3, 0.05); };
[K.cimento3, K.tijolo + 40, K.cimento5, K.argamassa, K.tinta, K.piso, K.piso + 22].forEach((fr) => slap(fr));
// ── tijolo gigante (S4→S5) ──
riser(s5 - 16, s5, 0.35, 90, 400); boom(s5, 1.0, 1.5); swish(s5 - 14, s5 + 14, 0.5, 0.15, 0.01);
// palavras cinéticas
[K.cimento5 - 4, K.argamassa - 4, K.tinta - 4, K.piso - 4, K.piso + 34].forEach((fr) => { swish(fr, fr + 12, 0.28, 0.4, 0.05); });
// inundação de tinta
{ const a0 = s6 - 32, n = Math.floor((38 / FPS) * SR), f1 = lp(0.1), f2 = lp(0.02), b = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i / n; b[i] = (f1(rnd()) - f2(rnd())) * 2 * Math.sin(Math.PI * p) ** 0.8 + Math.sin(2 * Math.PI * (200 + 500 * p) * (i / SR)) * 0.05 * p; } put(a0, b, 0.6); }
boom(s6 + 4, 0.5, 0.8);
// ── S6 · parede ──
swish(s6 + 4, s6 + 22, 0.3);
riser(K.dentro - 8, K.dentro + 20, 0.25, 100, 350); knock(K.dentro + 8, 100, 0.5);
for (let fr = K.agua - 4, k = 0; fr < K.agua + 32; fr += 4, k++) knock(fr, 300 + (k % 3) * 40, 0.22);
for (let fr = K.agua + 32; fr < K.agua + 70; fr += 2) { const a = lp(0.5), b = lp(0.05); put(fr, mk(0.05, (t, i, n) => (a(rnd()) - b(rnd())) * Math.sin((Math.PI * i) / n)), 0.22); }
for (let fr = K.luz - 4; fr < K.luz + 34; fr += 3) put(fr, mk(0.04, (t) => (rnd() * Math.exp(-t * 120) + Math.sin(2 * Math.PI * 3200 * t) * 0.3) * 0.7), 0.16);
ting(K.agua + 26, 1500, 0.2); ting(K.luz + 28, 2200, 0.2);
swish(K.acabamento - 2, K.acabamento + 30, 0.5, 0.15, 0.01);
for (let n = 0; n < 3; n++) swish(K.acabamento + 36 + n * 14, K.acabamento + 48 + n * 14, 0.38, 0.18, 0.04);
for (let i = 0; i < 10; i++) { const fr = K.acabamento + 90 + i * 4; put(fr + 6, mk(0.08, (t) => (Math.sin(2 * Math.PI * (1400 + (i % 3) * 200) * t) * 0.5 + rnd() * 0.5) * Math.exp(-t * 80)), 0.34); knock(fr + 8, 250, 0.2); }
swish(s6 + 200, s6 + 236, 0.3);
// fita métrica (transição)
for (let fr = s7 - 18; fr < s7 + 18; fr += 2) tick(fr, 3200 + ((fr * 31) % 700), 0.3); swish(s7 - 18, s7 + 18, 0.45, 0.4, 0.03); knock(s7 + 18, 220, 0.5);
// ── S7 · casa pronta ──
knock(s7 - 14, 130, 0.7); boom(s7 + 12, 0.35, 0.6);
const sw = (fr) => { tick(fr, 1200, 0.5); put(fr, mk(0.06, (t) => Math.sin(2 * Math.PI * 90 * t) * Math.exp(-t * 60)), 0.4); };
sw(K.vida - 4); sw(K.vida + 6); chime(K.vida + 8, [523.25, 659.25, 783.99], 0.2, 2.2);
const pp = s8 - 38; riser(pp, s8, 0.5, 200, 1400); swish(pp, s8 + 4, 0.4);
// ── S8 · site, tijolos formam o disco, logo ──
swish(s8, s8 + 14, 0.35); tick(K.site + 2, 2600, 0.3);
swish(K.whatsapp - 22, K.whatsapp - 4, 0.45, 0.3, 0.03);
ting(K.whatsapp + 2, 1976, 0.25); ting(K.whatsapp + 7, 2637, 0.22);
{ let sd = 3; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296); for (let n = 0; n < 190; n++) { const t0 = K.whatsapp - 8 + r() * 20 + 28; clack(t0 + 0.5, 800 + r() * 500, 0.09 + 0.07 * (n / 190)); } }
riser(K.toca - 14, K.toca + 6, 0.5, 120, 900);
boom(K.toca + 6, 1.0, 1.6); chime(K.toca + 6, [392, 493.88, 587.33, 783.99], 0.3, 2.6);
ting(K.toca + 66, 3136, 0.18); ting(K.toca + 70, 3951, 0.14);
// cama musical mínima (bem baixa; a locução entrará por cima): pad Am → F → C → G em ~14 s cada
{ const prog = [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [130.81, 196, 261.63, 329.63], [98, 146.83, 196, 246.94]]; const seg = 14 * SR; const a = S.s1.start, bgnd = new Float32Array(N); let ph = 0;
  for (let i = at(40); i < N - at(20); i++) { const t = i / SR, ci = Math.floor((i - at(40)) / seg) % 4, nx = (ci + 1) % 4, x = ((i - at(40)) % seg) / seg, m = Math.min(1, x * 6) , w = x > 0.9 ? (x - 0.9) * 10 : 0; let v = 0; for (let k = 0; k < 4; k++) v += Math.sin(2 * Math.PI * prog[ci][k] * t + Math.sin(t * 0.3 + k)) * (1 - w) + Math.sin(2 * Math.PI * prog[nx][k] * t) * w; bgnd[i] = (v / 4) * Math.min(1, (i - at(40)) / (SR * 3)) * Math.min(1, (N - at(20) - i) / (SR * 3)); }
  // abaixa a cama nos grandes impactos e nos silêncios planejados (último segundo)
  const duck = (fr0, fr1) => { const a0 = at(fr0), a1 = at(fr1); for (let i = a0; i < a1 && i < N; i++) bgnd[i] *= 0.15 + 0.85 * Math.abs((i - (a0 + a1) / 2) / ((a1 - a0) / 2)) ** 2; };
  [s2, s5, s7, K.toca + 6].forEach((fr) => duck(fr - 12, fr + 24));
  for (let i = 0; i < N; i++) L[i] += bgnd[i] * 0.07; }
// fade final com silêncio
{ const end = DUR - 0.3; for (let i = 0; i < N; i++) { const t = i / SR; if (t > end - 0.7) L[i] *= Math.max(0, (end - t) / 0.7); } }
let pk = 0; for (const v of L) pk = Math.max(pk, Math.abs(v)); const g = 0.8 / pk;
const out = Buffer.alloc(44 + N * 2); out.write("RIFF", 0); out.writeUInt32LE(36 + N * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) out.writeInt16LE(Math.round(Math.tanh(L[i] * g * 1.1) * 32767 * 0.95), 44 + i * 2);
fs.mkdirSync("public/audio", { recursive: true }); fs.writeFileSync("public/audio/film.wav", out); console.log("film.wav", DUR.toFixed(1) + "s", "bricks", BR.bricks.length);
