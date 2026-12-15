import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getSettings, bumpVersion, getVersion } from './lib/db.mjs';
import { buildStore, resolveCatalog } from './lib/store.mjs';
import * as Q from './lib/query.mjs';
import { addToLibrary, usageMap, detach, removeFile } from './lib/media.mjs';
import { saleModel, issuesOf, UNIT_INFO, boxOf, round2 } from './lib/sale.mjs';
import { hashPassword, verifyPassword, createSession, getSession, destroySession, destroyUserSessions, loginThrottle, strongEnough, SESSION_TTL } from './lib/auth.mjs';
import { readRows, mapRecords, applyImport, rebuildGroups, reclassifyAll } from './lib/importer.mjs';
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
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors " + (req.path === '/catalogo/_previa' ? "'self'" : "'none'") + "; form-action 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', req.path === '/catalogo/_previa' ? 'SAMEORIGIN' : 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  // registro de eventos de segurança (sem senhas, tokens ou conteúdo de mensagens); retenção de 6 meses
  const seclog = async (evento, ip, detalhe) => { try { await db.run('INSERT INTO security_log(evento,ip,detalhe) VALUES ($1,$2,$3)', [evento, String(ip || '').slice(0, 64), String(detalhe || '').slice(0, 120)]); if (Math.random() < 0.02) await db.run("DELETE FROM security_log WHERE ts < now() - interval '180 days'"); } catch (e) { console.error('seclog', e.message); } };
  const cookie = (req, n) => (req.headers.cookie || '').split(/;\s*/).map(c => c.split('=')).find(c => c[0] === n)?.[1];
  const setCookie = (res, token, maxAge) => res.setHeader('Set-Cookie', `kk_sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAge / 1000)}${isProd ? '; Secure' : ''}`);

  // ---------- API pública (enxuta, paginada e com cache de CDN) ----------
  // Respostas da loja podem ficar em cache por 60 s (e servir "velhas" por até 5 min enquanto atualizam em segundo plano).
  // Nada administrativo passa por aqui. Catálogos personalizados e carrinho nunca são guardados em cache.
  const CACHE_PUBLIC = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';
  // Canal do titular (LGPD): grava a solicitação; o conteúdo não vai para logs
  const TIPOS = ['acesso', 'correcao', 'exclusao', 'revogacao', 'informacao', 'outro'];
  app.post('/api/titular', wrap(async (req, res) => {
    const b = req.body || {}, str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
    const tipo = str(b.tipo, 20), nome = str(b.nome, 120), contato = str(b.contato, 160), mensagem = str(b.mensagem, 2000);
    if (str(b.site, 50)) return res.json({ ok: true }); // isca anti-robô (campo oculto)
    if (!TIPOS.includes(tipo) || nome.length < 2 || contato.length < 5) return res.status(400).json({ error: 'Preencha tipo de pedido, nome e um contato (WhatsApp ou e-mail).' });
    const recent = (await db.get("SELECT COUNT(*) n FROM security_log WHERE evento='titular' AND ip=$1 AND ts > now() - interval '1 hour'", [req.ip])).n;
    if (Number(recent) >= 5) return res.status(429).json({ error: 'Muitos envios seguidos. Tente de novo mais tarde ou fale pelo WhatsApp.' });
    const r = await db.get('INSERT INTO privacy_requests(tipo,nome,contato,mensagem) VALUES ($1,$2,$3,$4) RETURNING id', [tipo, nome, contato, mensagem]);
    await seclog('titular', req.ip, `pedido ${r.id} (${tipo})`);
    res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true, protocolo: r.id });
  }));
  // Jogo Empilha Tijolos: ranking semanal (semana começa na segunda, horário de Brasília). Pontuação vem do navegador e não é verificável.
  const weekKey = (d = new Date()) => { const t = new Date(d.getTime() - 3 * 3600e3); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  const rankingOf = async (week) => (await db.all('SELECT name, MAX(score) AS score FROM game_scores WHERE week=$1 GROUP BY name ORDER BY score DESC, MIN(created_at) ASC LIMIT 10', [week])).map(r => ({ nome: r.name, andares: Number(r.score) }));
  app.get('/api/game/ranking', wrap(async (req, res) => { const week = weekKey(); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20, stale-while-revalidate=60'); res.json({ semana: week, top: await rankingOf(week) }); }));
  app.post('/api/game/score', wrap(async (req, res) => {
    const b = req.body || {}, nome = (typeof b.nome === 'string' ? b.nome : '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14), score = Number(b.score);
    if (nome.length < 2 || !Number.isInteger(score) || score < 1 || score > 300) return res.status(400).json({ error: 'Digite um apelido de 2 a 14 letras e jogue uma partida válida.' });
    const recent = (await db.get("SELECT COUNT(*) n FROM game_scores WHERE ip=$1 AND created_at > now() - interval '1 hour'", [String(req.ip || '').slice(0, 64)])).n;
    if (Number(recent) >= 8) return res.status(429).json({ error: 'Muitos envios seguidos. Tente de novo mais tarde.' });
    const week = weekKey();
    await db.run('INSERT INTO game_scores(week,name,score,ip) VALUES ($1,$2,$3,$4)', [week, nome, score, String(req.ip || '').slice(0, 64)]);
    if (Math.random() < 0.02) await db.run("DELETE FROM game_scores WHERE created_at < now() - interval '120 days'");
    res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true, semana: week, top: await rankingOf(week) });
  }));
  app.get('/api/health', wrap(async (req, res) => { await db.get('SELECT 1 ok'); res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true }); }));
  // escopo: loja inteira ou itens de um catálogo ativo (?c=slug). Catálogo desativado => 404 (nunca mostra o que foi desativado).
  async function scope(req, res) {
    const store = await getStore(), slug = req.query.c;
    if (!slug) { res.setHeader('Cache-Control', CACHE_PUBLIC); return { store, items: store.items, catalog: null }; }
    let catalog;
    if (String(slug) === '_previa') {
      const who = await getSession(db, cookie(req, 'kk_sid'));
      const row = who && await db.get('SELECT v FROM settings WHERE k=$1', ['catalog_preview:' + who.id]);
      if (row) { const d = JSON.parse(row.v); catalog = { slug: '_previa', title: d.title || 'Novo catálogo', note: d.note || null, rules: d.rules, cover: d.cover || null, enabled: true }; }
    } else catalog = await db.get('SELECT * FROM catalogs WHERE slug=$1', [String(slug)]);
    if (catalog && !catalog.enabled && !(await getSession(db, cookie(req, 'kk_sid')))) catalog = null; // rascunho: só o vendedor logado vê
    if (!catalog) { res.status(404).json({ error: 'Catálogo não encontrado ou desativado.' }); return null; }
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
    return { store, items: Q.scopeOf(store, catalog), catalog };
  }
  const banners = async () => (await db.all('SELECT id,title,image,link FROM banners WHERE active AND image IS NOT NULL ORDER BY position,id')).map(b => ({ id: b.id, t: b.title, img: `/media/p/${b.image}`, th: `/media/t/${b.image}`, link: b.link || null }));
  async function homePayload(sc) {
    const data = Q.home(sc.store, sc.items, !!sc.catalog);
    if (sc.catalog) data.catalog = { slug: sc.catalog.slug, title: sc.catalog.title, note: sc.catalog.note, cover: sc.catalog.cover ? `/media/p/${sc.catalog.cover}` : null, theme: sc.catalog.rules?.theme || null };
    else data.banners = await banners();
    return data;
  }
  app.get('/api/home', wrap(async (req, res) => {
    const sc = await scope(req, res); if (!sc) return;
    if (sc.catalog && sc.catalog.slug !== '_previa') db.run('UPDATE catalogs SET views=views+1 WHERE slug=$1', [sc.catalog.slug]).catch(() => {});
    res.json(await homePayload(sc));
  }));
  app.get('/api/lista', wrap(async (req, res) => { const sc = await scope(req, res); if (!sc) return; res.json(Q.list(sc.store, sc.items, { ...req.query, manual: sc.catalog?.rules?.order === 'manual' || sc.catalog?.rules?.group === 'cat' })); }));
  app.get('/api/sugestoes', wrap(async (req, res) => { const sc = await scope(req, res); if (!sc) return; res.json(Q.suggest(sc.store, sc.items, req.query.q)); }));
  app.get('/api/produto/:id', wrap(async (req, res) => {
    const sc = await scope(req, res); if (!sc) return;
    const r = Q.product(sc.store, sc.items, String(req.params.id));
    if (!r) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).json({ error: 'Produto indisponível.' }); }
    res.json(r);
  }));
  app.post('/api/carrinho', wrap(async (req, res) => {
    const skus = Array.isArray(req.body?.skus) ? req.body.skus.map(String) : [];
    res.setHeader('Cache-Control', 'no-store'); res.json(Q.cartCheck(await getStore(), skus));
  }));

  // ---------- mídia (guardada no banco; nomes únicos => cache imutável na CDN e no navegador) ----------
  app.get('/media/:kind(p|t)/:file', wrap(async (req, res) => {
    const m = await db.get('SELECT data, ctype FROM media WHERE name=$1', [`${req.params.kind}/${req.params.file}`]);
    if (!m) return res.status(404).end();
    res.setHeader('Content-Type', m.ctype); res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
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
    if (!ok) { await t.fail(); await seclog('login_falhou', req.ip, 'admin'); return res.status(401).json({ error: 'Usuário ou senha incorretos.' }); }
    await t.ok(); await seclog('login_ok', req.ip, u.username);
    const { token, csrf } = await createSession(db, u.id);
    setCookie(res, token, SESSION_TTL);
    res.json({ user: u.username, csrf, mustChange: !!u.must_change });
  }));
  admin.post('/logout', auth, wrap(async (req, res) => { await destroySession(db, req.token); setCookie(res, '', 0); res.json({ ok: true }); }));
  admin.get('/titular', auth, wrap(async (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ pedidos: await db.all('SELECT id, ts, tipo, nome, contato, mensagem, status FROM privacy_requests ORDER BY id DESC LIMIT 200'), eventos: await db.all('SELECT id, ts, evento, ip, detalhe FROM security_log ORDER BY id DESC LIMIT 100') }); }));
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
    const hid = await db.get("SELECT COALESCE(SUM(CASE WHEN active AND category=$1 THEN 1 ELSE 0 END),0)::int hidden FROM products", ['revisao-pendente']);
    p.hidden = hid.hidden; p.visible = p.active - hid.hidden; // 'visible' = o que a vitrine realmente mostra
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
    await db.run(`UPDATE products SET ${[...new Set(sets)].join(',')},updated_at=now() WHERE sku=${p(old.sku)}`, a);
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

  // ---------- biblioteca de mídia ----------
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 20 } });
  const isFile = async (f) => !!(await db.get('SELECT 1 x FROM media_files WHERE file=$1', [f]));
  const itemOut = (r, uses) => ({ id: r.id, file: r.file, name: r.name, folder: r.folder, w: r.w, h: r.h, bytes: r.bytes, orig: r.orig_name, createdAt: r.created_at, url: `/media/p/${r.file}`, thumb: `/media/t/${r.file}`, uses: uses || undefined });
  admin.get('/media', wrap(async (req, res) => {
    const { a, p } = P(), w = [];
    if (req.query.folder) w.push(`folder=${p(String(req.query.folder))}`);
    if (req.query.q) w.push(`(LOWER(name) LIKE ${p('%' + String(req.query.q).toLowerCase().replace(/[%_]/g, '') + '%')} OR LOWER(orig_name) LIKE ${p('%' + String(req.query.q).toLowerCase().replace(/[%_]/g, '') + '%')})`);
    const use = await usageMap(db);
    let rows = await db.all(`SELECT * FROM media_files ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY created_at DESC, id DESC`, a);
    if (req.query.unused === '1') rows = rows.filter(r => !use.has(r.file));
    const page = Math.max(1, +req.query.page || 1), size = Math.min(96, +req.query.size || 48);
    const folders = await db.all('SELECT f.slug, f.name, f.builtin, (SELECT COUNT(*)::int FROM media_files m WHERE m.folder=f.slug) n FROM media_folders f ORDER BY position, name');
    const unusedTotal = (await db.all('SELECT file FROM media_files')).filter(r => !use.has(r.file)).length;
    res.json({ total: rows.length, page, size, unusedTotal, folders, items: rows.slice((page - 1) * size, page * size).map(r => itemOut(r, use.get(r.file) || [])) });
  }));
  admin.get('/media/item/:id', wrap(async (req, res) => {
    const r = await db.get('SELECT * FROM media_files WHERE id=$1', [+req.params.id]); if (!r) return bad(res, 'Arquivo não encontrado.', 404);
    res.json(itemOut(r, (await usageMap(db)).get(r.file) || []));
  }));
  admin.post('/media', upload.single('file'), wrap(async (req, res) => {
    if (!req.file) return bad(res, 'Envie um arquivo de imagem.');
    try {
      const { item, duplicate } = await addToLibrary(db, { buf: req.file.buffer, origName: req.file.originalname, folder: str(req.body?.folder, 60) || 'outros', name: str(req.body?.name, 120) });
      if (!duplicate) await invalidate();
      res.json({ duplicate, item: itemOut(item) });
    } catch (e) { bad(res, e.message.startsWith('Input') || /unsupported|corrupt|bad|invalid/i.test(e.message) ? 'Arquivo de imagem inválido ou corrompido.' : e.message); }
  }));
  // foto nomeada com o SKU (000123.jpg = principal; 000123_2.jpg = galeria): envia para a biblioteca e associa ao produto
  admin.post('/media/by-sku', upload.single('file'), wrap(async (req, res) => {
    if (!req.file) return bad(res, 'Envie um arquivo de imagem.');
    const stem = path.parse(req.file.originalname).name.trim(), m = stem.match(/^(.+?)_(\d{1,2})$/);
    const sku = m && !(await db.get('SELECT 1 x FROM products WHERE sku=$1', [stem])) ? m[1] : stem, isGal = sku !== stem;
    const p = await db.get('SELECT sku,name,category,image,gallery FROM products WHERE sku=$1', [sku]);
    if (!p) return bad(res, `Nenhum produto com o código ${sku}.`, 404);
    const folder = p.category === 'tintas' ? 'tintas-e-cores' : p.category === 'pisos-revestimentos' ? 'pisos-e-revestimentos' : p.category === 'ferramentas' ? 'ferramentas' : 'produtos';
    try {
      const { item } = await addToLibrary(db, { buf: req.file.buffer, origName: req.file.originalname, folder, name: `${p.sku} ${p.name}`.slice(0, 120) });
      if (isGal) { const g = Array.isArray(p.gallery) ? p.gallery : []; if (g.length >= 8) return bad(res, 'Galeria cheia (8 fotos).'); if (!g.includes(item.file)) await db.run('UPDATE products SET gallery=$1::jsonb,updated_at=now() WHERE sku=$2', [JSON.stringify([...g, item.file]), p.sku]); }
      else await db.run('UPDATE products SET image=$1,image_source=COALESCE($2,image_source),updated_at=now() WHERE sku=$3', [item.file, str(req.body?.source, 300) || null, p.sku]);
      await invalidate(); res.json({ sku: p.sku, gallery: isGal, item: itemOut(item) });
    } catch (e) { bad(res, e.message); }
  }));
  admin.patch('/media/:id', wrap(async (req, res) => {
    const r = await db.get('SELECT * FROM media_files WHERE id=$1', [+req.params.id]); if (!r) return bad(res, 'Arquivo não encontrado.', 404);
    const name = req.body?.name !== undefined ? str(req.body.name, 120) : r.name; if (!name) return bad(res, 'Informe um nome.');
    let folder = r.folder;
    if (req.body?.folder !== undefined) { if (!(await db.get('SELECT 1 x FROM media_folders WHERE slug=$1', [req.body.folder]))) return bad(res, 'Pasta inexistente.'); folder = req.body.folder; }
    await db.run('UPDATE media_files SET name=$1, folder=$2, updated_at=now() WHERE id=$3', [name, folder, r.id]);
    res.json(itemOut(await db.get('SELECT * FROM media_files WHERE id=$1', [r.id]), (await usageMap(db)).get(r.file) || []));
  }));
  // exclusão: arquivo em uso só é removido com force=1 (as referências são desfeitas)
  admin.post('/media/delete', wrap(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger).slice(0, 500) : [];
    if (!ids.length) return bad(res, 'Nenhum arquivo selecionado.');
    const rows = await db.all('SELECT * FROM media_files WHERE id = ANY($1::int[])', [ids]), use = await usageMap(db);
    const inUse = rows.filter(r => use.has(r.file));
    if (inUse.length && !req.body.force) return res.status(409).json({ error: `${inUse.length} arquivo(s) estão em uso.`, inUse: inUse.map(r => ({ id: r.id, name: r.name, uses: use.get(r.file) })) });
    for (const r of rows) { if (use.has(r.file)) await detach(db, r.file); await removeFile(db, r.file); }
    await rebuildGroups(db); await invalidate(); res.json({ deleted: rows.length });
  }));
  admin.post('/media-folders', wrap(async (req, res) => {
    const name = str(req.body?.name, 40); if (!name) return bad(res, 'Informe o nome da pasta.');
    const slug = normalize(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug || await db.get('SELECT 1 x FROM media_folders WHERE slug=$1', [slug])) return bad(res, 'Já existe uma pasta com este nome.');
    await db.run('INSERT INTO media_folders(slug,name,position) VALUES ($1,$2,(SELECT COALESCE(MAX(position),0)+1 FROM media_folders))', [slug, name]); res.json({ slug, name });
  }));
  // associações (sempre por arquivo da biblioteca: nada é copiado)
  admin.put('/products/:sku/media', wrap(async (req, res) => {
    const p = await db.get('SELECT sku FROM products WHERE sku=$1', [req.params.sku]); if (!p) return bad(res, 'Produto não encontrado.', 404);
    const sets = [], { a, p: pp } = P();
    if (req.body?.image !== undefined) { if (req.body.image !== null && !(await isFile(req.body.image))) return bad(res, 'Imagem não encontrada na biblioteca.'); sets.push(`image=${pp(req.body.image)}`); }
    if (req.body?.gallery !== undefined) {
      const g = Array.isArray(req.body.gallery) ? [...new Set(req.body.gallery.map(String))].slice(0, 8) : null; if (!g) return bad(res, 'Galeria inválida.');
      for (const f of g) if (!(await isFile(f))) return bad(res, 'Imagem da galeria não encontrada na biblioteca.');
      sets.push(`gallery=${pp(JSON.stringify(g))}::jsonb`);
    }
    if (!sets.length) return bad(res, 'Nada para atualizar.');
    await db.run(`UPDATE products SET ${sets.join(',')},updated_at=now() WHERE sku=${pp(p.sku)}`, a); await invalidate();
    const r = await db.get('SELECT image,gallery FROM products WHERE sku=$1', [p.sku]); res.json({ image: r.image, gallery: r.gallery });
  }));
  admin.get('/banners', wrap(async (req, res) => res.json(await db.all('SELECT id,title,image,link,position,active FROM banners ORDER BY position,id'))));
  admin.post('/banners', wrap(async (req, res) => {
    const title = str(req.body?.title, 100); if (!title) return bad(res, 'Dê um título ao banner.');
    const img = req.body?.image || null; if (img && !(await isFile(img))) return bad(res, 'Imagem não encontrada na biblioteca.');
    const link = str(req.body?.link, 300) || null; if (link && !/^(\/|https?:\/\/)/.test(link)) return bad(res, 'O link deve começar com / ou https://');
    const r = await db.get('INSERT INTO banners(title,image,link,position) VALUES ($1,$2,$3,(SELECT COALESCE(MAX(position),0)+1 FROM banners)) RETURNING id', [title, img, link]); await invalidate(); res.json({ id: r.id });
  }));
  admin.patch('/banners/:id', wrap(async (req, res) => {
    const b = await db.get('SELECT * FROM banners WHERE id=$1', [+req.params.id]); if (!b) return bad(res, 'Banner não encontrado.', 404);
    const img = req.body?.image === undefined ? b.image : req.body.image; if (img && !(await isFile(img))) return bad(res, 'Imagem não encontrada na biblioteca.');
    const link = req.body?.link === undefined ? b.link : (str(req.body.link, 300) || null); if (link && !/^(\/|https?:\/\/)/.test(link)) return bad(res, 'O link deve começar com / ou https://');
    await db.run('UPDATE banners SET title=$1,image=$2,link=$3,position=$4,active=$5 WHERE id=$6', [str(req.body?.title, 100) || b.title, img, link, req.body?.position === undefined ? b.position : +req.body.position, req.body?.active === undefined ? b.active : !!req.body.active, b.id]); await invalidate(); res.json({ ok: true });
  }));
  admin.delete('/banners/:id', wrap(async (req, res) => { await db.run('DELETE FROM banners WHERE id=$1', [+req.params.id]); await invalidate(); res.json({ ok: true }); }));
  admin.post('/brands/logo', wrap(async (req, res) => {
    const brand = str(req.body?.brand, 80), file = req.body?.file || null; if (!brand) return bad(res, 'Informe a marca.');
    if (file && !(await isFile(file))) return bad(res, 'Imagem não encontrada na biblioteca.');
    if (file) await db.run('INSERT INTO settings(k,v) VALUES ($1,$2) ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v', ['brand_logo:' + brand, file]); else await db.run('DELETE FROM settings WHERE k=$1', ['brand_logo:' + brand]);
    await invalidate(); res.json({ ok: true });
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
      out.push([r.sku, r.name_src, r.unit_src || r.unit, r.price ?? '', sm.unit, boxOf(pr) ?? '', r.price_basis ?? '', sm.price ?? '', issuesOf(pr).map(i => i.code).join(',')]);
    }
    sendCsv(res, 'auditoria-unidades-precos.csv', ['sku', 'descricao_original', 'unidade_original', 'preco_original', 'unidade_de_venda', 'm2_por_caixa', 'base_do_preco', 'preco_unidade_de_venda', 'pendencias'], out);
  }));

  // classificação por categoria: revisão e reaplicação das regras (sem apagar nem desativar nada)
  admin.get('/classification', wrap(async (req, res) => {
    const cats = await db.all('SELECT c.slug,c.name,c.visible,(SELECT count(*)::int FROM products p WHERE p.category=c.slug) n,(SELECT count(*)::int FROM products p WHERE p.category=c.slug AND p.active) active FROM categories c ORDER BY c.position');
    const pending = await db.all("SELECT sku,name_src,unit,ncm,active FROM products WHERE category='revisao-pendente' ORDER BY name_src LIMIT 500");
    res.json({ categories: cats, pending });
  }));
  admin.get('/classification.csv', wrap(async (req, res) => {
    const rows = await db.all('SELECT p.sku,p.name_src,p.unit,p.unit_src,p.ncm,p.active,c.name cat,p.sub,p.cat_manual FROM products p LEFT JOIN categories c ON c.slug=p.category ORDER BY c.position,p.sub,p.name_src');
    sendCsv(res, 'classificacao-produtos.csv', ['sku', 'descricao_original', 'unidade_original', 'ncm', 'ativo', 'categoria', 'subcategoria', 'ajuste_manual'], rows.map(r => [r.sku, r.name_src, r.unit_src || r.unit, r.ncm ?? '', r.active ? 'sim' : 'nao', r.cat, r.sub ?? '', r.cat_manual ? 'sim' : 'nao']));
  }));
  admin.post('/reclassify', wrap(async (req, res) => {
    const r = await reclassifyAll(db, { dryRun: req.body?.dryRun !== false });
    if (req.body?.dryRun === false) await invalidate();
    res.json({ applied: req.body?.dryRun === false, ...r, moves: r.moves.slice(0, 80) });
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
    let image = c.image; if (b.image !== undefined) { image = b.image || null; if (image && !(await isFile(image))) return bad(res, 'Imagem não encontrada na biblioteca.'); }
    await db.run('UPDATE categories SET name=$1,icon=$2,color=$3,position=$4,visible=$5,image=$7 WHERE slug=$6', [str(b.name, 60) || c.name, str(b.icon, 20) || c.icon, /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : c.color, Number.isFinite(+b.position) ? +b.position : c.position, b.visible === undefined ? c.visible : !!b.visible, c.slug, image]);
    await invalidate(); res.json({ ok: true });
  }));
  admin.post('/categories/:slug/rename-sub', wrap(async (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const n = await db.run('UPDATE products SET sub=$1,cat_manual=true WHERE category=$2 AND sub=$3', [to, req.params.slug, from]);
    await rebuildGroups(db); await invalidate(); res.json({ updated: n });
  }));
  // ---------- subcategorias (somente painel; a vitrine pública não muda) ----------
  // A subcategoria de cada produto continua sendo o campo products.sub; a tabela guarda ordem, situação e subcategorias ainda vazias.
  const subList = async () => {
    const cats = await db.all('SELECT slug,name,position FROM categories ORDER BY position');
    const used = await db.all('SELECT category, sub name, COUNT(*)::int total, SUM(CASE WHEN active THEN 1 ELSE 0 END)::int active FROM products WHERE sub IS NOT NULL AND sub<>\'\' GROUP BY category, sub');
    const meta = new Map((await db.all('SELECT * FROM subcategories')).map(r => [r.category + '::' + r.name, r]));
    const rows = new Map();
    for (const u of used) rows.set(u.category + '::' + u.name, { category: u.category, name: u.name, total: u.total, active_n: u.active });
    for (const m of meta.values()) if (!rows.has(m.category + '::' + m.name)) rows.set(m.category + '::' + m.name, { category: m.category, name: m.name, total: 0, active_n: 0 });
    const catIdx = new Map(cats.map(c => [c.slug, c])), cards = new Map();
    for (const it of (await getStore()).items) if (it.s) cards.set(it.c + '::' + it.s, (cards.get(it.c + '::' + it.s) || 0) + 1);
    return [...rows.values()].filter(r => catIdx.has(r.category)).map(r => { const m = meta.get(r.category + '::' + r.name); return { ...r, cards: cards.get(r.category + '::' + r.name) || 0, categoryName: catIdx.get(r.category).name, catPos: catIdx.get(r.category).position, position: m ? m.position : 999, active: m ? !!m.active : true }; })
      .sort((a, b) => a.catPos - b.catPos || a.position - b.position || a.name.localeCompare(b.name, 'pt-BR'));
  };
  const subOk = async (category, name) => { if (!(await db.get('SELECT 1 x FROM categories WHERE slug=$1', [category]))) return 'Categoria inválida.'; if (!name || name.length < 2) return 'Informe o nome da subcategoria (mínimo 2 letras).'; return null; };
  const subUp = (category, name, position, active) => db.run('INSERT INTO subcategories(category,name,position,active) VALUES ($1,$2,$3,$4) ON CONFLICT(category,name) DO UPDATE SET position=EXCLUDED.position, active=EXCLUDED.active', [category, name, position, active]);
  admin.get('/subcategories', wrap(async (req, res) => {
    const q = normalize(req.query.q || ''), cat = req.query.category;
    res.json((await subList()).filter(r => (!cat || r.category === cat) && (!q || normalize(r.name + ' ' + r.categoryName).includes(q))));
  }));
  admin.post('/subcategories', wrap(async (req, res) => {
    const category = str(req.body?.category, 60), name = str(req.body?.name, 80), err = await subOk(category, name); if (err) return bad(res, err);
    const all = await subList(); if (all.some(r => r.category === category && normalize(r.name) === normalize(name))) return bad(res, 'Já existe uma subcategoria com este nome nesta categoria.');
    const pos = Math.max(0, ...all.filter(r => r.category === category).map(r => r.position === 999 ? 0 : r.position)) + 1;
    await subUp(category, name, pos, true); await invalidate(); res.json({ ok: true });
  }));
  admin.put('/subcategories/item', wrap(async (req, res) => {
    const b = req.body || {}, category = str(b.category, 60), name = str(b.name, 80), err = await subOk(category, name); if (err) return bad(res, err);
    const cur = (await subList()).find(r => r.category === category && r.name === name); if (!cur) return bad(res, 'Subcategoria não encontrada.', 404);
    let target = name; const nn = b.newName === undefined ? null : str(b.newName, 80);
    if (nn && nn !== name) {
      if (nn.length < 2) return bad(res, 'Nome muito curto.');
      if ((await subList()).some(r => r.category === category && r.name !== name && normalize(r.name) === normalize(nn))) return bad(res, 'Já existe uma subcategoria com este nome nesta categoria.');
      await db.run('UPDATE products SET sub=$1,cat_manual=true WHERE category=$2 AND sub=$3', [nn, category, name]);
      await db.run('DELETE FROM subcategories WHERE category=$1 AND name=$2', [category, name]); target = nn; await rebuildGroups(db);
    }
    await subUp(category, target, Number.isFinite(+b.position) ? +b.position : cur.position, b.active === undefined ? cur.active : !!b.active);
    await invalidate(); res.json({ ok: true, name: target });
  }));
  admin.put('/subcategories/order', wrap(async (req, res) => {
    const category = str(req.body?.category, 60), names = Array.isArray(req.body?.names) ? req.body.names.map(n => String(n).slice(0, 80)) : [];
    const all = (await subList()).filter(r => r.category === category); if (!all.length) return bad(res, 'Categoria sem subcategorias.');
    let i = 0; for (const n of names) { const r = all.find(x => x.name === n); if (r) await subUp(category, n, ++i, r.active); }
    await invalidate(); res.json({ ok: true });
  }));
  admin.post('/subcategories/delete', wrap(async (req, res) => {
    const category = str(req.body?.category, 60), name = str(req.body?.name, 80);
    const cur = (await subList()).find(r => r.category === category && r.name === name); if (!cur) return bad(res, 'Subcategoria não encontrada.', 404);
    if (cur.total > 0) return bad(res, `Esta subcategoria tem ${cur.total} produto(s). Mova os produtos para outra subcategoria ou desative-a.`);
    await db.run('DELETE FROM subcategories WHERE category=$1 AND name=$2', [category, name]); await invalidate(); res.json({ ok: true });
  }));
  // associa (ou remove) produtos de uma subcategoria; só aceita produtos da mesma categoria
  admin.post('/subcategories/assign', wrap(async (req, res) => {
    const category = str(req.body?.category, 60), name = str(req.body?.name, 80), remove = !!req.body?.remove, err = await subOk(category, name); if (err) return bad(res, err);
    const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids.map(String).slice(0, 5000) : []); if (!ids.size) return bad(res, 'Selecione ao menos um produto.');
    const skus = []; for (const it of (await getStore()).items) if (ids.has(it.id) && it.c === category) for (const v of it.v) skus.push(v.sku);
    if (!skus.length) return bad(res, 'Nenhum dos produtos selecionados pertence a esta categoria.');
    if (!remove && !(await subList()).some(r => r.category === category && r.name === name)) await subUp(category, name, 999, true);
    const pp = P(), ph = skus.map(k => pp.p(k)).join(',');
    const n = await db.run(`UPDATE products SET sub=${pp.p(remove ? null : name)},cat_manual=true WHERE category=${pp.p(category)} AND sku IN (${ph})`, pp.a);
    await rebuildGroups(db); await invalidate(); res.json({ updated: n });
  }));
  // árvore para o seletor de catálogos: categorias e subcategorias ativas com a contagem real da vitrine
  admin.get('/catalog-tree', wrap(async (req, res) => {
    const s = await getStore(), meta = await subList(), out = [];
    for (const c of s.categories) {
      const cnt = new Map(); for (const it of s.items) if (it.c === c.slug && it.s) cnt.set(it.s, (cnt.get(it.s) || 0) + 1);
      const subs = [...cnt].map(([name, count]) => { const m = meta.find(r => r.category === c.slug && r.name === name); return { name, count, position: m ? m.position : 999, active: m ? m.active : true }; })
        .filter(x => x.active).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR'));
      out.push({ slug: c.slug, name: c.name, count: c.count, subs });
    }
    res.json(out);
  }));
  admin.get('/brands', wrap(async (req, res) => res.json(await db.all("SELECT brand name, COUNT(*)::int total, SUM(CASE WHEN active THEN 1 ELSE 0 END)::int active FROM products WHERE brand IS NOT NULL AND brand<>'' GROUP BY brand ORDER BY total DESC"))));
  admin.post('/brands/rename', wrap(async (req, res) => {
    const from = str(req.body?.from, 80), to = str(req.body?.to, 80); if (!from || !to) return bad(res, 'Informe os nomes.');
    const n = await db.run('UPDATE products SET brand=$1,brand_manual=true WHERE brand=$2', [to, from]); await invalidate(); res.json({ updated: n });
  }));

  // ---------- catálogos personalizados: a mesma loja, só com a seleção do vendedor ----------
  const rulesOf = (b) => {
    const arr = (v, n = 500) => Array.isArray(v) ? [...new Set(v.map(x => String(x).slice(0, 120)))].slice(0, n) : [];
    return { categories: arr(b?.categories, 50), subs: arr(b?.subs, 200), items: arr(b?.items, 3000), ...(b?.order === 'manual' ? { order: 'manual' } : {}), ...(b?.group === 'cat' ? { group: 'cat' } : {}), ...(['azul', 'amarelo', 'vermelho', 'marinho'].includes(b?.theme) ? { theme: b.theme } : {}) };
  };
  const catalogOut = (c, s) => ({ slug: c.slug, title: c.title, note: c.note, enabled: !!c.enabled, views: c.views, createdAt: c.created_at, updatedAt: c.updated_at, rules: c.rules, selected: (c.rules.items || []).length, cover: c.cover || null, count: resolveCatalog(s, c.rules).length, path: `/catalogo/${c.slug}` });
  async function uniqueSlug(s, title) {
    const base = s.slugify(title).slice(0, 40) || 'catalogo';
    for (let n = 1; n < 100; n++) { const slug = n === 1 ? base : `${base}-${n}`; if (!(await db.get('SELECT 1 x FROM catalogs WHERE slug=$1', [slug]))) return slug; }
    return `${base}-${crypto.randomBytes(3).toString('hex')}`;
  }
  admin.get('/catalogs', wrap(async (req, res) => { const s = await getStore(); res.json((await db.all('SELECT * FROM catalogs ORDER BY created_at DESC')).map(c => catalogOut(c, s))); }));
  // detalhe para edição: a seleção atual com nome e foto de cada produto
  admin.get('/catalogs/:slug', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM catalogs WHERE slug=$1', [req.params.slug]); if (!c) return bad(res, 'Catálogo não encontrado.', 404);
    const s = await getStore(), items = resolveCatalog(s, c.rules).map(i => ({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.v.length, img: i.img }));
    res.json({ ...catalogOut(c, s), items });
  }));
  admin.post('/catalogs', wrap(async (req, res) => {
    const title = str(req.body?.title, 100); if (!title) return bad(res, 'Dê um nome ao catálogo.');
    const rules = rulesOf(req.body), s = await getStore();
    if (!resolveCatalog(s, rules).length) return bad(res, 'Selecione ao menos um produto ativo.');
    const slug = await uniqueSlug(s, title);
    await db.run('INSERT INTO catalogs(slug,title,note,rules,enabled,created_by) VALUES ($1,$2,$3,$4::jsonb,$5,$6)', [slug, title, str(req.body?.note, 400) || null, JSON.stringify(rules), req.body?.enabled !== false, req.user.username]);
    res.json(catalogOut(await db.get('SELECT * FROM catalogs WHERE slug=$1', [slug]), s));
  }));
  // duplicar = seleção independente (o original não muda)
  admin.post('/catalogs/:slug/duplicate', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM catalogs WHERE slug=$1', [req.params.slug]); if (!c) return bad(res, 'Catálogo não encontrado.', 404);
    const s = await getStore(), title = (str(req.body?.title, 90) || `${c.title} (cópia)`), slug = await uniqueSlug(s, title);
    await db.run('INSERT INTO catalogs(slug,title,note,rules,enabled,created_by,cover) VALUES ($1,$2,$3,$4::jsonb,false,$5,$6)', [slug, title, c.note, JSON.stringify(c.rules), req.user.username, c.cover]);
    res.json(catalogOut(await db.get('SELECT * FROM catalogs WHERE slug=$1', [slug]), s));
  }));
  admin.put('/catalogs/preview-draft', wrap(async (req, res) => {
    const rules = rulesOf(req.body), cover = req.body?.cover || null;
    if (cover && !(await isFile(cover))) return bad(res, 'Imagem não encontrada na biblioteca.');
    const v = JSON.stringify({ title: str(req.body?.title, 100), note: str(req.body?.note, 400) || null, cover, rules });
    await db.run('INSERT INTO settings(k,v) VALUES ($1,$2) ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v', ['catalog_preview:' + req.user.id, v]);
    res.json({ ok: true, count: resolveCatalog(await getStore(), rules).length });
  }));
  admin.post('/catalogs/preview', wrap(async (req, res) => res.json({ count: resolveCatalog(await getStore(), rulesOf(req.body)).length })));
  admin.patch('/catalogs/:slug', wrap(async (req, res) => {
    const c = await db.get('SELECT * FROM catalogs WHERE slug=$1', [req.params.slug]); if (!c) return bad(res, 'Catálogo não encontrado.', 404);
    const b = req.body || {}, rules = b.categories || b.subs || b.items || b.theme !== undefined || b.order !== undefined || b.group !== undefined ? rulesOf({ categories: c.rules.categories, subs: c.rules.subs, items: c.rules.items, order: c.rules.order, group: c.rules.group, theme: c.rules.theme, ...b }) : c.rules;
    if ((b.categories || b.subs || b.items) && !resolveCatalog(await getStore(), rules).length) return bad(res, 'Selecione ao menos um produto ativo.');
    let cover = c.cover; if (b.cover !== undefined) { cover = b.cover || null; if (cover && !(await isFile(cover))) return bad(res, 'Imagem não encontrada na biblioteca.'); }
    await db.run('UPDATE catalogs SET title=$1,note=$2,rules=$3::jsonb,enabled=$4,updated_at=now(),cover=$6 WHERE slug=$5', [str(b.title, 100) || c.title, b.note === undefined ? c.note : (str(b.note, 400) || null), JSON.stringify(rules), b.enabled === undefined ? c.enabled : !!b.enabled, c.slug, cover]);
    res.json(catalogOut(await db.get('SELECT * FROM catalogs WHERE slug=$1', [c.slug]), await getStore()));
  }));
  admin.delete('/catalogs/:slug', wrap(async (req, res) => { await db.run('DELETE FROM catalogs WHERE slug=$1', [req.params.slug]); res.json({ ok: true }); }));
  // produtos disponíveis para o seletor (somente ativos), paginados; categoria/subcategoria/busca
  admin.get('/catalog-items', wrap(async (req, res) => {
    const s = await getStore(), q = normalize(req.query.q || ''), cat = req.query.category, sub = req.query.sub, brand = req.query.brand;
    let list = s.items; if (cat) list = list.filter(i => i.c === cat); if (sub) list = list.filter(i => i.s === sub);
    const bc = new Map(); for (const i of list) for (const b of (i.bs || [i.b])) if (b) bc.set(b, (bc.get(b) || 0) + 1);
    if (brand) list = list.filter(i => i.b === brand || (i.bs || []).includes(brand));
    if (q) list = list.filter(i => normalize(i.n + ' ' + (i.b || '') + ' ' + i.v.map(v => v.sku).join(' ')).includes(q));
    const page = Math.max(1, +req.query.page || 1), size = Math.min(200, +req.query.size || 60);
    res.json({ brands: [...bc].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, count]) => ({ name, count })), total: list.length, page, size, ids: req.query.ids === '1' ? list.map(i => i.id) : undefined, items: list.slice((page - 1) * size, page * size).map(i => ({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.v.length, img: i.img, sku: i.v[0].sku })), categories: s.categories.map(c => ({ slug: c.slug, name: c.name, count: c.count, subs: c.subs })) });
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
    for (const k of ['logo_file', 'favicon_file', 'og_file']) if (b[k] !== undefined) {
      if (b[k] && !(await isFile(b[k]))) return bad(res, 'Imagem não encontrada na biblioteca.');
      if (b[k]) await up(k, b[k]); else await db.run('DELETE FROM settings WHERE k=$1', [k]);
    }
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
  const tplText = fs.readFileSync(path.join(ROOT, 'server', 'views', 'index.html'), 'utf8');
  // pacotes otimizados (npm run build) quando existirem; senão (dev/testes) os arquivos-fonte
  let manifest = null; try { manifest = JSON.parse(fs.readFileSync(path.join(PUB, 'dist', 'manifest.json'), 'utf8')); } catch { /* sem build */ }
  const assets = (entry) => entry === 'admin'
    ? (manifest ? `<link rel="stylesheet" href="${manifest['app.css']}"><link rel="stylesheet" href="${manifest['admin.css']}"><script type="module" src="${manifest['admin.js']}"></script>` : '<link rel="stylesheet" href="/css/app.css"><link rel="stylesheet" href="/css/admin.css"><script type="module" src="/js/admin.js"></script>')
    : (manifest ? `<link rel="stylesheet" href="${manifest['app.css']}"><script type="module" src="${manifest['app.js']}"></script>` : '<link rel="stylesheet" href="/css/app.css"><script type="module" src="/js/app.js"></script>');
  const tpl = () => tplText.replace('<!--ASSETS-->', assets('app'));
  const adminHtml = fs.readFileSync(path.join(PUB, 'admin.html'), 'utf8').replace('<!--ASSETS-->', assets('admin'));
  const money = (v) => v != null ? v.toFixed(2) : null;
  async function page(req, res, { title, desc, image, noindex, ld, canonical, boot, shell }) {
    const u = baseUrl(req), site = (await getStore()).pub.store;
    const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${esc(u + canonical)}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(u + (image || (await getStore()).pub.og || '/img/og.jpg?v=2'))}">
