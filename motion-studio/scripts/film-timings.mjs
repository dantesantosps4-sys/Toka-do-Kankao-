// roteiro.json (+ alinhamento real opcional) -> src/film/timings.json
// Uso: node scripts/film-timings.mjs [narracao/alinhamento.json]
//   alinhamento.json (ElevenLabs "with timestamps"): { "cenas": { "s1": { "characters":[...], "character_start_times_seconds":[...] }, ... } }
import fs from "node:fs";
const R = JSON.parse(fs.readFileSync("narracao/roteiro.json", "utf8")); const FPS = R.fps; const rate = R.ritmo_estimado_caracteres_por_segundo;
const real = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : null;
const scenes = {}, kw = {}, lines = []; let start = 0;
for (const c of R.cenas) {
  scenes[c.id] = { start, dur: c.dur, titulo: c.titulo }; const f = c.fala; const txt = f.texto;
  const al = real?.cenas?.[c.id]; // tempos reais (s) por caractere, relativos ao início do áudio da cena
  const tChar = (i) => (al ? al.character_start_times_seconds[i] : f.t + i / rate);
  for (const [k, palavra] of Object.entries(f.chaves)) { const i = txt.indexOf(palavra); if (i < 0) throw new Error(`${c.id}: "${palavra}" não está na fala`); kw[k] = start + Math.round(tChar(i) * FPS); }
  lines.push({ cena: c.id, texto: txt, t0: start + Math.round(tChar(0) * FPS), t1: start + Math.round(tChar(txt.length - 1) * FPS) + 8 });
  start += c.dur;
}
fs.writeFileSync("src/film/timings.json", JSON.stringify({ fps: FPS, total: start, fonte: real ? "alinhamento real" : "estimado", scenes, kw, lines }, null, 1));
console.log(real ? "tempos REAIS" : "tempos estimados", "total", start, "frames"); console.log(kw);
