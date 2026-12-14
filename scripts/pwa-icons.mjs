// Gera os ícones do app instalável (PWA) a partir de public/img/logo.png.  Uso: node scripts/pwa-icons.mjs
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), IMG = path.join(ROOT, 'public/img'), OUT = path.join(IMG, 'pwa');
const src = path.join(IMG, 'logo.png'), BG = '#1818B4';
const logo = (n) => sharp(src).resize(n, n, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
// "any": logo com cantos transparentes
for (const n of [192, 512]) await sharp(src).resize(n, n).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(OUT, `icon-${n}.png`));
// "maskable": logo a 62% no centro sobre o azul da marca (zona segura de 80% do padrão)
for (const n of [192, 512]) {
  const inner = Math.round(n * 0.62);
  await sharp({ create: { width: n, height: n, channels: 4, background: BG } }).composite([{ input: await logo(inner), gravity: 'center' }]).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(OUT, `maskable-${n}.png`));
}
// iOS: sem transparência
await sharp({ create: { width: 180, height: 180, channels: 4, background: BG } }).composite([{ input: await logo(150), gravity: 'center' }]).flatten({ background: BG }).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(OUT, 'apple-touch-180.png'));
console.log('ícones PWA gerados em public/img/pwa');
