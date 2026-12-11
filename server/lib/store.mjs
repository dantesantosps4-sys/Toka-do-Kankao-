// Monta a vitrine pública a partir do banco: SOMENTE produtos ativos.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { getSettings } from './db.mjs';
import { renderKey, axisLabel, accent } from './attrs.mjs';
import { normalize } from './taxonomy.mjs';

export const UNIT_LABEL = { UN: 'Unidade', MT: 'Metro', GL: 'Galão', PR: 'Par', KG: 'Quilo', BD: 'Balde', SC: 'Saco', LT: 'Litro', CX: 'Caixa', M2: 'm²', M3: 'm³', PC: 'Peça' };
const natural = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
const numKey = (s) => { const m = String(s ?? '').match(/(\d+(?:[.,]\d+)?)(?:\s*x\s*(\d+(?:[.,]\d+)?))?/); return m ? parseFloat(m[1].replace(',', '.')) * 1000 + (m[2] ? parseFloat(m[2].replace(',', '.')) / 1000 : 0) : Infinity; };
const slugify = (s) => normalize(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const cap = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : s);
const titleVal = (slot, v) => (slot === 'cor' || slot === 'acabamento' || slot === 'linha' || slot === 'marca') ? accent(v.split(' ').map(cap).join(' ')) : v;
const AXIS_ORDER = ['marca', 'linha', 'cor', 'volume', 'dimensao', 'medida', 'polegada', 'peso', 'voltagem', 'corrente', 'gramatura', 'acabamento'];

export function buildStore(db) {
  const settings = getSettings(db);
  const showPrices = settings.show_prices !== '0';
  const cats = db.prepare('SELECT * FROM categories WHERE visible=1 ORDER BY position').all();
  const rows = db.prepare('SELECT * FROM products WHERE active=1').all();
  const groups = new Map(), items = [];
  for (const r of rows) {
    if (r.grp) (groups.get(r.grp) || groups.set(r.grp, []).get(r.grp)).push(r); else groups.set('p' + r.sku, [r]);
  }
  const catIdx = new Map(cats.map(c => [c.slug, c]));
  for (const [gid, list] of groups) {
    const first = list[0], attrsOf = list.map(r => JSON.parse(r.attrs || '{}'));
    const isFam = list.length > 1 && gid[0] === 'g';
    const slots = isFam ? [...new Set([...first.fkey.matchAll(/§(\w+)§/g)].map(m => m[1]))] : [];
    const axes = slots.filter(s => new Set(attrsOf.map(a => a[s] ?? '')).size > 1)
      .sort((a, b) => AXIS_ORDER.indexOf(a) - AXIS_ORDER.indexOf(b));
    const price = (r) => (showPrices && r.price > 0 ? r.price : null);
    let v = list.map((r, i) => {
      const a = attrsOf[i];
      const av = {}; for (const s of axes) av[s] = titleVal(s, String(a[s] ?? '—'));
      return { sku: r.sku, p: price(r), u: r.unit, a: av, img: r.image ? `/media/p/${encodeURIComponent(r.image)}` : null, bx: a.caixa_m2 || null, ean: r.gtin_ok ? r.barcode : null, nm: r.name, ref: r.ref || null };
    });
    if (isFam) {
      v.sort((x, y) => { for (const s of axes) { const nx = numKey(x.a[s]), ny = numKey(y.a[s]); if (nx !== ny && nx !== Infinity && ny !== Infinity) return nx - ny; const c = natural(x.a[s], y.a[s]); if (c) return c; } return 0; });
      const seen = new Map();
      for (const x of v) { const k = axes.map(s => x.a[s]).join('|'); if (seen.has(k)) x.dup = true; seen.set(k, 1); }
    }
    const cat = catIdx.get(first.category); if (!cat) continue;
    const brands = [...new Set(list.map(r => r.brand).filter(Boolean))];
    const name = isFam ? renderKey(first.fkey) : first.name;
    const specs = {}, cm = {};
    if (isFam) for (const s of slots) if (!axes.includes(s) && attrsOf[0][s]) cm[axisLabel(s, first.category, first.sub)] = titleVal(s, String(attrsOf[0][s]));
    if (!isFam) {
      const a = attrsOf[0];
      for (const s of AXIS_ORDER) if (a[s]) specs[axisLabel(s, first.category, first.sub)] = titleVal(s, String(a[s]));
      if (a.caixa_m2) specs['Cobertura por caixa'] = `${String(a.caixa_m2).replace('.', ',')} m²`;
    }
    items.push({
      id: isFam ? gid : 'p' + first.sku, n: name, c: first.category, s: first.sub || '', b: brands.length === 1 ? brands[0] : (brands.length ? '' : ''),
      bs: brands.length > 1 ? brands : undefined, d: list.find(r => r.description)?.description || '', ax: axes.map(s => ({ k: s, l: axisLabel(s, first.category, first.sub) })),
      v, sp: specs, cm: isFam ? cm : undefined, fam: isFam ? 1 : 0,
      img: (v.find(x => x.img) || {}).img || null, f: list.some(r => r.featured) ? 1 : 0,
    });
  }
  items.sort((a, b) => natural(a.n, b.n));
  const counts = {}, subCounts = {};
  for (const it of items) { counts[it.c] = (counts[it.c] || 0) + 1; const k = it.c + '::' + it.s; subCounts[k] = (subCounts[k] || 0) + 1; }
  const categories = cats.filter(c => counts[c.slug]).map(c => ({
    slug: c.slug, name: c.name, icon: c.icon, color: c.color, count: counts[c.slug],
    subs: Object.entries(subCounts).filter(([k]) => k.startsWith(c.slug + '::')).map(([k, n]) => ({ name: k.split('::')[1], count: n })).sort((a, b) => b.count - a.count),
  }));
  const pub = { store: settings.store_name, tagline: settings.tagline, whatsapp: settings.whatsapp, address: settings.address, hours: settings.hours, instagram: settings.instagram, heroTitle: settings.hero_title, heroSub: settings.hero_sub, showPrices };
  const body = JSON.stringify({ settings: pub, categories, items });
  const etag = '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 16) + '"';
  const itemById = new Map(items.map(i => [i.id, i]));
  return { settings, pub, categories, items, itemById, json: Buffer.from(body), gz: zlib.gzipSync(body, { level: 9 }), etag, slugify };
}

// Resolve as regras de um catálogo personalizado contra a vitrine ATUAL (somente ativos).
export function resolveCatalog(store, rules) {
  const cs = new Set(rules.categories || []), ss = new Set(rules.subs || []), ids = new Set(rules.items || []);
  return store.items.filter(it => cs.has(it.c) || ss.has(it.c + '::' + it.s) || ids.has(it.id));
}
export { slugify };
