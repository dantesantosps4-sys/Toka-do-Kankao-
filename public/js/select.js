// Substitui todo <select> nativo por uma lista própria (acessível, com teclado), sem o seletor do navegador.
// O <select> original continua no DOM, oculto, como fonte de verdade: .value, <option> e o evento "change"
// seguem funcionando para o restante do código.
const OPEN = { cur: null };
const closeAll = () => { if (OPEN.cur) OPEN.cur(); };

function enhance(sel) {
  if (sel._xs || sel.multiple) return; sel._xs = true;
  const lbl = () => sel.getAttribute('aria-label') || (sel.id && document.querySelector(`label[for="${sel.id}"]`)?.textContent) || '';
  const wrap = document.createElement('span'); wrap.className = 'xs';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'xs-btn ' + (sel.className || '');
  btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  const txt = document.createElement('span'); txt.className = 'xs-t';
  const car = document.createElement('span'); car.className = 'xs-c'; car.setAttribute('aria-hidden', 'true');
  btn.append(txt, car); wrap.append(btn);
  for (const k of ['flex', 'width', 'minWidth', 'maxWidth', 'margin']) if (sel.style[k]) wrap.style[k] = sel.style[k];
  if (sel.style.minHeight) btn.style.minHeight = sel.style.minHeight;
  if (sel.style.width && sel.style.width !== 'auto') btn.style.width = '100%';
  sel.hidden = true; sel.setAttribute('tabindex', '-1'); sel.setAttribute('aria-hidden', 'true'); sel.style.display = 'none';
  sel.after(wrap);

  let list = null, idx = -1, typed = '', typedAt = 0;
  const opts = () => [...sel.options];
  const paint = () => {
    const o = sel.options[sel.selectedIndex];
    txt.textContent = o ? o.textContent : ''; btn.disabled = sel.disabled; wrap.classList.toggle('dis', sel.disabled);
    btn.setAttribute('aria-label', [lbl(), o ? o.textContent : ''].filter(Boolean).join(': '));
  };
  const close = (focus) => {
    if (!list) return; list.remove(); list = null; btn.setAttribute('aria-expanded', 'false'); if (OPEN.cur === close) OPEN.cur = null;
    document.removeEventListener('pointerdown', away, true); window.removeEventListener('resize', close); window.removeEventListener('scroll', onScroll, true);
    if (focus === true) btn.focus();
  };
  const away = (e) => { if (!list?.contains(e.target) && !btn.contains(e.target)) close(); };
  const onScroll = (e) => { if (list && !list.contains(e.target)) close(); };
  const choose = (i) => {
    const o = opts()[i]; if (!o || o.disabled) return;
    const changed = sel.selectedIndex !== i; sel.selectedIndex = i; paint(); close(true);
    if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const mark = (i, scroll = true) => {
    idx = i; [...list.children].forEach((li, k) => { li.classList.toggle('on', k === i); li.setAttribute('aria-selected', String(k === sel.selectedIndex)); });
    if (scroll) list.children[i]?.scrollIntoView({ block: 'nearest' });
    btn.setAttribute('aria-activedescendant', list.children[i]?.id || '');
  };
  const open = () => {
    if (sel.disabled) return; closeAll();
    list = document.createElement('ul'); list.className = 'xs-list'; list.setAttribute('role', 'listbox'); list.tabIndex = -1;
    const uid = 'xs' + Math.random().toString(36).slice(2, 7);
    opts().forEach((o, i) => {
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.id = `${uid}-${i}`; li.textContent = o.textContent;
      if (o.disabled) li.setAttribute('aria-disabled', 'true');
      li.addEventListener('pointerdown', (e) => e.preventDefault());
      li.addEventListener('click', () => choose(i));
      li.addEventListener('pointermove', () => { if (idx !== i) mark(i, false); });
      list.append(li);
    });
    document.body.append(list);
    const r = btn.getBoundingClientRect(), vh = window.innerHeight, below = vh - r.bottom, above = r.top;
    const w = Math.max(r.width, 160);
    list.style.minWidth = w + 'px'; list.style.left = Math.min(r.left, Math.max(8, window.innerWidth - w - 8)) + 'px';
    const down = below >= 220 || below >= above;
    list.style.maxHeight = Math.min(340, Math.max(160, (down ? below : above) - 16)) + 'px';
    if (down) list.style.top = r.bottom + 4 + 'px'; else list.style.bottom = vh - r.top + 4 + 'px';
    btn.setAttribute('aria-expanded', 'true'); OPEN.cur = close; mark(Math.max(0, sel.selectedIndex));
    document.addEventListener('pointerdown', away, true); window.addEventListener('resize', close); window.addEventListener('scroll', onScroll, true);
  };
  btn.addEventListener('click', () => (list ? close() : open()));
  btn.addEventListener('keydown', (e) => {
    const n = opts().length, k = e.key;
    if (!list) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); open(); } else if (k.length === 1 && !e.ctrlKey && !e.metaKey) type(k, false); return; }
    if (k === 'Escape') { e.preventDefault(); close(true); } else if (k === 'Tab') close();
    else if (k === 'ArrowDown') { e.preventDefault(); mark(Math.min(n - 1, idx + 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, idx - 1)); }
    else if (k === 'Home') { e.preventDefault(); mark(0); } else if (k === 'End') { e.preventDefault(); mark(n - 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(idx); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey) type(k, true);
  });
  function type(ch, isOpen) {
    const now = Date.now(); typed = now - typedAt > 700 ? ch : typed + ch; typedAt = now;
    const t = typed.toLowerCase(), i = opts().findIndex(o => o.textContent.toLowerCase().startsWith(t));
    if (i >= 0) { if (isOpen) mark(i); else choose(i); }
  }
  // mudanças programáticas (value, opções, disabled) mantêm o botão em dia
  const vd = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', { get() { return vd.get.call(this); }, set(v) { vd.set.call(this, v); paint(); }, configurable: true });
  const sd = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  Object.defineProperty(sel, 'selectedIndex', { get() { return sd.get.call(this); }, set(v) { sd.set.call(this, v); paint(); }, configurable: true });
  new MutationObserver(() => { paint(); }).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected', 'aria-label'] });
  sel.addEventListener('change', paint);
  paint();
}

const scan = (root) => { if (root.nodeType !== 1) return; if (root.tagName === 'SELECT') enhance(root); else root.querySelectorAll?.('select').forEach(enhance); };
export function initSelects() {
  if (initSelects.done) return; initSelects.done = true;
  scan(document.body);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) scan(n); }).observe(document.body, { childList: true, subtree: true });
}
if (document.body) initSelects(); else document.addEventListener('DOMContentLoaded', initSelects);