<link rel="icon" href="${esc((await getStore()).pub.favicon || '/img/favicon.png?v=2')}"><meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}`;
    const S0 = await getStore(), bootObj = { ...(shell === false ? {} : { shell: { settings: S0.pub, categories: S0.categories } }), ...(boot || {}) }, bootTag = Object.keys(bootObj).length ? `\n<script type="application/json" id="boot">${JSON.stringify(bootObj).replace(/</g, '\\u003c')}</script>` : '';
    res.setHeader('Cache-Control', noindex ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=600'); res.type('html').send(tpl().replace('<!--META-->', meta + bootTag));
  }
  const notFound = (res) => res.status(404).type('html').send(tpl().replace('<!--META-->', '<title>Página não encontrada</title><meta name="robots" content="noindex">'));
  app.get(['/', '/loja'], wrap(async (req, res) => { const S = await getStore(), p = S.pub; await page(req, res, { title: `${req.path === '/loja' ? 'Loja | ' : ''}${p.store} | Materiais de construção em Monsenhor Tabosa – CE`, desc: `${p.tagline}. ${S.items.length} produtos, pedido direto pelo WhatsApp. ${p.address}.`, canonical: req.path === '/loja' ? '/loja' : '/', boot: { u: '/api/home', d: await homePayload({ store: S, items: S.items, catalog: null }) }, ld: { '@context': 'https://schema.org', '@type': 'HardwareStore', name: p.store, address: p.address, telephone: '+' + p.whatsapp, url: baseUrl(req), image: baseUrl(req) + '/img/logo.png' } }); }));
  app.get('/categoria/:slug/:sub?', wrap(async (req, res) => { const S = await getStore(), c = S.categories.find(x => x.slug === req.params.slug); if (!c) return notFound(res); await page(req, res, { title: `${c.name} | ${S.pub.store}`, desc: `${c.count} produtos de ${c.name} na ${S.pub.store}. Escolha as opções e peça pelo WhatsApp.`, canonical: `/categoria/${c.slug}`, boot: req.params.sub ? undefined : { u: `/api/lista?cat=${c.slug}&page=1`, d: Q.list(S, S.items, { cat: c.slug, page: 1 }) } }); }));
  app.get('/produto/:id/:slug?', wrap(async (req, res) => {
    const S = await getStore(), it = S.itemById.get(req.params.id);
    if (!it) return notFound(res);
    const prices = it.v.map(v => v.p).filter(Boolean), cat = S.categories.find(c => c.slug === it.c);
    const ld = { '@context': 'https://schema.org', '@type': 'Product', name: it.n, sku: it.v[0].sku, category: cat?.name, ...(it.b ? { brand: { '@type': 'Brand', name: it.b } } : {}), ...(it.img ? { image: baseUrl(req) + it.img } : {}), ...(prices.length ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: money(Math.min(...prices)), highPrice: money(Math.max(...prices)), offerCount: prices.length, availability: 'https://schema.org/InStock' } } : {}) };
    await page(req, res, { title: `${it.n} | ${S.pub.store}`, desc: `${it.n}${it.b ? ' – ' + it.b : ''}. ${it.v.length > 1 ? it.v.length + ' opções disponíveis. ' : ''}Peça pelo WhatsApp na ${S.pub.store}.`, image: it.img, canonical: `/produto/${it.id}/${S.slugify(it.n)}`, ld, boot: { u: `/api/produto/${it.id}`, d: Q.product(S, S.items, it.id) } });
  }));
  app.get('/c/:slug', (req, res) => res.redirect(301, `/catalogo/${encodeURIComponent(req.params.slug)}`));
  app.get(['/catalogo/:slug', '/catalogo/:slug/*'], wrap(async (req, res) => { const c = await db.get('SELECT title FROM catalogs WHERE slug=$1 AND enabled=true', [req.params.slug]); const S = await getStore(); await page(req, res, { title: `${c ? c.title : 'Catálogo'} | ${S.pub.store}`, desc: 'Catálogo selecionado pelo nosso vendedor.', noindex: true, shell: false }); }));
  app.get(['/privacidade', '/cookies', '/termos', '/trocas-e-devolucoes', '/empresa', '/titular', '/conformidade'], wrap(async (req, res) => { const S = await getStore(); const T = { '/privacidade': 'Política de Privacidade', '/cookies': 'Política de Cookies', '/termos': 'Termos de Uso', '/trocas-e-devolucoes': 'Trocas e Devoluções', '/empresa': 'Dados da empresa', '/titular': 'Canal do titular de dados (LGPD)', '/conformidade': 'Checklist de conformidade' }; await page(req, res, { title: `${T[req.path]} | ${S.pub.store}`, desc: `${T[req.path]} da ${S.pub.store}.`, canonical: req.path, noindex: req.path === '/conformidade' }); }));
  app.get(['/carrinho', '/busca', '/ofertas'], wrap(async (req, res) => { const S = await getStore(); await page(req, res, { title: `${S.pub.store}`, desc: S.pub.tagline, noindex: req.path === '/carrinho', canonical: req.path }); }));
  // Central de validação das animações 3D (sem índice); WASM do decodificador de malha exige 'wasm-unsafe-eval' só aqui
  const labHtml = () => fs.readFileSync(path.join(PUB, 'mascote-lab.html'), 'utf8').replace('<!--ASSETS-->', `<script type="module" src="${manifest ? manifest['mascote-lab.js'] : '/js/mascote-lab.js'}"></script>`);
  app.get('/mascote-lab', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob: data:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"); res.type('html').send(labHtml()); });
  // Jogo: /jogo = "Kankão na Obra" (canvas puro, sem rede). O antigo Arremesso foi retirado; endereços antigos redirecionam.
  const gameHtml = (f) => (req, res) => { res.setHeader('Cache-Control', 'public, max-age=300'); res.type('html').send(fs.readFileSync(path.join(PUB, f), 'utf8')); };
  app.get('/jogo', gameHtml('empilha.html'));
  app.get('/jogo-obra', gameHtml('obra.html'));
  app.get('/arremesso', (req, res) => res.redirect(301, '/jogo'));
  app.get('/admin', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.type('html').send(adminHtml); });
  app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /mascote-lab\nDisallow: /api/\nDisallow: /catalogo/\nDisallow: /c/\nDisallow: /carrinho\nDisallow: /conformidade\nSitemap: ${baseUrl(req)}/sitemap.xml\n`));
  app.get('/sitemap.xml', wrap(async (req, res) => {
    const u = baseUrl(req), s = await getStore(), urls = ['/', '/loja', '/privacidade', '/cookies', '/termos', '/trocas-e-devolucoes', '/empresa', '/titular', ...s.categories.map(c => `/categoria/${c.slug}`), ...s.items.map(i => `/produto/${i.id}/${s.slugify(i.n)}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(u + x)}</loc></url>`).join('')}</urlset>`);
  }));
  app.use('/dist', express.static(path.join(PUB, 'dist'), { maxAge: '1y', immutable: true, index: false }));
  app.get('/sw.js', (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Service-Worker-Allowed', '/'); res.type('application/javascript').sendFile(path.join(PUB, 'sw.js')); });
  app.use(express.static(PUB, { maxAge: isProd ? '5m' : 0, index: false, extensions: [] }));
  app.use((req, res) => notFound(res));
  app.use((err, req, res, next) => { console.error(err); if (res.headersSent) return; res.status(500).type('html').send('<meta charset="utf-8"><title>Erro</title><p>Erro temporário. Tente novamente em instantes.</p>'); });
  return { app, invalidate };
}

export async function ensureAdmin(db) {
  if ((await db.get('SELECT COUNT(*)::int n FROM users')).n) return null;
  const username = (process.env.ADMIN_USER || 'admin').toLowerCase();
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  const { hash, salt } = await hashPassword(pw);
  await db.run('INSERT INTO users(username,pass_hash,salt,must_change) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [username, hash, salt, true]);
  return { username, password: process.env.ADMIN_PASSWORD ? null : pw };
}
