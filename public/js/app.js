import { h, $, $$, clear, toast } from './dom.js';
import { icon } from './icons.js';
import * as C from './core.mjs';
import { swatch } from './colors.js';

const S = { data: null, ctx: null, base: '', byId: new Map(), bySku: new Map(), cart: [], form: {}, view: null };
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } } };
const PAGE = 48;
const url = (p = '') => S.base + (p || '/');
const catOf = (slug) => S.data.categories.find(c => c.slug === slug);
const slugify = (s) => C.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const itemUrl = (it) => url(`/produto/${it.id}/${slugify(it.n)}`);
const thumb = (p) => p && p.replace('/media/p/', '/media/t/');

// ---------- navegação ----------
function link(href, props, ...kids) { return h('a', { href, ...props, onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href); } }, ...kids); }
function go(href, { replace = false } = {}) { history[replace ? 'replaceState' : 'pushState']({}, '', href); render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
addEventListener('popstate', render);

// ---------- carga ----------
async function boot() {
  const m = location.pathname.match(/^\/c\/([^/]+)/);
  renderShellSkeleton();
  try {
    const r = await fetch(m ? `/api/catalogo/${m[1]}` : '/api/store');
    if (r.status === 404) return renderFatal('Este catálogo não está mais disponível', 'O link pode ter sido desativado pelo vendedor. Peça um novo link pelo WhatsApp ou veja nossa loja completa.', true);
    if (!r.ok) throw new Error(r.status);
    S.data = await r.json();
  } catch { return renderFatal('Não foi possível carregar a loja', 'Verifique sua conexão e tente novamente.'); }
  if (m) { S.ctx = S.data.catalog; S.base = `/c/${m[1]}`; document.title = `${S.ctx.title} | ${S.data.settings.store}`; }
  C.buildIndex(S.data.items);
  for (const it of S.data.items) { S.byId.set(it.id, it); for (const v of it.v) S.bySku.set(v.sku, it); }
  S.cart = LS.get('kk_cart_v2', []); S.form = LS.get('kk_form_v1', { mode: 'retirada' });
  buildShell(); refreshCart(); render();
}
function renderShellSkeleton() {
  $('#shell').replaceChildren(h('div', { class: 'header' }, h('div', { class: 'wrap' }, h('img', { src: '/img/logo-192.png', width: 48, height: 48, alt: 'Toca do Kankão', style: { borderRadius: '50%' } }))), h('main', { id: 'app', class: 'wrap', 'aria-busy': 'true' }, skeletonGrid(8)));
}
function renderFatal(t, p, showStore) {
  $('#shell').replaceChildren(h('main', { id: 'app', class: 'wrap' }, stateBox('box', t, p, showStore ? h('a', { class: 'btn btn-primary', href: '/' }, 'Ver a loja completa') : h('button', { class: 'btn btn-primary', onClick: () => location.reload() }, 'Tentar de novo'))));
}

// ---------- casca (cabeçalho / rodapé / carrinho) ----------
let searchInput, suggestBox, badge, fab;
function buildShell() {
  const s = S.data.settings;
  searchInput = h('input', { type: 'search', placeholder: 'Buscar produto, marca ou código…', 'aria-label': 'Buscar produtos', autocomplete: 'off', enterkeyhint: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggest' });
  suggestBox = h('div', { class: 'suggest', id: 'suggest', role: 'listbox', hidden: true });
  badge = h('span', { class: 'badge', hidden: true });
  const form = h('form', { class: 'searchbox', role: 'search', onSubmit: (e) => { e.preventDefault(); const q = searchInput.value.trim(); if (q) { closeSuggest(); go(url(`/busca?q=${encodeURIComponent(q)}`)); } } }, searchInput, h('button', { class: 'go', type: 'submit', 'aria-label': 'Buscar' }, icon('search', 20)), suggestBox);
  let t; searchInput.addEventListener('input', () => { clearTimeout(t); t = setTimeout(suggest, 90); });
  searchInput.addEventListener('keydown', suggestKeys);
  searchInput.addEventListener('focus', () => searchInput.value && suggest());
  document.addEventListener('click', (e) => { if (!form.contains(e.target)) closeSuggest(); });
  fab = h('button', { id: 'fabcart', class: 'btn btn-wa', onClick: openCart }, icon('cart', 20), h('span', { id: 'fabtxt' }, 'Ver pedido'));
  const catNav = h('nav', { class: 'nav', 'aria-label': 'Categorias' }, h('div', { class: 'wrap' }, link(url(), { class: 'chip-nav', id: 'nav-home' }, 'Início'), ...S.data.categories.map(c => link(url(`/categoria/${c.slug}`), { class: 'chip-nav', dataset: { slug: c.slug } }, c.name))));
  $('#shell').replaceChildren(
    h('div', { class: 'top' }, h('div', { class: 'wrap' }, h('span', null, icon('pin', 15), s.address), h('span', { class: 'hide-m' }, icon('clock', 15), s.hours))),
    h('header', { class: 'header' }, h('div', { class: 'wrap' },
      link(url(), { class: 'brand', 'aria-label': `${s.store} – página inicial` }, h('img', { src: '/img/logo-192.png', width: 48, height: 48, alt: '' }), h('span', null, h('b', null, s.store.toUpperCase()), h('small', null, s.tagline))),
      form, h('button', { class: 'icon-btn', 'aria-label': 'Abrir pedido', onClick: openCart }, icon('cart', 26), badge))),
    S.ctx ? h('div', { class: 'ctxbar' }, h('div', { class: 'wrap' }, icon('share', 18), h('span', null, `Seleção especial: ${S.ctx.title}`), h('a', { href: '/', style: { marginLeft: 'auto', textDecoration: 'underline' } }, 'Ver loja completa'))) : null,
    catNav,
    h('main', { id: 'app', tabindex: '-1' }),
    footer(), fab);
}
function footer() {
  const s = S.data.settings;
  return h('footer', { class: 'footer' }, h('div', { class: 'wrap' },
    h('div', null, h('img', { src: '/img/logo-192.png', alt: s.store, width: 72, height: 72, loading: 'lazy' }), h('p', { style: { marginTop: '12px', maxWidth: '34ch', opacity: .85 } }, `${s.store} — ${s.tagline.toLowerCase()}. Monte seu pedido aqui e finalize direto no WhatsApp.`)),
    h('div', null, h('h3', null, 'Visite a loja'), h('ul', null, h('li', null, icon('pin', 18), s.address), h('li', null, icon('clock', 18), s.hours))),
    h('div', null, h('h3', null, 'Fale com a gente'), h('ul', null, h('li', null, icon('whats', 18), h('a', { href: C.waUrl(s.whatsapp, 'Olá! Vim pela loja virtual.'), target: '_blank', rel: 'noopener' }, 'Chamar no WhatsApp')), s.instagram ? h('li', null, icon('insta', 18), h('a', { href: `https://instagram.com/${s.instagram}`, target: '_blank', rel: 'noopener' }, '@' + s.instagram)) : null)),
    h('p', { class: 'legal' }, 'Os pedidos feitos aqui são enviados ao vendedor pelo WhatsApp. Preços e disponibilidade são confirmados no atendimento.')));
}

// ---------- busca com sugestões ----------
let sIdx = -1;
function suggest() {
  const q = searchInput.value.trim();
  if (q.length < 2) return closeSuggest();
  const res = C.search(S.data.items, q, 6), cats = S.data.categories.filter(c => C.norm(c.name).includes(C.norm(q))).slice(0, 2);
  sIdx = -1; clear(suggestBox);
  for (const c of cats) suggestBox.append(link(url(`/categoria/${c.slug}`), { role: 'option', onClick: closeSuggest }, h('span', { class: 'th', style: { display: 'grid', placeItems: 'center', color: c.color } }, icon(c.icon, 22)), h('span', null, h('b', null, c.name), h('small', null, `Categoria · ${c.count} produtos`))));
  for (const it of res) suggestBox.append(link(itemUrl(it), { role: 'option', onClick: closeSuggest }, it.img ? h('img', { class: 'th', src: thumb(it.img), alt: '', loading: 'lazy' }) : h('span', { class: 'th', style: { display: 'grid', placeItems: 'center', color: catOf(it.c)?.color } }, icon(catOf(it.c)?.icon || 'box', 22)), h('span', null, h('b', null, it.n), h('small', null, [it.b, it.v.length > 1 ? `${it.v.length} opções` : priceText(it)].filter(Boolean).join(' · ')))));
  if (!res.length && !cats.length) suggestBox.append(h('div', { style: { padding: '16px', fontWeight: 600 } }, 'Nada encontrado. Tente outra palavra ou o código do produto.'));
  else suggestBox.append(link(url(`/busca?q=${encodeURIComponent(q)}`), { class: 'more', onClick: closeSuggest }, `Ver todos os resultados para “${q}”`));
  suggestBox.hidden = false; searchInput.setAttribute('aria-expanded', 'true');
}
function closeSuggest() { suggestBox.hidden = true; searchInput.setAttribute('aria-expanded', 'false'); }
function suggestKeys(e) {
  const opts = $$('a', suggestBox); if (suggestBox.hidden || !opts.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.setAttribute('aria-selected', i === sIdx)); opts[sIdx].scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter' && sIdx >= 0) { e.preventDefault(); opts[sIdx].click(); }
  else if (e.key === 'Escape') closeSuggest();
}

// ---------- helpers de UI ----------
function priceText(it) {
  const r = C.priceRange(it); if (!r) return C.CONSULT;
  return r[0] === r[1] ? C.brl(r[0]) : `a partir de ${C.brl(r[0])}`;
}
function placeholder(it, big = false) {
  const c = catOf(it.c) || {};
  return h('div', { class: 'ph empty', style: { '--c': c.color } }, icon(c.icon || 'box', big ? 84 : 48), h('small', null, 'Foto em breve'));
}
function stateBox(ic, title, text, action) { return h('div', { class: 'state' }, h('div', { class: 'big' }, icon(ic, 44)), h('h2', null, title), h('p', null, text), action); }
function skeletonGrid(n) { return h('div', { class: 'grid' }, ...Array.from({ length: n }, () => h('div', { class: 'sk-card' }, h('div', { class: 'ph sk' }), h('div', { class: 'sk l' }), h('div', { class: 'sk l s' })))); }
function card(it, i = 0) {
  const c = catOf(it.c) || {}, multi = it.v.length > 1, v = it.v[0];
  const el = h('article', { class: 'card', style: { animationDelay: `${Math.min(i % PAGE, 12) * 25}ms` } },
    multi ? h('span', { class: 'tag' }, `${it.v.length} opções`) : null,
    h('div', { class: it.img ? 'ph' : 'ph empty', style: { '--c': c.color } }, it.img ? h('img', { src: thumb(it.img), alt: it.n, loading: 'lazy', width: 360, height: 360, decoding: 'async' }) : [icon(c.icon || 'box', 48), h('small', null, 'Foto em breve')]),
    h('div', { class: 'b' }, it.b ? h('span', { class: 'br' }, it.b) : null,
      link(itemUrl(it), { class: 'nm stretch' }, it.n),
      h('div', { class: 'pr' }, priceText(it) === C.CONSULT ? h('span', { class: 'consult' }, C.CONSULT) : [priceText(it), !multi ? h('small', null, ` /${C.unitName(v.u)}`) : null]),
      !multi && v.bx ? h('div', { class: 'yield' }, `${C.fmtArea(v.bx)} m² por caixa`) : null),
    multi ? h('a', { class: 'btn btn-ghost btn-sm quick', href: itemUrl(it), onClick: (e) => { e.preventDefault(); go(itemUrl(it)); } }, 'Escolher opções')
      : h('button', { class: 'btn btn-primary btn-sm quick', onClick: () => { addToCart(it, v, 1); } }, icon('plus', 16), 'Adicionar'));
  return el;
}
function setMeta(title) { document.title = title ? `${title} | ${S.data.settings.store}` : `${S.data.settings.store} | ${S.data.settings.tagline}`; }
function mark(path) {
  $$('.chip-nav').forEach(a => a.removeAttribute('aria-current'));
  const m = path.match(/^\/categoria\/([^/]+)/); const el = m ? $(`.chip-nav[data-slug="${m[1]}"]`) : (path === '/' ? $('#nav-home') : null);
  if (el) { el.setAttribute('aria-current', 'page'); el.scrollIntoView({ inline: 'center', block: 'nearest' }); }
}

// ---------- roteador ----------
function render() {
  if (!S.data) return;
  const app = $('#app'); const full = location.pathname + location.search;
  const path = decodeURIComponent(location.pathname.slice(S.base.length)) || '/';
  const q = new URLSearchParams(location.search);
  let m; const prev = S.view;
  app.setAttribute('aria-busy', 'false');
  let node;
  if (path === '/' || path === '') { setMeta(S.ctx ? S.ctx.title : ''); node = homeView(); }
  else if ((m = path.match(/^\/categoria\/([^/]+)(?:\/([^/]+))?/))) node = listView({ cat: m[1], sub: m[2] && decodeURIComponent(m[2]), q });
  else if ((m = path.match(/^\/produto\/([^/]+)/))) node = productView(m[1]);
  else if (path === '/busca') node = listView({ query: q.get('q') || '', q });
  else if (path === '/carrinho') { history.replaceState({}, '', url()); node = homeView(); openCart(); }
  else node = stateBox('box', 'Página não encontrada', 'O endereço pode estar errado ou o produto saiu de linha.', link(url(), { class: 'btn btn-primary' }, 'Voltar ao início'));
  app.replaceChildren(node); mark(path);
  S.view = full; if (prev !== full) app.focus({ preventScroll: true });
  updateSticky();
}

// ---------- home ----------
function homeView() {
  const s = S.data.settings, cats = S.data.categories, total = S.data.items.length;
  const title = S.ctx ? S.ctx.title : s.heroTitle;
  const hero = h('section', { class: 'hero' },
    h('svg', { class: 'roof', viewBox: '0 0 400 200', 'aria-hidden': 'true' }, h('path', { d: 'M20 190 200 20 380 190', fill: 'none', stroke: '#fff', 'stroke-width': 26, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })),
    h('div', { class: 'wrap' }, h('div', null, h('h1', null, S.ctx ? title : title), h('p', { style: { marginTop: '14px' } }, S.ctx ? (S.ctx.note || 'Seleção preparada pelo nosso vendedor. Escolha as opções, monte seu pedido e finalize pelo WhatsApp.') : s.heroSub)),
      h('div', { class: 'cta' }, h('a', { class: 'btn btn-yellow', href: '#categorias', onClick: (e) => { e.preventDefault(); $('#categorias').scrollIntoView({ behavior: 'smooth' }); } }, 'Ver produtos'), h('button', { class: 'btn btn-wa', onClick: openCart }, icon('whats', 20), 'Meu pedido'))), h('div', { class: 'swoosh' }));
  const trust = h('div', { class: 'wrap trust' }, ...[['box', `${total.toLocaleString('pt-BR')} produtos disponíveis`], ['whats', 'Pedido direto no WhatsApp'], ['check', 'Sem cadastro e sem pagamento online'], ['pin', 'Retire na loja ou receba em casa']].map(([i, t]) => h('div', null, icon(i, 24), t)));
  const grid = h('section', { class: 'wrap sec', id: 'categorias' }, h('div', { class: 'sec-h' }, h('h2', null, S.ctx ? 'Categorias da seleção' : 'Compre por categoria')),
    h('div', { class: 'catgrid' }, ...cats.map(c => link(url(`/categoria/${c.slug}`), { class: 'catcard', style: { '--c': c.color } }, h('span', { class: 'ic' }, icon(c.icon, 26)), h('span', null, h('b', null, c.name), h('br'), h('small', null, `${c.count.toLocaleString('pt-BR')} ${c.count === 1 ? 'produto' : 'produtos'}`))))));
  const feat = S.data.items.filter(i => i.f); const rails = [];
  if (feat.length) rails.push(rail('Em destaque', feat.slice(0, 12)));
  const bigCats = [...cats].sort((a, b) => b.count - a.count).slice(0, S.ctx ? 3 : 4);
  for (const c of bigCats) { const list = S.data.items.filter(i => i.c === c.slug); list.sort((a, b) => (!!b.img - !!a.img) || (b.v.length - a.v.length)); rails.push(rail(c.name, list.slice(0, 10), url(`/categoria/${c.slug}`))); }
  return h('div', null, hero, trust, grid, ...rails);
}
function rail(title, items, href) {
  return h('section', { class: 'wrap sec' }, h('div', { class: 'sec-h' }, h('h2', null, title), href ? link(href, null, 'Ver tudo', icon('chev', 16)) : null), h('div', { class: 'rail' }, ...items.map((it, i) => card(it, i))));
}

// ---------- listagem ----------
function listView({ cat, sub, query, q }) {
  let base = S.data.items, title, crumbs, c, desc;
  if (cat) { c = catOf(cat); if (!c) return stateBox('box', 'Categoria não encontrada', 'Ela pode ter sido removida.', link(url(), { class: 'btn btn-primary' }, 'Voltar ao início')); base = base.filter(i => i.c === cat); title = sub || c.name; setMeta(title); desc = `${base.length} produtos`; }
  else { base = C.search(S.data.items, query); title = query ? `Resultados para “${query}”` : 'Buscar produtos'; setMeta(`Busca: ${query}`); desc = `${base.length} ${base.length === 1 ? 'produto encontrado' : 'produtos encontrados'}`; }
  const sbase = sub ? base.filter(i => i.s === sub) : base;
  const f = { brands: new Set(q.getAll('marca')), min: q.get('min'), max: q.get('max'), img: q.get('foto') === '1', sort: q.get('ordem') || (cat ? 'nome' : 'rel'), sub: q.get('sub') || '' };
  const setQ = (mut) => { const n = new URLSearchParams(location.search); mut(n); history.replaceState({}, '', location.pathname + (n.toString() ? '?' + n : '')); draw(); };
  const wrap = h('div', { class: 'wrap' }), listEl = h('div'), countEl = h('p');
  let shown = PAGE, filtered = [];
  const filtersEl = h('aside', { class: 'filters', 'aria-label': 'Filtros' });
  function apply() {
    let l = sbase;
    if (f.sub && !sub) l = l.filter(i => i.s === f.sub);
    if (f.brands.size) l = l.filter(i => f.brands.has(i.b) || (i.bs || []).some(b => f.brands.has(b)));
    const lo = parseFloat(f.min), hi = parseFloat(f.max);
    if (!isNaN(lo) || !isNaN(hi)) l = l.filter(i => { const r = C.priceRange(i); return r && (isNaN(lo) || r[1] >= lo) && (isNaN(hi) || r[0] <= hi); });
    if (f.img) l = l.filter(i => i.img);
    const p = (i) => (C.priceRange(i) || [Infinity])[0];
    if (f.sort === 'nome') l = [...l].sort((a, b) => a.n.localeCompare(b.n, 'pt-BR'));
    else if (f.sort === 'menor') l = [...l].sort((a, b) => p(a) - p(b));
    else if (f.sort === 'maior') l = [...l].sort((a, b) => (p(b) === Infinity ? -1 : p(b)) - (p(a) === Infinity ? -1 : p(a)));
    return l;
  }
  function filterPanel() {
    const brands = new Map(); for (const i of sbase) for (const b of (i.bs || [i.b])) if (b) brands.set(b, (brands.get(b) || 0) + 1);
    const subs = new Map(); for (const i of base) subs.set(i.s, (subs.get(i.s) || 0) + 1);
    const chk = (label, n, on, fn) => h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: on, onChange: (e) => fn(e.target.checked) }), label, h('small', null, n));
    const parts = [h('div', { class: 'row', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h3', null, 'Filtros'), h('button', { class: 'btn btn-sm btn-ghost sheet-filters', onClick: () => filtersEl.classList.remove('open') }, 'Fechar'))];
    if (cat && !sub && subs.size > 1) parts.push(h('div', null, h('h3', null, 'Subcategoria'), ...[...subs].sort((a, b) => b[1] - a[1]).map(([n, k]) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'sub', checked: f.sub === n, onChange: () => setQ(u => u.set('sub', n)) }), n, h('small', null, k))), f.sub ? h('button', { class: 'btn btn-sm btn-ghost', style: { marginTop: '6px' }, onClick: () => setQ(u => u.delete('sub')) }, 'Limpar') : null));
    if (brands.size) parts.push(h('div', null, h('h3', null, 'Marca'), ...[...brands].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([b, n]) => chk(b, n, f.brands.has(b), (on) => setQ(u => { const cur = new Set(u.getAll('marca')); on ? cur.add(b) : cur.delete(b); u.delete('marca'); cur.forEach(x => u.append('marca', x)); })))));
    if (S.data.settings.showPrices) parts.push(h('div', null, h('h3', null, 'Preço (R$)'), h('div', { class: 'range' }, h('input', { type: 'number', min: 0, inputmode: 'decimal', placeholder: 'Mín.', value: f.min || '', 'aria-label': 'Preço mínimo', onChange: (e) => setQ(u => e.target.value ? u.set('min', e.target.value) : u.delete('min')) }), h('input', { type: 'number', min: 0, inputmode: 'decimal', placeholder: 'Máx.', value: f.max || '', 'aria-label': 'Preço máximo', onChange: (e) => setQ(u => e.target.value ? u.set('max', e.target.value) : u.delete('max')) }))));
    if (S.data.items.some(i => i.img)) parts.push(chk('Somente com foto', '', f.img, (on) => setQ(u => on ? u.set('foto', '1') : u.delete('foto'))));
    parts.push(h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { history.replaceState({}, '', location.pathname + (query != null ? `?q=${encodeURIComponent(query)}` : '')); filtersEl.classList.remove('open'); draw(); } }, 'Limpar filtros'));
    filtersEl.replaceChildren(...parts);
  }
  function draw() {
    const qq = new URLSearchParams(location.search);
    f.brands = new Set(qq.getAll('marca')); f.min = qq.get('min'); f.max = qq.get('max'); f.img = qq.get('foto') === '1'; f.sort = qq.get('ordem') || (cat ? 'nome' : 'rel'); f.sub = qq.get('sub') || '';
    filtered = apply(); shown = PAGE; filterPanel(); drawList();
    countEl.textContent = `${filtered.length.toLocaleString('pt-BR')} ${filtered.length === 1 ? 'produto' : 'produtos'}`;
  }
  function drawList() {
    clear(listEl);
    if (!filtered.length) { listEl.append(stateBox('search', query ? 'Nenhum produto encontrado' : 'Nada com esses filtros', query ? 'Confira a escrita, procure por uma palavra mais simples (ex.: “cano” ou “tinta”) ou fale com o vendedor.' : 'Remova algum filtro para ver mais produtos.', h('a', { class: 'btn btn-wa', href: C.waUrl(S.data.settings.whatsapp, `Olá! Não encontrei ${query ? '“' + query + '”' : 'um produto'} na loja virtual. Podem me ajudar?`), target: '_blank', rel: 'noopener' }, icon('whats', 20), 'Perguntar no WhatsApp'))); return; }
    const grid = h('div', { class: 'grid' }, ...filtered.slice(0, shown).map((it, i) => card(it, i)));
    listEl.append(grid);
    if (shown < filtered.length) listEl.append(h('div', { class: 'more-wrap' }, h('button', { class: 'btn btn-ghost', onClick: () => { shown += PAGE; drawList(); } }, `Mostrar mais (${filtered.length - shown})`)));
  }
  const head = h('div', { class: 'page-h' }, h('nav', { class: 'crumbs', 'aria-label': 'Você está em' }, link(url(), null, 'Início'), cat ? [icon('chev', 12), link(url(`/categoria/${cat}`), null, c.name)] : null, sub ? [icon('chev', 12), sub] : null),
    h('h1', null, title), countEl);
  const subs = cat && !sub ? h('div', { class: 'chips', style: { marginBottom: '8px' } }, ...c.subs.map(s => link(url(`/categoria/${cat}/${encodeURIComponent(s.name)}`), { class: 'chip' }, `${s.name} · ${s.count}`))) : null;
  const tb = h('div', { class: 'toolbar' }, h('button', { class: 'btn btn-ghost btn-sm sheet-filters', onClick: () => filtersEl.classList.add('open') }, icon('filter', 18), 'Filtros'), h('span', { style: { flex: 1 } }),
    h('label', { class: 'sr', for: 'ord' }, 'Ordenar por'), h('select', { id: 'ord', onChange: (e) => setQ(u => u.set('ordem', e.target.value)) }, ...[['rel', 'Mais relevantes', !cat], ['nome', 'Nome (A–Z)', true], ['menor', 'Menor preço', S.data.settings.showPrices], ['maior', 'Maior preço', S.data.settings.showPrices]].filter(x => x[2]).map(([v, t]) => h('option', { value: v, selected: f.sort === v }, t))));
  wrap.append(head, subs, tb, h('div', { class: 'layout' }, filtersEl, listEl));
  draw();
  return h('div', { class: 'wrap' }, ...wrap.childNodes);
}

