// Sound design de "Do risco à obra": tudo sintetizado, posicionado pelas MESMAS marcações (cues.json) da animação.
import fs from "node:fs";
const cues = JSON.parse(fs.readFileSync("src/obra/cues.json", "utf8")); const F = cues.F;
const SR = 44100, FPS = 30, DUR = 24, N = SR * DUR; const L = new Float32Array(N);
let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const at = (fr) => Math.round((fr / FPS) * SR);
const put = (fr, buf, g = 1, off = 0) => { const o = at(fr) + off; for (let i = 0; i < buf.length && o + i < N; i++) if (o + i >= 0) L[o + i] += buf[i] * g; };
const mk = (sec, fn) => { const n = Math.floor(sec * SR), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = fn(i / SR, i, n); return b; };
const lp = (a) => { let y = 0; return (x) => (y += a * (x - y)); };
// lápis: ruído filtrado em rajadas curtas, ritmo de traço
for (let fr = F.pencil0; fr < F.pencil1; fr += 4 + ((fr * 7) % 3)) { const dur = 0.1 + Math.abs(Math.sin(fr)) * 0.07; const f1 = lp(0.5), f2 = lp(0.05); put(fr, mk(dur, (t, i, n) => { const x = rnd(); return (f1(x) - f2(x)) * Math.sin((Math.PI * i) / n) ** 1.2; }), 0.55); }
// tijolos: clique seco + corpo grave, pitch variável, no instante do pouso (t + 9 frames)
for (const k of cues.bricks) { const f0 = 880 + ((k.x * 13) % 500); put(k.t + 9, mk(0.09, (t) => Math.sin(2 * Math.PI * f0 * t) * Math.exp(-t * 70) * 0.5 + Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 45) * 0.7 + rnd() * Math.exp(-t * 400) * 0.6), 0.34); }
// colher espalhando argamassa no início de cada fiada
for (const r of cues.rowsOut) { const f1 = lp(0.25); put(r.t - 5, mk(0.22, (t, i, n) => f1(rnd()) * Math.sin((Math.PI * i) / n) * (0.4 + 0.6 * (i / n))), 0.45); }
// drone que cresce do assentamento até o mergulho
const d = mk(11, (t) => (Math.sin(2 * Math.PI * 55 * t) + 0.5 * Math.sin(2 * Math.PI * 82.5 * t) + 0.25 * Math.sin(2 * Math.PI * 110.4 * t)) * Math.min(1, t / 3) ** 2); put(F.s2 + 6, d, 0.16);
// "pop" do disco amarelo no vão do O
put(F.disc, mk(0.2, (t) => Math.sin(2 * Math.PI * (200 + 700 * Math.exp(-t * 40)) * t) * Math.exp(-t * 18)), 0.6);
// riser do mergulho
{ const n = Math.floor(((F.s4 - 4 - (F.dive0 - 4)) / FPS) * SR), b = new Float32Array(n), f1 = lp(0.2); let ph = 0; for (let i = 0; i < n; i++) { const p = i / n; ph += (2 * Math.PI * (180 + 1500 * p * p)) / SR; b[i] = (Math.sin(ph) * 0.6 + f1(rnd()) * 0.9) * p * p; } put(F.dive0 - 4, b, 0.5); }
// IMPACTO exatamente em s4
put(F.s4, mk(1.4, (t) => (Math.sin(2 * Math.PI * (40 + 110 * Math.exp(-t * 16)) * t) * 1.0 + rnd() * Math.exp(-t * 14) * 0.5) * Math.exp(-t * 2.6)), 0.95);
// música da cena 4 (120 BPM): kick, estalo, chimbal, baixo, pluck pentatônico — entra no impacto e some na varredura
const beat = FPS / 2; const pent = [220, 261.63, 293.66, 329.63, 392, 440, 523.25]; const bass = [55, 55, 65.41, 49];
for (let fr = F.s4 + 15, k = 1; fr < F.s5 - 6; fr += beat, k++) {
  put(fr, mk(0.28, (t, i) => Math.sin(2 * Math.PI * (48 + 100 * Math.exp(-t * 30)) * t) * Math.exp(-t * 9)), 0.75);
  if (k % 2 === 0) { const f1 = lp(0.4); put(fr, mk(0.16, (t) => (f1(rnd()) + Math.sin(2 * Math.PI * 190 * t) * 0.5) * Math.exp(-t * 22)), 0.4); }
  const f2 = lp(0.9); put(fr + beat / 2, mk(0.05, (t) => (rnd() - f2(rnd())) * Math.exp(-t * 90)), 0.22);
  const bf = bass[Math.floor(k / 4) % 4]; put(fr + beat / 2, mk(0.4, (t) => (Math.sin(2 * Math.PI * bf * t) + 0.3 * Math.sin(4 * Math.PI * bf * t)) * Math.min(1, t * 90) * Math.exp(-t * 3.5)), 0.4);
  if (k > 3) { const nf = pent[(k * 3 + (k >> 2)) % pent.length]; put(fr + beat / 4, mk(0.5, (t) => (Math.sin(2 * Math.PI * nf * t) + 0.35 * Math.sin(2 * Math.PI * nf * 2 * t)) * Math.exp(-t * 6) * Math.min(1, t * 200)), 0.2); }
}
// varredura da linha (cena 5), sino ao fechar o logo, carimbo
{ const n = Math.floor(((F.line1 - F.line0 + 10) / FPS) * SR), f1 = lp(0.3), b = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i / n; b[i] = f1(rnd()) * Math.sin(Math.PI * p) * (0.4 + p); } put(F.line0 - 2, b, 0.7); }
put(F.name, mk(1.6, (t) => (Math.sin(2 * Math.PI * 659.25 * t) + 0.4 * Math.sin(2 * Math.PI * 1318.5 * t) + 0.3 * Math.sin(2 * Math.PI * 987.77 * t)) * Math.exp(-t * 3) * Math.min(1, t * 300)), 0.28);
put(F.stamp, mk(0.9, (t) => (Math.sin(2 * Math.PI * (60 + 90 * Math.exp(-t * 30)) * t) + rnd() * Math.exp(-t * 60) * 0.8) * Math.exp(-t * 6)), 0.95);
// fade-out final (silêncio nos últimos ~0,6 s)
for (let i = 0; i < N; i++) { const t = i / SR; if (t > DUR - 1.0) L[i] *= Math.max(0, (DUR - 0.4 - t) / 0.6); }
let pk = 0; for (const v of L) pk = Math.max(pk, Math.abs(v)); const g = 0.85 / pk;
const buf = Buffer.alloc(44 + N * 2); buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 2);
fs.writeFileSync("public/audio/obra.wav", buf); console.log("obra.wav ok, bricks", cues.bricks.length);
