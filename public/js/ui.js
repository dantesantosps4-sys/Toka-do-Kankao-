// Componentes de interface usados na página do produto e no carrinho.
import { h } from './dom.js';
import { icon } from './icons.js';
import * as C from './core.mjs';
import { swatch } from './colors.js';

// poses do Kankão (imagens estáticas) por tipo de estado
const KPOSE = { cart: 'cart-empty', search: 'lens-hd', box: 'think' };
export function stateBox(ic, title, text, action) { return h('div', { class: 'state' }, KPOSE[ic] ? h('img', { class: 'k-state', src: `/img/k/${KPOSE[ic]}.webp`, alt: '', width: 240, height: 233, loading: 'lazy' }) : h('div', { class: 'big' }, icon(ic, 44)), h('h2', null, title), h('p', null, text), action); }
export const isColorAxis = (it) => it.ax.some(a => a.k === 'cor');
export function optionPicker(it, sel, onChange) {
  const box = h('div', { class: 'opts-box', style: { display: 'flex', flexDirection: 'column', gap: '16px' } });
  for (const ax of it.ax) {
    const opts = C.axisOptions(it, ax.k, sel), isColor = ax.k === 'cor';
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
export function qtyControl(unit, qty, onChange, small) {
  const st = C.stepOf(unit), input = h('input', { type: 'text', inputmode: 'decimal', value: C.fmtQty(qty), 'aria-label': 'Quantidade' });
  const set = (v) => { v = Math.max(st, Math.min(99999, Math.round(v / st) * st)); input.value = C.fmtQty(v); onChange(v); input.classList.remove('bump'); void input.offsetWidth; input.classList.add('bump'); };
  input.addEventListener('change', () => { const v = parseFloat(String(input.value).replace(',', '.')); set(isFinite(v) ? v : qty); });
  return h('div', { class: 'qty' + (small ? ' sm' : '') }, h('button', { type: 'button', 'aria-label': 'Diminuir', onClick: () => set((parseFloat(input.value.replace(',', '.')) || 0) - st) }, icon('minus', 18)), input, h('button', { type: 'button', 'aria-label': 'Aumentar', onClick: () => set((parseFloat(input.value.replace(',', '.')) || 0) + st) }, icon('plus', 18)));
}
