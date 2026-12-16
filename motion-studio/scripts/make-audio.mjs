// Sintetiza trilha (120 BPM, 8 s) e SFX em WAV 16-bit/44.1k. Sem downloads, determinístico.
import fs from "node:fs";
const SR = 44100, BPM = 120, SEC = 8, N = SR * SEC, beat = 60 / BPM;
const mix = new Float32Array(N);
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const add = (t, buf, g = 1) => { const o = Math.floor(t * SR); for (let i = 0; i < buf.length && o + i < N; i++) mix[o + i] += buf[i] * g; };
const kick = () => { const L = SR * 0.28, b = new Float32Array(L); let ph = 0; for (let i = 0; i < L; i++) { const t = i / SR, f = 45 + 110 * Math.exp(-t * 28); ph += (2 * Math.PI * f) / SR; b[i] = Math.sin(ph) * Math.exp(-t * 9); } return b; };
const snare = () => { const L = SR * 0.2, b = new Float32Array(L); for (let i = 0; i < L; i++) { const t = i / SR; b[i] = (rnd() * 0.7 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-t * 20); } return b; };
const hat = () => { const L = SR * 0.05, b = new Float32Array(L); let p = 0; for (let i = 0; i < L; i++) { const t = i / SR, n = rnd(); b[i] = (n - p) * Math.exp(-t * 90); p = n; } return b; };
const bass = (f) => { const L = SR * beat * 0.9, b = new Float32Array(L); for (let i = 0; i < L; i++) { const t = i / SR; b[i] = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * Math.min(1, t * 80) * Math.exp(-t * 3.2); } return b; };
const pad = (f) => { const L = SR * beat * 4, b = new Float32Array(L); for (let i = 0; i < L; i++) { const t = i / SR; let s = 0; for (const d of [0.997, 1, 1.004]) s += Math.sin(2 * Math.PI * f * d * t) + 0.4 * Math.sin(2 * Math.PI * f * 2 * d * t); b[i] = (s / 6) * Math.min(1, t * 3) * Math.min(1, (L / SR - t) * 3); } return b; };
const K = kick(), S = snare(), H = hat();
const roots = [55, 55, 65.41, 49]; // A1 A1 C2 G1
for (let bar = 0; bar < 4; bar++) {
  const t0 = bar * 4 * beat;
  add(t0, pad(roots[bar] * 4), 0.16);
  for (let k = 0; k < 4; k++) {
    const t = t0 + k * beat;
    add(t, K, 0.9); if (k % 2 === 1) add(t, S, 0.45);
    add(t + beat / 2, H, 0.28); add(t + beat / 4, H, 0.1); add(t + (3 * beat) / 4, H, 0.12);
    add(t + beat / 2, bass(roots[bar]), 0.5);
  }
}
let pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v)); 
const wav = (name, data, sr = SR, gain = 0.85) => {
  let m = 0; for (const v of data) m = Math.max(m, Math.abs(v)); const g = m ? gain / m : 1;
  const buf = Buffer.alloc(44 + data.length * 2); buf.write("RIFF", 0); buf.writeUInt32LE(36 + data.length * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i] * g)) * 32767), 44 + i * 2);
  fs.writeFileSync(name, buf);
};
wav("public/audio/track.wav", mix);
const whoosh = new Float32Array(SR * 0.5); { let lp = 0; for (let i = 0; i < whoosh.length; i++) { const t = i / whoosh.length, a = 0.05 + 0.6 * t; lp += a * (rnd() - lp); whoosh[i] = lp * Math.sin(Math.PI * t) ** 1.5; } }
const pop = new Float32Array(SR * 0.18); { let ph = 0; for (let i = 0; i < pop.length; i++) { const t = i / SR; ph += (2 * Math.PI * (180 + 600 * Math.exp(-t * 45))) / SR; pop[i] = Math.sin(ph) * Math.exp(-t * 22); } }
const hit = new Float32Array(SR * 0.7); { let ph = 0; for (let i = 0; i < hit.length; i++) { const t = i / SR; ph += (2 * Math.PI * (38 + 90 * Math.exp(-t * 14))) / SR; hit[i] = (Math.sin(ph) * 0.9 + rnd() * 0.25 * Math.exp(-t * 30)) * Math.exp(-t * 5); } }
wav("public/audio/whoosh.wav", whoosh); wav("public/audio/pop.wav", pop); wav("public/audio/hit.wav", hit);
console.log("audio ok");
