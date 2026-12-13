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
export function toast(msg, kind = '') {
  const box = $('#toasts'), t = h('div', { class: 'toast ' + kind, role: 'status' }, kind === 'ok' && /^Adicionado/.test(msg) ? h('img', { class: 'tk', src: '/img/k/cheer.webp', alt: '', width: 36, height: 36 }) : null, msg);
  box.append(t); requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 2800);
}

// replaceChildren tolerante: ignora null/false e achata arrays (o nativo converteria null em "null").
const _rc = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) {
  const flat = kids.flat(Infinity).filter(k => k != null && k !== false && k !== '');
  return _rc.apply(this, flat.map(k => (k.nodeType ? k : document.createTextNode(String(k)))));
};
