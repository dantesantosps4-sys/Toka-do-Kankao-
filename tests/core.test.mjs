import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtArea, boxesFor, lineArea, lineCents, stepOf, buildMessage, cartTotals, addLine, validateCheckout, waUrl, search, buildIndex, axisOptions, selectAxis, matchVariant, lineTotal, brl } from '../public/js/core.mjs';

const line = (o) => ({ sku: '1', itemId: 'p1', name: 'Tinta Látex Fortmais', brand: '', opts: { Cor: 'Branco Neve', Embalagem: '3,6 L' }, unit: 'GL', price: 29.56, qty: 2, bx: null, ...o });
const form = { name: 'João', city: 'Monsenhor Tabosa', mode: 'retirada', notes: 'Confirmar disponibilidade', phone: '' };
const store = { store: 'Toca do Kankão' };

test('mensagem do WhatsApp segue o formato pedido e não inventa preços', () => {
  const m = buildMessage({ lines: [line(), line({ sku: '2', name: 'Sem preço', price: null, opts: {} })], form, store });
  assert.match(m, /Olá! Gostaria de realizar o seguinte pedido:/);
  assert.match(m, /\*PEDIDO — Toca do Kankão\*/);
  assert.match(m, /Cor: Branco Neve/);
  assert.match(m, /Consultar preço pelo WhatsApp/);
  assert.match(m, /Total parcial: R\$\s?59,12/);
  assert.match(m, /Recebimento: Retirada na loja/);
  assert.match(m, /Observações: Confirmar disponibilidade/);
});
test('total só é "Total" quando todos os itens têm preço', () => {
  const m = buildMessage({ lines: [line()], form, store });
  assert.match(m, /\*Total: R\$\s?59,12\*/); assert.doesNotMatch(m, /parcial/);
  const none = buildMessage({ lines: [line({ price: null })], form, store });
  assert.match(none, /Total: a consultar pelo WhatsApp/);
});
test('piso por caixa: 5 caixas x R$ 89,90 com 2,30 m²/caixa', () => {
  const l = line({ unit: 'CX', price: 89.9, qty: 5, bx: 2.3, opts: {} });
  assert.equal(lineTotal(l), 449.5); assert.equal(lineArea(l), 11.5);
  const m = buildMessage({ lines: [l], form, store });
  assert.match(m, /Quantidade: 5 caixas/); assert.match(m, /Área total: 11,50 m²/); assert.match(m, /Valor: R\$\s?89,90\/caixa/); assert.match(m, /Subtotal: R\$\s?449,50/); assert.match(m, /Cada caixa contém: 2,30 m²/);
  assert.equal(fmtArea(11.5), '11,50'); assert.equal(boxesFor(10, 2.3), 5); assert.equal(boxesFor(9.2, 2.3), 4); assert.equal(boxesFor(0.1, 2.3), 1);
});
test('piso sem preço confirmado não gera valor', () => {
  const l = line({ unit: 'CX', price: null, qty: 3, bx: 2.25, opts: {} });
  assert.equal(lineTotal(l), null); const m = buildMessage({ lines: [l], form, store });
  assert.match(m, /Consultar preço pelo WhatsApp/); assert.match(m, /Área total: 6,75 m²/); assert.doesNotMatch(m, /Subtotal/);
});
test('centavos: sem erro de ponto flutuante e regras de quantidade', () => {
  assert.equal(lineCents(line({ price: 0.1, qty: 3 })), 30); assert.equal(lineCents(line({ price: 1.005, qty: 1 })), 101);
  assert.equal(lineCents(line({ price: 2.54, qty: 2.5 })), 635);
  assert.equal(cartTotals([line({ price: 0.1, qty: 1 }), line({ price: 0.2, qty: 1 })]).total, 0.3);
  assert.equal(stepOf('UN'), 1); assert.equal(stepOf('CX'), 1); assert.equal(stepOf('MT'), 0.5); assert.equal(stepOf('KG'), 0.5); assert.equal(stepOf('SC'), 1);
});
test('adicionar a mesma variação soma a quantidade', () => {
  const r = addLine([line()], line({ qty: 3 })); assert.equal(r.length, 1); assert.equal(r[0].qty, 5);
  assert.equal(addLine(r, line({ sku: '9' })).length, 2);
});
test('totais', () => { const t = cartTotals([line(), line({ price: null })]); assert.equal(t.pending, 1); assert.equal(t.total, 59.12); });
test('validação do checkout', () => {
  assert.deepEqual(Object.keys(validateCheckout({ name: '', city: '', mode: 'entrega', address: '' })).sort(), ['address', 'city', 'name', 'pay']);
  assert.deepEqual(validateCheckout({ ...form, pay: 'prazo' }), {});
  assert.ok(validateCheckout({ ...form, pay: 'prazo', phone: '123' }).phone);
  assert.ok(validateCheckout({ ...form, mode: 'entrega', address: '' }).address);
});
test('url do WhatsApp usa wa.me com texto codificado', () => {
  const u = waUrl('(55) 88 99934-4679', 'Olá & pedido'); assert.equal(u, 'https://wa.me/5588999344679?text=Ol%C3%A1%20%26%20pedido');
});
const items = buildIndex([
  { id: 'a', n: 'Cano Soldável', b: 'Tigre', s: 'Tubos', v: [{ sku: '10', a: {} }], ax: [] },
  { id: 'b', n: 'Lâmpada LED 9W', b: '', s: 'Lâmpadas', v: [{ sku: '20', ean: '7891', a: {} }], ax: [] },
  { id: 'c', n: 'Tubo PVC', b: '', s: 'Tubos', v: [{ sku: '30', a: {} }], ax: [] },
]);
test('busca: sem acento, por sku/ean, sinônimos', () => {
  assert.equal(search(items, 'lampada')[0].id, 'b'); assert.equal(search(items, '7891')[0].id, 'b');
  assert.equal(search(items, 'cano')[0].id, 'a'); assert.ok(search(items, 'cano').some(i => i.id === 'c'));
  assert.equal(search(items, 'xyz').length, 0);
  const tp = search(items, 'lampda'); assert.equal(tp[0].id, 'b'); assert.equal(tp.corrected, 'lampada'); assert.equal(search(items, 'lampada').corrected, undefined);
});
test('variações: opções indisponíveis e seleção consistente', () => {
  const it = { ax: [{ k: 'cor' }, { k: 'volume' }], v: [{ a: { cor: 'Branco', volume: '3,6 L' } }, { a: { cor: 'Branco', volume: '18 L' } }, { a: { cor: 'Azul', volume: '3,6 L' } }] };
  const sel = { cor: 'Azul', volume: '3,6 L' };
  assert.deepEqual(axisOptions(it, 'volume', sel), [{ value: '3,6 L', available: true }, { value: '18 L', available: false }]);
  const n = selectAxis(it, sel, 'volume', '18 L'); assert.deepEqual(n, { cor: 'Branco', volume: '18 L' }); assert.ok(matchVariant(it, n));
});

