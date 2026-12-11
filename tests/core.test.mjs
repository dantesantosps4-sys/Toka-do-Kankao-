import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessage, cartTotals, addLine, validateCheckout, waUrl, search, buildIndex, axisOptions, selectAxis, matchVariant, lineTotal, brl } from '../public/js/core.mjs';

const line = (o) => ({ sku: '1', itemId: 'p1', name: 'Tinta Látex Fortmais', brand: '', opts: { Cor: 'Branco Neve', Embalagem: '3,6 L' }, unit: 'GL', price: 29.56, qty: 2, bx: null, ...o });
const form = { name: 'João', city: 'Monsenhor Tabosa', mode: 'retirada', notes: 'Confirmar disponibilidade', phone: '' };
const store = { store: 'Toca do Kankão' };

test('mensagem do WhatsApp segue o formato pedido e não inventa preços', () => {
  const m = buildMessage({ lines: [line(), line({ sku: '2', name: 'Sem preço', price: null, opts: {} })], form, store });
  assert.match(m, /Olá! Gostaria de realizar o seguinte pedido:/);
  assert.match(m, /\*PEDIDO — Toca do Kankão\*/);
  assert.match(m, /Cor: Branco Neve/);
  assert.match(m, /Valor: a confirmar pelo vendedor/);
  assert.match(m, /Total parcial: R\$\s?59,12/);
  assert.match(m, /Recebimento: Retirada na loja/);
  assert.match(m, /Observações: Confirmar disponibilidade/);
});
test('total só é "Total" quando todos os itens têm preço', () => {
  const m = buildMessage({ lines: [line()], form, store });
  assert.match(m, /\*Total: R\$\s?59,12\*/); assert.doesNotMatch(m, /parcial/);
  const none = buildMessage({ lines: [line({ price: null })], form, store });
  assert.match(none, /Total: a confirmar/);
});
test('piso por caixa: converte para m²', () => {
  const l = line({ unit: 'M2', price: 68.26, qty: 10, bx: 2.25, boxes: true, opts: {} });
  assert.equal(lineTotal(l), Math.round(22.5 * 68.26 * 100) / 100);
  assert.match(buildMessage({ lines: [l], form, store }), /10 caixas \(22,5 m²\)/);
});
test('adicionar a mesma variação soma a quantidade', () => {
  const r = addLine([line()], line({ qty: 3 })); assert.equal(r.length, 1); assert.equal(r[0].qty, 5);
  assert.equal(addLine(r, line({ sku: '9' })).length, 2);
});
test('totais', () => { const t = cartTotals([line(), line({ price: null })]); assert.equal(t.pending, 1); assert.equal(t.total, 59.12); });
test('validação do checkout', () => {
  assert.deepEqual(Object.keys(validateCheckout({ name: '', city: '', mode: 'entrega', address: '' })).sort(), ['address', 'city', 'name']);
  assert.deepEqual(validateCheckout(form), {});
  assert.ok(validateCheckout({ ...form, phone: '123' }).phone);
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
});
test('variações: opções indisponíveis e seleção consistente', () => {
  const it = { ax: [{ k: 'cor' }, { k: 'volume' }], v: [{ a: { cor: 'Branco', volume: '3,6 L' } }, { a: { cor: 'Branco', volume: '18 L' } }, { a: { cor: 'Azul', volume: '3,6 L' } }] };
  const sel = { cor: 'Azul', volume: '3,6 L' };
  assert.deepEqual(axisOptions(it, 'volume', sel), [{ value: '3,6 L', available: true }, { value: '18 L', available: false }]);
  const n = selectAxis(it, sel, 'volume', '18 L'); assert.deepEqual(n, { cor: 'Branco', volume: '18 L' }); assert.ok(matchVariant(it, n));
});
