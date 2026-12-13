// Monta a vitrine pública a partir do banco: SOMENTE produtos ativos.
import { getSettings, getVersion } from './db.mjs';
import { saleModel, UNIT_INFO } from './sale.mjs';
import { renderKey, axisLabel, accent } from './attrs.mjs';
import { normalize, PENDING } from './taxonomy.mjs';
const HIDDEN = new Set([PENDING]);
export const PRICES_VISIBLE = process.env.KK_PRICES === '1'; // só os testes reativam; em produção os preços ficam ocultos
import { buildIndex } from '../../public/js/core.mjs';

export const UNIT_LABEL = Object.fromEntries(Object.entries(UNIT_INFO).map(([k, v]) => [k, v[0]]));
const natural = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
const numKey = (s) => { const m = String(s ?? '').replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (t) => t.replace(/\./g, '')).match(/(\d+(?:[.,]\d+)?)(?:\s*x\s*(\d+(?:[.,]\d+)?))?/); return m ? parseFloat(m[1].replace(',', '.')) * 1000 + (m[2] ? parseFloat(m[2].replace(',', '.')) / 1000 : 0) : Infinity; };
const slugify = (s) => normalize(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const cap = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : s);
const titleVal = (slot, v) => (slot === 'cor' || slot === 'acabamento' || slot === 'linha' || slot === 'marca') ? accent(v.split(' ').map(cap).join(' ')) : v;
const AXIS_ORDER = ['marca', 'linha', 'cor', 'volume', 'dimensao', 'medida', 'polegada', 'peso', 'voltagem', 'corrente', 'gramatura', 'acabamento'];