import { payTotals, DISCOUNT_AVISTA } from '../public/js/core.mjs';
test('pagamento: à vista tem 20% de desconto; a prazo mantém o valor', () => {
  assert.equal(DISCOUNT_AVISTA, 0.2);
  assert.deepEqual(payTotals(449.5, 'avista'), { subtotal: 449.5, discount: 89.9, total: 359.6 });
  assert.deepEqual(payTotals(449.5, 'prazo'), { subtotal: 449.5, discount: 0, total: 449.5 });
  assert.equal(payTotals(59.12, 'avista').total, 47.3);
  const l = line({ unit: 'CX', price: 89.9, qty: 5, bx: 2.3, opts: {} });
  const av = buildMessage({ lines: [l], form: { ...form, pay: 'avista' }, store });
  assert.match(av, /Subtotal: R\$\s?449,50/); assert.match(av, /Desconto à vista \(20%\): -R\$\s?89,90/); assert.match(av, /Total à vista: R\$\s?359,60/); assert.match(av, /Pagamento: À vista \(20% de desconto\)/);
  const pr = buildMessage({ lines: [l], form: { ...form, pay: 'prazo' }, store });
  assert.match(pr, /\*Total: R\$\s?449,50\*/); assert.match(pr, /Pagamento: A prazo/); assert.doesNotMatch(pr, /Desconto/);
  assert.ok(validateCheckout({ ...form, name: 'Ana' }).pay); assert.equal(validateCheckout({ ...form, name: 'Ana', pay: 'avista' }).pay, undefined);
});
