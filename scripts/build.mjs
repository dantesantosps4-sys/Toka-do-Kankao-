// Gera os pacotes otimizados (JS/CSS minificados, com hash no nome e divisão de código) em public/dist.
// Sem este passo (desenvolvimento/testes) o servidor usa direto os arquivos de public/js e public/css.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PUB = path.join(ROOT, 'public'), OUT = path.join(PUB, 'dist');
fs.rmSync(OUT, { recursive: true, force: true });
const common = { bundle: true, minify: true, outdir: OUT, metafile: true, logLevel: 'warning', target: 'es2020', entryNames: '[name]-[hash]', chunkNames: 'chunk-[name]-[hash]', assetNames: 'a-[name]-[hash]' };
const js = await build({ ...common, format: 'esm', splitting: true, entryPoints: { app: path.join(PUB, 'js/app.js'), admin: path.join(PUB, 'js/admin.js'), lab: path.join(PUB, 'js/mascote-lab.js') } });
const css = await build({ ...common, entryPoints: { app: path.join(PUB, 'css/app.css'), admin: path.join(PUB, 'css/admin.css') }, loader: { '.woff2': 'file' }, external: ['/fonts/*', '/img/*'] });
const manifest = {};
for (const meta of [js.metafile, css.metafile]) for (const [file, info] of Object.entries(meta.outputs)) if (info.entryPoint) {
  const base = path.basename(info.entryPoint).replace(/\.(js|css)$/, ''), ext = path.extname(file);
  manifest[`${base}${ext}`] = '/dist/' + path.basename(file);
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('build ok', manifest);