export async function buildStore(db) {
  const ver = await getVersion(db);
  const settings = await getSettings(db);
  // OCULTAÇÃO TEMPORÁRIA: preços ficam no banco, mas não saem da API pública. Para reativar, troque para true.
  const showPrices = PRICES_VISIBLE && settings.show_prices !== '0';
  // categorias internas (ex.: "Revisão pendente") nunca entram na vitrine pública; os dados continuam no banco e no painel
  const cats = (await db.all('SELECT slug,name,icon,color,position,image FROM categories WHERE visible=true ORDER BY position')).filter(c => !HIDDEN.has(c.slug));
  const rows = await db.all('SELECT sku,name,brand,category,sub,unit,price,box_m2,price_basis,image,image_source,gallery,attrs,fkey,grp,featured,description,manufacturer,model,mfr_code,ref,barcode,gtin_ok FROM products WHERE active=true');
  const groups = new Map(), items = [];
  for (const r of rows) {
    if (r.grp) (groups.get(r.grp) || groups.set(r.grp, []).get(r.grp)).push(r); else groups.set('p' + r.sku, [r]);
  }
  const catIdx = new Map(cats.map(c => [c.slug, c]));
  for (const [gid, list] of groups) {
    const first = list[0], attrsOf = list.map(r => (typeof r.attrs === 'string' ? JSON.parse(r.attrs || '{}') : (r.attrs || {})));
    const isFam = list.length > 1 && gid[0] === 'g';
    const slots = isFam ? [...new Set([...first.fkey.matchAll(/§(\w+)§/g)].map(m => m[1]))] : [];
    const axes = slots.filter(s => new Set(attrsOf.map(a => a[s] ?? '')).size > 1)
      .sort((a, b) => AXIS_ORDER.indexOf(a) - AXIS_ORDER.indexOf(b));
    // duas opções idênticas (ex.: 1.000 L de marcas diferentes): a marca vira uma opção, para nenhuma ficar escondida
    if (isFam && !axes.includes('marca')) {
      const seenK = new Map(); let clash = false;
      list.forEach((r, i) => { const k = axes.map(s => attrsOf[i][s] ?? '').join('|'); if (seenK.has(k) && seenK.get(k) !== (r.brand || '')) clash = true; seenK.set(k, r.brand || ''); });
      if (clash) axes.unshift('marca');
    }
    let v = list.map((r, i) => {
      const a = axes.includes('marca') && !slots.includes('marca') ? { ...attrsOf[i], marca: r.brand || '—' } : attrsOf[i];
      const av = {}; for (const s of axes) av[s] = titleVal(s, String(a[s] ?? '—'));
      const sm = saleModel({ ...r, attrs: a });
      return { sku: r.sku, p: showPrices ? sm.price : null, u: sm.unit, a: av, img: r.image ? `/media/p/${encodeURIComponent(r.image)}` : null, il: r.image && /^Ilustrativa/i.test(r.image_source || '') ? 1 : undefined, bx: sm.bx, pend: sm.pending ? 1 : undefined, ean: r.gtin_ok ? r.barcode : null, nm: r.name, ref: r.ref || null };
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
      const r0 = list[0], sm0 = saleModel({ ...r0, attrs: a });
      if (sm0.bx) specs['Rendimento por caixa'] = `${String(sm0.bx).replace('.', ',')} m²`;
      if (r0.manufacturer) specs['Fabricante'] = r0.manufacturer;
      if (r0.model) specs['Modelo'] = r0.model;
      if (r0.mfr_code) specs['Código do fabricante'] = r0.mfr_code;
      if (r0.ref) specs['Referência'] = r0.ref;
    }
    items.push({
      id: isFam ? gid : 'p' + first.sku, n: name, c: first.category, s: first.sub || '', b: brands.length === 1 ? brands[0] : (brands.length ? '' : ''),
      bs: brands.length > 1 ? brands : undefined, d: list.find(r => r.description)?.description || '', ax: axes.map(s => ({ k: s, l: axisLabel(s, first.category, first.sub) })),
      v, sp: specs, cm: isFam ? cm : undefined, fam: isFam ? 1 : 0,
      img: (v.find(x => x.img) || {}).img || null, il: (v.find(x => x.img) || {}).il, gal: !isFam ? (list[0].gallery || []).map(g => `/media/p/${encodeURIComponent(g)}`) : undefined, f: list.some(r => r.featured) ? 1 : 0,
    });
  }
  items.sort((a, b) => natural(a.n, b.n));
  const counts = {}, subCounts = {};
  for (const it of items) { counts[it.c] = (counts[it.c] || 0) + 1; const k = it.c + '::' + it.s; subCounts[k] = (subCounts[k] || 0) + 1; }
  const categories = cats.filter(c => counts[c.slug]).map(c => ({
    slug: c.slug, name: c.name, icon: c.icon, color: c.color, image: c.image ? `/media/t/${c.image}` : null, count: counts[c.slug],
    subs: Object.entries(subCounts).filter(([k]) => k.startsWith(c.slug + '::')).map(([k, n]) => ({ name: k.split('::')[1], count: n })).sort((a, b) => b.count - a.count),
  }));
  const logo = settings.logo_file ? `/media/p/${settings.logo_file}` : null;
  const pub = { store: settings.store_name, tagline: settings.tagline, whatsapp: settings.whatsapp, address: settings.address, hours: settings.hours, instagram: settings.instagram, heroTitle: settings.hero_title, heroSub: settings.hero_sub, showPrices, logo, favicon: settings.favicon_file ? `/media/t/${settings.favicon_file}` : null, og: settings.og_file ? `/media/p/${settings.og_file}` : null };
  buildIndex(items);
  const itemById = new Map(items.map(i => [i.id, i])), bySku = new Map();
  for (const it of items) for (const v of it.v) bySku.set(v.sku, it);
  return { ver, settings, pub, categories, items, itemById, bySku, slugify };
}

// Resolve as regras de um catálogo personalizado contra a vitrine ATUAL (somente ativos).
export function resolveCatalog(store, rules) {
  const cs = new Set(rules.categories || []), ss = new Set(rules.subs || []), ids = new Set(rules.items || []);
  let out = store.items.filter(it => cs.has(it.c) || ss.has(it.c + '::' + it.s) || ids.has(it.id));
  // ordem definida pelo vendedor: a lista de ids manda (só ativos); o que veio por categoria/subcategoria vem depois
  if (rules.order === 'manual') {
    const pos = new Map((rules.items || []).map((id, i) => [id, i]));
    out = out.map((it, i) => [it, i]).sort((a, b) => (pos.has(a[0].id) ? pos.get(a[0].id) : 1e9) - (pos.has(b[0].id) ? pos.get(b[0].id) : 1e9) || a[1] - b[1]).map(x => x[0]);
  }
  // seções: agrupa por categoria, mantendo a ordem relativa dentro de cada uma
  if (rules.group === 'cat') {
    const first = new Map(); out.forEach((it) => { if (!first.has(it.c)) first.set(it.c, first.size); });
    out = out.map((it, i) => [it, i]).sort((a, b) => first.get(a[0].c) - first.get(b[0].c) || a[1] - b[1]).map(x => x[0]);
  }
  return out;
}
export { slugify };