// ---------- produto ----------
function optionPicker(it, sel, onChange) {
  const box = h('div', { class: 'opts-box', style: { display: 'flex', flexDirection: 'column', gap: '16px' } });
  for (const ax of it.ax) {
    const opts = C.axisOptions(it, ax.k, sel);
    const isColor = ax.k === 'cor';
    const head = h('h3', null, ax.l, h('b', null, sel[ax.k] || ''));
    const list = h('div', { class: isColor ? 'swatches' : 'chips', role: 'group', 'aria-label': ax.l },
      ...opts.map(({ value, available }) => {
        const sw = isColor ? swatch(value) : null;
        const attrs = { 'aria-pressed': sel[ax.k] === value, disabled: !available, title: value + (!available ? ' (indisponível com as outras opções)' : ''), onClick: () => onChange(C.selectAxis(it, sel, ax.k, value)) };
        if (isColor) return h('button', { class: 'sw' + (sw ? '' : ' txt'), style: sw ? { '--sw': sw.hex, '--ck': sw.check } : {}, 'aria-label': value, ...attrs }, sw ? null : value.slice(0, 8));
        return h('button', { class: 'chip', ...attrs }, value);
      }));
    box.append(h('div', null, head, list));
  }
  if (isColorAxis(it)) box.append(h('p', { class: 'note' }, icon('info', 16), 'As amostras de cor são ilustrativas. A cor exata é confirmada no atendimento.'));
  return box;
}
const isColorAxis = (it) => it.ax.some(a => a.k === 'cor');
function qtyControl(unit, qty, onChange, small) {
  const st = C.stepOf(unit), input = h('input', { type: 'text', inputmode: 'decimal', value: C.fmtQty(qty), 'aria-label': 'Quantidade' });
  const set = (v) => { v = Math.max(st, Math.min(99999, Math.round(v / st) * st)); input.value = C.fmtQty(v); onChange(v); };
  input.addEventListener('change', () => { const v = parseFloat(String(input.value).replace(',', '.')); set(isFinite(v) ? v : qty); });
  return h('div', { class: 'qty' + (small ? ' sm' : '') }, h('button', { type: 'button', 'aria-label': 'Diminuir', onClick: () => set((parseFloat(input.value.replace(',', '.')) || 0) - st) }, icon('minus', 18)), input, h('button', { type: 'button', 'aria-label': 'Aumentar', onClick: () => set((parseFloat(input.value.replace(',', '.')) || 0) + st) }, icon('plus', 18)));
}
function productView(id) {
  const it = S.byId.get(id);
  if (!it) return stateBox('box', 'Produto indisponível', 'Este produto saiu de linha ou o link está desatualizado.', link(url(), { class: 'btn btn-primary' }, 'Ver outros produtos'));
  setMeta(it.n);
  const c = catOf(it.c) || {};
  let sel = { ...it.v[0].a }, qty = 1, need = '', resTxt = '';
  const root = h('div', { class: 'wrap' });
  const buy = h('div'), gal = h('div', { class: 'gal' }), priceEl = h('div'), skuEl = h('div', { class: 'meta' }), optsEl = h('div'), specEl = h('div'), stick = h('div', { class: 'stickybuy', id: 'stickybuy' });
  const cur = () => C.matchVariant(it, sel) || it.v[0];
  function paint() {
    const v = cur(), single = it.v.length === 1, isBox = v.u === 'CX' && v.bx;
    // galeria
    const imgSrc = v.img || it.img;
    gal.replaceChildren(imgSrc ? h('div', { class: 'ph' }, h('img', { src: imgSrc, alt: it.n, width: 900, height: 900, fetchpriority: 'high' })) : placeholder(it, true));
    // título/preço
    priceEl.replaceChildren(v.p != null ? h('div', { class: 'price' }, C.brl(v.p), h('small', null, ` / ${C.unitName(v.u)}`)) : h('div', { class: 'price' }, h('span', { class: 'consult' }, C.CONSULT)),
      isBox ? h('p', { class: 'yield' }, `Rendimento: ${C.fmtArea(v.bx)} m² por caixa`) : null,
      v.p == null ? h('p', { class: 'note', style: { marginTop: '8px' } }, icon('info', 16), v.pend ? 'O valor deste item está em validação pela loja. Envie o pedido e confirmamos o preço pelo WhatsApp.' : 'O vendedor informa o valor quando você enviar o pedido.') : null);
    skuEl.replaceChildren(h('span', null, `Cód. ${v.sku}`), v.ean ? h('span', null, `EAN ${v.ean}`) : null, h('span', null, `Venda por ${C.unitLabel(v.u).toLowerCase()}`), it.b ? h('span', null, it.b) : null);
    optsEl.replaceChildren(it.ax.length ? h('div', { class: 'opts' }, optionPicker(it, sel, (n) => { sel = n; paint(); })) : '');
    // quantidade
    const area = isBox ? Math.round(qty * v.bx * 100) / 100 : null;
    const qtyBlock = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      isBox ? calc(v) : null,
      h('div', { class: 'buyrow' }, qtyControl(v.u, qty, (n) => { qty = n; paintTotal(); }),
        h('button', { class: 'btn btn-primary', onClick: (e) => { addToCart(it, cur(), qty); pulse(e.currentTarget); } }, icon('cart', 20), 'Adicionar ao pedido')),
      h('div', { class: 'total-line', id: 'tl' }));
    void area;
    buy.replaceChildren(qtyBlock);
    function calc(v) {
      const inp = h('input', { type: 'text', inputmode: 'decimal', value: need, placeholder: 'ex.: 25', 'aria-label': 'Área em metros quadrados', id: 'm2need' }), out = h('div', { class: 'calc-out', 'aria-live': 'polite' });
      const go = () => { need = inp.value; const m = parseFloat(String(inp.value).replace(',', '.')); if (!(m > 0)) { out.textContent = ''; return; } const n = C.boxesFor(m, v.bx); qty = n; paint(); resTxt = `Para ${C.fmtArea(m)} m² você precisa de ${n} ${C.unitName('CX', n)} (${C.fmtArea(n * v.bx)} m²).`; const o = $('#calc-res', buy); if (o) o.textContent = resTxt; };
      return h('div', { class: 'calc' }, h('label', { for: 'm2need' }, 'Quantos m² você precisa?'), h('div', { class: 'calc-row' }, inp, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: go }, 'Calcular caixas')), h('div', { id: 'calc-res', class: 'calc-out', 'aria-live': 'polite' }, need ? resTxt : ''), h('p', { class: 'note' }, icon('info', 16), 'Vendido por caixa. Calculamos o número de caixas inteiras; confira se precisa de margem para recortes.'));
    }
    function paintTotal() {
      const l = { unit: v.u, price: v.p, qty, bx: v.bx }, t = C.lineTotal(l), ar = C.lineArea(l);
      const tl = $('#tl', buy);
      if (tl) tl.replaceChildren(...(t != null ? [isBox ? h('div', { class: 'box-sum' }, h('span', null, 'Quantidade: ', h('b', null, `${C.fmtQty(qty)} ${C.unitName('CX', qty)}`)), h('span', null, 'Área total: ', h('b', null, `${C.fmtArea(ar)} m²`)), h('span', null, 'Subtotal: ', h('b', null, C.brl(t)))) : h('span', null, 'Subtotal: ', h('b', null, C.brl(t)))] : [isBox ? h('div', { class: 'box-sum' }, h('span', null, 'Quantidade: ', h('b', null, `${C.fmtQty(qty)} ${C.unitName('CX', qty)}`)), h('span', null, 'Área total: ', h('b', null, `${C.fmtArea(ar)} m²`)), h('span', { style: { color: 'var(--ink-3)' } }, C.CONSULT)) : h('span', { style: { color: 'var(--ink-3)' } }, C.CONSULT)]));
      const st = stick.querySelector('#stick-total'); if (st) st.textContent = t != null ? C.brl(t) : 'Consultar';
    }
    paintTotal();
    stick.replaceChildren(h('div', { style: { flex: 1, lineHeight: 1.2 } }, h('small', { style: { color: 'var(--ink-3)', fontWeight: 700 } }, 'Subtotal'), h('div', { id: 'stick-total', style: { fontWeight: 900, fontStyle: 'italic', color: 'var(--blue-700)', fontSize: '18px' } }, '')),
      h('button', { class: 'btn btn-primary', onClick: (e) => { addToCart(it, cur(), qty); pulse(e.currentTarget); } }, icon('cart', 20), 'Adicionar'));
    paintTotal();
    // specs
    const rows = []; const vv = cur();
    if (single) for (const [k, val] of Object.entries(it.sp)) rows.push([k, val]);
    else { for (const [k, val] of Object.entries(it.cm || {})) rows.push([k, val]); for (const a of it.ax) rows.push([a.l, vv.a[a.k]]); }
    rows.push(['Código (SKU)', vv.sku]); if (vv.ean) rows.push(['Código de barras (EAN)', vv.ean]); if (vv.ref) rows.push(['Referência', vv.ref]);
    rows.push(['Unidade de venda', C.unitLabel(vv.u)]);
    if (it.b) rows.push(['Marca', it.b]); else if (it.bs) rows.push(['Marcas', it.bs.join(', ')]);
    rows.push(['Categoria', `${c.name} › ${it.s}`]);
    specEl.replaceChildren(h('section', { class: 'specs' }, h('h2', null, 'Características'), h('dl', null, ...rows.flatMap(([k, val]) => [h('dt', null, k), h('dd', null, val)]))));
    if (it.v.length > 1 && !single) document.title = `${it.n} ${C.variantLabel(it, vv)} | ${S.data.settings.store}`;
  }
  const info = h('div', { class: 'info' }, h('nav', { class: 'crumbs', 'aria-label': 'Você está em' }, link(url(), null, 'Início'), icon('chev', 12), link(url(`/categoria/${it.c}`), null, c.name), icon('chev', 12), link(url(`/categoria/${it.c}/${encodeURIComponent(it.s)}`), null, it.s)),
    h('h1', null, it.n), it.cm && Object.keys(it.cm).length ? h('p', { style: { fontWeight: 700, color: 'var(--ink-2)', marginTop: '-8px' } }, Object.values(it.cm).join(' · ')) : null, skuEl, priceEl, optsEl, buy, h('p', { class: 'note' }, icon('whats', 16), 'Você revisa tudo no carrinho e finaliza pelo WhatsApp. Sem cadastro.'), it.d ? h('p', null, it.d) : null, specEl);
  paint();
  const rel = S.data.items.filter(i => i.c === it.c && i.s === it.s && i.id !== it.id).slice(0, 10);
  root.append(h('div', { class: 'pd' }, gal, info), rel.length ? h('section', { class: 'related' }, h('div', { class: 'sec-h' }, h('h2', null, 'Veja também')), h('div', { class: 'rail' }, ...rel.map((x, i) => card(x, i)))) : null, stick);
  return root;
}
function updateSticky() { const s = $('#stickybuy'); if (s) s.style.display = ''; }
function pulse(btn) { btn.classList.add('ok'); const o = btn.innerHTML; setTimeout(() => btn.classList.remove('ok'), 700); }

