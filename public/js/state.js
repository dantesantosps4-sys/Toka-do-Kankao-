// Estado compartilhado da vitrine (leve): carregado junto com a página inicial.
import { $ } from './dom.js';
import * as C from './core.mjs';

export const S = { settings: null, categories: [], ctx: null, base: '', slug: null, cart: [], live: null, form: {}, ui: {}, hooks: {} };
export const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } } };
export const url = (p = '') => S.base + (p || '/');
export const catOf = (slug) => S.categories.find(c => c.slug === slug);
export const slugify = (s) => C.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export const itemUrl = (it) => url(`/produto/${it.id}/${slugify(it.n)}`);
export const thumb = (p) => p && p.replace('/media/p/', '/media/t/');
export const logoSrc = () => S.settings?.logo ? thumb(S.settings.logo) : '/img/logo-96.webp';

// preço/unidade atuais dos itens do carrinho (consulta leve ao servidor; sem resposta, vale o que foi salvo na linha)
export function liveLines() {
  return S.cart.map(l => {
    const lv = S.live?.[l.sku];
    if (lv === undefined) return { ...l, gone: false };
    if (lv === null) return { ...l, gone: true };
    return { ...l, unit: lv.u, price: lv.p, bx: lv.bx || null, img: lv.img || l.img, gone: false };
  });
}
export async function loadLive() {
  if (!S.cart.length) { S.live = null; return; }
  try {
    const r = await fetch('/api/carrinho', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skus: S.cart.map(l => l.sku) }) });
    if (r.ok) S.live = await r.json();
  } catch { /* offline: segue com os valores salvos */ }
}
export function saveCart() { LS.set('kk_cart_v2', S.cart); refreshCart(); }
export function refreshCart() {
  const { badge, fab } = S.ui; if (!badge) return;
  const n = S.cart.length; badge.hidden = !n; badge.textContent = n;
  const tbd = S.ui.tabBadge; if (tbd) { tbd.hidden = !n; tbd.textContent = n; }
  const t = C.cartTotals(liveLines().filter(l => !l.gone)); fab.classList.toggle('show', n > 0);
  $('#fabtxt').textContent = `Ver pedido (${n})${t.priced && !t.partial ? ' · ' + C.brl(t.total) : ''}`;
  S.hooks.cart?.();
}

// linha do pedido a partir de um produto completo (página do produto)
export function lineFrom(it, v, qty) {
  return { sku: v.sku, itemId: it.id, cat: it.c, multi: it.ax.length > 0, name: it.n, brand: it.b || '', opts: { ...(it.cm || {}), ...Object.fromEntries(it.ax.map(a => [a.l, v.a[a.k]])) }, unit: v.u, price: v.p, img: v.img || it.img, qty, bx: v.bx || null };
}
// linha a partir de um cartão (produto de variação única)
export function lineFromCard(it, qty = 1) {
  const v = it.v[0];
  return { sku: v.sku, itemId: it.id, cat: it.c, multi: false, name: it.n, brand: it.b || '', opts: {}, unit: v.u, price: v.p, img: it.img, qty, bx: v.bx || null };
}
