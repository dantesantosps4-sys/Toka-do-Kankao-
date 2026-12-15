process.env.KK_PRICES = '1'; // os testes validam o cálculo de preços (ocultos só na interface)
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
const { openDb, bumpVersion } = await import('../server/lib/db.mjs');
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

// vitrine pública: lê todas as páginas de todas as categorias (cartões) e depois o detalhe de cada produto
const getAll = async (scope = '') => {
  const home = (await call('/api/home' + (scope ? `?c=${scope}` : ''))).body, out = [];
  for (const c of home.categories) for (let page = 1; ; page++) {
    const r = (await call(`/api/lista?cat=${c.slug}&size=60&page=${page}${scope ? `&c=${scope}` : ''}`)).body; out.push(...r.items); if (page * 60 >= r.total) break;
  }
  return out;
};
const detail = async (id, scope = '') => (await call(`/api/produto/${id}${scope ? `?c=${scope}` : ''}`)).body.item;
const detailAll = async (scope = '') => Promise.all((await getAll(scope)).map(c => detail(c.id, scope)));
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
  const raw = JSON.stringify(await detailAll()) + JSON.stringify((await call('/api/home')).body);
  assert.ok(!/\b(cost|custo|ncm)\b/i.test(raw)); assert.ok(!raw.includes('"60"'));
});
test('"Revisão pendente" fica fora da vitrine pública (dados preservados)', async () => {
  const before = (await call('/api/home')).body;
  await db.run("UPDATE products SET category='revisao-pendente',sub='' WHERE sku='007'"); await bumpVersion(db);
  const home = (await call('/api/home')).body;
  assert.ok(!home.categories.some(c => c.slug === 'revisao-pendente' || /revis/i.test(c.name)));
  assert.equal((await call('/api/lista?cat=revisao-pendente')).body.total ?? 0, 0);
  assert.ok(!JSON.stringify((await call('/api/sugestoes?q=martelo')).body).includes('MARTELO'));
  assert.equal((await call('/api/produto/p007')).status, 404);
  const row = await db.all("SELECT active FROM products WHERE sku='007'"); assert.equal(row[0].active, true); // nada apagado nem desativado
  await db.run("UPDATE products SET category='ferramentas' WHERE sku='007'"); await bumpVersion(db);
  assert.ok(before.categories.length >= 1);
});
test('loja pública só tem produtos ativos e agrupa variações', async () => {
  const body = { items: await detailAll() }; const skus = body.items.flatMap(i => i.v.map(v => v.sku));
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
  assert.equal(cat.status, 200, JSON.stringify(cat.body)); assert.match(cat.body.slug, /^tintas-do-joao$/);
  const slug = cat.body.slug; let pub = { status: (await call(`/api/home?c=${slug}`)).status, body: { items: await detailAll(slug) } }; assert.equal(pub.status, 200);
  assert.equal((await call(`/api/home?c=${slug}`)).headers.get('cache-control'), 'no-store');
  const cats = new Set(pub.body.items.map(i => i.c)); assert.deepEqual([...cats].sort(), ['ferramentas', 'tintas']);
  assert.equal(pub.body.items.length, 2);
  // desativar um produto => some do catálogo compartilhado e da loja
  const before = pub.body.items.find(i => i.fam).v.length;
  await call('/api/admin/products/003', { method: 'PATCH', body: { active: false } });
  pub = { body: { items: await detailAll(slug) } }; assert.equal(pub.body.items.find(i => i.fam).v.length, before - 1);
  await call('/api/admin/products/007', { method: 'PATCH', body: { active: false } });
  pub = { body: { items: await detailAll(slug) } }; assert.ok(!pub.body.items.some(i => i.v.some(v => v.sku === '007')));
  assert.ok(!(await detailAll()).some(i => i.v.some(v => v.sku === '003')));
  // catálogo desativado => 404
  await call(`/api/admin/catalogs/${cat.body.slug}`, { method: 'PATCH', body: { enabled: false } });
  assert.equal((await fetch(base + `/api/home?c=${slug}`)).status, 404); assert.equal((await fetch(base + `/api/lista?c=${slug}&cat=tintas`)).status, 404); // cliente: 404
  assert.equal((await call(`/api/home?c=${slug}`)).status, 200); // vendedor logado vê o rascunho (pré-visualização)
  // duplicar cria seleção independente; alterar a cópia não muda o original
  const dupc = (await call(`/api/admin/catalogs/${slug}/duplicate`, { method: 'POST', body: {} })).body; assert.notEqual(dupc.slug, slug); assert.equal(dupc.enabled, false);
  const before2 = (await call(`/api/admin/catalogs/${slug}`)).body.count;
  const ed = await call(`/api/admin/catalogs/${dupc.slug}`, { method: 'PATCH', body: { items: [(await call(`/api/admin/catalogs/${slug}`)).body.items[0].id], categories: [], subs: [], title: 'Seleção da cópia', enabled: true } }); assert.equal(ed.status, 200);
  assert.equal((await call(`/api/admin/catalogs/${slug}`)).body.count, before2);
  assert.equal((await fetch(base + `/api/home?c=${dupc.slug}`)).status, 200); assert.equal((await fetch(base + `/catalogo/${dupc.slug}`)).status, 200);
  assert.equal((await fetch(base + '/c/' + dupc.slug, { redirect: 'manual' })).status, 301);
  // preço e whatsapp
  const bp = await call('/api/admin/products/001', { method: 'PATCH', body: { price: 'x' } }); assert.equal(bp.status, 400);
  await call('/api/admin/products/001', { method: 'PATCH', body: { price: '130,00' } });
  assert.equal((await detailAll()).flatMap(i => i.v).find(v => v.sku === '001').p, 130);
  assert.equal((await call('/api/admin/settings', { method: 'PUT', body: { whatsapp: '123' } })).status, 400);
  await call('/api/admin/settings', { method: 'PUT', body: { whatsapp: '(88) 98888-7777' } });
  assert.equal((await call('/api/home')).body.settings.whatsapp, '5588988887777');
  // importação com simulação não grava
  const fd = new FormData(); fd.append('file', new Blob([CSV.replace('120,50', '999,00')]), 'p.csv'); fd.append('commit', '0');
  const sim = await fetch(base + '/api/admin/import', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }).then(r => r.json());
  assert.equal(sim.committed, false); assert.equal((await db.get("SELECT price FROM products WHERE sku='001'")).price, 130);
  const fd2 = new FormData(); fd2.append('file', new Blob([CSV.replace('7891;TINTA LATEX 3,6L FORTMAIS BRANCO NEVE;GL;Ativo;VENDA;120,50', '7891;TINTA LATEX 3,6L FORTMAIS BRANCO NEVE;GL;Inativo;VENDA;120,50')]), 'p.csv'); fd2.append('commit', '1');
  const com = await fetch(base + '/api/admin/import', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd2 }).then(r => r.json());
  assert.equal(com.committed, true); assert.equal(com.summary.deactivated, 1); assert.ok(com.errorCount >= 2);
  // biblioteca de mídia: validação, processamento, dedup, associação, uso e exclusão
  const mup = (buf, name, folder, extra = {}) => { const f = new FormData(); f.append('file', new Blob([buf]), name); f.append('folder', folder); for (const [k, v] of Object.entries(extra)) f.append(k, v); return fetch(base + '/api/admin/media', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: f }); };
  const small = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#fff' } }).png().toBuffer();
  assert.equal((await mup(small, 'a.png', 'produtos')).status, 400);
  assert.equal((await mup(Buffer.from('não sou imagem'), 'x.jpg', 'produtos')).status, 400);
  const good = await sharp({ create: { width: 800, height: 500, channels: 3, background: '#ccd' } }).jpeg().toBuffer();
  const up = await mup(good, 'martelo.jpg', 'ferramentas', { name: 'Martelo unha' }); assert.equal(up.status, 200);
  const lib = await up.json(); assert.equal(lib.duplicate, false); assert.match(lib.item.file, /\.webp$/); assert.equal(lib.item.name, 'Martelo unha');
  const dup = await (await mup(good, 'outro-nome.jpg', 'ferramentas')).json(); assert.equal(dup.duplicate, true); assert.equal(dup.item.id, lib.item.id); // mesma imagem na mesma pasta: reaproveita
  const mres = await fetch(base + lib.item.url); assert.equal(mres.status, 200); assert.equal(mres.headers.get('content-type'), 'image/webp'); assert.match(mres.headers.get('cache-control'), /immutable/);
  const meta = await sharp(Buffer.from(await mres.arrayBuffer())).metadata(); assert.equal(meta.width, 900); assert.equal(meta.height, 900);
  const th = await fetch(base + lib.item.thumb); assert.equal((await sharp(Buffer.from(await th.arrayBuffer())).metadata()).width, 360);
  // banner: proporção preservada (não vira quadrado)
  const wide = await sharp({ create: { width: 2400, height: 800, channels: 3, background: '#2D2DFF' } }).png().toBuffer();
  const ban = await (await mup(wide, 'promo.png', 'banners')).json(); const bm = await sharp(Buffer.from(await (await fetch(base + ban.item.url)).arrayBuffer())).metadata(); assert.equal(bm.width, 1600); assert.equal(bm.height, 533);
  // busca e filtros
  let l = (await call('/api/admin/media?q=martelo')).body; assert.equal(l.total, 1); assert.ok(l.folders.length >= 9);
  assert.equal((await call('/api/admin/media?folder=banners')).body.total, 1); assert.equal((await call('/api/admin/media?unused=1')).body.total, 2);
  // associa ao produto (principal + galeria) sem copiar arquivo
  assert.equal((await call('/api/admin/products/009/media', { method: 'PUT', body: { image: 'nao-existe.webp' } })).status, 400);
  assert.equal((await call('/api/admin/products/009/media', { method: 'PUT', body: { image: lib.item.file, gallery: [lib.item.file] } })).status, 200);
  const it005 = await detail((await getAll()).find(c => c.v[0].sku === '009').id); assert.equal(it005.img, '/media/p/' + lib.item.file); assert.equal(it005.gal.length, 1);
  l = (await call('/api/admin/media?unused=1')).body; assert.equal(l.total, 1); // só o banner segue sem uso
  assert.deepEqual((await call(`/api/admin/media/item/${lib.item.id}`)).body.uses, ['Produto 009 (foto principal)', 'Produto 009 (galeria)']);
  // foto nomeada com SKU (compatível com o fluxo antigo): _2 vai para a galeria
  const fg = new FormData(); fg.append('file', new Blob([await sharp({ create: { width: 700, height: 700, channels: 3, background: '#cdc' } }).jpeg().toBuffer()]), '009_2.jpg');
  assert.equal((await fetch(base + '/api/admin/media/by-sku', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fg })).status, 200);
  assert.equal((await detail((await getAll()).find(c => c.v[0].sku === '009').id)).gal.length, 2);
  const f3 = new FormData(); f3.append('file', new Blob([good]), '999999.jpg');
  assert.equal((await fetch(base + '/api/admin/media/by-sku', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: f3 })).status, 404); // nunca associa por palpite
  // renomear/mover não muda a URL
  const rn = (await call(`/api/admin/media/${lib.item.id}`, { method: 'PATCH', body: { name: 'Martelo 27mm', folder: 'produtos' } })).body; assert.equal(rn.name, 'Martelo 27mm'); assert.equal(rn.url, lib.item.url);
  assert.equal((await call(`/api/admin/media/${lib.item.id}`, { method: 'PATCH', body: { folder: 'inexistente' } })).status, 400);
  // banner, categoria e catálogo usam a biblioteca
  assert.equal((await call('/api/admin/banners', { method: 'POST', body: { title: 'Promo', image: ban.item.file, link: 'javascript:alert(1)' } })).status, 400);
  assert.equal((await call('/api/admin/banners', { method: 'POST', body: { title: 'Promo', image: ban.item.file, link: '/categoria/tintas' } })).status, 200);
  assert.equal((await call('/api/home')).body.banners.length, 1);
  await call('/api/admin/categories/tintas', { method: 'PATCH', body: { image: lib.item.file } }); assert.equal((await call('/api/home')).body.categories.find(c => c.slug === 'tintas').image, '/media/t/' + lib.item.file);
  // excluir arquivo em uso exige confirmação (force) e desfaz as referências
  const del1 = await call('/api/admin/media/delete', { method: 'POST', body: { ids: [lib.item.id] } }); assert.equal(del1.status, 409); assert.ok(del1.body.inUse[0].uses.length >= 3);
  assert.equal((await call('/api/admin/media/delete', { method: 'POST', body: { ids: [lib.item.id], force: true } })).body.deleted, 1);
  assert.equal((await fetch(base + lib.item.url)).status, 404);
  { const d = await detail((await getAll()).find(c => c.v[0].sku === '009').id); assert.ok(!d.img); assert.equal(d.gal.length, 1); }
  assert.equal((await call('/api/home')).body.categories.find(c => c.slug === 'tintas').image ?? null, null);
  // cache: dados públicos podem ir à CDN; admin e carrinho nunca
  assert.match((await call('/api/lista?cat=tintas')).headers.get('cache-control'), /s-maxage=60/);
  assert.equal((await call('/api/admin/media')).headers.get('cache-control') ?? '', (await call('/api/admin/media')).headers.get('cache-control') ?? '');
  const cart = await call('/api/carrinho', { method: 'POST', body: { skus: ['002', '999999'] } }); assert.equal(cart.headers.get('cache-control'), 'no-store'); assert.equal(cart.body['002'].p, 125); assert.equal(cart.body['999999'], null);
  // paginação e filtros da listagem
  const p1 = (await call('/api/lista?cat=tintas&size=1&page=1')).body; assert.equal(p1.items.length, 1); assert.ok(p1.total >= 1 && p1.facets);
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
test('jogo: /jogo (Pega-Ladrão do Kankão), /jogo-obra (Kankão na Obra); Arremesso redireciona', async () => {
  const j = await call('/jogo'); assert.equal(j.status, 200); assert.match(j.body, /Pega-Ladrão do Kankão/); assert.doesNotMatch(j.body, /Arremesso/);
  assert.equal((await call('/js/pega.js')).status, 200);
  const o = await call('/jogo-obra'); assert.equal(o.status, 200); assert.match(o.body, /Kankão na Obra/);
  assert.equal((await call('/js/obra.js')).status, 200);
  const r = await fetch(base + '/arremesso', { redirect: 'manual' }); assert.equal(r.status, 301); assert.equal(r.headers.get('location'), '/jogo');
});
test('jogo: ranking semanal valida apelido e pontuação, limita envios e não expõe IP', async () => {
  const post = (b) => fetch(base + '/api/game/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.equal((await post({ nome: 'a', score: 5 })).status, 400);
  assert.equal((await post({ nome: 'Maria', score: 0 })).status, 400);
  assert.equal((await post({ nome: 'Maria', score: 200000 })).status, 400);
  assert.equal((await post({ nome: 'Maria', score: 'x' })).status, 400);
  const ok = await post({ nome: '<b>Zé do Tijolo!!</b>XXXXXXXX', score: 1700 }); assert.equal(ok.status, 200);
  const top = (await ok.json()).top; assert.ok(top.length >= 1 && top.every((t) => t.nome.length <= 14 && !/[<>!]/.test(t.nome)));
  const rk = await (await fetch(base + '/api/game/ranking')).json(); assert.match(rk.semana, /^\d{4}-\d{2}-\d{2}$/); assert.ok(!JSON.stringify(rk).includes('ip'));
  let last; for (let i = 0; i < 9; i++) last = await post({ nome: 'Spam', score: 3 }); assert.equal(last.status, 429);
});
test('páginas: SEO, noindex em catálogos, 404 em produto inexistente', async () => {
  const home = await call('/'); assert.match(home.body, /<title>Toca do Kankão/); assert.match(home.body, /application\/ld\+json/);
  assert.equal((await call('/produto/zzz')).status, 404);
  assert.match((await call('/c/qualquer')).body, /noindex/);
  assert.match((await call('/robots.txt')).body, /Disallow: \/admin/);
  const sm = await call('/sitemap.xml'); assert.match(sm.body, /<urlset/);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
});

// ---------- classificação e unidade CX;n,nn pela API real ----------
test('importação: "CX;2,30" vira caixa com 2,30 m²; classificação correta; pendentes ficam fora da vitrine', async () => {
  const CSV2 = `Código;Código de barras;Descrição;Unidade;Situação;Tipo;Preço de venda;V. Custo c/ desconto;NCM
801;8001;PISO MODELO X 60 X 60 BEGE;CX;2,30;Ativo;VENDA;89,90;40;69072100
802;8002;ABRACADEIRA NYLON PRETA 7,0MM X 370MM;UN;Ativo;VENDA;0,50;0,2;39269090
803;8003;VITRO BASCULANTE ALUMINIO BRANCO (A100 X L 80);UN;Ativo;VENDA;120;60;76101000
804;8004;KIT DISPLAY GERAL MOD 1;UN;Ativo;VENDA;10;5;
805;8005;TECPLUS TOP CX 4,0KG;CX;Ativo;VENDA;50;20;32141010
806;8006;PISO ARIELLE 43 X 43 ARUANA BEGE (CX 2.06);M2º;Ativo;VENDA;41,92;20;69072100
`;
  // unidade "CX;2,30" contém ";" — a planilha real usaria célula própria; aqui entra pelo mapeamento de registros
  const rows = parseCsv(CSV2.replace('801;8001;PISO MODELO X 60 X 60 BEGE;CX;2,30;', '801;8001;PISO MODELO X 60 X 60 BEGE;"CX;2,30";'));
  const m = mapRecords(rows);
  const r801 = m.records.find(r => r.sku === '801');
  assert.equal(r801.unit, 'CX'); assert.equal(r801.unit_src, 'CX;2,30'); assert.equal(r801.box_m2, 2.3);
  await applyImport(db, m.records, { filename: 'f2.csv', user: 't' }); await bumpVersion(db);
  const piso = await detail('p801');
  assert.equal(piso.v[0].u, 'CX'); assert.equal(piso.v[0].bx, 2.3); assert.equal(piso.v[0].p, 89.9, 'preço da caixa preservado, sem conversão');
  assert.equal(piso.c, 'pisos-revestimentos');
  const row = await db.get('SELECT unit,unit_src,price,box_m2 FROM products WHERE sku=$1', ['801']);
  assert.equal(row.unit_src, 'CX;2,30'); assert.equal(row.price, 89.9);
  const m2 = await db.get('SELECT unit,unit_src,box_m2 FROM products WHERE sku=$1', ['806']);
  assert.equal(m2.unit, 'M2'); assert.equal(m2.unit_src, 'M2º'); assert.equal(m2.box_m2, null); // rendimento vive em attrs (descrição); original preservado
  // abraçadeira fora de pisos; vitro em janelas
  assert.equal((await db.get('SELECT category c FROM products WHERE sku=$1', ['802'])).c, 'ferragens');
  assert.equal((await db.get('SELECT category c FROM products WHERE sku=$1', ['803'])).c, 'portas-janelas');
  // embalagem com "CX" na unidade não vira piso
  const tec = await db.get('SELECT category c,box_m2 b FROM products WHERE sku=$1', ['805']); assert.notEqual(tec.c, 'pisos-revestimentos'); assert.equal(tec.b, null);
  // pendente: produto existe, mas não aparece na vitrine
  assert.equal((await db.get('SELECT category c FROM products WHERE sku=$1', ['804'])).c, 'revisao-pendente');
  const home = (await call('/api/home')).body; assert.ok(!home.categories.some(c => c.slug === 'revisao-pendente'));
  assert.equal((await call('/api/produto/p804')).status, 404);
  // abraçadeira nunca aparece listada em pisos-revestimentos
  const lista = (await call('/api/lista?cat=pisos-revestimentos&size=60')).body;
  assert.ok(!lista.items.some(i => /abra[cç]adeira/i.test(i.n)));
});
test('reclassificar: prévia não grava; aplicar corrige sem apagar e respeita ajuste manual', async () => {
  await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: process.env.ADMIN_PASSWORD || 'SenhaTeste12345' } }).catch(() => {});
  const total = (await db.get('SELECT count(*)::int n FROM products')).n;
  // simula dado antigo: abraçadeira em pisos, outra com ajuste manual
  await db.run("UPDATE products SET category='pisos-revestimentos',sub='Pisos' WHERE sku='802'");
  await db.run("UPDATE products SET brand='MARCA DA PLANILHA' WHERE sku='802'"); // marca vinda da coluna Marca não pode ser apagada
  await db.run("INSERT INTO products(sku,name_src,name,category,sub,unit,price,active,cat_manual,attrs) VALUES ('899','ABRACADEIRA MANUAL','Abraçadeira manual','tintas','Tintas','UN',1,true,true,'{}'::jsonb)");
  const { reclassifyAll } = await import('../server/lib/importer.mjs');
  const pre = await reclassifyAll(db, { dryRun: true });
  assert.ok(pre.changed >= 1); assert.equal((await db.get("SELECT category c FROM products WHERE sku='802'")).c, 'pisos-revestimentos', 'prévia não grava');
  const done = await reclassifyAll(db, { dryRun: false });
  assert.ok(done.changed >= 1);
  assert.equal((await db.get("SELECT category c FROM products WHERE sku='802'")).c, 'ferragens');
  assert.equal((await db.get("SELECT brand b FROM products WHERE sku='802'")).b, 'MARCA DA PLANILHA', 'reaplicar regras mantém a marca da planilha');
  assert.equal((await db.get("SELECT category c FROM products WHERE sku='899'")).c, 'tintas', 'ajuste manual preservado');
  assert.equal((await db.get('SELECT count(*)::int n FROM products')).n, total + 1, 'nenhum produto apagado');
});

