import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openDb, ROOT, DATA_DIR, MEDIA_DIR, getSettings, tx } from './lib/db.mjs';
import { buildStore, resolveCatalog, UNIT_LABEL } from './lib/store.mjs';
import { hashPassword, verifyPassword, createSession, getSession, destroySession, destroyUserSessions, loginThrottle, strongEnough, SESSION_TTL } from './lib/auth.mjs';
import { readRows, mapRecords, applyImport, rebuildGroups } from './lib/importer.mjs';
import { normalize } from './lib/taxonomy.mjs';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const isProd = process.env.NODE_ENV === 'production';
  const PUB = path.join(ROOT, 'public');
  fs.mkdirSync(path.join(MEDIA_DIR, 'p'), { recursive: true });
  fs.mkdirSync(path.join(MEDIA_DIR, 't'), { recursive: true });

  // ---------- cache da vitrine ----------
  let store = null;
  const getStore = () => store || (store = buildStore(db));
  const invalidate = () => { store = null; };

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
  const sendStore = (req, res, s, extra) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('ETag', s.etag); res.setHeader('Cache-Control', 'no-cache');
    if (req.headers['if-none-match'] === s.etag) return res.status(304).end();
    if (/gzip/.test(req.headers['accept-encoding'] || '')) { res.setHeader('Content-Encoding', 'gzip'); return res.end(s.gz); }
    res.end(s.json);
  };
  app.get('/api/store', (req, res) => sendStore(req, res, getStore()));

  app.get('/api/catalogo/:slug', (req, res) => {
    const c = db.prepare('SELECT * FROM catalogs WHERE slug=? AND enabled=1').get(String(req.params.slug));
    if (!c) return res.status(404).json({ error: 'Catálogo não encontrado ou desativado.' });
    db.prepare('UPDATE catalogs SET views=views+1 WHERE slug=?').run(c.slug);
    const s = getStore(), items = resolveCatalog(s, JSON.parse(c.rules));
    const counts = {}, subs = {};
    for (const it of items) { counts[it.c] = (counts[it.c] || 0) + 1; subs[it.c + '::' + it.s] = (subs[it.c + '::' + it.s] || 0) + 1; }
    const categories = s.categories.filter(k => counts[k.slug]).map(k => ({ ...k, count: counts[k.slug], subs: k.subs.map(x => ({ ...x, count: subs[k.slug + '::' + x.name] || 0 })).filter(x => x.count) }));
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
    res.json({ catalog: { slug: c.slug, title: c.title, note: c.note }, settings: s.pub, categories, items });
  });

  // ---------- mídia ----------
  app.use('/media', express.static(MEDIA_DIR, { maxAge: '30d', immutable: true, index: false, dotfiles: 'deny' }));

  // ---------- API admin ----------
  const admin = express.Router();
  const auth = (req, res, next) => {
    const token = cookie(req, 'kk_sid'), s = getSession(db, token);
    if (!s) return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
    if (req.method !== 'GET' && req.headers['x-csrf-token'] !== s.csrf) return res.status(403).json({ error: 'Requisição recusada (CSRF).' });
    req.user = s; req.token = token; next();
  };
  admin.post('/login', async (req, res) => {
    const t = loginThrottle(req.ip);
    if (t.blocked) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const { username, password } = req.body || {};
    const u = typeof username === 'string' ? db.prepare('SELECT * FROM users WHERE username=?').get(username.trim().toLowerCase()) : null;
    const ok = u && typeof password === 'string' && await verifyPassword(password, u.pass_hash, u.salt);
    if (!ok) { t.fail(); return res.status(401).json({ error: 'Usuário ou senha incorretos.' }); }
    t.ok();
    const { token, csrf } = createSession(db, u.id);
    setCookie(res, token, SESSION_TTL);
    res.json({ user: u.username, csrf, mustChange: !!u.must_change });
  });
  admin.post('/logout', auth, (req, res) => { destroySession(db, req.token); setCookie(res, '', 0); res.json({ ok: true }); });
  admin.get('/me', auth, (req, res) => res.json({ user: req.user.username, csrf: req.user.csrf, mustChange: !!req.user.must_change }));
  admin.post('/password', auth, async (req, res) => {
    const { current, next } = req.body || {};
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!(await verifyPassword(String(current || ''), u.pass_hash, u.salt))) return res.status(400).json({ error: 'Senha atual incorreta.' });
    if (!strongEnough(next)) return res.status(400).json({ error: 'A nova senha precisa ter 10+ caracteres, com letras e números.' });
    const { hash, salt } = await hashPassword(next);
    db.prepare('UPDATE users SET pass_hash=?,salt=?,must_change=0 WHERE id=?').run(hash, salt, u.id);
    destroyUserSessions(db, u.id, req.token);
    res.json({ ok: true });
  });
  admin.use(auth);
  const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
  const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // dashboard
  admin.get('/stats', (req, res) => {
    const p = db.prepare('SELECT COUNT(*) total, SUM(active) active, SUM(CASE WHEN active=1 AND image IS NULL THEN 1 ELSE 0 END) pending_img, SUM(CASE WHEN active=1 AND price IS NULL THEN 1 ELSE 0 END) no_price FROM products').get();
    const c = db.prepare('SELECT COUNT(*) n, COALESCE(SUM(views),0) v FROM catalogs').get();
    const byCat = db.prepare('SELECT category slug, COUNT(*) n, SUM(CASE WHEN image IS NULL THEN 1 ELSE 0 END) noimg FROM products WHERE active=1 GROUP BY category').all();
    res.json({ products: p, catalogs: c, byCat, lastImport: db.prepare('SELECT * FROM import_log ORDER BY id DESC LIMIT 1').get() || null });
  });

  // produtos
  const prodRow = (r) => ({ ...r, attrs: JSON.parse(r.attrs || '{}'), ncm: undefined, fkey: undefined });
  const filterSql = (q) => {
    const w = [], a = [];
    if (q.q) { const t = `%${normalize(q.q).replace(/[%_]/g, '')}%`; w.push('(UPPER(name) LIKE ? OR UPPER(name_src) LIKE ? OR sku LIKE ? OR barcode LIKE ? OR UPPER(COALESCE(brand,\'\')) LIKE ?)'); a.push(t, t, `%${q.q}%`, `%${q.q}%`, t); }
    if (q.category) { w.push('category=?'); a.push(String(q.category)); }
    if (q.sub) { w.push('sub=?'); a.push(String(q.sub)); }
    if (q.active === '1' || q.active === '0') { w.push('active=?'); a.push(+q.active); }
    if (q.image === 'none') w.push('image IS NULL'); if (q.image === 'has') w.push('image IS NOT NULL');
    if (q.price === 'none') w.push('price IS NULL');
    return { where: w.length ? 'WHERE ' + w.join(' AND ') : '', args: a };
  };
  admin.get('/products', (req, res) => {
    const { where, args } = filterSql(req.query);
    const page = Math.max(1, +req.query.page || 1), size = Math.min(100, +req.query.size || 40);
    const total = db.prepare(`SELECT COUNT(*) n FROM products ${where}`).get(...args).n;
    const rows = db.prepare(`SELECT * FROM products ${where} ORDER BY name LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
    res.json({ total, page, size, rows: rows.map(prodRow) });
  });
  admin.get('/products/:sku', (req, res) => {
    const r = db.prepare('SELECT * FROM products WHERE sku=?').get(req.params.sku);
    r ? res.json(prodRow(r)) : bad(res, 'Produto não encontrado.', 404);
  });
  admin.patch('/products/:sku', (req, res) => {
    const old = db.prepare('SELECT * FROM products WHERE sku=?').get(req.params.sku);
    if (!old) return bad(res, 'Produto não encontrado.', 404);
    const b = req.body || {}, sets = [], args = [];
    const cat = b.category !== undefined ? str(b.category, 60) : null;
    if (cat !== null) { if (!db.prepare('SELECT 1 FROM categories WHERE slug=?').get(cat)) return bad(res, 'Categoria inválida.'); sets.push('category=?', 'cat_manual=1'); args.push(cat); }
    if (b.sub !== undefined) { sets.push('sub=?', 'cat_manual=1'); args.push(str(b.sub, 80) || null); }
    if (b.name !== undefined) { const n = str(b.name, 200); if (!n) return bad(res, 'Nome obrigatório.'); sets.push('name=?', 'name_manual=1'); args.push(n); }
    if (b.brand !== undefined) { sets.push('brand=?', 'brand_manual=1'); args.push(str(b.brand, 80) || null); }
    if (b.description !== undefined) { sets.push('description=?'); args.push(str(b.description, 2000) || null); }
    if (b.unit !== undefined) { const u = str(b.unit, 6).toUpperCase(); if (!u) return bad(res, 'Unidade inválida.'); sets.push('unit=?'); args.push(u); }
    if (b.price !== undefined) {
      if (b.price === null || b.price === '') { sets.push('price=NULL'); }
      else { const p = Number(String(b.price).replace(',', '.')); if (!Number.isFinite(p) || p < 0 || p > 1e7) return bad(res, 'Preço inválido.'); sets.push('price=?'); args.push(Math.round(p * 100) / 100); }
    }
    if (b.active !== undefined) { sets.push('active=?'); args.push(b.active ? 1 : 0); }
    if (b.featured !== undefined) { sets.push('featured=?'); args.push(b.featured ? 1 : 0); }
    if (b.image_source !== undefined) { sets.push('image_source=?'); args.push(str(b.image_source, 300) || null); }
    if (!sets.length) return bad(res, 'Nada para atualizar.');
    db.prepare(`UPDATE products SET ${sets.join(',')},updated_at=CURRENT_TIMESTAMP WHERE sku=?`).run(...args, old.sku);
    rebuildGroups(db); invalidate();
    res.json(prodRow(db.prepare('SELECT * FROM products WHERE sku=?').get(old.sku)));
  });
  admin.post('/products/bulk', (req, res) => {
    const { skus, filter, action, value } = req.body || {};
    let list = Array.isArray(skus) ? skus.map(String).slice(0, 10000) : null;
    if (!list && filter) { const { where, args } = filterSql(filter); list = db.prepare(`SELECT sku FROM products ${where} LIMIT 10000`).all(...args).map(r => r.sku); }
    if (!list?.length) return bad(res, 'Nenhum produto selecionado.');
    let sql, arg = [];
    if (action === 'activate') sql = 'UPDATE products SET active=1,updated_at=CURRENT_TIMESTAMP WHERE sku=?';
    else if (action === 'deactivate') sql = 'UPDATE products SET active=0,updated_at=CURRENT_TIMESTAMP WHERE sku=?';
    else if (action === 'category') { if (!db.prepare('SELECT 1 FROM categories WHERE slug=?').get(String(value))) return bad(res, 'Categoria inválida.'); sql = 'UPDATE products SET category=?,sub=NULL,cat_manual=1,updated_at=CURRENT_TIMESTAMP WHERE sku=?'; arg = [String(value)]; }
    else return bad(res, 'Ação inválida.');
    const st = db.prepare(sql); tx(db, () => list.forEach(s => st.run(...arg, s)));
    rebuildGroups(db); invalidate(); res.json({ updated: list.length });
  });

  // imagens
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 200 } });
  const safeName = (sku) => String(sku).replace(/[^A-Za-z0-9_-]/g, '_');
  async function saveImage(buf, sku) {
    const base = sharp(buf, { failOn: 'error', limitInputPixels: 80e6 }).rotate();
    const meta = await base.metadata();
    if (!meta.width || meta.width < 300 || meta.height < 300) throw new Error(`Imagem pequena demais (${meta.width}×${meta.height}); mínimo 300×300.`);
    const f = `${safeName(sku)}.webp`;
    const fit = (n) => base.clone().flatten({ background: '#ffffff' }).resize(n, n, { fit: 'contain', background: '#ffffff' }).webp({ quality: 82 });
    await fit(900).toFile(path.join(MEDIA_DIR, 'p', f));
    await fit(360).toFile(path.join(MEDIA_DIR, 't', f));
    return f + '?v=' + Date.now().toString(36);
  }
  admin.post('/products/:sku/image', upload.single('image'), async (req, res) => {
    const p = db.prepare('SELECT sku FROM products WHERE sku=?').get(req.params.sku);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    if (!req.file) return bad(res, 'Envie um arquivo de imagem.');
    try {
      const f = await saveImage(req.file.buffer, p.sku);
      db.prepare('UPDATE products SET image=?,image_source=COALESCE(?,image_source),updated_at=CURRENT_TIMESTAMP WHERE sku=?').run(f, str(req.body?.source, 300) || null, p.sku);
      invalidate(); res.json({ image: f });
    } catch (e) { bad(res, 'Imagem inválida: ' + e.message); }
  });
  admin.delete('/products/:sku/image', (req, res) => {
    const p = db.prepare('SELECT image FROM products WHERE sku=?').get(req.params.sku);
    if (!p) return bad(res, 'Produto não encontrado.', 404);
    const f = safeName(req.params.sku) + '.webp';
    for (const d of ['p', 't']) fs.rmSync(path.join(MEDIA_DIR, d, f), { force: true });
    db.prepare('UPDATE products SET image=NULL,image_source=NULL,updated_at=CURRENT_TIMESTAMP WHERE sku=?').run(req.params.sku);
    invalidate(); res.json({ ok: true });
  });
  // upload em massa: o NOME DO ARQUIVO é o SKU (ex.: 000123.jpg) — associação explícita, nunca por palpite
  admin.post('/images/bulk', upload.array('images', 200), async (req, res) => {
    const out = { ok: 0, errors: [] };
    for (const f of req.files || []) {
      const sku = path.parse(f.originalname).name.trim();
      const p = db.prepare('SELECT sku FROM products WHERE sku=?').get(sku);
      if (!p) { out.errors.push({ file: f.originalname, msg: 'Nenhum produto com este SKU.' }); continue; }
      try { const n = await saveImage(f.buffer, p.sku); db.prepare('UPDATE products SET image=?,image_source=COALESCE(?,image_source) WHERE sku=?').run(n, str(req.body?.source, 300) || null, p.sku); out.ok++; }
      catch (e) { out.errors.push({ file: f.originalname, msg: e.message }); }
    }
    invalidate(); res.json(out);
  });
  admin.get('/images/pending.csv', (req, res) => {
    const rows = db.prepare('SELECT p.sku,p.barcode,p.name,p.brand,c.name cat FROM products p JOIN categories c ON c.slug=p.category WHERE p.active=1 AND p.image IS NULL ORDER BY c.position,p.name').all();
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="produtos-pendentes-de-imagem.csv"');
    res.send('\uFEFFsku;ean;produto;marca;categoria\n' + rows.map(r => [r.sku, r.barcode, r.name, r.brand, r.cat].map(q).join(';')).join('\n'));
  });

  // importação
  admin.post('/import', upload.single('file'), async (req, res) => {
    if (!req.file) return bad(res, 'Envie um arquivo CSV ou XLSX.');
    try {
      const rows = await readRows(req.file.buffer, req.file.originalname);
      const { records, errors, warnings, columns } = mapRecords(rows);
      if (!records.length && errors.length) return res.status(422).json({ errors, warnings, summary: null });
      const commit = req.body?.commit === '1';
      const summary = applyImport(db, records, { deactivateMissing: req.body?.deactivateMissing === '1', dryRun: !commit, filename: req.file.originalname, user: req.user.username });
      if (commit) invalidate();
      res.json({ committed: commit, summary, rows: records.length, columns, errors: errors.slice(0, 500), errorCount: errors.length, warnings: warnings.slice(0, 200), warningCount: warnings.length });
    } catch (e) { bad(res, 'Não foi possível ler o arquivo: ' + e.message); }
  });

  // categorias / marcas
  admin.get('/categories', (req, res) => {
    const subs = db.prepare('SELECT category, sub, COUNT(*) n, SUM(active) a FROM products GROUP BY category, sub').all();
    res.json(db.prepare('SELECT * FROM categories ORDER BY position').all().map(c => ({ ...c, subs: subs.filter(s => s.category === c.slug && s.sub).map(s => ({ name: s.sub, total: s.n, active: s.a })), total: subs.filter(s => s.category === c.slug).reduce((a, s) => a + s.n, 0), active: subs.filter(s => s.category === c.slug).reduce((a, s) => a + (s.a || 0), 0) })));
  });
  admin.post('/categories', (req, res) => {
    const name = str(req.body?.name, 60); if (!name) return bad(res, 'Informe o nome.');
    const slug = normalize(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (db.prepare('SELECT 1 FROM categories WHERE slug=?').get(slug)) return bad(res, 'Já existe categoria com este nome.');
    const pos = db.prepare('SELECT COALESCE(MAX(position),0)+1 p FROM categories').get().p;
    db.prepare('INSERT INTO categories(slug,name,icon,color,position) VALUES (?,?,?,?,?)').run(slug, name, str(req.body?.icon, 20) || 'box', /^#[0-9a-f]{6}$/i.test(req.body?.color) ? req.body.color : '#2D2DFF', pos);
    invalidate(); res.json({ slug });
  });
  admin.patch('/categories/:slug', (req, res) => {
    const c = db.prepare('SELECT * FROM categories WHERE slug=?').get(req.params.slug); if (!c) return bad(res, 'Categoria não encontrada.', 404);
    const b = req.body || {};
    db.prepare('UPDATE categories SET name=?,icon=?,color=?,position=?,visible=? WHERE slug=?').run(str(b.name, 60) || c.name, str(b.icon, 20) || c.icon, /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : c.color, Number.isFinite(+b.position) ? +b.position : c.position, b.visible === undefined ? c.visible : (b.visible ? 1 : 0), c.slug);
    invalidate(); res.json({ ok: true });
  });
  admin.post('/categories/:slug/rename-sub', (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const r = db.prepare('UPDATE products SET sub=?,cat_manual=1 WHERE category=? AND sub=?').run(to, req.params.slug, from);
    rebuildGroups(db); invalidate(); res.json({ updated: Number(r.changes) });
  });
  admin.get('/brands', (req, res) => res.json(db.prepare("SELECT brand name, COUNT(*) total, SUM(active) active FROM products WHERE brand IS NOT NULL AND brand<>'' GROUP BY brand ORDER BY total DESC").all()));
  admin.post('/brands/rename', (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const r = db.prepare('UPDATE products SET brand=?,brand_manual=1 WHERE brand=?').run(to, from); invalidate(); res.json({ updated: Number(r.changes) });
  });

  // catálogos personalizados
  const rulesOf = (b) => {
    const arr = (v, n = 500) => Array.isArray(v) ? [...new Set(v.map(x => String(x).slice(0, 120)))].slice(0, n) : [];
    return { categories: arr(b?.categories, 50), subs: arr(b?.subs, 200), items: arr(b?.items, 2000) };
  };
  const catalogOut = (c, s) => { const rules = JSON.parse(c.rules); return { slug: c.slug, title: c.title, note: c.note, enabled: !!c.enabled, views: c.views, createdAt: c.created_at, updatedAt: c.updated_at, rules, count: resolveCatalog(s, rules).length }; };
  admin.get('/catalogs', (req, res) => { const s = getStore(); res.json(db.prepare('SELECT * FROM catalogs ORDER BY created_at DESC').all().map(c => catalogOut(c, s))); });
  admin.post('/catalogs', (req, res) => {
    const title = str(req.body?.title, 100); if (!title) return bad(res, 'Dê um nome ao catálogo.');
    const rules = rulesOf(req.body); const s = getStore();
    if (!resolveCatalog(s, rules).length) return bad(res, 'A seleção não possui nenhum produto ativo.');
    const slug = (s.slugify(title).slice(0, 30) || 'catalogo') + '-' + crypto.randomBytes(3).toString('hex');
    db.prepare('INSERT INTO catalogs(slug,title,note,rules,created_by) VALUES (?,?,?,?,?)').run(slug, title, str(req.body?.note, 400) || null, JSON.stringify(rules), req.user.username);
    res.json(catalogOut(db.prepare('SELECT * FROM catalogs WHERE slug=?').get(slug), s));
  });
  admin.post('/catalogs/preview', (req, res) => res.json({ count: resolveCatalog(getStore(), rulesOf(req.body)).length }));
  admin.patch('/catalogs/:slug', (req, res) => {
    const c = db.prepare('SELECT * FROM catalogs WHERE slug=?').get(req.params.slug); if (!c) return bad(res, 'Catálogo não encontrado.', 404);
    const b = req.body || {}, rules = b.categories || b.subs || b.items ? rulesOf(b) : JSON.parse(c.rules);
    db.prepare('UPDATE catalogs SET title=?,note=?,rules=?,enabled=?,updated_at=CURRENT_TIMESTAMP WHERE slug=?').run(str(b.title, 100) || c.title, b.note === undefined ? c.note : (str(b.note, 400) || null), JSON.stringify(rules), b.enabled === undefined ? c.enabled : (b.enabled ? 1 : 0), c.slug);
    res.json(catalogOut(db.prepare('SELECT * FROM catalogs WHERE slug=?').get(c.slug), getStore()));
  });
  admin.delete('/catalogs/:slug', (req, res) => { db.prepare('DELETE FROM catalogs WHERE slug=?').run(req.params.slug); res.json({ ok: true }); });
  // itens para o seletor do vendedor (já filtrados: só ativos)
  admin.get('/catalog-items', (req, res) => {
    const s = getStore(), q = normalize(req.query.q || ''), cat = req.query.category;
    let list = s.items; if (cat) list = list.filter(i => i.c === cat); if (q) list = list.filter(i => normalize(i.n + ' ' + i.b + ' ' + i.v.map(v => v.sku).join(' ')).includes(q));
    res.json({ total: list.length, items: list.slice(0, 80).map(i => ({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.v.length, img: i.img })), categories: s.categories.map(c => ({ slug: c.slug, name: c.name, count: c.count, subs: c.subs })) });
  });

  // configurações
  admin.get('/settings', (req, res) => res.json(getSettings(db)));
  admin.put('/settings', (req, res) => {
    const b = req.body || {}, up = db.prepare('INSERT INTO settings(k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v');
    const allowed = { store_name: 80, tagline: 120, address: 200, hours: 200, instagram: 60, hero_title: 120, hero_sub: 300 };
    if (b.whatsapp !== undefined) {
      let n = String(b.whatsapp).replace(/\D/g, ''); if (n.length >= 10 && n.length <= 11) n = '55' + n;
      if (!/^\d{12,13}$/.test(n)) return bad(res, 'Número de WhatsApp inválido. Use DDD + número, ex.: (88) 99934-4679.');
      up.run('whatsapp', n);
    }
    for (const [k, max] of Object.entries(allowed)) if (b[k] !== undefined) up.run(k, str(b[k], max));
    if (b.show_prices !== undefined) up.run('show_prices', b.show_prices ? '1' : '0');
    invalidate(); res.json(getSettings(db));
  });
  admin.use((req, res) => bad(res, 'Rota não encontrada.', 404));
  admin.use((err, req, res, next) => { console.error(err); bad(res, err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo muito grande (máx. 10 MB).' : 'Erro interno.', 500); });
  app.use('/api/admin', admin);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  // ---------- páginas / SEO ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const baseUrl = (req) => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const tpl = () => fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
  const money = (v) => v != null ? v.toFixed(2) : null;
  function page(req, res, { title, desc, image, noindex, ld, canonical }) {
    const u = baseUrl(req), site = getStore().pub.store;
    const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${esc(u + canonical)}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(u + (image || '/img/og.jpg'))}"><meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}`;
    res.setHeader('Cache-Control', 'no-cache'); res.type('html').send(tpl().replace('<!--META-->', meta));
  }
  const S = () => getStore();
  app.get('/', (req, res) => { const p = S().pub; page(req, res, { title: `${p.store} | Materiais de construção em Monsenhor Tabosa – CE`, desc: `${p.tagline}. ${S().items.length} produtos, pedido direto pelo WhatsApp. ${p.address}.`, canonical: '/', ld: { '@context': 'https://schema.org', '@type': 'HardwareStore', name: p.store, address: p.address, telephone: '+' + p.whatsapp, url: baseUrl(req), image: baseUrl(req) + '/img/logo.png' } }); });
  app.get('/categoria/:slug/:sub?', (req, res) => { const c = S().categories.find(x => x.slug === req.params.slug); if (!c) return res.status(404).type('html').send(tpl().replace('<!--META-->', '<title>Página não encontrada</title><meta name="robots" content="noindex">')); page(req, res, { title: `${c.name} | ${S().pub.store}`, desc: `${c.count} produtos de ${c.name} na ${S().pub.store}. Escolha as opções e peça pelo WhatsApp.`, canonical: `/categoria/${c.slug}` }); });
  app.get('/produto/:id/:slug?', (req, res) => {
    const it = S().itemById.get(req.params.id);
    if (!it) return res.status(404).type('html').send(tpl().replace('<!--META-->', '<title>Produto indisponível</title><meta name="robots" content="noindex">'));
    const prices = it.v.map(v => v.p).filter(Boolean), cat = S().categories.find(c => c.slug === it.c);
    const ld = { '@context': 'https://schema.org', '@type': 'Product', name: it.n, sku: it.v[0].sku, category: cat?.name, ...(it.b ? { brand: { '@type': 'Brand', name: it.b } } : {}), ...(it.img ? { image: baseUrl(req) + it.img } : {}), ...(prices.length ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: money(Math.min(...prices)), highPrice: money(Math.max(...prices)), offerCount: prices.length, availability: 'https://schema.org/InStock' } } : {}) };
    page(req, res, { title: `${it.n} | ${S().pub.store}`, desc: `${it.n}${it.b ? ' – ' + it.b : ''}. ${it.v.length > 1 ? it.v.length + ' opções disponíveis. ' : ''}Peça pelo WhatsApp na ${S().pub.store}.`, image: it.img, canonical: `/produto/${it.id}/${S().slugify(it.n)}`, ld });
  });
  app.get(['/c/:slug', '/c/:slug/*'], (req, res) => { const c = db.prepare('SELECT title FROM catalogs WHERE slug=? AND enabled=1').get(req.params.slug); page(req, res, { title: `${c ? c.title : 'Catálogo'} | ${S().pub.store}`, desc: 'Catálogo selecionado pelo nosso vendedor.', noindex: true }); });
  app.get(['/carrinho', '/busca', '/ofertas'], (req, res) => page(req, res, { title: `${S().pub.store}`, desc: S().pub.tagline, noindex: req.path === '/carrinho', canonical: req.path }));
  app.get('/admin', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.sendFile(path.join(PUB, 'admin.html')); });
  app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /c/\nDisallow: /carrinho\nSitemap: ${baseUrl(req)}/sitemap.xml\n`));
  app.get('/sitemap.xml', (req, res) => {
    const u = baseUrl(req), s = S(), urls = ['/', ...s.categories.map(c => `/categoria/${c.slug}`), ...s.items.map(i => `/produto/${i.id}/${s.slugify(i.n)}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(u + x)}</loc></url>`).join('')}</urlset>`);
  });
  app.use(express.static(PUB, { maxAge: isProd ? '7d' : 0, index: false, extensions: [] }));
  app.use((req, res) => res.status(404).type('html').send(tpl().replace('<!--META-->', '<title>Página não encontrada</title><meta name="robots" content="noindex">')));
  return { app, invalidate };
}

