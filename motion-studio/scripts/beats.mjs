// Detecção de batidas: energia por janela + fluxo espectral simples (diferença positiva) → picos
import fs from "node:fs";
const b = fs.readFileSync("public/audio/track.wav"); const SR = b.readUInt32LE(24); const n = (b.length - 44) / 2;
const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + i * 2) / 32768;
const W = 1024, H = 512, env = [];
for (let i = 0; i + W < n; i += H) { let s = 0; for (let j = 0; j < W; j++) { const v = x[i + j]; s += v * v; } env.push(Math.sqrt(s / W)); }
const flux = env.map((v, i) => Math.max(0, v - (env[i - 1] ?? 0)));
const mean = flux.reduce((a, c) => a + c, 0) / flux.length, sd = Math.sqrt(flux.reduce((a, c) => a + (c - mean) ** 2, 0) / flux.length);
const thr = mean + 1.2 * sd, hop = H / SR, peaks = [];
for (let i = 1; i < flux.length - 1; i++) if (flux[i] > thr && flux[i] >= flux[i - 1] && flux[i] > flux[i + 1] && (!peaks.length || i * hop - peaks.at(-1) > 0.28)) peaks.push(+(i * hop).toFixed(3));
const iv = peaks.slice(1).map((p, i) => p - peaks[i]).sort((a, c) => a - c); const med = iv[Math.floor(iv.length / 2)];
const out = { onsets: peaks, bpmEstimate: Math.round(60 / med) };
fs.writeFileSync("src/beats.json", JSON.stringify(out)); console.log(out);