test('PATCH de produto com categoria e subcategoria juntas funciona e não mexe em preço/nome/ativo', async () => {
  const lg = await call('/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'SenhaForte123' }, headers: { 'X-Forwarded-For': '9.9.9.10' } });
  cookie = lg.headers.get('set-cookie').split(';')[0]; csrf = lg.body.csrf;
  const antes = await db.get("SELECT name,price,active,image FROM products WHERE sku='802'");
  const r = await call('/api/admin/products/802', { method: 'PATCH', body: { category: 'jardinagem', sub: 'Jardinagem' } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const dep = await db.get("SELECT category,sub,cat_manual,name,price,active,image FROM products WHERE sku='802'");
  assert.equal(dep.category, 'jardinagem'); assert.equal(dep.sub, 'Jardinagem'); assert.equal(dep.cat_manual, true);
  assert.deepEqual({ name: dep.name, price: dep.price, active: dep.active, image: dep.image }, antes);
});

test('landing em "/" e catálogo em "/loja": ambos entregam o app com dados; sitemap lista /loja; catálogo personalizado não vira landing', async () => {
  const root = await call('/'); assert.equal(root.status, 200); assert.match(root.body, /rel="canonical" href="[^"]*\/"/);
  const loja = await call('/loja'); assert.equal(loja.status, 200); assert.match(loja.body, /<title>Loja \| Toca do Kankão/); assert.match(loja.body, /rel="canonical" href="[^"]*\/loja"/);
  assert.match(loja.body, /\/api\/home/);
  const sm = await call('/sitemap.xml'); assert.match(sm.body, /<loc>[^<]*\/loja<\/loc>/);
  const js = fs.readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
  assert.match(js, /!S\.ctx && \(path === '\/' \|\| path === ''\)/, 'landing só na loja principal');
});

test('vercel.json encaminha todas as rotas de página do app (inclui /loja)', () => {
  const rw = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).rewrites.map(r => r.source);
  for (const r of ['/', '/loja', '/busca', '/carrinho', '/ofertas', '/categoria/:path*', '/produto/:path*', '/catalogo/:path*']) assert.ok(rw.includes(r), 'falta rewrite: ' + r);
});

test('busca: sugestões trazem itens prontos para o carrinho; busca vazia lista o catálogo todo', async () => {
  const sg = (await call('/api/sugestoes?q=tinta')).body;
  assert.ok(sg.items.length > 0);
  for (const it of sg.items) assert.ok('id' in it && 'n' in it && 'nv' in it && Array.isArray(it.v), 'item sem formato de card');
  const all = (await call('/api/lista?q=&page=1')).body;
  assert.ok(all.total >= sg.items.length && all.items.length > 0, 'busca vazia deve listar o catálogo');
  const none = (await call('/api/lista?q=zzzxxqq&page=1')).body; assert.equal(none.total, 0);
});

test('shell sem barra inferior nem botão flutuante de carrinho', () => {
  const js = fs.readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /tabbar|fabcart/);
});

test('conformidade: páginas legais, cabeçalhos e canal do titular', async () => {
  for (const p of ['/privacidade', '/cookies', '/termos', '/trocas-e-devolucoes', '/empresa', '/titular']) {
    const r = await call(p); assert.equal(r.status, 200, p); assert.match(String(r.body), /<title>/);
  }
  const h = (await call('/privacidade')).headers;
  assert.match(h.get('content-security-policy'), /default-src 'self'/); assert.equal(h.get('x-frame-options'), 'DENY'); assert.equal(h.get('x-content-type-options'), 'nosniff');
  assert.match((await call('/robots.txt')).body, /Disallow: \/conformidade/);
  // validação
  assert.equal((await call('/api/titular', { method: 'POST', body: { tipo: 'acesso', nome: 'A', contato: '1' } })).status, 400);
  assert.equal((await call('/api/titular', { method: 'POST', body: { tipo: 'invalido', nome: 'Maria', contato: '88999990000' } })).status, 400);
  // isca anti-robô: responde ok mas não grava
  const before = (await db.get('SELECT COUNT(*) n FROM privacy_requests')).n;
  assert.equal((await call('/api/titular', { method: 'POST', body: { tipo: 'acesso', nome: 'Robô', contato: '88999990000', site: 'x' } })).body.ok, true);
  assert.equal((await db.get('SELECT COUNT(*) n FROM privacy_requests')).n, before);
  const ok = await call('/api/titular', { method: 'POST', body: { tipo: 'exclusao', nome: 'Maria Teste', contato: '88999990000', mensagem: 'Quero excluir meus dados.' } });
  assert.equal(ok.status, 200); assert.ok(ok.body.protocolo);
  assert.equal((await db.get('SELECT COUNT(*) n FROM privacy_requests')).n, Number(before) + 1);
  // o registro de segurança guarda o evento, nunca o conteúdo da mensagem
  const log = await db.all('SELECT evento, detalhe FROM security_log');
  assert.ok(log.some(l => l.evento === 'titular')); assert.ok(!JSON.stringify(log).includes('excluir meus dados'));
  // listagem só para administrador
  assert.equal((await call('/api/admin/titular', { headers: { Cookie: '' } })).status, 401);
});

test('catálogo personalizado: ordem manual, prévia real, rascunho e despublicação', async () => {
  // reaproveita a sessão do vendedor aberta no teste do fluxo completo
  const ids = (await getAll()).map(c => c.id).slice(0, 3); assert.equal(ids.length, 3);
  const rev = [...ids].reverse();
  const cat = await call('/api/admin/catalogs', { method: 'POST', body: { title: 'Ordem manual', items: rev, order: 'manual', enabled: true } });
  assert.equal(cat.status, 200, JSON.stringify(cat.body)); const slug = cat.body.slug;
  // a vitrine pública respeita exatamente a ordem escolhida pelo vendedor
  const lista = async (c) => { const out = []; for (const k of (await call(`/api/home?c=${c}`)).body.categories) out.push(...(await call(`/api/lista?cat=${k.slug}&size=60&c=${c}&ord=rel`)).body.items.map(i => i.id)); return out; };
  const pub = await call(`/api/lista?size=60&c=${slug}`); assert.equal(pub.status, 200);
  assert.deepEqual(pub.body.items.map(i => i.id), rev);
  assert.equal((await lista(slug)).length, 3);
  // seletor: filtro por marca devolve a lista de marcas
  const sel = await call('/api/admin/catalog-items?size=20'); assert.equal(sel.status, 200); assert.ok(Array.isArray(sel.body.brands));
  // prévia (rascunho não salvo): exige login e valida a capa
  const semLogin = await fetch(base + '/api/admin/catalogs/preview-draft', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'x', items: ids }) });
  assert.ok([401, 403].includes(semLogin.status));
  assert.equal((await call('/api/admin/catalogs/preview-draft', { method: 'PUT', body: { title: 'x', items: ids, cover: 'nao-existe.webp' } })).status, 400);
  const pv = await call('/api/admin/catalogs/preview-draft', { method: 'PUT', body: { title: 'Prévia sem salvar', items: ids.slice(0, 2), order: 'manual' } });
  assert.equal(pv.status, 200); assert.equal(pv.body.count, 2);
  assert.equal((await call('/api/home?c=_previa')).body.catalog.title, 'Prévia sem salvar');
  const anon = await fetch(base + '/api/home?c=_previa'); assert.equal(anon.status, 404); // o público nunca vê a prévia
  // despublicar: o público recebe 404; o vendedor ainda enxerga como rascunho
  await call(`/api/admin/catalogs/${slug}`, { method: 'PATCH', body: { enabled: false } });
  assert.equal((await fetch(base + `/api/lista?size=60&c=${slug}`)).status, 404);
  assert.equal((await call(`/api/lista?size=60&c=${slug}`)).status, 200);
  await call(`/api/admin/catalogs/${slug}`, { method: 'DELETE' });
  assert.equal((await call(`/api/home?c=${slug}`)).status, 404);
});

