import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getSettings, bumpVersion, getVersion } from './lib/db.mjs';
import { buildStore, resolveCatalog } from './lib/store.mjs';
import { saleModel, issuesOf, UNIT_INFO, boxOf, round2 } from './lib/sale.mjs';
import { hashPassword, verifyPassword, createSession, getSession, destroySession, destroyUserSessions, loginThrottle, strongEnough, SESSION_TTL } from './lib/auth.mjs';
import { readRows, mapRecords, applyImport, rebuildGroups } from './lib/importer.mjs';
import { normalize } from './lib/taxonomy.mjs';

// Rotas assíncronas: erros viram resposta 500 em vez de derrubar a função.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const isProd = process.env.NODE_ENV === 'production';
  const PUB = path.join(ROOT, 'public');

  // ---------- cache da vitrine (validado por contador de versão no banco) ----------
  let store = null;
  const getStore = async () => {
    const ver = await getVersion(db);
    if (!store || store.ver !== ver) store = await buildStore(db);
    return store;
  };
  const invalidate = async () => { store = null; await bumpVersion(db); };

  // ---------- segurança ----------
  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const cookie = (req, n) => (req.headers.cookie || '').split(/;\s*/).map(c => c.split('=')).find(c => c[0] === n)?.[1];
  const setCookie = (res, token, maxAge) => res.setHeader('Set-Cookie', `kk_sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAge / 1000)}${isProd ? '; Secure' : ''}`);

  // ---------- API pública ----------
  const sendStore = (req, res, s) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('ETag', s.etag); res.setHeader('Cache-Control', 'no-cache');
    if (req.headers['if-none-match'] === s.etag) return res.status(304).end();
    if (/gzip/.test(req.headers['accept-encoding'] || '')) { res.setHeader('Content-Encoding', 'gzip'); return res.end(s.gz); }
    res.end(s.json);
  };
  app.get('/api/health', wrap(async (req, res) => { await db.get('SELECT 1 ok'); res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true }); }));
  app.get('/api/store', wrap(async (req, res) => sendStore(req, res, await getStore())));

  app.get('/api/catalogo/:slug', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM catalogs WHERE slug=$1 AND enabled=true', [String(req.params.slug)]);
    if (!c) return res.status(404).json({ error: 'Catálogo não encontrado ou desativado.' });
    db.run('UPDATE catalogs SET views=views+1 WHERE slug=$1', [c.slug]).catch(() => {});
    const s = await getStore(), items = resolveCatalog(s, c.rules);
    const counts = {}, subs = {};
    for (const it of items) { counts[it.c] = (counts[it.c] || 0) + 1; subs[it.c + '::' + it.s] = (subs[it.c + '::' + it.s] || 0) + 1; }
    const categories = s.categories.filter(k => counts[k.slug]).map(k => ({ ...k, count: counts[k.slug], subs: k.subs.map(x => ({ ...x, count: subs[k.slug + '::' + x.name] || 0 })).filter(x => x.count) }));
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
    res.json({ catalog: { slug: c.slug, title: c.title, note: c.note }, settings: s.pub, categories, items });
  }));

  // ---------- mídia (guardada no banco; nome versionado => cache imutável) ----------
  app.get('/media/:kind(p|t)/:file', wrap(async (req, res) => {
    const m = await db.get('SELECT data, ctype FROM media WHERE name=$1', [`${req.params.kind}/${req.params.file}`]);
    if (!m) return res.status(404).end();
    res.setHeader('Content-Type', m.ctype); res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.end(m.data);
  }));

  // ---------- API admin ----------
  const admin = express.Router();
  const auth = wrap(async (req, res, next) => {
    const token = cookie(req, 'kk_sid'), s = await getSession(db, token);
    if (!s) return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
    if (req.method !== 'GET' && req.headers['x-csrf-token'] !== s.csrf) return res.status(403).json({ error: 'Requisição recusada (CSRF).' });
    req.user = s; req.token = token; next();
  });
  admin.post('/login', wrap(async (req, res) => {
    const t = await loginThrottle(db, req.ip);
    if (t.blocked) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const { username, password } = req.body || {};
    const u = typeof username === 'string' ? await db.get('SELECT * FROM users WHERE username=$1', [username.trim().toLowerCase()]) : null;
    const ok = u && typeof password === 'string' && await verifyPassword(password, u.pass_hash, u.salt);
    if (!ok) { await t.fail(); return res.status(401).json({ error: 'Usuário ou senha incorretos.' }); }
    await t.ok();
    const { token, csrf } = await createSession(db, u.id);
    setCookie(res, token, SESSION_TTL);
    res.json({ user: u.username, csrf, mustChange: !!u.must_change });
  }));
  admin.post('/logout', auth, wrap(async (req, res) => { await destroySession(db, req.token); setCookie(res, '', 0); res.json({ ok: true }); }));
  admin.get('/me', auth, (req, res) => res.json({ user: req.user.username, csrf: req.user.csrf, mustChange: !!req.user.must_change }));
  admin.post('/password', auth, wrap(async (req, res) => {
    const { current, next } = req.body || {};
    const u = await db.get('SELECT * FROM users WHERE id=$1', [req.user.id]);
    if (!(await verifyPassword(String(current || ''), u.pass_hash, u.salt))) return res.status(400).json({ error: 'Senha atual incorreta.' });
    if (!strongEnough(next)) return res.status(400).json({ error: 'A nova senha precisa ter 10+ caracteres, com letras e números.' });
    const { hash, salt } = await hashPassword(next);
    await db.run('UPDATE users SET pass_hash=$1,salt=$2,must_change=false WHERE id=$3', [hash, salt, u.id]);
    await destroyUserSessions(db, u.id, req.token);
    res.json({ ok: true });
  }));
  admin.use(auth);
  const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
  const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  // montador de parâmetros $n
  const P = () => { const a = []; return { a, p: (v) => { a.push(v); return '$' + a.length; } }; };

  // dashboard
  admin.get('/stats', wrap(async (req, res) => {
    const p = await db.get("SELECT COUNT(*)::int total, COALESCE(SUM(CASE WHEN active THEN 1 ELSE 0 END),0)::int active, COALESCE(SUM(CASE WHEN active AND image IS NULL THEN 1 ELSE 0 END),0)::int pending_img, COALESCE(SUM(CASE WHEN active AND price IS NULL THEN 1 ELSE 0 END),0)::int no_price FROM products");
    const c = await db.get('SELECT COUNT(*)::int n, COALESCE(SUM(views),0)::int v FROM catalogs');
    const byCat = await db.all("SELECT category slug, COUNT(*)::int n, SUM(CASE WHEN image IS NULL THEN 1 ELSE 0 END)::int noimg FROM products WHERE active GROUP BY category");
    res.json({ products: p, catalogs: c, byCat, lastImport: (await db.get('SELECT * FROM import_log ORDER BY id DESC LIMIT 1')) || null });
  }));

  // produtos
  const prodRow = (r) => { const a = typeof r.attrs === 'string' ? JSON.parse(r.attrs) : (r.attrs || {}); const sm = saleModel({ ...r, attrs: a }); return { ...r, attrs: a, ncm: undefined, fkey: undefined, sale: sm, issues: issuesOf({ ...r, attrs: a }) }; };
  const filterSql = (q) => {
    const { a, p } = P(), w = [];
    if (q.q) { const t = `%${normalize(q.q).replace(/[%_]/g, '')}%`, raw = `%${String(q.q).replace(/[%_]/g, '')}%`; w.push(`(UPPER(name) LIKE ${p(t)} OR UPPER(name_src) LIKE ${p(t)} OR sku LIKE ${p(raw)} OR barcode LIKE ${p(raw)} OR UPPER(COALESCE(brand,'')) LIKE ${p(t)})`); }
    if (q.category) w.push(`category=${p(String(q.category))}`);
    if (q.sub) w.push(`sub=${p(String(q.sub))}`);
    if (q.active === '1' || q.active === '0') w.push(`active=${p(q.active === '1')}`);
    if (q.image === 'none') w.push('image IS NULL'); if (q.image === 'has') w.push('image IS NOT NULL');
    if (q.price === 'none') w.push('price IS NULL');
    if (q.unit) w.push(`unit=${p(String(q.unit).toUpperCase())}`);
    if (q.pending === 'data') w.push("(image IS NULL OR brand IS NULL OR brand='' OR model IS NULL)");
    if (q.pending === 'floor') w.push("(category='pisos-revestimentos' AND unit='M2' AND price_basis IS NULL)");
    return { where: w.length ? 'WHERE ' + w.join(' AND ') : '', args: a, p };
  };
  admin.get('/products', wrap(async (req, res) => {
    const f = filterSql(req.query);
    const page = Math.max(1, +req.query.page || 1), size = Math.min(100, +req.query.size || 40);
    const total = (await db.get(`SELECT COUNT(*)::int n FROM products ${f.where}`, f.args)).n;
    const rows = await db.all(`SELECT * FROM products ${f.where} ORDER BY name LIMIT ${f.p(size)} OFFSET ${f.p((page - 1) * size)}`, f.args);
    res.json({ total, page, size, rows: rows.map(prodRow) });
  }));
  admin.get('/products/:sku', wrap(async (req, res) => {
    const r = await db.get('SELECT * FROM products WHERE sku=$1', [req.params.sku]);
    r ? res.json(prodRow(r)) : bad(res, 'Produto não encontrado.', 404);
  }));
  const numOrNull = (v, max = 1e7) => { if (v === null || v === '' || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 && n <= max ? n : NaN; };
  admin.patch('/products/:sku', wrap(async (req, res) => {
    const old = await db.get('SELECT * FROM products WHERE sku=$1', [req.params.sku]);
    if (!old) return bad(res, 'Produto não encontrado.', 404);
    const b = req.body || {}, { a, p } = P(), sets = [];
    if (b.category !== undefined) { const cat = str(b.category, 60); if (!(await db.get('SELECT 1 x FROM categories WHERE slug=$1', [cat]))) return bad(res, 'Categoria inválida.'); sets.push(`category=${p(cat)}`, 'cat_manual=true'); }
    if (b.sub !== undefined) sets.push(`sub=${p(str(b.sub, 80) || null)}`, 'cat_manual=true');
    if (b.name !== undefined) { const n = str(b.name, 200); if (!n) return bad(res, 'Nome obrigatório.'); sets.push(`name=${p(n)}`, 'name_manual=true'); }
    if (b.brand !== undefined) sets.push(`brand=${p(str(b.brand, 80) || null)}`, 'brand_manual=true');
    for (const [k, col, max] of [['manufacturer', 'manufacturer', 80], ['model', 'model', 80], ['mfr_code', 'mfr_code', 60], ['ref', 'ref', 60], ['description', 'description', 2000], ['image_source', 'image_source', 300]]) if (b[k] !== undefined) sets.push(`${col}=${p(str(b[k], max) || null)}`);
    if (b.unit !== undefined) { const u = str(b.unit, 6).toUpperCase(); if (!u) return bad(res, 'Unidade inválida.'); sets.push(`unit=${p(u)}`); }
    if (b.price !== undefined) { const n = numOrNull(b.price); if (Number.isNaN(n)) return bad(res, 'Preço inválido.'); sets.push(`price=${p(n == null ? null : round2(n))}`); }
    if (b.box_m2 !== undefined) { const n = numOrNull(b.box_m2, 100); if (Number.isNaN(n) || n === 0) return bad(res, 'Rendimento por caixa inválido (m² por caixa).'); sets.push(`box_m2=${p(n)}`); }
    if (b.price_basis !== undefined) { if (![null, 'cx', 'm2'].includes(b.price_basis)) return bad(res, 'Base de preço inválida.'); sets.push(`price_basis=${p(b.price_basis)}`); }
    if (b.review_ok !== undefined) sets.push(`review_ok=${p(!!b.review_ok)}`);
    if (b.active !== undefined) sets.push(`active=${p(!!b.active)}`);
    if (b.featured !== undefined) sets.push(`featured=${p(!!b.featured)}`);
    if (!sets.length) return bad(res, 'Nada para atualizar.');
    await db.run(`UPDATE products SET ${sets.join(',')},updated_at=now() WHERE sku=${p(old.sku)}`, a);
    await rebuildGroups(db); await invalidate();
    res.json(prodRow(await db.get('SELECT * FROM products WHERE sku=$1', [old.sku])));
  }));
  admin.post('/products/bulk', wrap(async (req, res) => {
    const { skus, filter, action, value } = req.body || {};
    let list = Array.isArray(skus) ? skus.map(String).slice(0, 10000) : null;
    if (!list && filter) { const f = filterSql(filter); list = (await db.all(`SELECT sku FROM products ${f.where} LIMIT 10000`, f.args)).map(r => r.sku); }
    if (!list?.length) return bad(res, 'Nenhum produto selecionado.');
    let set, arg = [];
    if (action === 'activate') set = 'active=true';
    else if (action === 'deactivate') set = 'active=false';
    else if (action === 'category') { if (!(await db.get('SELECT 1 x FROM categories WHERE slug=$1', [String(value)]))) return bad(res, 'Categoria inválida.'); set = 'category=$2,sub=NULL,cat_manual=true'; arg = [String(value)]; }
    else if (action === 'price_basis') { if (!['cx', 'm2'].includes(value)) return bad(res, 'Base de preço inválida.'); set = 'price_basis=$2'; arg = [value]; }
    else if (action === 'review_ok') set = 'review_ok=true';
    else return bad(res, 'Ação inválida.');
    for (let i = 0; i < list.length; i += 2000) await db.run(`UPDATE products SET ${set},updated_at=now() WHERE sku = ANY($1::text[])`, [list.slice(i, i + 2000), ...arg]);
    await rebuildGroups(db); await invalidate(); res.json({ updated: list.length });
  }));

  // imagens (WebP quadrado em fundo branco, gravado no banco; principal + galeria)
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 20 } });
  const safeName = (sku) => String(sku).replace(/[^A-Za-z0-9_-]/g, '_');
  async function saveImage(buf, base, version) {
    const img = sharp(buf, { failOn: 'error', limitInputPixels: 80e6 }).rotate();
    const meta = await img.metadata();
    if (!meta.width || meta.width < 300 || meta.height < 300) throw new Error(`Imagem pequena demais (${meta.width}×${meta.height}); mínimo 300×300.`);
    const fit = (n) => img.clone().flatten({ background: '#ffffff' }).resize(n, n, { fit: 'contain', background: '#ffffff' }).webp({ quality: 82 }).toBuffer();
    const [big, small] = await Promise.all([fit(900), fit(360)]);
    const file = `${base}-${version}.webp`;
    await db.run("INSERT INTO media(name,kind,data) VALUES ($1,'p',$2) ON CONFLICT (name) DO UPDATE SET data=EXCLUDED.data, updated_at=now()", [`p/${file}`, big]);
    await db.run("INSERT INTO media(name,kind,data) VALUES ($1,'t',$2) ON CONFLICT (name) DO UPDATE SET data=EXCLUDED.data, updated_at=now()", [`t/${file}`, small]);
    return file;
  }
  const dropMedia = (files) => files.length ? db.run('DELETE FROM media WHERE name = ANY($1::text[])', [files.flatMap(f => [`p/${f}`, `t/${f}`])]) : null;
  const ver = () => Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  admin.post('/products/:sku/image', upload.single('image'), wrap(async (req, res) => {
    const p = await db.get('SELECT sku,image FROM products WHERE sku=$1', [req.params.sku]);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    if (!req.file) return bad(res, 'Envie um arquivo de imagem.');
    try {
      const f = await saveImage(req.file.buffer, safeName(p.sku), ver());
      await db.run('UPDATE products SET image=$1,image_source=COALESCE($2,image_source),updated_at=now() WHERE sku=$3', [f, str(req.body?.source, 300) || null, p.sku]);
      if (p.image) await dropMedia([p.image]);
      await invalidate(); res.json({ image: f });
    } catch (e) { bad(res, 'Imagem inválida: ' + e.message); }
  }));
  admin.delete('/products/:sku/image', wrap(async (req, res) => {
    const p = await db.get('SELECT image FROM products WHERE sku=$1', [req.params.sku]);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    if (p.image) await dropMedia([p.image]);
    await db.run('UPDATE products SET image=NULL,image_source=NULL,updated_at=now() WHERE sku=$1', [req.params.sku]);
    await invalidate(); res.json({ ok: true });
  }));
  admin.post('/products/:sku/gallery', upload.single('image'), wrap(async (req, res) => {
    const p = await db.get('SELECT sku,gallery FROM products WHERE sku=$1', [req.params.sku]);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    if (!req.file) return bad(res, 'Envie um arquivo de imagem.');
    const g = Array.isArray(p.gallery) ? p.gallery : [];
    if (g.length >= 8) return bad(res, 'Limite de 8 fotos na galeria.');
    try {
      const f = await saveImage(req.file.buffer, safeName(p.sku) + '_g', ver());
      await db.run('UPDATE products SET gallery=$1::jsonb,updated_at=now() WHERE sku=$2', [JSON.stringify([...g, f]), p.sku]);
      await invalidate(); res.json({ gallery: [...g, f] });
    } catch (e) { bad(res, 'Imagem inválida: ' + e.message); }
  }));
  admin.delete('/products/:sku/gallery/:file', wrap(async (req, res) => {
    const p = await db.get('SELECT gallery FROM products WHERE sku=$1', [req.params.sku]);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    const g = (Array.isArray(p.gallery) ? p.gallery : []).filter(x => x !== req.params.file);
    await db.run('UPDATE products SET gallery=$1::jsonb WHERE sku=$2', [JSON.stringify(g), req.params.sku]);
    await dropMedia([req.params.file]); await invalidate(); res.json({ gallery: g });
  }));
  // upload em massa: o NOME DO ARQUIVO é o SKU (000123.jpg = principal; 000123_2.jpg = galeria). Associação explícita.
  admin.post('/images/bulk', upload.array('images', 20), wrap(async (req, res) => {
    const out = { ok: 0, errors: [] };
    for (const f of req.files || []) {
      const stem = path.parse(f.originalname).name.trim(), m = stem.match(/^(.+?)_(\d{1,2})$/);
      const sku = m && !(await db.get('SELECT 1 x FROM products WHERE sku=$1', [stem])) ? m[1] : stem;
      const isGal = sku !== stem;
      const p = await db.get('SELECT sku,image,gallery FROM products WHERE sku=$1', [sku]);
      if (!p) { out.errors.push({ file: f.originalname, msg: 'Nenhum produto com este SKU.' }); continue; }
      try {
        if (isGal) {
          const g = Array.isArray(p.gallery) ? p.gallery : []; if (g.length >= 8) throw new Error('Galeria cheia (8 fotos).');
          const n = await saveImage(f.buffer, safeName(p.sku) + '_g', ver());
          await db.run('UPDATE products SET gallery=$1::jsonb WHERE sku=$2', [JSON.stringify([...g, n]), p.sku]);
        } else {
          const n = await saveImage(f.buffer, safeName(p.sku), ver());
          await db.run('UPDATE products SET image=$1,image_source=COALESCE($2,image_source),updated_at=now() WHERE sku=$3', [n, str(req.body?.source, 300) || null, p.sku]);
          if (p.image) await dropMedia([p.image]);
        }
        out.ok++;
      } catch (e) { out.errors.push({ file: f.originalname, msg: e.message }); }
    }
    await invalidate(); res.json(out);
  }));
  const csvQ = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const sendCsv = (res, name, head, rows) => { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${name}"`); res.send('\uFEFF' + head.join(';') + '\n' + rows.map(r => r.map(csvQ).join(';')).join('\n')); };
  admin.get('/images/pending.csv', wrap(async (req, res) => {
    const rows = await db.all('SELECT p.sku,p.barcode,p.name,p.brand,c.name cat FROM products p JOIN categories c ON c.slug=p.category WHERE p.active AND p.image IS NULL ORDER BY c.position,p.name');
    sendCsv(res, 'produtos-pendentes-de-imagem.csv', ['sku', 'ean', 'produto', 'marca', 'categoria'], rows.map(r => [r.sku, r.barcode, r.name, r.brand, r.cat]));
  }));
  // planilha-modelo para o vendedor preencher marca/fabricante/modelo e reenviar em Importar (colunas ausentes não alteram nada)
  admin.get('/products/template.csv', wrap(async (req, res) => {
    const f = filterSql({ ...req.query, pending: req.query.pending ?? 'data', active: req.query.active ?? '1' });
    const rows = await db.all(`SELECT sku,name,brand,manufacturer,model,ref,mfr_code FROM products ${f.where} ORDER BY name LIMIT 20000`, f.args);
    sendCsv(res, 'modelo-marca-modelo-fotos.csv', ['Código', 'Descrição', 'Marca', 'Fabricante', 'Modelo', 'Referência', 'Código do fabricante'], rows.map(r => [r.sku, r.name, r.brand, r.manufacturer, r.model, r.ref, r.mfr_code]));
  }));

  // auditoria de unidades, preços e conversões
  admin.get('/audit', wrap(async (req, res) => {
    const rows = await db.all('SELECT sku,name,name_src,category,unit,price,box_m2,price_basis,review_ok,active,attrs FROM products WHERE active');
    const units = {}, issues = [], codes = {};
    for (const r of rows) {
      const a = typeof r.attrs === 'string' ? JSON.parse(r.attrs) : (r.attrs || {}), pr = { ...r, attrs: a }, sm = saleModel(pr);
      const u = (units[r.unit] ||= { unit: r.unit, label: UNIT_INFO[r.unit]?.[0] || null, n: 0, noPrice: 0, example: r.name });
      u.n++; if (!(r.price > 0)) u.noPrice++;
      for (const is of issuesOf(pr)) {
        codes[is.code] = (codes[is.code] || 0) + 1;
        issues.push({ sku: r.sku, name: r.name, unit: r.unit, price: r.price, saleUnit: sm.unit, boxM2: sm.bx, basis: r.price_basis, reviewed: r.review_ok, ...is,
          hint: is.code === 'PISO_BASE_PRECO' && sm.bx ? { perBox: round2(r.price), perM2IfBox: round2(r.price / sm.bx), boxIfM2: round2(r.price * sm.bx) } : null });
      }
    }
    const sev = (i) => (i.severity === 'block' ? 0 : 1);
    issues.sort((x, y) => sev(x) - sev(y) || x.code.localeCompare(y.code) || x.name.localeCompare(y.name));
    res.json({ units: Object.values(units).sort((x, y) => y.n - x.n), codes, total: issues.length, issues: issues.slice(0, Math.min(1000, +req.query.limit || 300)), allCount: rows.length });
  }));
  admin.get('/audit.csv', wrap(async (req, res) => {
    const rows = await db.all('SELECT * FROM products WHERE active ORDER BY name');
    const out = [];
    for (const r of rows) {
      const a = typeof r.attrs === 'string' ? JSON.parse(r.attrs) : (r.attrs || {}), pr = { ...r, attrs: a }, sm = saleModel(pr);
      out.push([r.sku, r.name_src, r.unit, r.price ?? '', sm.unit, boxOf(pr) ?? '', r.price_basis ?? '', sm.price ?? '', issuesOf(pr).map(i => i.code).join(',')]);
    }
    sendCsv(res, 'auditoria-unidades-precos.csv', ['sku', 'descricao_original', 'unidade_original', 'preco_original', 'unidade_de_venda', 'm2_por_caixa', 'base_do_preco', 'preco_unidade_de_venda', 'pendencias'], out);
  }));

  // importação
  admin.post('/import', upload.single('file'), wrap(async (req, res) => {
    if (!req.file) return bad(res, 'Envie um arquivo CSV ou XLSX.');
    let parsed;
    try { parsed = mapRecords(await readRows(req.file.buffer, req.file.originalname)); } catch (e) { return bad(res, 'Não foi possível ler o arquivo: ' + e.message); }
    const { records, errors, warnings, columns } = parsed;
    if (!records.length && errors.length) return res.status(422).json({ errors, warnings, summary: null });
    const commit = req.body?.commit === '1';
    const summary = await applyImport(db, records, { deactivateMissing: req.body?.deactivateMissing === '1', dryRun: !commit, filename: req.file.originalname, user: req.user.username });
    if (commit) await invalidate();
    res.json({ committed: commit, summary, rows: records.length, columns, errors: errors.slice(0, 500), errorCount: errors.length, warnings: warnings.slice(0, 200), warningCount: warnings.length });
  }));

  // categorias / marcas
  admin.get('/categories', wrap(async (req, res) => {
    const subs = await db.all('SELECT category, sub, COUNT(*)::int n, SUM(CASE WHEN active THEN 1 ELSE 0 END)::int a FROM products GROUP BY category, sub');
    res.json((await db.all('SELECT * FROM categories ORDER BY position')).map(c => ({ ...c, subs: subs.filter(s => s.category === c.slug && s.sub).map(s => ({ name: s.sub, total: s.n, active: s.a })), total: subs.filter(s => s.category === c.slug).reduce((a, s) => a + s.n, 0), active: subs.filter(s => s.category === c.slug).reduce((a, s) => a + (s.a || 0), 0) })));
  }));
  admin.post('/categories', wrap(async (req, res) => {
    const name = str(req.body?.name, 60); if (!name) return bad(res, 'Informe o nome.');
    const slug = normalize(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (await db.get('SELECT 1 x FROM categories WHERE slug=$1', [slug])) return bad(res, 'Já existe categoria com este nome.');
    const pos = (await db.get('SELECT COALESCE(MAX(position),0)+1 p FROM categories')).p;
    await db.run('INSERT INTO categories(slug,name,icon,color,position) VALUES ($1,$2,$3,$4,$5)', [slug, name, str(req.body?.icon, 20) || 'box', /^#[0-9a-f]{6}$/i.test(req.body?.color) ? req.body.color : '#2D2DFF', pos]);
    await invalidate(); res.json({ slug });
  }));
  admin.patch('/categories/:slug', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM categories WHERE slug=$1', [req.params.slug]); if (!c) return bad(res, 'Categoria não encontrada.', 404);
    const b = req.body || {};
    await db.run('UPDATE categories SET name=$1,icon=$2,color=$3,position=$4,visible=$5 WHERE slug=$6', [str(b.name, 60) || c.name, str(b.icon, 20) || c.icon, /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : c.color, Number.isFinite(+b.position) ? +b.position : c.position, b.visible === undefined ? c.visible : !!b.visible, c.slug]);
    await invalidate(); res.json({ ok: true });
  }));
  admin.post('/categories/:slug/rename-sub', wrap(async (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const n = await db.run('UPDATE products SET sub=$1,cat_manual=true WHERE category=$2 AND sub=$3', [to, req.params.slug, from]);
    await rebuildGroups(db); await invalidate(); res.json({ updated: n });
  }));
  admin.get('/brands', wrap(async (req, res) => res.json(await db.all("SELECT brand name, COUNT(*)::int total, SUM(CASE WHEN active THEN 1 ELSE 0 END)::int active FROM products WHERE brand IS NOT NULL AND brand<>'' GROUP BY brand ORDER BY total DESC"))));
  admin.post('/brands/rename', wrap(async (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const n = await db.run('UPDATE products SET brand=$1,brand_manual=true WHERE brand=$2', [to, from]); await invalidate(); res.json({ updated: n });
  }));

  // catálogos personalizados
  const rulesOf = (b) => {
    const arr = (v, n = 500) => Array.isArray(v) ? [...new Set(v.map(x => String(x).slice(0, 120)))].slice(0, n) : [];
    return { categories: arr(b?.categories, 50), subs: arr(b?.subs, 200), items: arr(b?.items, 2000) };
  };
  const catalogOut = (c, s) => ({ slug: c.slug, title: c.title, note: c.note, enabled: !!c.enabled, views: c.views, createdAt: c.created_at, updatedAt: c.updated_at, rules: c.rules, count: resolveCatalog(s, c.rules).length });
  admin.get('/catalogs', wrap(async (req, res) => { const s = await getStore(); res.json((await db.all('SELECT * FROM catalogs ORDER BY created_at DESC')).map(c => catalogOut(c, s))); }));
  admin.post('/catalogs', wrap(async (req, res) => {
    const title = str(req.body?.title, 100); if (!title) return bad(res, 'Dê um nome ao catálogo.');
    const rules = rulesOf(req.body), s = await getStore();
    if (!resolveCatalog(s, rules).length) return bad(res, 'A seleção não possui nenhum produto ativo.');
    const slug = (s.slugify(title).slice(0, 30) || 'catalogo') + '-' + crypto.randomBytes(3).toString('hex');
    await db.run('INSERT INTO catalogs(slug,title,note,rules,created_by) VALUES ($1,$2,$3,$4::jsonb,$5)', [slug, title, str(req.body?.note, 400) || null, JSON.stringify(rules), req.user.username]);
    res.json(catalogOut(await db.get('SELECT * FROM catalogs WHERE slug=$1', [slug]), s));
  }));
  admin.post('/catalogs/preview', wrap(async (req, res) => res.json({ count: resolveCatalog(await getStore(), rulesOf(req.body)).length })));
  admin.patch('/catalogs/:slug', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM catalogs WHERE slug=$1', [req.params.slug]); if (!c) return bad(res, 'Catálogo não encontrado.', 404);
    const b = req.body || {}, rules = b.categories || b.subs || b.items ? rulesOf(b) : c.rules;
    await db.run('UPDATE catalogs SET title=$1,note=$2,rules=$3::jsonb,enabled=$4,updated_at=now() WHERE slug=$5', [str(b.title, 100) || c.title, b.note === undefined ? c.note : (str(b.note, 400) || null), JSON.stringify(rules), b.enabled === undefined ? c.enabled : !!b.enabled, c.slug]);
    res.json(catalogOut(await db.get('SELECT * FROM catalogs WHERE slug=$1', [c.slug]), await getStore()));
  }));
  admin.delete('/catalogs/:slug', wrap(async (req, res) => { await db.run('DELETE FROM catalogs WHERE slug=$1', [req.params.slug]); res.json({ ok: true }); }));
  // itens para o seletor do vendedor (já filtrados: só ativos)
  admin.get('/catalog-items', wrap(async (req, res) => {
    const s = await getStore(), q = normalize(req.query.q || ''), cat = req.query.category;
    let list = s.items; if (cat) list = list.filter(i => i.c === cat); if (q) list = list.filter(i => normalize(i.n + ' ' + i.b + ' ' + i.v.map(v => v.sku).join(' ')).includes(q));
    res.json({ total: list.length, items: list.slice(0, 80).map(i => ({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.v.length, img: i.img })), categories: s.categories.map(c => ({ slug: c.slug, name: c.name, count: c.count, subs: c.subs })) });
  }));

  // configurações
  admin.get('/settings', wrap(async (req, res) => res.json(await getSettings(db))));
  admin.put('/settings', wrap(async (req, res) => {
    const b = req.body || {}, up = (k, v) => db.run('INSERT INTO settings(k,v) VALUES ($1,$2) ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v', [k, v]);
    const allowed = { store_name: 80, tagline: 120, address: 200, hours: 200, instagram: 60, hero_title: 120, hero_sub: 300 };
    if (b.whatsapp !== undefined) {
      let n = String(b.whatsapp).replace(/\D/g, ''); if (n.length >= 10 && n.length <= 11) n = '55' + n;
      if (!/^\d{12,13}$/.test(n)) return bad(res, 'Número de WhatsApp inválido. Use DDD + número, ex.: (88) 99934-4679.');
      await up('whatsapp', n);
    }
    for (const [k, max] of Object.entries(allowed)) if (b[k] !== undefined) await up(k, str(b[k], max));
    if (b.show_prices !== undefined) await up('show_prices', b.show_prices ? '1' : '0');
    await invalidate(); res.json(await getSettings(db));
  }));
  admin.use((req, res) => bad(res, 'Rota não encontrada.', 404));
  admin.use((err, req, res, next) => { console.error(err); bad(res, err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo muito grande (máx. 8 MB).' : 'Erro interno.', 500); });
  app.use('/api/admin', admin);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  // ---------- páginas / SEO ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const baseUrl = (req) => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const tplText = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
  const tpl = () => tplText;
  const money = (v) => v != null ? v.toFixed(2) : null;
  async function page(req, res, { title, desc, image, noindex, ld, canonical }) {
    const u = baseUrl(req), site = (await getStore()).pub.store;
    const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${esc(u + canonical)}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(u + (image || '/img/og.jpg'))}"><meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}`;
    res.setHeader('Cache-Control', 'no-cache'); res.type('html').send(tpl().replace('<!--META-->', meta));
  }
  const notFound = (res) => res.status(404).type('html').send(tpl().replace('<!--META-->', '<title>Página não encontrada</title><meta name="robots" content="noindex">'));
  app.get('/', wrap(async (req, res) => { const S = await getStore(), p = S.pub; await page(req, res, { title: `${p.store} | Materiais de construção em Monsenhor Tabosa – CE`, desc: `${p.tagline}. ${S.items.length} produtos, pedido direto pelo WhatsApp. ${p.address}.`, canonical: '/', ld: { '@context': 'https://schema.org', '@type': 'HardwareStore', name: p.store, address: p.address, telephone: '+' + p.whatsapp, url: baseUrl(req), image: baseUrl(req) + '/img/logo.png' } }); }));
  app.get('/categoria/:slug/:sub?', wrap(async (req, res) => { const S = await getStore(), c = S.categories.find(x => x.slug === req.params.slug); if (!c) return notFound(res); await page(req, res, { title: `${c.name} | ${S.pub.store}`, desc: `${c.count} produtos de ${c.name} na ${S.pub.store}. Escolha as opções e peça pelo WhatsApp.`, canonical: `/categoria/${c.slug}` }); }));
  app.get('/produto/:id/:slug?', wrap(async (req, res) => {
    const S = await getStore(), it = S.itemById.get(req.params.id);
    if (!it) return notFound(res);
    const prices = it.v.map(v => v.p).filter(Boolean), cat = S.categories.find(c => c.slug === it.c);
    const ld = { '@context': 'https://schema.org', '@type': 'Product', name: it.n, sku: it.v[0].sku, category: cat?.name, ...(it.b ? { brand: { '@type': 'Brand', name: it.b } } : {}), ...(it.img ? { image: baseUrl(req) + it.img } : {}), ...(prices.length ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: money(Math.min(...prices)), highPrice: money(Math.max(...prices)), offerCount: prices.length, availability: 'https://schema.org/InStock' } } : {}) };
    await page(req, res, { title: `${it.n} | ${S.pub.store}`, desc: `${it.n}${it.b ? ' – ' + it.b : ''}. ${it.v.length > 1 ? it.v.length + ' opções disponíveis. ' : ''}Peça pelo WhatsApp na ${S.pub.store}.`, image: it.img, canonical: `/produto/${it.id}/${S.slugify(it.n)}`, ld });
  }));
  app.get(['/c/:slug', '/c/:slug/*'], wrap(async (req, res) => { const c = await db.get('SELECT title FROM catalogs WHERE slug=$1 AND enabled=true', [req.params.slug]); const S = await getStore(); await page(req, res, { title: `${c ? c.title : 'Catálogo'} | ${S.pub.store}`, desc: 'Catálogo selecionado pelo nosso vendedor.', noindex: true }); }));
  app.get(['/carrinho', '/busca', '/ofertas'], wrap(async (req, res) => { const S = await getStore(); await page(req, res, { title: `${S.pub.store}`, desc: S.pub.tagline, noindex: req.path === '/carrinho', canonical: req.path }); }));
  app.get('/admin', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.sendFile(path.join(PUB, 'admin.html')); });
  app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /c/\nDisallow: /carrinho\nSitemap: ${baseUrl(req)}/sitemap.xml\n`));
  app.get('/sitemap.xml', wrap(async (req, res) => {
    const u = baseUrl(req), s = await getStore(), urls = ['/', ...s.categories.map(c => `/categoria/${c.slug}`), ...s.items.map(i => `/produto/${i.id}/${s.slugify(i.n)}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(u + x)}</loc></url>`).join('')}</urlset>`);
  }));
  app.use(express.static(PUB, { maxAge: isProd ? '7d' : 0, index: false, extensions: [] }));
  app.use((req, res) => notFound(res));
  app.use((err, req, res, next) => { console.error(err); if (res.headersSent) return; res.status(500).type('html').send('<meta charset="utf-8"><title>Erro</title><p>Erro temporário. Tente novamente em instantes.</p>'); });
  return { app, invalidate };
}

export async function ensureAdmin(db) {
  if ((await db.get('SELECT COUNT(*)::int n FROM users')).n) return null;
  const username = (process.env.ADMIN_USER || 'admin').toLowerCase();
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  const { hash, salt } = await hashPassword(pw);
  await db.run('INSERT INTO users(username,pass_hash,salt,must_change) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [username, hash, salt, !process.env.ADMIN_PASSWORD]);
  return { username, password: process.env.ADMIN_PASSWORD ? null : pw };
}
