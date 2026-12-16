// Renderiza todas as composições (mp4) e extrai frames-chave para inspeção visual
import { execFileSync } from "node:child_process"; import fs from "node:fs";
const BROWSER = process.env.BROWSER ?? "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const only = process.argv[2];
const src = fs.readFileSync("src/Root.tsx", "utf8"); const ids = [...src.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]).filter((i) => !only || i.startsWith(only));
fs.mkdirSync("out/frames", { recursive: true });
for (const id of ids) {
  console.log("render", id);
  execFileSync("npx", ["remotion", "render", "src/index.ts", id, `out/${id}.mp4`, "--codec=h264", "--crf=20", `--browser-executable=${BROWSER}`, "--log=error", "--overwrite"], { stdio: "inherit" });
  const dur = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `out/${id}.mp4`]).toString());
  for (const k of [0.07, 0.2, 0.5, 0.85]) execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(dur * k), "-i", `out/${id}.mp4`, "-frames:v", "1", `out/frames/${id}_${Math.round(k * 100)}.png`]);
}
