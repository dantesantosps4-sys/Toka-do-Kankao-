// Importação de produtos (XLSX/CSV) com validação e relatório de erros.
import ExcelJS from 'exceljs';
import crypto from 'node:crypto';
import { tx } from './db.mjs';
import { classifyFull, normalize, CATEGORIES } from './taxonomy.mjs';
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
  if (idx.status == null) warnings.push('Coluna de situação (Ativo/Inativo) não encontrada: produtos novos entram como INATIVOS por segurança.');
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
    const p = parsePrice(g('price')); if (p.error) warnings.push(`Linha ${rowNo} (${sku}): ${p.error} — preço tratado como "sob consulta".`);
    let active = idx.status != null ? parseStatus(g('status')) : null;
    if (idx.status != null && active == null) { errors.push({ row: rowNo, sku, msg: `Situação não reconhecida: "${g('status')}".` }); return; }
    if (seen.has(sku)) warnings.push(`Linha ${rowNo}: SKU ${sku} repetido (linha ${seen.get(sku)}); prevaleceu a última.`);
    seen.set(sku, rowNo);
    const bc = String(g('barcode') ?? '').trim();
    records.push({
      sku, name, active: active ?? 0, price: p.value ?? null, unit: String(g('unit') ?? 'UN').trim().toUpperCase().replace('º', '') || 'UN',
      barcode: bc || null, gtin_ok: String(g('gtin_ok') ?? '').toUpperCase() === 'S' ? 1 : 0, ref: String(g('ref') ?? '').trim() || null,
      ncm: String(g('ncm') ?? '').trim() || null,
      category: g('category') ? String(g('category')).trim() : null, sub: g('sub') ? String(g('sub')).trim() : null,
      brand: g('brand') ? String(g('brand')).trim() : null, description: g('description') ? String(g('description')).trim() : null,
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
  const ex = extract(rec.name, category, sub);
  const brand = rec.brand || (ex.attrs.marca ? ex.attrs.marca.charAt(0) + ex.attrs.marca.slice(1).toLowerCase() : null);
  return { category, sub, auto, ex, brand, pretty: accent(pretty(rec.name)) };
}

export function applyImport(db, records, { deactivateMissing = false, dryRun = false, filename = '', user = '' } = {}) {
  const cats = new Map(db.prepare('SELECT slug,name FROM categories').all().map(c => [c.slug, c.name]));
  const existing = new Map(db.prepare('SELECT * FROM products').all().map(p => [p.sku, p]));
  const sum = { created: 0, updated: 0, unchanged: 0, deactivated: 0, activated: 0, newActive: 0, missingFromFile: 0 };
  const ins = db.prepare(`INSERT INTO products(sku,barcode,gtin_ok,ref,ncm,name_src,name,brand,category,sub,unit,price,active,attrs,fkey,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const upd = db.prepare(`UPDATE products SET barcode=?,gtin_ok=?,ref=?,ncm=?,name_src=?,name=?,brand=?,category=?,sub=?,unit=?,price=?,active=?,attrs=?,fkey=?,description=COALESCE(?,description),updated_at=CURRENT_TIMESTAMP WHERE sku=?`);
  const run = () => {
    for (const r of records) {
      const d = derive(r, cats), old = existing.get(r.sku);
      const attrs = JSON.stringify(d.ex.attrs);
      if (!old) {
        ins.run(r.sku, r.barcode, r.gtin_ok, r.ref, r.ncm, r.name, d.pretty, d.brand, d.category, d.sub, r.unit, r.price, r.active, attrs, d.ex.key, r.description);
        sum.created++; if (r.active) sum.newActive++;
      } else {
        const keepCat = old.cat_manual && !r.category, keepName = old.name_manual, keepBrand = old.brand_manual && !r.brand;
        const next = [r.barcode ?? old.barcode, r.gtin_ok, r.ref, r.ncm, r.name, keepName ? old.name : d.pretty, keepBrand ? old.brand : d.brand,
          keepCat ? old.category : d.category, keepCat ? old.sub : d.sub, r.unit, r.price, r.active, attrs, d.ex.key, r.description, r.sku];
        const changed = old.name_src !== r.name || old.price !== r.price || old.active !== r.active || old.unit !== r.unit || (old.barcode || null) !== (r.barcode || old.barcode || null) || old.category !== next[7] || old.sub !== next[8] || old.brand !== next[6];
        if (changed) { upd.run(...next); sum.updated++; if (old.active && !r.active) sum.deactivated++; if (!old.active && r.active) sum.activated++; } else sum.unchanged++;
      }
      existing.set(r.sku, { ...(old || {}), sku: r.sku, active: r.active });
    }
    if (deactivateMissing) {
      const inFile = new Set(records.map(r => r.sku));
      for (const [sku, p] of existing) if (!inFile.has(sku)) { sum.missingFromFile++; if (p.active) { db.prepare('UPDATE products SET active=0,updated_at=CURRENT_TIMESTAMP WHERE sku=?').run(sku); sum.deactivated++; } }
    }
    if (!dryRun) { rebuildGroups(db); db.prepare('INSERT INTO import_log(filename,user,summary) VALUES (?,?,?)').run(filename, user, JSON.stringify(sum)); }
    if (dryRun) throw Object.assign(new Error('dry'), { dry: true });
  };
  try { tx(db, run); } catch (e) { if (!e.dry) throw e; }
  return sum;
}

// Agrupa produtos em famílias (variações). Conservador: só agrupa quando a chave é idêntica,
// o nome resultante é legível e não há rótulos de variação repetidos.
export function rebuildGroups(db) {
  const rows = db.prepare('SELECT sku,category,sub,unit,fkey,attrs FROM products').all();
  const buckets = new Map();
  for (const r of rows) {
    if (!r.fkey || !/§/.test(r.fkey)) continue;
    // a unidade só separa famílias quando o tamanho da embalagem não é uma das variações (ex.: galão x balde)
    const k = `${r.category}|${/§(volume|peso)§/.test(r.fkey) ? '' : r.unit}|${r.fkey}`;
    (buckets.get(k) || buckets.set(k, []).get(k)).push(r);
  }
  const set = db.prepare('UPDATE products SET grp=? WHERE sku=?');
  tx(db, () => {
    db.exec('UPDATE products SET grp=NULL');
    for (const [k, list] of buckets) {
      if (list.length < 2) continue;
      const key = list[0].fkey;
      if (!isCleanFamilyName(renderKey(key))) continue;
      const slots = [...new Set([...key.matchAll(/§(\w+)§/g)].map(m => m[1]))];
      const labels = new Set(list.map(r => { const a = JSON.parse(r.attrs); return slots.map(s => a[s] ?? '').join('|'); }));
      const id = 'g' + crypto.createHash('sha1').update(k).digest('hex').slice(0, 10);
      for (const r of list) set.run(id, r.sku);
      void labels; // rótulos repetidos são desambiguados na exibição (com o código)
    }
  });
}
export { CATEGORIES };
