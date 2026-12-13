import { icon as iconSvg } from './icons.js';
// Mini "hyperscript": cria elementos via DOM (textContent => sem risco de XSS).
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) if (val != null) (p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val)); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
const TOAST_ICON = { ok: 'check', err: 'info', bad: 'info', '': 'info' };
export function toast(msg, kind = '', opts = {}) {
  const box = $('#toasts'); if (!box || !msg) return; const k = kind === 'bad' ? 'err' : kind;
  // mesma mensagem repetida não empilha; no máximo 3 avisos visíveis
  [...box.querySelectorAll('.toast:not(.undo-t)')].forEach((x) => { if (x.dataset.m === String(msg)) x.remove(); });
  const all = [...box.querySelectorAll('.toast:not(.undo-t)')]; while (all.length >= 3) all.shift().remove();
  const t = h('div', { class: 'toast ' + k, 'data-m': String(msg) }, opts.mk ? h('img', { class: 'tm mk mk-cheer', src: `/img/mascote/${opts.mk}.webp`, alt: '', width: 32, height: 40, 'aria-hidden': 'true' }) : h('span', { class: 'ti', 'aria-hidden': 'true' }, iconSvg(TOAST_ICON[k] || 'info', 16)), h('span', { class: 'tt' }, msg));
  box.append(t); requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, k === 'err' ? 4600 : 2800);
}

// replaceChildren tolerante: ignora null/false e achata arrays (o nativo converteria null em "null").
const _rc = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) {
  const flat = kids.flat(Infinity).filter(k => k != null && k !== false && k !== '');
  return _rc.apply(this, flat.map(k => (k.nodeType ? k : document.createTextNode(String(k)))));
};
