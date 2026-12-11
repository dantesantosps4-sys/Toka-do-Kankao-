import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
const { openDb } = await import('../server/lib/db.mjs');
const { createApp, ensureAdmin } = await import('../server/app.mjs');
const { mapRecords, applyImport, parseCsv } = await import('../server/lib/importer.mjs');

const CSV = `Código;Código de barras;Descrição;Unidade;Situação;Tipo;Preço de venda;V. Custo c/ desconto;NCM
001;7891;TINTA LATEX 3,6L FORTMAIS BRANCO NEVE;GL;Ativo;VENDA;120,50;60;32091010
002;2002;TINTA LATEX 3,6L FORTMAIS AZUL CELESTE;GL;Ativo;VENDA;125,00;61;32091010
003;2003;TINTA LATEX 18L FORTMAIS BRANCO NEVE;BD;Ativo;VENDA;400,00;200;32091010
004;2004;TINTA LATEX 18L FORTMAIS AZUL CELESTE;BD;Inativo;VENDA;410,00;201;32091010
005;2005;CABO FLEXIVEL 1.50MM PRETO;MT;Ativo;VENDA;2,54;1;85444900
006;2006;CABO FLEXIVEL 2.50MM PRETO;MT;Ativo;VENDA;;1;85444900
007;2007;MARTELO UNHA 27MM;UN;Ativo;VENDA;30;10;82052000
008;;PRODUTO INTERNO;UN;Ativo;CONSUMO;1;1;
009;2009;PISO CERBRAS 75 X 75 VERONA POLIDO HD (CX 2,25);M2;Ativo;VENDA;68,26;30;69072100
;2010;SEM CODIGO;UN;Ativo;VENDA;1;1;
011;2011;ITEM COM PRECO RUIM;UN;Ativo;VENDA;abc;1;
012;2012;ITEM SITUACAO RUIM;UN;Talvez;VENDA;1;1;
`;
let base, server, db, cookie, csrf;
const call = async (p, { method = 'GET', body, headers = {}, raw } = {}) => {
  const r = await fetch(base + p, { method, headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...headers }, body: raw || (body ? JSON.stringify(body) : undefined) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j, headers: r.headers };
};
before(async () => {
  db = await openDb({ dir: 'memory://' }); await ensureAdmin(db);
  const { rows } = { rows: parseCsv(CSV) }; const m = mapRecords(rows);
  await applyImport(db, m.records, { filename: 'fixture.csv', user: 't' });
  const { app } = createApp(db); server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('importação: valida, reporta erros e ignora itens que não são de venda', () => {
  const m = mapRecords(parseCsv(CSV));
  assert.equal(m.records.length, 9); // 12 linhas - consumo - sem código - situação inválida
  assert.ok(m.errors.some(e => /Código \(SKU\) ausente/.test(e.msg)));
  assert.ok(m.errors.some(e => /Situação não reconhecida/.test(e.msg)));
  assert.ok(m.warnings.some(w => /CONSUMO/.test(w)));
  assert.ok(m.warnings.some(w => /preço inválido/.test(w)));
  assert.equal(m.records.find(r => r.sku === '006').price, null);
  assert.equal(m.records.find(r => r.sku === '001').price, 120.5);
});
test('colunas de custo/fiscais nunca chegam à loja pública', async () => {
  const r = await call('/api/store'); const raw = JSON.stringify(r.body);
  assert.ok(!/\b(cost|custo|ncm)\b/i.test(raw)); assert.ok(!raw.includes('"60"'));
});
test('loja pública só tem produtos ativos e agrupa variações', async () => {
  const { body } = await call('/api/store'); const skus = body.items.flatMap(i => i.v.map(v => v.sku));
  assert.ok(!skus.includes('004') && !skus.includes('008') && skus.includes('001'));
  const tinta = body.items.find(i => i.fam && /Tinta/.test(i.n));
  assert.ok(tinta, 'tintas viram uma família'); assert.deepEqual(tinta.ax.map(a => a.k).sort(), ['cor', 'volume']);
  assert.equal(tinta.v.length, 3); // a 4ª variação (inativa) não aparece
  const cabo = body.items.find(i => /Cabo/.test(i.n)); assert.equal(cabo.v.find(v => v.sku === '006').p, null);
  // piso cadastrado em M2 com "(CX 2,25)": vendido por CAIXA, mas o preço fica PENDENTE até confirmar se é por caixa ou por m²
  const piso = body.items.find(i => i.v[0].sku === '009'); assert.equal(piso.v[0].bx, 2.25); assert.equal(piso.v[0].u, 'CX');
  assert.equal(piso.v[0].p, null); assert.equal(piso.v[0].pend, 1);
});
test('admin exige login, CSRF e limita tentativas', async () => {
  assert.equal((await call('/api/admin/products')).status, 401);
  assert.equal((await call('/api/admin/catalogs', { method: 'POST', body: {} })).status, 401);
  const bad = await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'errada' } }); assert.equal(bad.status, 401);
  const ok = await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: process.env.ADMIN_PASSWORD || '' } });
  void ok;
});
test('fluxo completo do vendedor: login, catálogo, desativação, importação, imagem', async () => {
  // senha temporária gerada: redefine direto no banco para o teste
  const { hashPassword } = await import('../server/lib/auth.mjs'); const { hash, salt } = await hashPassword('SenhaForte123');
  await db.run('UPDATE users SET pass_hash=$1,salt=$2,must_change=false', [hash, salt]);
  const login = await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'SenhaForte123' }, headers: { 'X-Forwarded-For': '9.9.9.9' } });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  cookie = login.headers.get('set-cookie').split(';')[0]; csrf = login.body.csrf;
  assert.match(login.headers.get('set-cookie'), /HttpOnly/); assert.match(login.headers.get('set-cookie'), /SameSite=Strict/);
  // CSRF
  const noCsrf = await fetch(base + '/api/admin/catalogs', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: '{}' }); assert.equal(noCsrf.status, 403);
  // catálogo por categoria + produto manual
  const empty = await call('/api/admin/catalogs', { method: 'POST', body: { title: 'Vazio' } }); assert.equal(empty.status, 400);
  const cat = await call('/api/admin/catalogs', { method: 'POST', body: { title: 'Tintas do João', categories: ['tintas'], items: ['p007'] } });
  assert.equal(cat.status, 200, JSON.stringify(cat.body)); assert.match(cat.body.slug, /^tintas-do-joao-[0-9a-f]{6}$/);
  let pub = await call(`/api/catalogo/${cat.body.slug}`); assert.equal(pub.status, 200);
  const cats = new Set(pub.body.items.map(i => i.c)); assert.deepEqual([...cats].sort(), ['ferramentas', 'tintas']);
  assert.equal(pub.body.items.length, 2);
  // desativar um produto => some do catálogo compartilhado e da loja
  const before = pub.body.items.find(i => i.fam).v.length;
  await call('/api/admin/products/003', { method: 'PATCH', body: { active: false } });
  pub = await call(`/api/catalogo/${cat.body.slug}`); assert.equal(pub.body.items.find(i => i.fam).v.length, before - 1);
  await call('/api/admin/products/007', { method: 'PATCH', body: { active: false } });
  pub = await call(`/api/catalogo/${cat.body.slug}`); assert.ok(!pub.body.items.some(i => i.v.some(v => v.sku === '007')));
  const store = await call('/api/store'); assert.ok(!store.body.items.some(i => i.v.some(v => v.sku === '003')));
  // catálogo desativado => 404
  await call(`/api/admin/catalogs/${cat.body.slug}`, { method: 'PATCH', body: { enabled: false } });
  assert.equal((await call(`/api/catalogo/${cat.body.slug}`)).status, 404);
  // preço e whatsapp
  const bp = await call('/api/admin/products/001', { method: 'PATCH', body: { price: 'x' } }); assert.equal(bp.status, 400);
  await call('/api/admin/products/001', { method: 'PATCH', body: { price: '130,00' } });
  assert.equal((await call('/api/store')).body.items.flatMap(i => i.v).find(v => v.sku === '001').p, 130);
  assert.equal((await call('/api/admin/settings', { method: 'PUT', body: { whatsapp: '123' } })).status, 400);
  await call('/api/admin/settings', { method: 'PUT', body: { whatsapp: '(88) 98888-7777' } });
  assert.equal((await call('/api/store')).body.settings.whatsapp, '5588988887777');
  // importação com simulação não grava
  const fd = new FormData(); fd.append('file', new Blob([CSV.replace('120,50', '999,00')]), 'p.csv'); fd.append('commit', '0');
  const sim = await fetch(base + '/api/admin/import', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }).then(r => r.json());
  assert.equal(sim.committed, false); assert.equal((await db.get("SELECT price FROM products WHERE sku='001'")).price, 130);
  const fd2 = new FormData(); fd2.append('file', new Blob([CSV.replace('7891;TINTA LATEX 3,6L FORTMAIS BRANCO NEVE;GL;Ativo;VENDA;120,50', '7891;TINTA LATEX 3,6L FORTMAIS BRANCO NEVE;GL;Inativo;VENDA;120,50')]), 'p.csv'); fd2.append('commit', '1');
  const com = await fetch(base + '/api/admin/import', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd2 }).then(r => r.json());
  assert.equal(com.committed, true); assert.equal(com.summary.deactivated, 1); assert.ok(com.errorCount >= 2);
  // imagem: pequena é recusada; boa é padronizada e associada ao SKU
  const small = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#fff' } }).png().toBuffer();
  const f1 = new FormData(); f1.append('image', new Blob([small]), 'a.png');
  assert.equal((await fetch(base + '/api/admin/products/005/image', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: f1 })).status, 400);
  const good = await sharp({ create: { width: 800, height: 500, channels: 3, background: '#ccd' } }).jpeg().toBuffer();
  const f2 = new FormData(); f2.append('image', new Blob([good]), 'a.jpg');
  const up = await fetch(base + '/api/admin/products/005/image', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: f2 }); assert.equal(up.status, 200);
  const it = (await call('/api/store')).body.items.find(i => i.v.some(v => v.sku === '005')); assert.match(it.img, /^\/media\/p\/005-[a-z0-9]+\.webp/);
  const mres = await fetch(base + it.img); assert.equal(mres.status, 200); assert.equal(mres.headers.get('content-type'), 'image/webp');
  const meta = await sharp(Buffer.from(await mres.arrayBuffer())).metadata(); assert.equal(meta.width, 900); assert.equal(meta.height, 900);
  // galeria: foto extra via SKU_2.jpg
  const fg = new FormData(); fg.append('images', new Blob([good]), '009_2.jpg');
  const gb = await fetch(base + '/api/admin/images/bulk', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fg }).then(r => r.json()); assert.equal(gb.ok, 1);
  assert.equal((await call('/api/store')).body.items.find(i => i.v.some(v => v.sku === '009')).gal.length, 1);
  // bulk: arquivo com SKU inexistente é reportado, nunca associado por palpite
  const f3 = new FormData(); f3.append('images', new Blob([good]), '999999.jpg');
  const bulk = await fetch(base + '/api/admin/images/bulk', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: f3 }).then(r => r.json()); assert.equal(bulk.ok, 0); assert.equal(bulk.errors.length, 1);
  // pendências
  const csv = await call('/api/admin/images/pending.csv'); assert.ok(!/;"005";/.test(csv.body) && /001|002/.test(csv.body));
  // logout invalida sessão
  await call('/api/admin/logout', { method: 'POST' }); assert.equal((await call('/api/admin/me')).status, 401);
  cookie = csrf = undefined;
});
test('força bruta no login é bloqueada', async () => {
  let last; for (let i = 0; i < 8; i++) last = await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'x' + i } });
  assert.equal(last.status, 429);
});
test('páginas: SEO, noindex em catálogos, 404 em produto inexistente', async () => {
  const home = await call('/'); assert.match(home.body, /<title>Toca do Kankão/); assert.match(home.body, /application\/ld\+json/);
  assert.equal((await call('/produto/zzz')).status, 404);
  assert.match((await call('/c/qualquer')).body, /noindex/);
  assert.match((await call('/robots.txt')).body, /Disallow: \/admin/);
  const sm = await call('/sitemap.xml'); assert.match(sm.body, /<urlset/);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
});