export async function ensureAdmin(db) {
  if (db.prepare('SELECT COUNT(*) n FROM users').get().n) return null;
  const username = (process.env.ADMIN_USER || 'admin').toLowerCase();
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  const { hash, salt } = await hashPassword(pw);
  db.prepare('INSERT INTO users(username,pass_hash,salt,must_change) VALUES (?,?,?,?)').run(username, hash, salt, process.env.ADMIN_PASSWORD ? 0 : 1);
  return { username, password: process.env.ADMIN_PASSWORD ? null : pw };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const db = openDb();
  const first = await ensureAdmin(db);
  if (first) {
    console.log('\n=== PRIMEIRO ACESSO AO PAINEL (/admin) ===');
    console.log(`Usuário: ${first.username}`);
    console.log(first.password ? `Senha temporária: ${first.password}  (será exigida a troca no primeiro login)` : 'Senha definida pela variável ADMIN_PASSWORD.');
    console.log('==========================================\n');
  }
  const seedFile = process.env.PRODUCTS_FILE || path.join(DATA_DIR, 'produtos.xlsx');
  if (!db.prepare('SELECT COUNT(*) n FROM products').get().n && fs.existsSync(seedFile)) {
    const { records, errors } = mapRecords(await readRows(fs.readFileSync(seedFile), seedFile));
    const sum = applyImport(db, records, { filename: path.basename(seedFile), user: 'inicializacao' });
    console.log(`Catálogo importado de ${seedFile}: ${sum.created} produtos (${sum.newActive} ativos), ${errors.length} linhas com erro.`);
  }
  if (!db.prepare('SELECT COUNT(*) n FROM products').get().n) console.log('Banco sem produtos. Importe a planilha: npm run seed -- caminho/planilha.xlsx  (ou pelo painel > Importar).');
  const { app } = createApp(db);
  const port = +process.env.PORT || 3000;
  app.listen(port, () => console.log(`Loja no ar: http://localhost:${port}  |  Painel: http://localhost:${port}/admin`));
}
