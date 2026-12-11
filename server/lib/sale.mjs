// Regras comerciais: unidade de venda, preço por unidade de venda e pendências de validação.
// Princípio: nunca inventar fator de conversão nem preço. Dado ausente/ambíguo => pendente de validação
// (o preço aparece como "Consultar preço pelo WhatsApp" até o vendedor confirmar no painel).
export const UNIT_INFO = {
  UN: ['Unidade', 'Unidades'], CX: ['Caixa', 'Caixas'], M2: ['Metro quadrado', 'Metros quadrados'], MT: ['Metro', 'Metros'],
  KG: ['Quilo', 'Quilos'], G: ['Grama', 'Gramas'], LT: ['Litro', 'Litros'], ML: ['Mililitro', 'Mililitros'], SC: ['Saco', 'Sacos'],
  RL: ['Rolo', 'Rolos'], PR: ['Par', 'Pares'], PAR: ['Par', 'Pares'], KIT: ['Kit', 'Kits'], BD: ['Balde', 'Baldes'], GL: ['Galão', 'Galões'],
  PC: ['Peça', 'Peças'], M3: ['Metro cúbico', 'Metros cúbicos'],
};
// Códigos presentes no cadastro mas cujo significado a loja ainda não confirmou:
export const UNKNOWN_UNITS = { CT: 'CT', CE: 'CE' };
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Interpreta a coluna Unidade da planilha. "CX;2,30" = vendido por CAIXA (CX) e a caixa rende 2,30 m².
// O segundo campo é o rendimento da caixa (m²/caixa), NÃO a quantidade de caixas nem o preço por m².
// Qualquer outro valor segue como está ("M2", "UN"...). O texto original é sempre guardado à parte (unit_src).
export function parseUnit(raw) {
  const src = String(raw ?? '').trim();
  const u = src.toUpperCase().replace('º', '').replace(/\s+/g, '');
  const m = u.match(/^CX[;:](\d+(?:[.,]\d+)?)$/);
  if (m) { const y = Number(m[1].replace(',', '.')); if (y >= 0.1 && y <= 30) return { unit: 'CX', yield: y, src }; }
  return { unit: u || 'UN', yield: null, src };
}

export function boxOf(p) {
  const b = p.box_m2 ?? p.attrs?.caixa_m2 ?? null;
  return b && b > 0 ? b : null;
}
export const isFloor = (p) => p.category === 'pisos-revestimentos' && p.unit === 'M2';

// -> { unit, price, bx, pending: codigo|null }
export function saleModel(p) {
  const bx = boxOf(p), orig = p.price != null && p.price > 0 ? p.price : null;
  if (isFloor(p)) {
    if (!bx) return { unit: 'M2', price: null, bx: null, pending: 'PISO_SEM_FATOR' };
    if (orig == null) return { unit: 'CX', price: null, bx, pending: null };
    if (p.price_basis === 'cx') return { unit: 'CX', price: round2(orig), bx, pending: null };
    if (p.price_basis === 'm2') return { unit: 'CX', price: Math.round(Math.round(orig * 100) * bx) / 100, bx, pending: null };
    return { unit: 'CX', price: null, bx, pending: 'PISO_BASE_PRECO' };
  }
  if (p.unit === 'CX' && bx) return { unit: 'CX', price: orig, bx, pending: null };
  return { unit: p.unit, price: orig, bx: null, pending: null };
}

// Pendências/avisos de cadastro. severity "block" esconde o preço; "warn" só aparece na auditoria.
export function issuesOf(p) {
  const out = [], sm = saleModel(p), name = String(p.name_src || p.name || '').toUpperCase();
  if (sm.pending === 'PISO_BASE_PRECO') out.push({ code: 'PISO_BASE_PRECO', severity: 'block', msg: 'Piso/revestimento com unidade M2 no cadastro e rendimento por caixa informado: confirme se o preço cadastrado é por CAIXA ou por m².' });
  if (sm.pending === 'PISO_SEM_FATOR') out.push({ code: 'PISO_SEM_FATOR', severity: 'block', msg: 'Piso/revestimento sem o rendimento por caixa (m²/caixa) no cadastro: informe o fator para vender por caixa.' });
  if (p.category === 'pisos-revestimentos' && p.unit === 'UN' && boxOf(p)) out.push({ code: 'PISO_UN_COM_CAIXA', severity: 'warn', msg: 'Piso com unidade UN e rendimento por caixa na descrição: confirme se a loja vende por caixa (CX).' });
  if (p.unit && !UNIT_INFO[p.unit] && p.unit in UNKNOWN_UNITS) out.push({ code: 'UNIDADE_NAO_IDENTIFICADA', severity: 'warn', msg: `Unidade “${p.unit}” não tem significado confirmado; exibida como “${p.unit}”. Confirme o que ela representa.` });
  else if (p.unit && !UNIT_INFO[p.unit]) out.push({ code: 'UNIDADE_DESCONHECIDA', severity: 'warn', msg: `Unidade “${p.unit}” não reconhecida pelo sistema.` });
  if (p.price == null || !(p.price > 0)) out.push({ code: 'SEM_PRECO', severity: 'warn', msg: 'Sem preço cadastrado: a loja mostra “Consultar preço pelo WhatsApp”.' });
  if (!p.review_ok) {
    if (p.unit === 'KG' && /\b(\d+(?:[.,]\d+)?)\s*KG\b/.test(name) && !/KG\s*\/\s*M/.test(name) && !/\b1(?:[.,]0+)?\s*KG\b/.test(name)) out.push({ code: 'EMBALAGEM_KG', severity: 'warn', msg: 'Vendido por KG, mas a descrição cita outro peso de embalagem: confirme se o preço é por quilo ou pela embalagem.' });
    if (p.unit === 'LT' && /\(\s*LATA\s*\)/.test(name)) out.push({ code: 'UNIDADE_LATA', severity: 'warn', msg: 'Unidade LT, mas a descrição diz “LATA”: confirme se o preço é por litro ou por lata.' });
    if (p.unit === 'MT' && /\d\s*M\s*X\s*\d/.test(name)) out.push({ code: 'MT_PECA', severity: 'warn', msg: 'Unidade MT para item com medidas de peça (ex.: 1,00M X 1,00M): confirme se o preço é por metro ou por peça.' });
    if (p.unit === 'UN' && /\bCX\b|\bCAIXA COM\b|\bC\/\s*\d+\s*(UN|UND|PCS)/.test(name) && !/ CX$/.test(name)) { /* sem regra: evita falso positivo */ }
  }
  return out;
}
