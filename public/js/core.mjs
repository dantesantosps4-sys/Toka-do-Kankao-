import { SINONIMOS } from './sinonimos.mjs';
// Lógica pura (sem DOM): formatação, busca, carrinho e mensagem do WhatsApp. Testada em tests/.
export const brl = (v) => v == null ? null : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const fmtQty = (q) => String(Math.round(q * 100) / 100).replace('.', ',');
export const fmtArea = (m2) => (Math.round(m2 * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const CONSULT = 'Consultar preço pelo WhatsApp';
// [singular, plural, rótulo da unidade de venda]
export const UNIT = {
  UN: ['un', 'un', 'Unidade'], CX: ['caixa', 'caixas', 'Caixa'], M2: ['m²', 'm²', 'Metro quadrado (m²)'], MT: ['m', 'm', 'Metro'], M3: ['m³', 'm³', 'Metro cúbico (m³)'],
  KG: ['kg', 'kg', 'Quilo (kg)'], G: ['g', 'g', 'Grama (g)'], LT: ['L', 'L', 'Litro (L)'], ML: ['mL', 'mL', 'Mililitro (mL)'], SC: ['saco', 'sacos', 'Saco'],
  RL: ['rolo', 'rolos', 'Rolo'], PR: ['par', 'pares', 'Par'], PAR: ['par', 'pares', 'Par'], KIT: ['kit', 'kits', 'Kit'], BD: ['balde', 'baldes', 'Balde'],
  GL: ['galão', 'galões', 'Galão'], PC: ['peça', 'peças', 'Peça'],
};
export const unitName = (u, q = 1) => (UNIT[u] || [u, u])[q === 1 ? 0 : 1];
export const unitLabel = (u) => (UNIT[u] || [u, u, u])[2];
// Unidades vendidas só em quantidades inteiras; as demais aceitam meio passo.
const INTEGER_UNITS = new Set(['UN', 'CX', 'PR', 'PAR', 'SC', 'BD', 'GL', 'PC', 'CT', 'CE', 'KIT', 'RL', 'LT']);
export const stepOf = (u) => (INTEGER_UNITS.has(u) ? 1 : 0.5);
export const cents = (p) => Math.round(p * 100 + 1e-9);

// ---------- busca ----------
const SYN = { cano: ['tubo'], tubo: ['cano'], fio: ['cabo'], cabo: ['fio'], lampada: ['led'], banheiro: ['sanitario'], pia: ['cuba'], cadeado: ['fechadura'] };
const fold = (s) => norm(s).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
export function buildIndex(items) {
  for (const it of items) it._s = fold([it.n, it.b, it.s, ...(it.bs || []), ...it.v.flatMap(v => [v.sku, v.ean, v.ref, ...Object.values(v.a)])].filter(Boolean).join(' '));
  for (const it of items) it._n = fold(it.n);
  return items;
}
// tolerância a erros de digitação: só entra quando a busca exata não acha nada
const VOCAB = new WeakMap();
function vocabOf(items) {
  let v = VOCAB.get(items); if (v) return v;
  const m = new Map();
  for (const it of items) for (const w of it._n.split(' ')) if (w.length >= 4 && /^[a-z]+$/.test(w)) m.set(w, (m.get(w) || 0) + 1);
  v = [...m]; VOCAB.set(items, v); return v;
}
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j), pp = null;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      let c = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c = Math.min(c, pp[j - 2] + 1);
      cur[j] = c; if (c < lo) lo = c;
    }
    if (lo > max) return max + 1; pp = prev; prev = cur;
  }
  return prev[b.length];
}
export function didYouMean(items, q) {
  const toks = norm(q).split(' ').filter(Boolean), vocab = vocabOf(items); let changed = false;
  const out = toks.map((t) => {
    if (t.length < 4 || !/^[a-z]+$/.test(t) || vocab.some(([w]) => w === t)) return t;
    const max = t.length >= 8 ? 2 : 1; let best = null, bd = max + 1, bc = 0;
    for (const [w, c] of vocab) { const d = dist(t, w, max); if (d < bd || (d === bd && c > bc)) { best = w; bd = d; bc = c; } }
    if (best && bd <= max) { changed = true; return best; } return t;
  });
  return changed ? out.join(' ') : null;
}
const STOP = new Set(['de', 'do', 'da', 'dos', 'das', 'para', 'com', 'e', 'o', 'a', 'um', 'uma']);
const stem1 = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const qtoks = (q) => fold(q).split(' ').filter(Boolean);
const PHR = SINONIMOS.flatMap((e) => e.t.map((t) => ({ e, p: qtoks(t).map(stem1) }))).sort((a, b) => b.p.length - a.p.length);
// acha a entrada do dicionário cuja expressão aparece (inteira e em sequência) na pesquisa
function findEntry(toks) {
  const st = toks.map(stem1);
  for (const { e, p } of PHR) {
    for (let i = 0; i + p.length <= st.length; i++) {
      if (p.every((w, k) => st[i + k] === w)) {
        const rest = toks.filter((_, k) => (k < i || k >= i + p.length)).filter((w) => !STOP.has(w));
        return { e, rest, term: toks.slice(i, i + p.length).join(' ') };
      }
    }
  }
  return null;
}
const hasW = (n, w) => (' ' + n + ' ').includes(' ' + w) || (' ' + n).includes(' ' + stem1(w));
function viaItems(items, hit) {
  const { e, rest } = hit, out = [];
  for (const it of items) {
    const n = it._n;
    if (e.not && e.not.some((w) => hasW(n, w))) continue;
    if (!(e.req.some((alt) => alt.every((w) => hasW(n, w))) || (e.cats && e.cats.includes(it.c)))) continue;
    if (rest.length && !rest.every((w) => it._s.includes(w) || it._s.includes(stem1(w)))) continue;
    out.push(it);
  }
  return out;
}
function scoreExact(items, toks) {
  const scored = [];
  for (const it of items) {
    let score = 0, ok = true;
    for (const t of toks) {
      const alts = [t, ...(SYN[t] || []).map(x => x + '!')], st = stem1(t), stt = t.length > 5 ? t.slice(0, -1) : t;
      let best = 0;
      for (const a of alts) {
        const syn = a.endsWith('!'), w = syn ? a.slice(0, -1) : a;
        if (it._n.startsWith(w)) best = Math.max(best, syn ? 6 : 10);
        else if (it._n.includes(' ' + w)) best = Math.max(best, syn ? 5 : 8);
        else if (it._s.includes(w)) best = Math.max(best, syn ? 2 : 4);
      }
      if (!best && st !== t) { if (it._n.startsWith(st)) best = 7; else if (it._n.includes(' ' + st)) best = 6; else if (it._s.includes(st)) best = 3; }
      if (!best && stt !== t && /[aeo]$/.test(t)) { if (it._n.startsWith(stt) || it._n.includes(' ' + stt)) best = 5; }
      if (!best) { ok = false; break; } score += best;
    }
    if (ok) { if (it._n === toks.join(' ')) score += 20; scored.push([score, it]); }
  }
  return scored;
}
function finish(scored, limit) {
  scored.sort((a, b) => b[0] - a[0] || a[1].n.localeCompare(b[1].n, 'pt-BR'));
  return scored.slice(0, limit).map(x => x[1]);
}
// ordem: nome oficial > código/marca > sinônimo popular > descrição > aproximado.
// res.via = { term, tec, amb, options } quando o dicionário participou; res.corrected = palavra corrigida.
export function search(items, q, limit = Infinity) {
  const toks = qtoks(q);
  if (!toks.length) return [];
  let scored = scoreExact(items, toks), via = null;
  const hit = findEntry(toks);
  if (hit) {
    const seen = new Set(scored.map((x) => x[1])), vi = viaItems(items, hit);
    // resultados por sinônimo ficam abaixo de uma correspondência exata de nome (10+) mas acima de descrição
    const base = hit.e.marca ? 3 : 9; // marca: resultados da própria marca vêm antes do sinônimo
    if (hit.e.only && vi.length) scored = scored.filter((x) => vi.includes(x[1]));
    for (const it of vi) if (!seen.has(it)) scored.push([base + (hit.rest.length && !hit.e.marca ? 1 : 0), it]);
    if (vi.length || hit.e.amb) via = { term: hit.term, tec: hit.e.tec, amb: !!hit.e.amb, options: hit.e.options || [], n: vi.length };
    // nome popular puro (sem nenhum produto com aquele nome): os que casam por sinônimo sobem acima de acertos fracos por descrição
    if (!hit.e.marca) scored = scored.map(([sc, it]) => [vi.includes(it) && sc < 9 ? 9 : sc, it]);
  }
  if (!scored.length) {
    const fix = didYouMean(items, q);
    if (fix) { const r2 = search(items, fix, limit); r2.corrected = fix; return r2; }
    return [];
  }
  const out = finish(scored, limit); if (via) out.via = via; return out;
}
export function priceRange(it) { const p = it.v.map(v => v.p).filter(x => x != null); return p.length ? [Math.min(...p), Math.max(...p)] : null; }

