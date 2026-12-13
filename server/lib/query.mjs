// Consultas públicas da vitrine: listagem paginada, busca, produto, home e validação do carrinho.
// Trabalham sobre a vitrine em memória (somente produtos ativos) e devolvem apenas o necessário.
import { search, priceRange } from '../../public/js/core.mjs';
import { resolveCatalog } from './store.mjs';

export const PAGE_SIZE = 24;
const natural = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
const slim = (v) => ({ sku: v.sku, p: v.p, u: v.u, bx: v.bx, pend: v.pend });

export function card(it) {
  const pr = priceRange(it);
  return { id: it.id, n: it.n, b: it.b, c: it.c, s: it.s, img: it.img, il: it.il, nv: it.v.length, pr, v: [slim(it.v[0])], f: it.f || undefined };
}

// escopo: toda a loja ou apenas os itens de um catálogo personalizado
export function scopeOf(store, catalog) { return catalog ? resolveCatalog(store, catalog.rules) : store.items; }

export function scopedCategories(store, items, scoped) {
  if (!scoped) return store.categories;
  const counts = {}, subs = {};
  for (const it of items) { counts[it.c] = (counts[it.c] || 0) + 1; const k = it.c + '::' + it.s; subs[k] = (subs[k] || 0) + 1; }
  return store.categories.filter(k => counts[k.slug]).map(k => ({ ...k, count: counts[k.slug], subs: k.subs.map(x => ({ ...x, count: subs[k.slug + '::' + x.name] || 0 })).filter(x => x.count) }));
}

export function home(store, items, scoped) {
  const cats = scopedCategories(store, items, scoped);
  const rails = [], feat = items.filter(i => i.f);
  if (feat.length) rails.push({ title: 'Em destaque', items: feat.slice(0, 12).map(card) });
  const withImg = {}; for (const i of items) if (i.img) withImg[i.c] = (withImg[i.c] || 0) + 1; // vitrine prioriza categorias com fotos reais
  for (const c of [...cats].sort((a, b) => ((withImg[b.slug] || 0) >= 6) - ((withImg[a.slug] || 0) >= 6) || b.count - a.count).slice(0, scoped ? 3 : 4)) {
    const list = items.filter(i => i.c === c.slug).sort((a, b) => (!!b.img - !!a.img) || (b.v.length - a.v.length));
    rails.push({ title: c.name, slug: c.slug, items: list.slice(0, 10).map(card) });
  }
  return { settings: store.pub, categories: cats, total: items.length, rails };
}

export function list(store, items, q = {}) {
  const size = Math.min(60, Math.max(1, +q.size || PAGE_SIZE)), page = Math.max(1, +q.page || 1);
  let base = items, title = '', corrected, via;
  const hasQ = q.q != null && String(q.q).trim();
  if (q.cat) { base = base.filter(i => i.c === q.cat); if (hasQ) { base = search(base, String(q.q)); corrected = base.corrected; via = base.via; } }
  else if (hasQ) { base = search(items, String(q.q)); corrected = base.corrected; via = base.via; }
  const sbase = q.sub ? base.filter(i => i.s === q.sub) : base;
  let l = sbase;
  if (q.fsub && !q.sub) l = l.filter(i => i.s === q.fsub);
  const brands = [].concat(q.marca || []).filter(Boolean);
  if (brands.length) l = l.filter(i => brands.includes(i.b) || (i.bs || []).some(b => brands.includes(b)));
  const lo = parseFloat(q.min), hi = parseFloat(q.max);
  if (!isNaN(lo) || !isNaN(hi)) l = l.filter(i => { const r = priceRange(i); return r && (isNaN(lo) || r[1] >= lo) && (isNaN(hi) || r[0] <= hi); });
  if (q.foto === '1') l = l.filter(i => i.img);
  const p = (i) => (priceRange(i) || [Infinity])[0];
  const ordem = q.ordem || 'rel';
  if (ordem === 'rel' && !hasQ && !q.manual) { const tier = (i) => (i.img && !i.il ? 0 : i.img ? 1 : 2); l = [...l].sort((a, b) => tier(a) - tier(b) || natural(a.n, b.n)); }
  if (ordem === 'nome') l = [...l].sort((a, b) => natural(a.n, b.n));
  else if (ordem === 'menor') l = [...l].sort((a, b) => p(a) - p(b));
  else if (ordem === 'maior') l = [...l].sort((a, b) => (p(b) === Infinity ? -1 : p(b)) - (p(a) === Infinity ? -1 : p(a)));
  const out = l.slice((page - 1) * size, page * size).map(card);
  let facets;
  if (page === 1 || q.facets === '1') {
    const bc = new Map(), sc = new Map();
    for (const i of sbase) for (const b of (i.bs || [i.b])) if (b) bc.set(b, (bc.get(b) || 0) + 1);
    for (const i of base) sc.set(i.s, (sc.get(i.s) || 0) + 1);
    facets = { brands: [...bc].sort((a, b) => b[1] - a[1]).slice(0, 12), subs: q.cat && !q.sub ? [...sc].sort((a, b) => b[1] - a[1]) : [], anyImg: sbase.some(i => i.img) };
  }
  return { total: l.length, page, size, items: out, facets, title, corrected, via };
}

export function suggest(store, items, q) {
  const term = String(q || '').trim();
  if (term.length < 2) return { items: [], cats: [] };
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nq = norm(term);
  return {
    items: search(items, term, 6).map(card),
    cats: store.categories.filter(c => norm(c.name).includes(nq)).slice(0, 2).map(c => ({ slug: c.slug, name: c.name, icon: c.icon, color: c.color, count: c.count })),
  };
}

export function product(store, items, id) {
  const it = store.itemById.get(id);
  if (!it || !items.includes(it)) return null;
  const rel = items.filter(i => i.c === it.c && i.s === it.s && i.id !== it.id).slice(0, 10).map(card);
  const { _s, _n, ...pub } = it;
  return { item: pub, rel };
}

// preço/unidade/foto atuais dos SKUs do carrinho; ausente = produto que saiu de linha
export function cartCheck(store, skus) {
  const out = {};
  for (const sku of skus.slice(0, 100)) {
    const it = store.bySku.get(String(sku)); if (!it) { out[sku] = null; continue; }
    const v = it.v.find(x => x.sku === sku);
    out[sku] = { id: it.id, p: v.p, u: v.u, bx: v.bx, pend: v.pend, img: v.img || it.img };
  }
  return out;
}