// ---------- carrinho ----------
function lineFrom(it, v, qty) {
  return { sku: v.sku, itemId: it.id, name: it.fam || it.v.length > 1 ? it.n : it.n, brand: it.b || '', opts: { ...(it.cm || {}), ...Object.fromEntries(it.ax.map(a => [a.l, v.a[a.k]])) }, unit: v.u, price: v.p, img: it.v.find(x => x.sku === v.sku)?.img || it.img, qty, bx: v.bx || null };
}
function saveCart() { LS.set('kk_cart_v2', S.cart); refreshCart(); }
function addToCart(it, v, qty) {
  S.cart = C.addLine(S.cart, lineFrom(it, v, qty)); saveCart();
  toast(`Adicionado ao pedido: ${it.n}${it.ax.length ? ' · ' + C.variantLabel(it, v) : ''}`, 'ok');
  badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
}
function refreshCart() {
  const n = S.cart.length; badge.hidden = !n; badge.textContent = n;
  const t = C.cartTotals(liveLines()); fab.classList.toggle('show', n > 0);
  $('#fabtxt').textContent = `Ver pedido (${n})${t.priced && !t.partial ? ' · ' + C.brl(t.total) : ''}`;
  if (drawer) drawCart();
}
// revalida o carrinho contra a loja atual: preço atualizado e itens que saíram de linha
function liveLines() {
  return S.cart.map(l => {
    const it = S.bySku.get(l.sku); if (!it) return { ...l, gone: !S.ctx };
    const v = it.v.find(x => x.sku === l.sku); return { ...l, unit: v.u, price: v.p, bx: v.bx || null, img: v.img || it.img || l.img, gone: false };
  });
}
let drawer = null, scrim = null, step = 'cart', opener = null;
function openCart() {
  if (drawer) return; opener = document.activeElement; step = 'cart';
  scrim = h('div', { class: 'scrim', onClick: closeCart }); drawer = h('aside', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Seu pedido' });
  document.body.append(scrim, drawer); document.body.style.overflow = 'hidden'; drawCart();
  requestAnimationFrame(() => { scrim.classList.add('in'); drawer.classList.add('in'); }); document.addEventListener('keydown', escClose);
}
function closeCart() { if (!drawer) return; const d = drawer, s = scrim; d.classList.remove('in'); s.classList.remove('in'); document.body.style.overflow = ''; document.removeEventListener('keydown', escClose); drawer = scrim = null; setTimeout(() => { d.remove(); s.remove(); }, 320); opener?.focus?.(); }
const escClose = (e) => { if (e.key === 'Escape') { if ($('.modal')) closeModal(); else closeCart(); } };
function drawCart() {
  if (!drawer) return; const lines = liveLines();
  if (!S.cart.length) { step = 'cart'; }
  drawer.replaceChildren(...(step === 'cart' ? cartStep(lines) : checkoutStep(lines)));
  drawer.querySelector('h2')?.setAttribute('tabindex', '-1');
}
function head(title, back) { return h('header', null, back ? h('button', { class: 'icon-btn', style: { color: 'var(--ink)' }, 'aria-label': 'Voltar', onClick: () => { step = 'cart'; drawCart(); } }, icon('back', 22)) : null, h('h2', { style: { flex: 1, marginLeft: back ? '6px' : 0 } }, title), h('button', { class: 'icon-btn', style: { color: 'var(--ink)' }, 'aria-label': 'Fechar', onClick: closeCart }, icon('close', 24))); }
function cartStep(lines) {
  const t = C.cartTotals(lines.filter(l => !l.gone));
  if (!lines.length) return [head('Seu pedido'), h('div', { class: 'body' }, stateBox('cart', 'Seu pedido está vazio', 'Escolha produtos e adicione aqui. No final, você envia tudo pelo WhatsApp.', h('button', { class: 'btn btn-primary', onClick: closeCart }, 'Continuar comprando')))];
  const items = lines.map((l) => {
    const idx = S.cart.findIndex(x => x.sku === l.sku), it = S.bySku.get(l.sku);
    return h('div', { class: 'line' + (l.gone ? ' gone' : '') }, l.img ? h('div', { class: 'ph' }, h('img', { src: thumb(l.img), alt: '', loading: 'lazy' })) : h('div', { class: 'ph empty', style: { '--c': catOf(it?.c)?.color } }, icon(catOf(it?.c)?.icon || 'box', 28)),
      h('div', null, h('div', { class: 'nm' }, l.name), h('div', { class: 'op' }, [l.brand, ...Object.entries(l.opts || {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(' · ')), h('div', { class: 'op' }, `Cód. ${l.sku}`),
        l.gone ? h('div', { class: 'warn' }, 'Produto indisponível — será ignorado no pedido') : null,
        h('div', { class: 'row' }, l.gone ? null : qtyControl(l.unit, l.qty, (n) => { S.cart[idx].qty = n; saveCart(); }, true),
          h('div', { style: { textAlign: 'right', fontWeight: 800 } }, C.lineTotal(l) != null ? C.brl(C.lineTotal(l)) : h('span', { style: { color: 'var(--ink-3)', fontSize: '12.5px' } }, C.CONSULT), C.isBox(l) ? h('small', { style: { display: 'block', color: 'var(--ink-3)', fontWeight: 600 } }, `${C.fmtArea(C.lineArea(l))} m² · ${C.brl(l.price) ?? ''}/cx`) : null)),
        h('div', { class: 'acts' }, it && it.ax.length ? h('button', { onClick: () => editLine(idx, it) }, icon('edit', 15), 'Editar opções') : null, h('button', { onClick: () => { S.cart.splice(idx, 1); saveCart(); } }, icon('trash', 15), 'Remover'))));
  });
  return [head(`Seu pedido (${lines.length})`), h('div', { class: 'body' }, ...items, h('button', { class: 'btn btn-danger-ghost btn-sm', style: { alignSelf: 'flex-start' }, onClick: () => { if (confirm('Limpar todo o pedido?')) { S.cart = []; saveCart(); } } }, icon('trash', 16), 'Limpar pedido')),
    h('footer', null, h('div', { class: 'sumrow' }, h('span', null, t.partial ? 'Total parcial' : 'Total'), h('b', null, t.priced ? C.brl(t.total) : 'A consultar')), t.partial ? h('p', { class: 'note' }, icon('info', 16), `${t.pending} ${t.pending === 1 ? 'item tem' : 'itens têm'} preço a consultar pelo WhatsApp.`) : null,
      h('button', { class: 'btn btn-wa btn-block', disabled: !lines.some(l => !l.gone), onClick: () => { step = 'checkout'; drawCart(); } }, icon('whats', 20), 'Finalizar pedido'), h('button', { class: 'btn btn-ghost btn-block', onClick: closeCart }, 'Continuar comprando'))];
}
function editLine(idx, it) {
  const old = S.cart[idx]; let sel = { ...(it.v.find(v => v.sku === old.sku)?.a || it.v[0].a) };
  const body = h('div'), done = h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '16px' }, onClick: () => { const v = C.matchVariant(it, sel); if (v) { const nl = lineFrom(it, v, old.qty); S.cart.splice(idx, 1); S.cart = C.addLine(S.cart, nl); saveCart(); } closeModal(); } }, 'Salvar alterações');
  const paint = () => body.replaceChildren(h('h2', { style: { fontSize: '19px', marginBottom: '14px' } }, it.n), optionPicker(it, sel, (n) => { sel = n; paint(); }), done);
  paint(); openModal(body);
}
function openModal(content) { const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: closeModal, id: 'mscrim' }), m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, content); document.body.append(sc, m); requestAnimationFrame(() => m.classList.add('in')); }
function closeModal() { $('.modal')?.remove(); $('#mscrim')?.remove(); }

