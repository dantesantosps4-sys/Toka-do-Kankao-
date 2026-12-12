// Importação de produtos (XLSX/CSV) com validação e relatório de erros.
import ExcelJS from 'exceljs';
import crypto from 'node:crypto';
import { classifyFull, normalize, CATEGORIES } from './taxonomy.mjs';
import { parseUnit } from './sale.mjs';
import { extract, renderKey, accent, pretty, isCleanFamilyName } from './attrs.mjs';

const H = s => normalize(s).replace(/[^A-Z0-9]+/g, ' ').trim();
const HEADERS = {
  sku: ['CODIGO', 'COD', 'SKU', 'CODIGO INTERNO', 'CODIGO PRODUTO'],
  barcode: ['CODIGO DE BARRAS', 'EAN', 'GTIN', 'BARRAS'],
  gtin_ok: ['GTIN VALIDO'],
  ref: ['REFERENCIA', 'REF'],
  name: ['DESCRICAO', 'NOME', 'PRODUTO', 'DESCRICAO DO PRODUTO'],
  unit: ['UNIDADE', 'UN', 'UNID', 'UNIDADE DE VENDA'],
  status: ['SITUACAO', 'STATUS', 'ATIVO', 'ATIVO INATIVO'],
  tipo: ['TIPO'],
  ncm: ['NCM'],
  price: ['PRECO DE VENDA', 'PRECO', 'PRECO VENDA', 'VALOR', 'VALOR DE VENDA'],
  manufacturer: ['FABRICANTE'], model: ['MODELO'], mfr_code: ['CODIGO DO FABRICANTE', 'COD FABRICANTE', 'CODIGO FABRICANTE'],
  box_m2: ['M2 POR CAIXA', 'M2 CAIXA', 'RENDIMENTO', 'RENDIMENTO M2 CAIXA', 'RENDIMENTO POR CAIXA', 'M2 CX'],
  category: ['CATEGORIA'], sub: ['SUBCATEGORIA'], brand: ['MARCA'], description: ['DESCRICAO COMPLETA', 'DETALHES', 'OBSERVACAO'],
};
// Colunas fiscais/de custo da planilha original são ignoradas de propósito (nunca vão para a loja pública).