// ---------- variações ----------
export function variantLabel(it, v) { return it.ax.map(a => v.a[a.k]).join(' · '); }
export function matchVariant(it, sel) { return it.v.find(v => it.ax.every(a => v.a[a.k] === sel[a.k])); }
// valores disponíveis de um eixo dado o que já foi escolhido nos outros eixos
export function axisOptions(it, axisKey, sel) {
  const others = it.ax.filter(a => a.k !== axisKey), seen = new Map();
  for (const v of it.v) {
    if (!seen.has(v.a[axisKey])) seen.set(v.a[axisKey], false);
    if (others.every(o => v.a[o.k] === sel[o.k])) seen.set(v.a[axisKey], true);
  }
  return [...seen].map(([value, available]) => ({ value, available }));
}
export function selectAxis(it, sel, axisKey, value) {
  const next = { ...sel, [axisKey]: value };
  if (matchVariant(it, next)) return next;
  const v = it.v.find(v => v.a[axisKey] === value && it.ax.every(a => a.k === axisKey || v.a[a.k] === sel[a.k])) || it.v.find(v => v.a[axisKey] === value);
  return v ? { ...v.a } : sel;
}

// ---------- carrinho ----------
// Linha: { sku, itemId, name, brand, opts:{Rótulo:Valor}, unit, price|null, img, qty, bx|null }
// Em linhas de caixa (unit 'CX'), bx é o rendimento em m² por caixa e price é o preço POR CAIXA.
// Todo cálculo monetário é feito em centavos inteiros (arredondamento por linha), sem erros de ponto flutuante.
export const isBox = (l) => l.unit === 'CX' && !!l.bx;
// Caixa só se vende inteira: qualquer quantidade fracionada (carrinho antigo, edição manual) vira número inteiro ≥ 1.
export const qtyOf = (l) => (isBox(l) ? Math.max(1, Math.round(l.qty)) : l.qty);
export function lineCents(l) { return l.price == null ? null : Math.round(cents(l.price) * qtyOf(l) + 1e-9); }
export function lineTotal(l) { const c = lineCents(l); return c == null ? null : c / 100; }
export function lineArea(l) { return isBox(l) ? Math.round(qtyOf(l) * l.bx * 100 + 1e-9) / 100 : null; }
export const boxesFor = (area, bx) => Math.max(1, Math.ceil(area / bx - 1e-9));
export function cartTotals(lines) {
  let total = 0, pending = 0;
  for (const l of lines) { const t = lineCents(l); if (t == null) pending++; else total += t; }
  return { total: total / 100, pending, priced: lines.length - pending, partial: pending > 0 };
}
export function addLine(lines, line) {
  const i = lines.findIndex(l => l.sku === line.sku);
  if (i >= 0) { const out = lines.slice(); out[i] = { ...out[i], qty: Math.round((out[i].qty + line.qty) * 100) / 100 }; return out; }
  return [...lines, line];
}
// Pagamento: à vista tem 20% de desconto sobre o total dos itens com preço; a prazo mantém o valor.
export const DISCOUNT_AVISTA = 0.2;
export function payTotals(total, pay) {
  const c = Math.round(total * 100 + 1e-9), d = pay === 'avista' ? Math.round(c * DISCOUNT_AVISTA + 1e-9) : 0;
  return { subtotal: c / 100, discount: d / 100, total: (c - d) / 100 };
}
export function validateCheckout(f) {
  const e = {};
  if (!f.name || f.name.trim().length < 2) e.name = 'Informe seu nome.';
  const d = String(f.phone || '').replace(/\D/g, '');
  if (d && (d.length < 10 || d.length > 13)) e.phone = 'Telefone inválido. Use DDD + número.';
  if (!f.city || f.city.trim().length < 2) e.city = 'Informe sua cidade.';
  if (f.pay !== 'avista' && f.pay !== 'prazo') e.pay = 'Escolha à vista ou a prazo.';
  if (f.mode !== 'entrega' && f.mode !== 'retirada') e.mode = 'Escolha entrega ou retirada.';
  if (f.mode === 'entrega' && (!f.address || f.address.trim().length < 5)) e.address = 'Informe o endereço de entrega.';
  return e;
}
export function buildMessage({ lines, form, store, catalog }) {
  const t = cartTotals(lines), out = [], sp = store.showPrices !== false;
  out.push('Olá! Gostaria de realizar o seguinte pedido:', '', `*PEDIDO — ${store.store}*`);
  if (catalog) out.push(`_Catálogo: ${catalog}_`);
  out.push('');
  lines.forEach((l, i) => {
    out.push(`${i + 1}. *${l.name}*${l.brand ? ' — ' + l.brand : ''}`);
    for (const [k, v] of Object.entries(l.opts || {})) out.push(`   ${k}: ${v}`);
    out.push(`   Cód.: ${l.sku}`);
    if (isBox(l)) {
      out.push(`   Quantidade: ${fmtQty(qtyOf(l))} ${unitName('CX', qtyOf(l))}`, `   Cada caixa contém: ${fmtArea(l.bx)} m²`, `   Área total: ${fmtArea(lineArea(l))} m²`);
      const lt = lineTotal(l);
      if (sp) out.push(lt == null ? `   ${CONSULT}` : `   Valor: ${brl(l.price)}/caixa`, ...(lt == null ? [] : [`   Subtotal: ${brl(lt)}`]));
    } else {
      out.push(`   Quantidade: ${fmtQty(l.qty)} ${unitName(l.unit, l.qty)}`);
      const lt = lineTotal(l);
      if (sp) out.push(lt == null ? `   ${CONSULT}` : `   Valor: ${brl(l.price)}/${unitName(l.unit)} → Subtotal: ${brl(lt)}`);
    }
    out.push('');
  });
  const pt = payTotals(t.total, form.pay), lbl = t.partial ? 'Total parcial' : 'Total';
  if (!sp) { /* valores ocultos: o vendedor informa no atendimento */ }
  else if (!t.priced) out.push('*Total: a consultar pelo WhatsApp*');
  else if (form.pay === 'avista') out.push(`${lbl === 'Total' ? 'Subtotal' : 'Subtotal parcial'}: ${brl(pt.subtotal)}`, `Desconto à vista (20%): -${brl(pt.discount)}`, `*${lbl} à vista: ${brl(pt.total)}*`, ...(t.partial ? [`(${t.pending} ${t.pending === 1 ? 'item' : 'itens'} com preço a consultar)`] : []));
  else out.push(t.partial ? `*Total parcial: ${brl(t.total)}* (${t.pending} ${t.pending === 1 ? 'item' : 'itens'} com preço a consultar)` : `*Total: ${brl(t.total)}*`);
  if (form.pay === 'avista' || form.pay === 'prazo') out.push(`Pagamento: ${form.pay === 'avista' ? (sp ? 'À vista (20% de desconto)' : 'À vista') : 'A prazo'}`);
  out.push('');
  out.push(`Cliente: ${form.name.trim()}`);
  if (form.phone?.trim()) out.push(`Telefone: ${form.phone.trim()}`);
  out.push(`Cidade: ${form.city.trim()}`);
  out.push(form.mode === 'entrega' ? `Recebimento: Entrega — ${form.address.trim()}` : 'Recebimento: Retirada na loja');
  if (form.notes?.trim()) out.push(`Observações: ${form.notes.trim()}`);
  out.push('', sp ? '_Valores e disponibilidade sujeitos a confirmação pelo vendedor._' : '_Valores e disponibilidade confirmados no atendimento pelo vendedor._');
  return out.join('\n');
}
export const waUrl = (number, text) => `https://wa.me/${String(number).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