function checkoutStep(lines) {
  const f = S.form, live = lines.filter(l => !l.gone), errs = {};
  const set = (k, v) => { f[k] = v; LS.set('kk_form_v1', f); };
  const fieldEl = (k, label, input, required) => h('div', { class: 'field', id: 'f-' + k }, h('label', { for: 'i-' + k }, label, required ? h('i', null, ' *') : null), input, h('span', { class: 'em', role: 'alert' }));
  const inp = (k, props = {}) => h('input', { id: 'i-' + k, value: f[k] || '', onInput: (e) => set(k, e.target.value), ...props });
  const addr = fieldEl('address', 'Endereço de entrega', inp('address', { placeholder: 'Rua, número, bairro e ponto de referência', autocomplete: 'street-address' }), true);
  const toggleAddr = () => { addr.hidden = f.mode !== 'entrega'; };
  const mkMsg = () => C.buildMessage({ lines: live, form: { ...f, name: f.name || '…', city: f.city || '…', address: f.address || '…' }, store: S.data.settings, catalog: S.ctx?.title });
  const pv = h('pre'); const upd = () => { pv.textContent = mkMsg(); };
  const radios = ['retirada', 'entrega'].map(v => h('label', null, h('input', { type: 'radio', name: 'mode', value: v, checked: (f.mode || 'retirada') === v, onChange: () => { set('mode', v); toggleAddr(); upd(); } }), v === 'retirada' ? 'Retirar na loja' : 'Receber em casa'));
  const form = h('form', { id: 'ckform', novalidate: true, onSubmit: (e) => { e.preventDefault(); submit(); }, onInput: upd, style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
    fieldEl('name', 'Seu nome', inp('name', { autocomplete: 'name', placeholder: 'Como podemos te chamar?' }), true),
    fieldEl('phone', 'Telefone / WhatsApp (opcional)', inp('phone', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '(88) 9 9999-9999' })),
    fieldEl('city', 'Cidade', inp('city', { autocomplete: 'address-level2', placeholder: 'Ex.: Monsenhor Tabosa' }), true),
    h('div', { class: 'field', id: 'f-mode' }, h('label', null, 'Como você quer receber?', h('i', null, ' *')), h('div', { class: 'seg' }, ...radios), h('span', { class: 'em', role: 'alert' })), addr,
    fieldEl('notes', 'Observações (opcional)', h('textarea', { id: 'i-notes', placeholder: 'Ex.: horário, dúvidas sobre cor ou disponibilidade…', onInput: (e) => set('notes', e.target.value) }, f.notes || '')),
    h('details', { class: 'pv' }, h('summary', null, 'Ver a mensagem que será enviada'), pv));
  toggleAddr(); upd();
  function submit() {
    if (!f.mode) f.mode = 'retirada'; const e = C.validateCheckout(f);
    for (const k of ['name', 'phone', 'city', 'mode', 'address']) { const box = $('#f-' + k); if (!box) continue; box.classList.toggle('err', !!e[k]); const em = $('.em', box); if (em) em.textContent = e[k] || ''; }
    const first = Object.keys(e)[0]; if (first) { $('#i-' + first)?.focus(); toast('Confira os campos destacados.', 'err'); return; }
    const msg = C.buildMessage({ lines: live, form: f, store: S.data.settings, catalog: S.ctx?.title });
    window.open(C.waUrl(S.data.settings.whatsapp, msg), '_blank', 'noopener');
    toast('Abrindo o WhatsApp… é só enviar a mensagem.', 'ok');
    if (msg.length > 3000) toast('Pedido longo: se o WhatsApp não preencher tudo, use “Copiar mensagem”.');
  }
  const t = C.cartTotals(live);
  return [head('Finalizar pedido', true), h('div', { class: 'body' }, h('p', { class: 'note' }, icon('info', 16), 'Seus dados ficam só neste aparelho e vão apenas na mensagem do WhatsApp.'), form),
    h('footer', null, h('div', { class: 'sumrow' }, h('span', null, t.partial ? 'Total parcial' : 'Total'), h('b', null, t.priced ? C.brl(t.total) : 'A consultar')),
      h('button', { class: 'btn btn-wa btn-block', type: 'submit', form: 'ckform' }, icon('whats', 20), 'Finalizar pedido pelo WhatsApp'),
      h('button', { class: 'btn btn-ghost btn-block btn-sm', onClick: async () => { try { await navigator.clipboard.writeText(mkMsg()); toast('Mensagem copiada.', 'ok'); } catch { toast('Não foi possível copiar.', 'err'); } } }, icon('copy', 16), 'Copiar mensagem'))];
}

boot();