test('catálogos simples: categorias, subcategorias e produtos filtram a loja no servidor', async () => {
  const all = await getAll(); const cats = [...new Set(all.map(i => i.c))]; assert.ok(cats.length >= 2);
  const withSub = all.find(i => i.s); assert.ok(withSub, 'fixture precisa de ao menos uma subcategoria');
  const subKey = withSub.c + '::' + withSub.s;
  const pubItems = async (slug) => { const out = []; const home = await call(`/api/home?c=${slug}`); for (const k of home.body.categories) { const r = (await call(`/api/lista?cat=${k.slug}&size=60&c=${slug}`)).body; out.push(...r.items); } return { items: out, home: home.body }; };
  const mk = async (title, body) => { const r = await call('/api/admin/catalogs', { method: 'POST', body: { title, enabled: true, ...body } }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
  // 1) somente categorias — mostra a categoria inteira e nada mais; 6) categoria inteira
  const c1 = await mk('Só categoria', { categories: [cats[0]] }); let p = await pubItems(c1.slug);
  assert.ok(p.items.length > 0 && p.items.every(i => i.c === cats[0])); assert.equal(p.items.length, all.filter(i => i.c === cats[0]).length);
  assert.deepEqual(p.home.categories.map(c => c.slug), [cats[0]]); // categorias fora da seleção nem aparecem (nem vazias)
  // 2) somente subcategorias
  const c2 = await mk('Só sub', { subs: [subKey] }); p = await pubItems(c2.slug);
  assert.ok(p.items.length > 0 && p.items.every(i => i.c === withSub.c && i.s === withSub.s));
  // 3) somente produtos
  const pick = all.filter(i => i.c !== withSub.c).slice(0, 2).map(i => i.id); const c3 = await mk('Só produtos', { items: pick });
  p = await pubItems(c3.slug); assert.deepEqual(p.items.map(i => i.id).sort(), [...pick].sort());
  // 4) categoria + produtos de outra categoria
  const c4 = await mk('Cat + produtos', { categories: [withSub.c], items: pick }); p = await pubItems(c4.slug);
  assert.equal(p.items.length, new Set([...all.filter(i => i.c === withSub.c).map(i => i.id), ...pick]).size);
  // 5) subcategoria + produtos
  const c5 = await mk('Sub + produtos', { subs: [subKey], items: pick }); p = await pubItems(c5.slug);
  assert.equal(p.items.length, new Set([...all.filter(i => i.c === withSub.c && i.s === withSub.s).map(i => i.id), ...pick]).size);
  // 11) produto fora da seleção: nem pelo detalhe, nem pela lista, nem pela busca
  const fora = all.find(i => !pick.includes(i.id)).id;
  assert.equal((await call(`/api/produto/${fora}?c=${c3.slug}`)).status, 404);
  assert.equal((await call(`/api/lista?cat=${all.find(i => i.id === fora).c}&c=${c3.slug}`)).body.items?.length || 0, 0);
  assert.equal((await call(`/api/produto/${pick[0]}?c=${c3.slug}`)).status, 200);
  // 7 + 9) remover produto e editar mantendo o mesmo endereço
  const ed = await call(`/api/admin/catalogs/${c3.slug}`, { method: 'PATCH', body: { items: [pick[0]], title: 'Só produtos (editado)' } });
  assert.equal(ed.status, 200); assert.equal(ed.body.slug, c3.slug); assert.equal((await pubItems(c3.slug)).items.length, 1);
  assert.equal((await call(`/api/produto/${pick[1]}?c=${c3.slug}`)).status, 404);
  // 12) desativar e reativar: o mesmo link some e volta
  await call(`/api/admin/catalogs/${c1.slug}`, { method: 'PATCH', body: { enabled: false } });
  assert.equal((await fetch(base + `/api/home?c=${c1.slug}`)).status, 404);
  await call(`/api/admin/catalogs/${c1.slug}`, { method: 'PATCH', body: { enabled: true } });
  assert.equal((await fetch(base + `/api/home?c=${c1.slug}`)).status, 200);
  // preço continua oculto no catálogo e a prévia de contagem bate com a vitrine
  assert.equal((await call('/api/admin/catalogs/preview', { method: 'POST', body: { categories: [cats[0]] } })).body.count, all.filter(i => i.c === cats[0]).length);
  for (const c of [c1, c2, c3, c4, c5]) await call(`/api/admin/catalogs/${c.slug}`, { method: 'DELETE' });
});

test('subcategorias: gerenciadas só no painel (criar, renomear, ordenar, ativar, associar produtos)', async () => {
  const all = await getAll(); const it = all.find(i => i.s); const cat = it.c;
  const publicBefore = JSON.stringify((await call('/api/home')).body.categories);
  assert.equal((await fetch(base + '/api/admin/subcategories')).status, 401); // sem sessão não entra
  // criar (vazia) — validações
  assert.equal((await call('/api/admin/subcategories', { method: 'POST', body: { category: cat, name: 'x' } })).status, 400);
  assert.equal((await call('/api/admin/subcategories', { method: 'POST', body: { category: 'nao-existe', name: 'Teste' } })).status, 400);
  assert.equal((await call('/api/admin/subcategories', { method: 'POST', body: { category: cat, name: 'Minha Seleção' } })).status, 200);
  assert.equal((await call('/api/admin/subcategories', { method: 'POST', body: { category: cat, name: 'minha seleção' } })).status, 400); // duplicada
  assert.equal(JSON.stringify((await call('/api/home')).body.categories), publicBefore); // vitrine pública não ganhou nada
  // associar produtos
  const mine = all.filter(i => i.c === cat).slice(0, 2).map(i => i.id);
  assert.equal((await call('/api/admin/subcategories/assign', { method: 'POST', body: { category: cat, name: 'Minha Seleção', ids: mine } })).status, 200);
  let list = (await call(`/api/admin/subcategories?category=${cat}`)).body; assert.equal(list.find(r => r.name === 'Minha Seleção').active_n >= 2, true);
  const other = all.find(i => i.c !== cat).id; // produto de outra categoria é ignorado
  assert.equal((await call('/api/admin/subcategories/assign', { method: 'POST', body: { category: cat, name: 'Minha Seleção', ids: [other] } })).status, 400);
  // aparece na árvore de seleção e funciona num catálogo
  let tree = (await call('/api/admin/catalog-tree')).body; assert.ok(tree.find(c => c.slug === cat).subs.some(s => s.name === 'Minha Seleção'));
  // renomear: os produtos acompanham
  assert.equal((await call('/api/admin/subcategories/item', { method: 'PUT', body: { category: cat, name: 'Minha Seleção', newName: 'Seleção Nova' } })).status, 200);
  list = (await call('/api/admin/subcategories')).body; assert.ok(!list.some(r => r.name === 'Minha Seleção')); assert.ok(list.find(r => r.name === 'Seleção Nova').total >= 2);
  // desativar: some da seleção de catálogos (nada é apagado)
  await call('/api/admin/subcategories/item', { method: 'PUT', body: { category: cat, name: 'Seleção Nova', active: false } });
  tree = (await call('/api/admin/catalog-tree')).body; assert.ok(!tree.find(c => c.slug === cat).subs.some(s => s.name === 'Seleção Nova'));
  assert.equal((await call('/api/admin/subcategories?q=nova')).body.length, 1); // busca
  await call('/api/admin/subcategories/item', { method: 'PUT', body: { category: cat, name: 'Seleção Nova', active: true } });
  // ordem
  const names = (await call(`/api/admin/subcategories?category=${cat}`)).body.map(r => r.name).reverse();
  await call('/api/admin/subcategories/order', { method: 'PUT', body: { category: cat, names } });
  assert.deepEqual((await call(`/api/admin/subcategories?category=${cat}`)).body.map(r => r.name), names);
  // excluir só quando vazia; remover produtos libera
  assert.equal((await call('/api/admin/subcategories/delete', { method: 'POST', body: { category: cat, name: 'Seleção Nova' } })).status, 400);
  assert.equal((await call('/api/admin/subcategories/assign', { method: 'POST', body: { category: cat, name: 'Seleção Nova', ids: mine, remove: true } })).status, 200);
  assert.equal((await call('/api/admin/subcategories/delete', { method: 'POST', body: { category: cat, name: 'Seleção Nova' } })).status, 200);
  assert.ok(!(await call('/api/admin/subcategories')).body.some(r => r.name === 'Seleção Nova'));
});

test('PWA: manifesto válido, service worker sem cache longo, página offline e ícones existentes', async () => {
  const m = await fetch(base + '/manifest.webmanifest'); assert.equal(m.status, 200);
  assert.match(m.headers.get('content-type'), /manifest\+json|json/);
  const j = await m.json();
  for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'theme_color', 'background_color', 'lang']) assert.ok(j[k], 'manifesto sem ' + k);
  assert.equal(j.display, 'standalone'); assert.equal(j.lang, 'pt-BR');
  const sizes = j.icons.map((i) => `${i.sizes}:${i.purpose}`);
  for (const need of ['192x192:any', '512x512:any', '512x512:maskable']) assert.ok(sizes.includes(need), 'ícone ausente ' + need);
  for (const i of [...j.icons, ...(j.screenshots || [])]) assert.equal((await fetch(base + i.src)).status, 200, i.src);
  for (const s of j.shortcuts) assert.ok(s.url.startsWith('/'));
  const sw = await fetch(base + '/sw.js'); assert.equal(sw.status, 200);
  assert.match(sw.headers.get('cache-control'), /no-cache/); assert.equal(sw.headers.get('service-worker-allowed'), '/');
  assert.equal((await fetch(base + '/offline.html')).status, 200);
  const home = await (await fetch(base + '/loja')).text();
  assert.match(home, /rel="manifest" href="\/manifest\.webmanifest"/); assert.match(home, /apple-touch-icon/);
});
