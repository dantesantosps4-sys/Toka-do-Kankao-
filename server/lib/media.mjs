// Biblioteca de mídia: processamento, armazenamento centralizado (sem duplicatas) e mapa de uso.
import crypto from 'node:crypto';
import sharp from 'sharp';

export const ALLOWED = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);
export const MAX_BYTES = 8 * 1024 * 1024;
// pasta -> modo de processamento: square (fundo branco, quadrado), wide (banner), logo (mantém transparência)
export const MODE_BY_FOLDER = { banners: 'wide', 'identidade-visual': 'logo', marcas: 'logo', categorias: 'square' };
const PRODUCT_FOLDERS = new Set(['produtos', 'tintas-e-cores', 'pisos-e-revestimentos', 'ferramentas']);
export const modeOf = (folder) => MODE_BY_FOLDER[folder] || 'square';
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'arquivo';

export async function processImage(buf, mode) {
  const img = sharp(buf, { failOn: 'error', limitInputPixels: 80e6 }).rotate();
  const meta = await img.metadata();
  if (!meta.format || !ALLOWED.has(meta.format)) throw new Error('Formato não suportado. Use JPG, PNG, WebP, GIF ou AVIF.');
  if (!meta.width || !meta.height) throw new Error('Não foi possível ler as dimensões da imagem.');
  let big, small;
  if (mode === 'wide') {
    big = await img.clone().flatten({ background: '#ffffff' }).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    small = await img.clone().flatten({ background: '#ffffff' }).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
  } else if (mode === 'logo') {
    big = await img.clone().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
    small = await img.clone().resize({ width: 240, height: 240, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 95 }).toBuffer();
  } else {
    const fit = (n) => img.clone().flatten({ background: '#ffffff' }).resize(n, n, { fit: 'contain', background: '#ffffff' }).webp({ quality: 82 }).toBuffer();
    [big, small] = await Promise.all([fit(900), fit(360)]);
  }
  return { big, small, w: meta.width, h: meta.height };
}

export function minSizeFor(folder) { return PRODUCT_FOLDERS.has(folder) ? 300 : 48; }

// Grava na biblioteca. Mesmo arquivo (mesmo conteúdo) nunca é guardado duas vezes: devolve o existente.
export async function addToLibrary(db, { buf, origName = '', folder = 'outros', name = '' }) {
  if (!buf?.length) throw new Error('Arquivo vazio.');
  if (buf.length > MAX_BYTES) throw new Error('Arquivo muito grande (máx. 8 MB).');
  const f = await db.get('SELECT slug FROM media_folders WHERE slug=$1', [folder]);
  if (!f) throw new Error('Pasta inexistente.');
  const hash = crypto.createHash('sha1').update(buf).digest('hex');
  const dup = await db.get('SELECT * FROM media_files WHERE hash=$1 AND folder=$2', [hash, folder]);
  if (dup) return { item: dup, duplicate: true };
  const mode = modeOf(folder);
  const px = await processImage(buf, mode);
  const min = minSizeFor(folder);
  if (px.w < min || px.h < min) throw new Error(`Imagem pequena demais (${px.w}×${px.h}). Mínimo para esta pasta: ${min}×${min}.`);
  const title = (name || origName.replace(/\.[^.]+$/, '') || 'arquivo').trim().slice(0, 120);
  const file = `${slug(title)}-${crypto.randomBytes(4).toString('hex')}.webp`;
  await db.tx(async (t) => {
    await t.run("INSERT INTO media(name,kind,data) VALUES ($1,'p',$2)", [`p/${file}`, px.big]);
    await t.run("INSERT INTO media(name,kind,data) VALUES ($1,'t',$2)", [`t/${file}`, px.small]);
    await t.run('INSERT INTO media_files(file,name,folder,mode,orig_name,hash,w,h,bytes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [file, title, folder, mode, origName.slice(0, 200), hash, px.w, px.h, px.big.length]);
  });
  return { item: await db.get('SELECT * FROM media_files WHERE file=$1', [file]), duplicate: false };
}

// arquivo -> lista de usos ("Produto 000123", "Banner: X", ...)
export async function usageMap(db) {
  const use = new Map(); const add = (file, label) => { if (!file) return; (use.get(file) || use.set(file, []).get(file)).push(label); };
  for (const r of await db.all('SELECT sku, name, image FROM products WHERE image IS NOT NULL')) add(r.image, `Produto ${r.sku} (foto principal)`);
  for (const r of await db.all("SELECT sku, g FROM products, jsonb_array_elements_text(gallery) g WHERE jsonb_array_length(gallery) > 0")) add(r.g, `Produto ${r.sku} (galeria)`);
  for (const r of await db.all('SELECT slug, name, image FROM categories WHERE image IS NOT NULL')) add(r.image, `Categoria ${r.name}`);
  for (const r of await db.all('SELECT title, image FROM banners WHERE image IS NOT NULL')) add(r.image, `Banner ${r.title}`);
  for (const r of await db.all('SELECT title, cover FROM catalogs WHERE cover IS NOT NULL')) add(r.cover, `Catálogo ${r.title}`);
  for (const r of await db.all("SELECT k, v FROM settings WHERE k IN ('logo_file','favicon_file','og_file') OR k LIKE 'brand_logo:%'")) add(r.v, r.k.startsWith('brand_logo:') ? `Marca ${r.k.slice(11)}` : ({ logo_file: 'Logo da loja', favicon_file: 'Ícone do site', og_file: 'Imagem de compartilhamento' })[r.k]);
  return use;
}

// remove todas as referências a um arquivo (usado ao excluir um arquivo em uso, com confirmação)
export async function detach(db, file) {
  await db.run('UPDATE products SET image=NULL, updated_at=now() WHERE image=$1', [file]);
  await db.run("UPDATE products SET gallery=(SELECT COALESCE(jsonb_agg(g), '[]'::jsonb) FROM jsonb_array_elements(gallery) g WHERE g #>> '{}' <> $1), updated_at=now() WHERE gallery @> to_jsonb($1::text)", [file]);
  await db.run('UPDATE categories SET image=NULL WHERE image=$1', [file]);
  await db.run('UPDATE banners SET image=NULL WHERE image=$1', [file]);
  await db.run('UPDATE catalogs SET cover=NULL WHERE cover=$1', [file]);
  await db.run("DELETE FROM settings WHERE v=$1 AND (k IN ('logo_file','favicon_file','og_file') OR k LIKE 'brand_logo:%')", [file]);
}
export async function removeFile(db, file) {
  await db.run('DELETE FROM media WHERE name = ANY($1::text[])', [[`p/${file}`, `t/${file}`]]);
  await db.run('DELETE FROM media_files WHERE file=$1', [file]);
}
