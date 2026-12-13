// Componentes de interface usados na página do produto e no carrinho.
import { h } from './dom.js';
import { icon } from './icons.js';
import * as C from './core.mjs';
import { swatch } from './colors.js';
import { haptic, lite } from './motion.js';
import { mount3d } from './mascot3d.js';

// poses do mascote (biblioteca em /img/mascote) por tipo de estado.
// "txt": a própria arte já traz o título escrito; o h2 fica só para leitores de tela.
const KPOSE = {
  cart: { src: 'carrinho-vazio', w: 640, h: 628, txt: 1, a: 'idle' },
  search: { src: 'produto-nao-encontrado', w: 900, h: 596, txt: 1, a: 'search' },
  notfound: { src: 'erro-404', w: 900, h: 619, txt: 1, a: 'point' },
  box: { src: 'poses/apontando', w: 416, h: 511, a: 'point' },
  err: { src: 'poses/bracos-cruzados', w: 319, h: 510, a: 'in' },
};
const K3D = { cart: 'cartEmpty', search: 'notFound', notfound: 'error', err: 'error' };
export function stateBox(ic, title, text, action) {
  const k = KPOSE[ic], r3 = K3D[ic];
  const slot = r3 ? h('div', { class: 'k3d-state', 'aria-hidden': 'true' }) : null;
  const box = h('div', { class: 'state' }, k ? h('img', { class: `k-state k-${ic} mk mk-${k.a}`, src: `/img/mascote/${k.src}.webp`, alt: '', width: k.w, height: k.h, loading: 'lazy', decoding: 'async' }) : h('div', { class: 'big' }, icon(ic, 44)), slot, h('h2', { class: k?.txt ? 'sr-only' : null }, title), h('p', null, text), action);
  if (slot) { // 3D só quando pronto; senão a pose 2D continua
    slot.addEventListener('mk3d:attach', () => box.classList.add('has3d')); slot.addEventListener('mk3d:detach', () => box.classList.remove('has3d'));
    mount3d(slot, { react: r3, look: true }).then((m) => { if (!m) return; if (!slot.isConnected) return m.unmount(); const mo = new MutationObserver(() => { if (!slot.isConnected) { m.unmount(); mo.disconnect(); } }); mo.observe(document.body, { childList: true, subtree: true }); });
  }
  return box;
}
export const isColorAxis = (it) => it.ax.some(a => a.k === 'cor');
// Seletor de opções (marca, diâmetro, cor…). Os botões são criados UMA vez e só mudam de estado,
// assim a seleção anima (preenchimento, anel, check com mola) em vez de piscar por reconstrução.
// Opção indisponível continua "clicável" para explicar o motivo e oferecer o ajuste, nunca seleciona combinação inválida.
const ART = { cor: 'a', cores: 'a', marca: 'a', voltagem: 'a', potencia: 'a', 'potência': 'a', bitola: 'a', espessura: 'a', medida: 'a', capacidade: 'a', linha: 'a' };
export const pick = (label) => { const k = String(label).toLowerCase(); return `${k === 'marca' ? 'Escolha uma marca' : `Selecione ${(ART[k] || 'o') === 'a' ? 'a' : 'o'} ${k}`}`; };
export function optionPicker(it, sel, onChange) {
  let cur = { ...sel };
  const box = h('div', { class: 'opts-box' }), groups = new Map();
  const noteIn = h('div', { class: 'in' }), note = h('div', { class: 'optnote', role: 'status', 'aria-live': 'polite' }, noteIn);
  let noteT = 0;
  const say = (...kids) => { clearTimeout(noteT); noteIn.replaceChildren(...kids); note.classList.add('open'); noteT = setTimeout(() => note.classList.remove('open'), 6000); };
  const shake = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); haptic(20); };
  const lbl = (k) => it.ax.find((a) => a.k === k)?.l || k;
  function sync(prev) {
    for (const ax of it.ax) {
      const g = groups.get(ax.k); g.val.textContent = cur[ax.k] || '';
      const av = new Map(C.axisOptions(it, ax.k, cur).map((o) => [o.value, o.available]));
      for (const [value, btn] of g.btns) {
        const on = cur[ax.k] === value, ok = av.get(value) !== false;
        btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('na', !ok); btn.setAttribute('aria-disabled', String(!ok));
        const base = ax.k === 'cor' ? value : value; btn.title = ok ? base : `${base} (indisponível com as outras opções)`;
        if (on && prev && prev[ax.k] !== value) { btn.classList.remove('sel-in'); void btn.offsetWidth; btn.classList.add('sel-in'); }
      }
    }
  }
  function choose(ax, value, btn, ev) {
    const ok = C.axisOptions(it, ax.k, cur).find((o) => o.value === value)?.available;
    if (ok === false) { // combinação inexistente: explica e oferece o ajuste
      shake(btn);
      const fix = C.selectAxis(it, cur, ax.k, value), changed = it.ax.filter((a) => a.k !== ax.k && fix[a.k] !== cur[a.k]);
      const others = it.ax.filter((a) => a.k !== ax.k).map((a) => cur[a.k]).join(' · ');
      say(h('span', null, `${value} não está disponível em ${others}. `),
        h('button', { type: 'button', class: 'linkbtn', onClick: () => apply(fix, true, `Ajustamos ${lbl(changed[0]?.k || ax.k).toLowerCase()} para ${changed.map((a) => fix[a.k]).join(' · ')}, pois ${value} não existe em ${others}.`) }, `Usar ${value}${changed.length ? ' com ' + changed.map((a) => fix[a.k]).join(' · ') : ''}`));
      return;
    }
    if (cur[ax.k] === value) { btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 220 }); return; }
    ripple(btn, ev); apply(C.selectAxis(it, cur, ax.k, value), false, '', ax.k);
  }
  function apply(next, adjusted, msg, axK) {
    const prev = cur; cur = next; sync(prev); if (msg) say(h('span', null, icon('info', 16), ' ', msg)); else note.classList.remove('open');
    onChange(next, prev, axK);
  }
  for (const ax of it.ax) {
    const isColor = ax.k === 'cor', val = h('b', null, cur[ax.k] || ''), btns = new Map();
    const list = h('div', { class: isColor ? 'swatches' : 'chips', role: 'group', 'aria-label': ax.l });
    for (const { value } of C.axisOptions(it, ax.k, cur)) {
      const sw = isColor ? swatch(value) : null;
      const btn = isColor
        ? h('button', { type: 'button', class: 'sw' + (sw ? '' : ' txt'), style: sw ? { '--sw': sw.hex, '--ck': sw.check } : {}, 'aria-label': value }, sw ? null : value.slice(0, 8))
        : h('button', { type: 'button', class: 'chip' }, h('span', { class: 'ck', 'aria-hidden': 'true' }, icon('check', 14)), h('span', { class: 'tx' }, value));
      btn.addEventListener('click', (e) => choose(ax, value, btn, e)); btns.set(value, btn); list.append(btn);
    }
    const wrap = h('div', { class: 'optgrp', dataset: { ax: ax.k } }, h('h3', null, ax.l, val), list); groups.set(ax.k, { val, btns, el: wrap }); box.append(wrap);
  }
  box.append(note);
  if (isColorAxis(it)) box.append(h('p', { class: 'note' }, icon('info', 16), 'As amostras de cor são ilustrativas. A cor exata é confirmada no atendimento.'));
  sync(null);
  box.group = (k) => groups.get(k)?.el;
  return box;
}
// onda de toque dentro do próprio elemento (transform/opacity; recortada pelo overflow do chip)
export function ripple(el, ev) {
  if (lite() || !el.isConnected) return;
  const r = el.getBoundingClientRect(), x = ev && ev.clientX ? ev.clientX - r.left : r.width / 2, y = ev && ev.clientY ? ev.clientY - r.top : r.height / 2, d = Math.hypot(r.width, r.height) * 2;
  const i = document.createElement('i'); i.className = 'rpl'; i.style.cssText = `left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px`; el.append(i);
  i.animate([{ transform: 'scale(0)', opacity: .5 }, { transform: 'scale(1)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => i.remove();
}
// Quantidade: o número "rola" na direção da mudança, o − desabilita no mínimo e todo toque responde.
export function qtyControl(unit, qty, onChange, small) {
  const st = C.stepOf(unit), MAX = 99999, input = h('input', { type: 'text', inputmode: 'decimal', value: C.fmtQty(qty), 'aria-label': 'Quantidade' });
  const val = () => parseFloat(String(input.value).replace(',', '.')) || 0;
  const mk = (label, ic, dir) => h('button', { type: 'button', 'aria-label': label, onClick: (e) => { set(val() + dir * st, dir, e.currentTarget, e); } }, icon(ic, 18));
  const minus = mk('Diminuir', 'minus', -1), plus = mk('Aumentar', 'plus', 1);
  const lim = () => { const v = val(); minus.classList.toggle('lim', v <= st); minus.setAttribute('aria-disabled', String(v <= st)); plus.classList.toggle('lim', v >= MAX); plus.setAttribute('aria-disabled', String(v >= MAX)); };
  const set = (raw, dir = 0, btn, ev) => {
    const old = val(), v = Math.max(st, Math.min(MAX, Math.round(raw / st) * st));
    if (v === old && dir) { // limite: o botão "empurra" e não muda nada
      btn?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220 }); haptic(20); return;
    }
    input.value = C.fmtQty(v);
    if (!lite() && v !== old) input.animate([{ transform: `translateY(${v > old ? 55 : -55}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' });
    if (btn) ripple(btn, ev);
    input.classList.remove('bump'); void input.offsetWidth; input.classList.add('bump'); lim(); onChange(v);
  };
  input.addEventListener('change', () => { const v = parseFloat(String(input.value).replace(',', '.')); set(isFinite(v) ? v : qty); });
  input.addEventListener('focus', () => input.select());
  lim();
  return h('div', { class: 'qty' + (small ? ' sm' : '') }, minus, input, plus);
}