export async function readRows(buffer, filename = '') {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'csv' || ext === 'txt') return parseCsv(buffer.toString('utf8').replace(/^﻿/, ''));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.getWorksheet('Produtos') || wb.worksheets[0];
  if (!ws) throw new Error('A planilha não possui abas.');
  const rows = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const v = row.values.slice(1).map(c => (c && typeof c === 'object' && 'result' in c) ? c.result : (c && typeof c === 'object' && 'text' in c ? c.text : c));
    rows.push(v);
  });
  return rows;
}
export function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0];
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(c => c !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some(c => c !== '')) rows.push(row); }
  return rows;
}
function parsePrice(v) {
  if (v == null || v === '') return { value: null };
  if (typeof v === 'number') return v >= 0 ? { value: Math.round(v * 100) / 100 } : { error: 'preço negativo' };
  let s = String(v).replace(/[R$\s]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? { value: Math.round(n * 100) / 100 } : { error: `preço inválido "${v}"` };
}
function parseStatus(v) {
  const s = H(v ?? '');
  if (['ATIVO', 'SIM', 'S', '1', 'TRUE', 'A', 'ATIVADO'].includes(s)) return 1;
  if (['INATIVO', 'NAO', 'N', '0', 'FALSE', 'I', 'DESATIVADO', 'DESCONTINUADO', 'INDISPONIVEL'].includes(s)) return 0;
  return null;
}

export function mapRecords(rows) {
  const errors = [], warnings = [];
  if (!rows.length) return { records: [], errors: [{ row: 0, msg: 'Arquivo vazio.' }], warnings };
  const head = rows[0].map(h => H(h ?? ''));
  const idx = {};
  for (const [f, names] of Object.entries(HEADERS)) { const i = head.findIndex(h => names.includes(h)); if (i >= 0) idx[f] = i; }
  for (const req of ['sku', 'name']) if (idx[req] == null) return { records: [], errors: [{ row: 1, msg: `Coluna obrigatória não encontrada: ${req === 'sku' ? 'Código/SKU' : 'Descrição/Nome'}.` }], warnings };
  if (idx.status == null) warnings.push('Coluna de situação (Ativo/Inativo) não encontrada: produtos novos entram como INATIVOS por segurança e os existentes mantêm a situação atual.');
  const records = [], seen = new Map();
  rows.slice(1).forEach((r, k) => {
    const rowNo = k + 2, g = f => (idx[f] != null ? r[idx[f]] : undefined);
    const sku = String(g('sku') ?? '').trim();
    if (!sku && !String(g('name') ?? '').trim()) return;
    if (!sku) return errors.push({ row: rowNo, msg: 'Código (SKU) ausente.' });
    const name = String(g('name') ?? '').replace(/\s+/g, ' ').trim();
    if (!name) return errors.push({ row: rowNo, sku, msg: 'Descrição ausente.' });
    const tipo = H(g('tipo') ?? '');
    if (tipo && tipo !== 'VENDA') { warnings.push(`Linha ${rowNo} (${sku}): tipo "${tipo}" ignorado (somente itens de venda).`); return; }
    const p = idx.price != null ? parsePrice(g('price')) : { value: undefined }; if (p.error) warnings.push(`Linha ${rowNo} (${sku}): ${p.error} — preço tratado como "sob consulta".`);
    let active = idx.status != null ? parseStatus(g('status')) : undefined;
    if (idx.status != null && active === null) { errors.push({ row: rowNo, sku, msg: `Situação não reconhecida: "${g('status')}".` }); return; }
    if (seen.has(sku)) warnings.push(`Linha ${rowNo}: SKU ${sku} repetido (linha ${seen.get(sku)}); prevaleceu a última.`);
    seen.set(sku, rowNo);
    const bc = String(g('barcode') ?? '').trim();
    records.push({
      sku, name, active: active === undefined ? undefined : active === 1, price: p.value === undefined ? undefined : (p.value ?? null),
      unit: idx.unit != null ? parseUnit(g('unit')).unit : undefined, unit_src: idx.unit != null ? (String(g('unit') ?? '').trim() || null) : undefined,
      barcode: idx.barcode != null ? (bc || null) : undefined, gtin_ok: idx.gtin_ok != null ? String(g('gtin_ok') ?? '').toUpperCase() === 'S' : undefined, ref: idx.ref != null ? (String(g('ref') ?? '').trim() || null) : undefined,
      ncm: idx.ncm != null ? (String(g('ncm') ?? '').trim() || null) : undefined,
      category: g('category') ? String(g('category')).trim() : null, sub: g('sub') ? String(g('sub')).trim() : null,
      brand: g('brand') ? String(g('brand')).trim() : null,
      manufacturer: String(g('manufacturer') ?? '').trim() || null, model: String(g('model') ?? '').trim() || null, mfr_code: String(g('mfr_code') ?? '').trim() || null,
      box_m2: (() => { const n = Number(String(g('box_m2') ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : (idx.unit != null ? parseUnit(g('unit')).yield : null); })(), description: g('description') ? String(g('description')).trim() : null,
    });
  });
  const dedup = new Map(); records.forEach(r => dedup.set(r.sku, r));
  return { records: [...dedup.values()], errors, warnings, columns: Object.keys(idx) };
}

const slugOf = (s) => normalize(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function derive(rec, catSlugs) {
  let category, sub, auto = true;
  if (rec.category) {
    const want = slugOf(rec.category);
    const hit = [...catSlugs].find(c => c === want || slugOf(catSlugs.get(c)) === want);
    if (hit) { category = hit; sub = rec.sub || 'Geral'; auto = false; }
  }
  if (!category) { const c = classifyFull(rec.name, rec.ncm); category = c.category; sub = rec.sub || c.subcategory; }
  const ex = extract(rec.name, category, sub, rec.unit);
  const brand = rec.brand || (ex.attrs.marca ? ex.attrs.marca.charAt(0) + ex.attrs.marca.slice(1).toLowerCase() : null);
  return { category, sub, auto, ex, brand, pretty: accent(pretty(rec.name)) };
}

const asObj = (v) => (typeof v === 'string' ? JSON.parse(v || '{}') : (v || {}));
const CH = 400;
const chunks = (arr, n = CH) => { const o = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };

// Importação em lote: lê o banco uma vez, decide em memória (criado/atualizado/inalterado) e grava
// com INSERT ... SELECT unnest(...) ON CONFLICT (poucas viagens ao banco, adequado ao serverless).
export async function applyImport(db, records, { deactivateMissing = false, dryRun = false, filename = '', user = '' } = {}) {
  const cats = new Map((await db.all('SELECT slug,name FROM categories')).map(c => [c.slug, c.name]));
  const existing = new Map((await db.all('SELECT sku,barcode,gtin_ok,ref,ncm,name_src,name,brand,category,sub,unit,unit_src,price,active,cat_manual,name_manual,brand_manual FROM products')).map(p => [p.sku, p]));
  const sum = { created: 0, updated: 0, unchanged: 0, deactivated: 0, activated: 0, newActive: 0, missingFromFile: 0 };
  const rows = [];
  for (const rec of records) {
    const old = existing.get(rec.sku);
    // colunas ausentes na planilha = manter o valor atual (nunca apagar dados)
    const r = { ...rec };
    for (const f of ['price', 'unit', 'active', 'barcode', 'gtin_ok', 'ref', 'ncm']) if (r[f] === undefined) r[f] = old ? old[f] : (f === 'unit' ? 'UN' : f === 'active' || f === 'gtin_ok' ? false : null);
    const d = derive(r, cats), attrs = JSON.stringify(d.ex.attrs);
    if (!old) {
      rows.push({ r, d, attrs, name: d.pretty, brand: d.brand, category: d.category, sub: d.sub, barcode: r.barcode });
      sum.created++; if (r.active) sum.newActive++; continue;
    }
    const keepCat = old.cat_manual && !r.category, keepName = old.name_manual, keepBrand = old.brand_manual && !r.brand;
    const next = { r, d, attrs, name: keepName ? old.name : d.pretty, brand: keepBrand ? old.brand : d.brand, category: keepCat ? old.category : d.category, sub: keepCat ? old.sub : d.sub, barcode: r.barcode ?? old.barcode };
    const changed = old.name_src !== r.name || old.price !== r.price || old.active !== r.active || old.unit !== r.unit || (r.unit_src != null && (old.unit_src ?? null) !== r.unit_src) || (old.barcode || null) !== (next.barcode || null) || old.category !== next.category || old.sub !== next.sub || old.brand !== next.brand;
    if (changed) { rows.push(next); sum.updated++; if (old.active && !r.active) sum.deactivated++; if (!old.active && r.active) sum.activated++; } else sum.unchanged++;
    existing.set(r.sku, { ...old, active: r.active });
  }
  const toOff = [];
  if (deactivateMissing) {
    const inFile = new Set(records.map(r => r.sku));
    for (const [sku, p] of existing) if (!inFile.has(sku)) { sum.missingFromFile++; if (p.active) { toOff.push(sku); sum.deactivated++; } }
  }
  const run = async (t) => {
    for (const part of chunks(rows)) {
      const col = (f) => part.map(f);
      await t.run(`INSERT INTO products(sku,barcode,gtin_ok,ref,ncm,name_src,name,brand,category,sub,unit,price,active,attrs,fkey,description,manufacturer,model,mfr_code,box_m2,unit_src)
        SELECT * FROM unnest($1::text[],$2::text[],$3::boolean[],$4::text[],$5::text[],$6::text[],$7::text[],$8::text[],$9::text[],$10::text[],$11::text[],$12::float8[],$13::boolean[],$14::jsonb[],$15::text[],$16::text[],$17::text[],$18::text[],$19::text[],$20::float8[],$21::text[])
        ON CONFLICT (sku) DO UPDATE SET barcode=EXCLUDED.barcode, gtin_ok=EXCLUDED.gtin_ok, ref=EXCLUDED.ref, ncm=EXCLUDED.ncm, name_src=EXCLUDED.name_src, name=EXCLUDED.name,
          brand=EXCLUDED.brand, category=EXCLUDED.category, sub=EXCLUDED.sub, unit=EXCLUDED.unit, price=EXCLUDED.price, active=EXCLUDED.active, attrs=EXCLUDED.attrs, fkey=EXCLUDED.fkey,
          description=COALESCE(EXCLUDED.description, products.description), manufacturer=COALESCE(EXCLUDED.manufacturer, products.manufacturer), model=COALESCE(EXCLUDED.model, products.model),
          mfr_code=COALESCE(EXCLUDED.mfr_code, products.mfr_code), box_m2=COALESCE(EXCLUDED.box_m2, products.box_m2), unit_src=COALESCE(EXCLUDED.unit_src, products.unit_src), updated_at=now()`,
        [col(x => x.r.sku), col(x => x.barcode), col(x => !!x.r.gtin_ok), col(x => x.r.ref), col(x => x.r.ncm), col(x => x.r.name), col(x => x.name), col(x => x.brand), col(x => x.category), col(x => x.sub),
          col(x => x.r.unit), col(x => x.r.price), col(x => !!x.r.active), col(x => x.attrs), col(x => x.d.ex.key), col(x => x.r.description), col(x => x.r.manufacturer), col(x => x.r.model), col(x => x.r.mfr_code), col(x => x.r.box_m2), col(x => x.r.unit_src ?? null)]);
    }
    for (const part of chunks(toOff)) await t.run('UPDATE products SET active=false, updated_at=now() WHERE sku = ANY($1::text[])', [part]);
    await rebuildGroups(t);
    if (!dryRun) await t.run('INSERT INTO import_log(filename,usr,summary) VALUES ($1,$2,$3)', [filename, user, JSON.stringify(sum)]);
    if (dryRun) throw Object.assign(new Error('dry'), { dry: true });
  };
  try { await db.tx(run); } catch (e) { if (!e.dry) throw e; }
  return sum;
}

// Reaplica a classificação (nome + NCM) aos produtos já cadastrados, sem precisar da planilha.
// Respeita correções manuais (cat_manual), nunca apaga nem desativa produtos e preserva preço/unidade/foto.
export async function reclassifyAll(db, { dryRun = false } = {}) {
  const cats = new Map((await db.all('SELECT slug,name FROM categories')).map(c => [c.slug, c.name]));
  const rows = await db.all('SELECT sku,name_src,name,ncm,unit,brand,category,sub,attrs,fkey,cat_manual,name_manual,brand_manual FROM products');
  const moves = {}, upd = [];
  for (const r of rows) {
    if (r.cat_manual) continue;
    const d = derive({ name: r.name_src, ncm: r.ncm, unit: r.unit, category: null, sub: null, brand: null }, cats);
    const same = (o) => JSON.stringify(Object.entries(o || {}).sort(([x], [y]) => (x < y ? -1 : 1)));
    const oldAttrs = typeof r.attrs === 'string' ? JSON.parse(r.attrs || '{}') : r.attrs;
    if (d.category === r.category && d.sub === r.sub && (r.name_manual || r.name === d.pretty) && (r.fkey || null) === (d.ex.key || null) && same(oldAttrs) === same(d.ex.attrs)) continue;
    const k = `${r.category}/${r.sub || '-'} → ${d.category}/${d.sub}`;
    (moves[k] ||= { n: 0, ex: [] }).n++; if (moves[k].ex.length < 3) moves[k].ex.push(r.name_src);
    upd.push({ sku: r.sku, category: d.category, sub: d.sub, attrs: JSON.stringify(d.ex.attrs), fkey: d.ex.key, name: r.name_manual ? r.name : d.pretty, brand: r.brand_manual ? r.brand : (r.brand ?? d.brand) });
  }
  const run = async (t) => {
    for (const part of chunks(upd)) {
      const col = (f) => part.map(f);
      await t.run(`UPDATE products p SET category=v.c, sub=v.s, attrs=v.a, fkey=v.f, name=v.n, brand=v.b, updated_at=now()
        FROM unnest($1::text[],$2::text[],$3::text[],$4::jsonb[],$5::text[],$6::text[],$7::text[]) AS v(k,c,s,a,f,n,b) WHERE p.sku=v.k`,
      [col(x => x.sku), col(x => x.category), col(x => x.sub), col(x => x.attrs), col(x => x.fkey), col(x => x.name), col(x => x.brand)]);
    }
    await rebuildGroups(t);
    if (dryRun) throw Object.assign(new Error('dry'), { dry: true });
  };
  try { await db.tx(run); } catch (e) { if (!e.dry) throw e; }
  return { changed: upd.length, total: rows.length, moves: Object.entries(moves).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({ move: k, ...v })) };
}

// Agrupa produtos em famílias (variações). Conservador: só agrupa quando a chave é idêntica
// e o nome resultante é legível. Uma única leitura e atualizações em lote.
export async function rebuildGroups(db) {
  const rows = await db.all('SELECT sku,category,unit,fkey FROM products');
  const buckets = new Map();
  for (const r of rows) {
    if (!r.fkey || !/§/.test(r.fkey)) continue;
    // a unidade só separa famílias quando o tamanho da embalagem não é uma das variações (ex.: galão x balde)
    const k = `${r.category}|${/§(volume|peso)§/.test(r.fkey) ? '' : r.unit}|${r.fkey}`;
    (buckets.get(k) || buckets.set(k, []).get(k)).push(r);
  }
  const skus = [], ids = [];
  for (const [k, list] of buckets) {
    if (list.length < 2 || !isCleanFamilyName(renderKey(list[0].fkey))) continue;
    const id = 'g' + crypto.createHash('sha1').update(k).digest('hex').slice(0, 10);
    for (const r of list) { skus.push(r.sku); ids.push(id); }
  }
  const run = async (t) => {
    await t.run('UPDATE products SET grp=NULL WHERE grp IS NOT NULL');
    for (let i = 0; i < skus.length; i += 1000) await t.run('UPDATE products p SET grp=v.g FROM unnest($1::text[],$2::text[]) AS v(s,g) WHERE p.sku=v.s', [skus.slice(i, i + 1000), ids.slice(i, i + 1000)]);
  };
  if (db.tx && !db.inTx) await db.tx(run); else await run(db);
}
export { CATEGORIES, asObj };
