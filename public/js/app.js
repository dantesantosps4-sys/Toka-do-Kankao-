import { h, $, $$, clear, toast } from './dom.js';
import './select.js';
import { initMotion, pageIn, busy, fly, wob, splash, cartPulse, countTo, haptic } from './motion.js';
import { icon } from './icons.js';
import * as C from './core.mjs';
import { S, LS, url, catOf, itemUrl, thumb, logoSrc, saveCart, refreshCart, loadLive, lineFrom, lineFromCard } from './state.js';
import { stateBox, qtyControl, optionPicker, pick } from './ui.js';
import { initConsent, openPrefsDialog, allows } from './consent.js';

// ---------- dados (API enxuta; a 1ª resposta vem embutida no HTML) ----------
let BOOT = null;
try { BOOT = JSON.parse(document.getElementById('boot')?.textContent || 'null'); } catch { BOOT = null; }
const takeBoot = (path) => { if (BOOT && BOOT.u === path && BOOT.d) { const d = BOOT.d; BOOT.d = null; return d; } return null; };
async function api(path, opts) {
  const u = path + (S.slug ? (path.includes('?') ? '&' : '?') + 'c=' + encodeURIComponent(S.slug) : '');
  const r = await fetch(u, opts); if (!r.ok) { const e = new Error(r.status); e.status = r.status; throw e; }
  return r.json();
}
function load(path, alive, paint, fail) {
  const b = takeBoot(path); if (b) { paint(b); return; }
  busy(true); api(path).then(d => alive() && paint(d)).catch(e => alive() && fail(e)).finally(() => busy(false));
}

// ---------- navegação ----------
// transição única do site: três faixas (amarelo, vermelho, azul) varrem a tela a partir do toque e abrem a página nova
let wiping = false;
function wipeTo(href, e) {
  if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
  if (e) e.preventDefault();
  if (wiping) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || /^#/.test(href)) return go(href);
  wiping = true;
  const x = (e && e.clientX) || innerWidth / 2, y = (e && e.clientY) || innerHeight / 2;
  const ws = ['y', 'r', 'b'].map((k) => h('div', { class: 'lp-wipe ' + k, style: { '--x': x + 'px', '--y': y + 'px' } }));
  document.body.append(...ws); document.body.classList.add('is-leaving');
  requestAnimationFrame(() => requestAnimationFrame(() => ws.forEach((w) => w.classList.add('go'))));
  setTimeout(() => { go(href); document.body.classList.remove('is-leaving'); wiping = false; requestAnimationFrame(() => { ws.forEach((w) => w.classList.add('out')); setTimeout(() => ws.forEach((w) => w.parentNode && w.parentNode.removeChild(w)), 520); }); }, 520);
}
function link(href, props, ...kids) { return h('a', { href, ...props, onClick: (e) => wipeTo(href, e) }, ...kids); }
const home = () => S.ctx ? url() : '/loja';
// continuidade: guarda a rolagem de cada tela e a devolve ao voltar (filtros já ficam na URL)
history.scrollRestoration = 'manual';
function go(href, { replace = false } = {}) { if (!replace) history.replaceState({ ...(history.state || {}), y: scrollY }, ''); history[replace ? 'replaceState' : 'pushState']({}, '', href); render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
addEventListener('popstate', (e) => {
  render(); const y = e.state?.y; if (!y) return;
  let n = 0; const t = setInterval(() => { // o conteúdo chega de forma assíncrona: tenta até a página ter altura suficiente
    if (document.documentElement.scrollHeight >= y + innerHeight || ++n > 40) { clearInterval(t); scrollTo({ top: y, behavior: 'instant' }); }
  }, 50);
});

// ---------- carga ----------
async function boot() {
  const m = location.pathname.match(/^\/catalogo\/([^/]+)/);
  try {
    let data;
    if (m) { S.slug = m[1]; data = await api('/api/home'); BOOT = { u: '/api/home', d: data }; }
    else if (BOOT?.shell) data = BOOT.shell;
    else { data = await api('/api/home'); BOOT = { u: '/api/home', d: data }; data = { settings: data.settings, categories: data.categories }; }
    S.settings = data.settings; S.categories = data.categories;
    if (m) { S.ctx = data.catalog; S.base = `/catalogo/${m[1]}`; }
  } catch (e) {
    if (e.status === 404) return renderFatal('Este catálogo não está mais disponível', 'O link pode ter sido desativado pelo vendedor. Peça um novo link pelo WhatsApp ou veja nossa loja completa.', true);
    return renderFatal('Não foi possível carregar a loja', 'Verifique sua conexão e tente novamente.');
  }
  S.cart = LS.get('kk_cart_v2', []); S.form = LS.get('kk_form_v1', { mode: 'retirada' });
  buildShell(); refreshCart(); render(); initMotion(); initConsent({ go: (h) => go(h) });
  if (S.cart.length) (window.requestIdleCallback || setTimeout)(() => loadLive().then(refreshCart));
}
function renderFatal(t, p, showStore) {
  $('#shell').replaceChildren(h('main', { id: 'app', class: 'wrap' }, stateBox('err', t, p, showStore ? h('a', { class: 'btn btn-primary', href: '/' }, 'Ver a loja completa') : h('button', { class: 'btn btn-primary', onClick: () => location.reload() }, 'Tentar de novo'))));
}
let cartMod = null;
async function openCart() { try { cartMod = cartMod || await import('./cart.js'); cartMod.openCart(); } catch { toast('Não foi possível abrir o pedido. Tente de novo.', 'err'); } }

// ---------- casca (cabeçalho / rodapé) ----------
let searchInput, suggestBox, badge;
function buildShell() {
  const s = S.settings;
  searchInput = h('input', { type: 'search', placeholder: innerWidth < 600 ? 'Buscar produtos' : 'Buscar produto, marca ou código…', 'aria-label': 'Buscar produtos', autocomplete: 'off', enterkeyhint: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggest' });
  suggestBox = h('div', { class: 'suggest', id: 'suggest', role: 'listbox', hidden: true });
  badge = h('span', { class: 'badge', hidden: true });
  const form = h('form', { class: 'searchbox', role: 'search', onSubmit: (e) => { e.preventDefault(); const q = searchInput.value.trim(); if (q) { rememberSearch(q); closeSuggest(); go(url(`/busca?q=${encodeURIComponent(q)}`)); } } }, searchInput, h('button', { class: 'go', type: 'submit', 'aria-label': 'Buscar' }, icon('search', 20)), suggestBox);
  let t; searchInput.addEventListener('input', () => { clearTimeout(t); t = setTimeout(suggest, 160); });
  searchInput.addEventListener('keydown', suggestKeys);
  searchInput.addEventListener('focus', () => searchInput.value ? suggest() : showRecent());
  document.addEventListener('click', (e) => { if (!form.contains(e.target)) closeSuggest(); });
  S.ui.badge = badge;
  const catNav = h('nav', { class: 'nav', 'aria-label': 'Categorias' }, h('div', { class: 'wrap' }, link(home(), { class: 'chip-nav', id: 'nav-home' }, S.ctx ? 'Início' : 'Loja'), ...S.categories.map(c => link(url(`/categoria/${c.slug}`), { class: 'chip-nav', dataset: { slug: c.slug } }, c.name))));
  $('#shell').replaceChildren(
    h('a', { class: 'skip', href: '#app', onClick: (e) => { e.preventDefault(); $('#app')?.focus(); } }, 'Ir para o conteúdo'),
    h('div', { class: 'top' }, h('div', { class: 'wrap' }, h('span', null, icon('pin', 15), s.address), h('span', { class: 'hide-m' }, icon('clock', 15), s.hours))),
    h('header', { class: 'header' }, h('div', { class: 'wrap' },
      link(url(), { class: 'brand', 'aria-label': `${s.store} – página inicial` }, h('img', { src: logoSrc(), width: 48, height: 48, alt: '' }), h('span', { translate: 'no' }, h('b', null, s.store.toUpperCase()), h('small', null, s.tagline))),
      form, h('button', { class: 'cartbtn', 'aria-label': 'Abrir pedido', onClick: openCart }, icon('cart', 22), h('span', { class: 'lbl' }, 'Meu pedido'), badge))),
    catNav,
    h('main', { id: 'app', tabindex: '-1' }),
    footer());
}
// ---------- app instalável (PWA) ----------
let installEv = null; const installBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm install-app', hidden: true, onClick: async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch { /* ignorado */ } installEv = null; installBtn.hidden = true; } }, icon('plus', 16), 'Instalar o app');
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; installBtn.hidden = false; });
addEventListener('appinstalled', () => { installEv = null; installBtn.hidden = true; });
if ('serviceWorker' in navigator && !/^\/admin/.test(location.pathname)) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); });
function footer() {
  const s = S.settings;
  return h('footer', { class: 'footer' }, h('div', { class: 'wrap' },
    h('div', null, h('img', { src: logoSrc(), alt: s.store, width: 72, height: 72, loading: 'lazy' }), h('p', { style: { marginTop: '12px', maxWidth: '34ch', opacity: .85 } }, `${s.store} — ${s.tagline.toLowerCase()}. Monte seu pedido aqui e finalize direto no WhatsApp.`)),
    h('div', null, h('h3', null, 'Visite a loja'), h('ul', null, h('li', null, icon('pin', 18), s.address), h('li', null, icon('clock', 18), s.hours))),
    h('div', null, h('h3', null, 'Fale com a gente'), h('ul', null, h('li', null, icon('whats', 18), h('a', { href: C.waUrl(s.whatsapp, 'Olá! Vim pela loja virtual.'), target: '_blank', rel: 'noopener' }, 'Chamar no WhatsApp')), s.instagram ? h('li', null, icon('insta', 18), h('a', { href: `https://instagram.com/${s.instagram}`, target: '_blank', rel: 'noopener' }, '@' + s.instagram)) : null)),
    h('nav', { class: 'legal-links', 'aria-label': 'Informações legais' }, [['/privacidade', 'Privacidade'], ['/cookies', 'Cookies'], ['/termos', 'Termos de uso'], ['/trocas-e-devolucoes', 'Trocas e devoluções'], ['/titular', 'Canal do titular'], ['/empresa', 'Dados da empresa']].map(([p, t]) => link(p, null, t)), h('button', { type: 'button', class: 'linkbtn', onClick: openPrefsDialog }, 'Preferências de cookies')),
    h('p', { class: 'legal' }, 'Os pedidos feitos aqui são enviados ao vendedor pelo WhatsApp. Preços e disponibilidade são confirmados no atendimento.'), installBtn));
}

// ---------- busca com sugestões (servidor; resposta antiga é descartada) ----------
let sIdx = -1, sTok = 0;
async function suggest() {
  const q = searchInput.value.trim();
  if (q.length < 2) return closeSuggest();
  const tok = ++sTok; let res;
  try { res = await api(`/api/sugestoes?q=${encodeURIComponent(q)}`); } catch { return; }
  if (tok !== sTok) return;
  sIdx = -1; clear(suggestBox);
  for (const c of res.cats) suggestBox.append(link(url(`/categoria/${c.slug}`), { role: 'option', onClick: closeSuggest }, h('span', { class: 'th', style: { display: 'grid', placeItems: 'center', color: c.color } }, icon(c.icon, 22)), h('span', null, h('b', null, c.name), h('small', null, `Categoria · ${c.count} produtos`))));
  for (const it of res.items) suggestBox.append(h('div', { class: 'sg' }, link(itemUrl(it), { role: 'option', onClick: closeSuggest }, it.img ? h('img', { class: 'th', src: thumb(it.img), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('span', { class: 'th', style: { display: 'grid', placeItems: 'center', color: catOf(it.c)?.color } }, icon(catOf(it.c)?.icon || 'box', 22)), h('span', null, h('b', null, it.n), h('small', null, [it.b, it.nv > 1 ? `${it.nv} opções` : (S.settings.showPrices ? priceText(it) : '')].filter(Boolean).join(' · '))), ),
    it.nv === 1 ? h('button', { class: 'sg-add', type: 'button', 'aria-label': `Adicionar ${it.n}`, onClick: (e) => { e.stopPropagation(); addToCart(lineFromCard(it), it.n, e.currentTarget, e); } }, icon('plus', 20)) : null));
  if (!res.items.length && !res.cats.length) suggestBox.append(h('div', { style: { padding: '16px', fontWeight: 600 } }, 'Nada encontrado. Tente outra palavra ou o código do produto.'));
  else suggestBox.append(link(url(`/busca?q=${encodeURIComponent(q)}`), { class: 'more', onClick: closeSuggest }, `Ver todos os resultados para “${q}”`));
  suggestBox.hidden = false; searchInput.setAttribute('aria-expanded', 'true');
}
// buscas recentes: só neste aparelho e só com o aceite de "preferências"
const recents = () => (allows('preferencias') ? LS.get('kk_recent_v1', []) : []);
function rememberSearch(q) { if (!allows('preferencias')) return; LS.set('kk_recent_v1', [q, ...recents().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)); }
function showRecent() {
  const r = recents(); if (!r.length) return; clear(suggestBox);
  suggestBox.append(h('div', { class: 'sg-h' }, h('b', null, 'Buscas recentes'), h('button', { type: 'button', class: 'sg-clear', onClick: () => { LS.set('kk_recent_v1', []); closeSuggest(); } }, 'Limpar')),
    ...r.map((q) => link(url(`/busca?q=${encodeURIComponent(q)}`), { role: 'option', class: 'sg-rec', onClick: closeSuggest }, icon('clock', 18), h('span', null, q))));
  suggestBox.hidden = false; searchInput.setAttribute('aria-expanded', 'true');
}
function closeSuggest() { sTok++; suggestBox.hidden = true; searchInput.setAttribute('aria-expanded', 'false'); }
function suggestKeys(e) {
  const opts = $$('a', suggestBox); if (suggestBox.hidden || !opts.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.setAttribute('aria-selected', i === sIdx)); opts[sIdx].scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter' && sIdx >= 0) { e.preventDefault(); opts[sIdx].click(); }
  else if (e.key === 'Escape') closeSuggest();
}

// ---------- helpers de UI ----------
function priceText(it) {
  const r = it.pr !== undefined ? it.pr : C.priceRange(it); if (!r) return C.CONSULT;
  return r[0] === r[1] ? C.brl(r[0]) : `a partir de ${C.brl(r[0])}`;
}
function placeholder(it, big = false) {
  const c = catOf(it.c) || {};
  return h('div', { class: 'ph empty', style: { '--c': c.color } }, icon(c.icon || 'box', big ? 84 : 48), h('small', null, 'Foto em breve'));
}
function skeletonGrid(n) { return h('div', { class: 'grid' }, ...Array.from({ length: n }, () => h('div', { class: 'sk-card' }, h('div', { class: 'ph sk' }), h('div', { class: 'sk l' }), h('div', { class: 'sk l s' })))); }
function addToCart(line, label, from, ev) {
  S.cart = C.addLine(S.cart, line); saveCart(); // a operação real vem primeiro; a animação nunca a atrasa
  splash(from, ev); cartPulse(badge.parentElement);
  fly(from?.closest('.card, .pd, .sg')?.querySelector('.ph img, .gal img, .th') || from, badge.parentElement);
  confirmBtn(from); addedToast(line, label); wob(badge.parentElement);
  badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
}
// botão confirma a ação por ~1,3 s (volta sozinho ao rótulo original; não bloqueia novos toques)
function confirmBtn(b) {
  if (!b || !b.classList || !b.isConnected) return;
  const ic = b.classList.contains('sg-add');
  const sp = b.querySelector('.spl'); if (!b._keep) b._keep = [...b.childNodes].filter((n) => n !== sp);
  clearTimeout(b._t); b.classList.add('added'); b.replaceChildren(icon('check', ic ? 20 : 16), ...(ic ? [] : ['Adicionado']), sp);
  b._t = setTimeout(() => { b.classList.remove('added'); b.replaceChildren(...b._keep); b._keep = null; }, 1300);
}
// confirmação discreta: miniatura, nome, quantidade, variação e atalho para o pedido (sem abrir o carrinho nem bloquear a tela)
let addTimer = 0;
function addedToast(line, label) {
  const box = $('#toasts'); if (!box) return;
  const vt = label.includes(' · ') ? label.split(' · ').slice(1).join(' · ') : '', inCart = S.cart.find((l) => l.sku === line.sku)?.qty ?? line.qty;
  const detail = [`${C.fmtQty ? C.fmtQty(inCart) : inCart} no pedido`, vt].filter(Boolean).join(' · ');
  let t = box.querySelector('.added-t');
  if (t && t.dataset.sku === line.sku) { // mesmo produto de novo: atualiza no lugar, sem empilhar nem piscar
    const em = t.querySelector('em'); em.textContent = detail; em.classList.remove('pop'); void em.offsetWidth; em.classList.add('pop');
    t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  } else {
    box.querySelectorAll('.added-t').forEach((x) => x.remove());
    t = h('div', { class: 'toast added-t', role: 'status', dataset: { sku: line.sku } },
      line.img ? h('img', { class: 'at', src: thumb(line.img), alt: '', width: 44, height: 44 }) : h('span', { class: 'at ph' }, icon('box', 22)),
      h('span', { class: 'tx' }, h('small', null, h('span', { class: 'okc', 'aria-hidden': 'true' }, icon('check', 12)), 'Adicionado ao pedido'), h('b', null, line.name), h('em', null, detail)),
      h('button', { type: 'button', class: 'see', onClick: () => { t.remove(); openCart(); } }, 'Ver pedido'), h('i', { class: 'tbar', 'aria-hidden': 'true' }),
      h('img', { class: 'mk mk-cheer at-k', src: '/img/mascote/poses/joinha-cintura.webp', alt: '', width: 327, height: 513, decoding: 'async', 'aria-hidden': 'true' }));
    box.append(t); requestAnimationFrame(() => t.classList.add('in'));
  }
  const bar = t.querySelector('.tbar'); if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
  const hide = () => { removeEventListener('scroll', onScroll); t.classList.remove('in'); setTimeout(() => t.remove(), 250); };
  // quem rola a página já seguiu em frente: o painel sai da frente dos botões dos produtos
  let y0 = scrollY; const onScroll = () => { if (!t.isConnected) return removeEventListener('scroll', onScroll); if (Math.abs(scrollY - y0) > 80) { clearTimeout(addTimer); hide(); } };
  if (t._sc) removeEventListener('scroll', t._sc); t._sc = onScroll;
  setTimeout(() => { y0 = scrollY; addEventListener('scroll', onScroll, { passive: true }); }, 600); // ignora a rolagem que o próprio toque provoca
  clearTimeout(addTimer); addTimer = setTimeout(hide, 3600);
}
// cartão enxuto da API: { id, n, b, c, s, img, nv, pr, v:[primeira variação], f }
// botão "Adicionar" do cartão vira um seletor de quantidade quando o item já está no pedido
function cardAct(it) {
  const v = it.v[0], st = C.stepOf(v.u), act = h('div', { class: 'cact' });
  const idx = () => S.cart.findIndex((l) => l.sku === v.sku);
  const addBtn = h('button', { class: 'btn btn-primary btn-sm quick', onClick: (e) => { addToCart(lineFromCard(it), it.n, e.currentTarget, e); hold = Date.now() + 750; setTimeout(() => { hold = 0; paint(); }, 760); } }, icon('plus', 16), 'Adicionar');
  const val = h('output', { class: 'sv', 'aria-live': 'polite' }), un = h('small', null, C.unitName(v.u));
  const step = (dir) => (e) => {
    const i = idx(); if (i < 0) return; haptic(10);
    const q = S.cart[i].qty, n = Math.round((q + dir * st) * 100) / 100;
    if (dir < 0 && n < st) { S.cart.splice(i, 1); } else S.cart[i].qty = Math.min(99999, n);
    val.classList.remove('bump'); void val.offsetWidth; val.classList.add('bump'); saveCart();
  };
  const minus = h('button', { type: 'button', class: 'sm', onClick: step(-1) }), plus = h('button', { type: 'button', class: 'sp', 'aria-label': `Aumentar quantidade de ${it.n}`, onClick: step(1) }, icon('plus', 18));
  const stp = h('div', { class: 'stp', role: 'group', 'aria-label': `Quantidade de ${it.n} no pedido` }, minus, h('span', { class: 'sq' }, val, un), plus);
  let hold = 0, shown = '';
  function paint() {
    const i = idx();
    if (i < 0) { if (shown !== 'a') { act.classList.remove('has'); act.replaceChildren(addBtn); shown = 'a'; } return; }
    const q = S.cart[i].qty, atMin = q - st < st;
    val.textContent = C.fmtQty(q); minus.replaceChildren(icon(atMin ? 'trash' : 'minus', 18)); minus.setAttribute('aria-label', atMin ? `Remover ${it.n} do pedido` : `Diminuir quantidade de ${it.n}`);
    if (shown !== 's') { act.classList.add('has'); act.replaceChildren(stp); shown = 's'; stp.classList.remove('in'); void stp.offsetWidth; stp.classList.add('in'); }
  }
  const on = () => { if (!act.isConnected) { if (act._seen) document.removeEventListener('kk:cart', on); return; } act._seen = true; if (Date.now() < hold) return; paint(); };
  document.addEventListener('kk:cart', on); paint();
  return act;
}
function card(it, i = 0, eager = false) {
  const c = catOf(it.c) || {}, multi = it.nv > 1, v = it.v[0], txt = priceText(it);
  return h('article', { class: 'card', style: { '--i': i % 12 } },
    h('div', { class: it.img ? 'ph' : 'ph empty', style: { '--c': c.color } }, it.img ? [h('img', { src: thumb(it.img), alt: it.n, loading: eager ? 'eager' : 'lazy', fetchpriority: eager ? 'high' : null, width: 360, height: 360, decoding: 'async' }), it.il ? h('span', { class: 'illus' }, 'Foto ilustrativa') : null] : [icon(c.icon || 'box', 48), h('small', null, 'Foto em breve')]),
    h('div', { class: 'b' }, it.b ? h('span', { class: 'br' }, it.b) : null,
      link(itemUrl(it), { class: 'nm stretch' }, it.n),
      !S.settings.showPrices ? null : h('div', { class: 'pr' }, txt === C.CONSULT ? h('span', { class: 'consult' }, C.CONSULT) : [/^a partir de/i.test(txt) ? [h('small', { class: 'from' }, 'a partir de'), txt.replace(/^a partir de\s*/i, '')] : txt, !multi ? h('small', { class: 'un' }, ` /${C.unitName(v.u)}`) : null]),
      multi ? h('div', { class: 'nopt' }, `${it.nv} opções`) : null,
      !multi && v.bx ? h('div', { class: 'yield' }, `${C.fmtArea(v.bx)} m² por caixa`) : null),
    multi ? h('a', { class: 'btn btn-ghost btn-sm quick', href: itemUrl(it), onClick: (e) => { e.preventDefault(); go(itemUrl(it)); } }, 'Ver opções')
      : cardAct(it));
}
function setMeta(title) { document.title = title ? `${title} | ${S.settings.store}` : `${S.settings.store} | ${S.settings.tagline}`; }
function mark(path) {
  $$('.chip-nav').forEach(a => a.removeAttribute('aria-current'));
  const m = path.match(/^\/categoria\/([^/]+)/); const el = m ? $(`.chip-nav[data-slug="${m[1]}"]`) : (path === '/' || path === '/loja' ? $('#nav-home') : null);
  if (el) { el.setAttribute('aria-current', 'page'); const nv = el.closest('.wrap'); if (nv) nv.scrollTo({ left: el.offsetLeft - nv.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' }); }
}
const failBox = (e) => e?.status === 404
  ? stateBox('search', 'Produto indisponível', 'Este produto saiu de linha ou o link está desatualizado.', link(home(), { class: 'btn btn-primary' }, 'Ver outros produtos'))
  : stateBox('err', 'Não foi possível carregar', 'Verifique sua conexão e tente novamente.', h('button', { class: 'btn btn-primary', onClick: () => render() }, 'Tentar de novo'));

// ---------- roteador ----------
const LEGAL = /^\/(privacidade|cookies|termos|trocas-e-devolucoes|empresa|titular|conformidade)\/?$/;
let nav = 0;
function render() {
  if (!S.settings) return;
  const app = $('#app'), my = ++nav, alive = () => my === nav, full = location.pathname + location.search;
  const path = decodeURIComponent(location.pathname.slice(S.base.length)) || '/';
  const q = new URLSearchParams(location.search);
  let m, node; const prev = S.view; S.view = full;
  app.setAttribute('aria-busy', 'false');
  const isLand = !S.ctx && (path === '/' || path === '');
  document.body.classList.toggle('is-landing', isLand);
  document.body.classList.toggle('is-home', !isLand && (path === '/' || path === '' || path === '/loja'));
  if (!isLand && landNode) { landNode.unmount?.(); landNode = null; }
  if (!S.ctx && (path === '/' || path === '')) { setMeta(''); node = landingView(alive); }
  else if (path === '/' || path === '' || (!S.ctx && path === '/loja')) { setMeta(S.ctx ? S.ctx.title : 'Loja'); node = homeView(alive); }
  else if ((m = path.match(/^\/categoria\/([^/]+)(?:\/([^/]+))?/))) node = listView({ cat: m[1], sub: m[2] && decodeURIComponent(m[2]), q }, alive);
  else if ((m = path.match(/^\/produto\/([^/]+)/))) node = productView(m[1], alive);
  else if (path === '/busca') node = listView({ query: q.get('q') || '', q }, alive);
  else if (LEGAL.test(path)) { node = h('div', { class: 'wrap legal-wrap' }, h('div', { class: 'state' }, 'Carregando…')); import('./legal.js').then(m => { if (!alive()) return; setMeta(m.TITLES[path] || ''); app.replaceChildren(m.legalView(path, { S, link, stateBox, home })); pageIn(app); }).catch(() => alive() && app.replaceChildren(failBox())); }
  else if (path === '/carrinho') { history.replaceState({}, '', home()); node = homeView(alive); openCart(); }
  else node = stateBox('notfound', 'Página não encontrada', 'O endereço pode estar errado ou o produto saiu de linha.', link(home(), { class: 'btn btn-primary' }, 'Voltar ao início'));
  app.replaceChildren(node); mark(path); pageIn(app);
  if (prev !== full) app.focus({ preventScroll: true });
}

// ---------- landing (só na loja principal; módulo carregado sob demanda) ----------
let landMod = null, landNode = null;
function landingView(alive) {
  landNode?.unmount?.();
  const root = h('div', { class: 'lp-boot' }, h('div', { class: 'lp-load' }, h('img', { src: logoSrc(), width: 96, height: 96, alt: 'Carregando' })));
  Promise.all([landMod || import('./landing.js'), new Promise((ok, no) => load('/api/home', alive, ok, no))]).then(([m, d]) => {
    landMod = m; if (!alive()) return;
    landNode = m.mount({ d, S, link, go, wipeTo, url, icon, card, priceText, thumb, itemUrl, C });
    root.replaceWith(landNode);
  }).catch((e) => { if (alive()) root.replaceChildren(failBox(e)); });
  return root;
}

// ---------- home ----------
function homeView(alive) {
  const root = h('div'); root.append(h('div', { class: 'wrap sec' }, skeletonGrid(6)));
  load('/api/home', alive, (d) => { root.replaceChildren(homeContent(d)); }, (e) => { root.replaceChildren(failBox(e)); });
  return root;
}
function homeContent(d) {
  const s = S.settings, cats = d.categories, total = d.total;
  const title = S.ctx ? S.ctx.title : s.heroTitle;
  const intro = S.ctx ? (S.ctx.note || 'Seleção preparada pelo nosso vendedor. Escolha os produtos e finalize pelo WhatsApp.') : s.heroSub;
  const hero = h('section', { class: 'hero' + (S.ctx && !S.ctx.cover && S.ctx.theme ? ' th-' + S.ctx.theme : '') },
    S.ctx?.cover ? h('img', { class: 'cover', src: S.ctx.cover, alt: '', width: 1600, height: 640, fetchpriority: 'low' }) : null,
    h('img', { class: 'hero-k mk mk-point', src: '/img/mascote/poses/joinha-cintura.webp', alt: '', width: 327, height: 513, decoding: 'async' }),
    h('div', { class: 'wrap' }, h('h1', null, title), h('p', null, intro),
      h('div', { class: 'cta' }, h('a', { class: 'btn btn-yellow', href: '#categorias', onClick: (e) => { e.preventDefault(); $('#categorias').scrollIntoView({ behavior: 'smooth' }); } }, 'Explorar produtos', icon('chevd', 18))),
      h('ul', { class: 'facts' }, ...[`${total.toLocaleString('pt-BR')} produtos`, 'Pedido direto no WhatsApp', 'Sem cadastro'].map(t => h('li', null, icon('check', 14), t)))));
  const banners = d.banners?.length ? h('section', { class: 'wrap banners', 'aria-label': 'Destaques' }, h('div', { class: 'strip' }, ...d.banners.map((b, i) => {
    const img = h('img', { src: b.img, alt: b.t, width: 1600, height: 533, loading: i ? 'lazy' : 'eager', decoding: 'async' });
    return b.link ? (b.link.startsWith('/') ? link(url(b.link), { class: 'bn' }, img) : h('a', { class: 'bn', href: b.link, target: '_blank', rel: 'noopener' }, img)) : h('div', { class: 'bn' }, img);
  }))) : null;
  const grid = h('section', { class: 'wrap sec', id: 'categorias' }, h('div', { class: 'sec-h' }, h('h2', null, S.ctx ? 'Categorias da seleção' : 'Categorias')),
    h('div', { class: 'catgrid' }, ...cats.map(c => link(url(`/categoria/${c.slug}`), { class: 'catcard', style: { '--c': c.color } }, c.image ? h('span', { class: 'ic pic' }, h('img', { src: c.image, alt: '', width: 52, height: 52, loading: 'lazy', decoding: 'async' })) : h('span', { class: 'ic' }, icon(c.icon, 26)), h('span', null, h('b', null, c.name), h('small', null, `${c.count.toLocaleString('pt-BR')} ${c.count === 1 ? 'produto' : 'produtos'}`))))));
  const rails = d.rails.slice(0, 2).map(r => rail(r.title, r.items, r.slug ? url(`/categoria/${r.slug}`) : null));
  const all = h('section', { class: 'wrap sec all' }, h('h2', null, 'Catálogo completo'), h('p', null, 'Veja todos os produtos juntos, com busca, filtros e ordenação.'),
    link(url('/busca?todos=1'), { class: 'btn btn-primary' }, `Ver todos os ${total.toLocaleString('pt-BR')} produtos`, icon('chev', 18)));
  return h('div', null, hero, banners, grid, rails.length ? h('div', { class: 'feat' }, ...rails) : null, all);
}
function rail(title, items, href) {
  return h('section', { class: 'wrap sec' }, h('div', { class: 'sec-h' }, h('h2', null, title), href ? link(href, null, 'Ver tudo', icon('chev', 16)) : null), h('div', { class: 'grid lp-grid' }, ...items.map((it, i) => card(it, i))));
}

// ---------- listagem (filtros, ordem e paginação no servidor) ----------
function listView({ cat, sub, query, q }, alive) {
  const c = cat ? catOf(cat) : null;
  if (cat && !c) return stateBox('box', 'Categoria não encontrada', 'Ela pode ter sido removida.', link(home(), { class: 'btn btn-primary' }, 'Voltar ao início'));
  const title = cat ? (sub || c.name) : (query ? `Resultados para “${query}”` : 'Catálogo completo');
  if (cat) setMeta(title); else setMeta(query ? `Busca: ${query}` : 'Catálogo completo');
  const f = { brands: new Set(), min: null, max: null, img: false, sort: null, sub: '' };
  const setQ = (mut) => { const n = new URLSearchParams(location.search); mut(n); history.replaceState({}, '', location.pathname + (n.toString() ? '?' + n : '')); draw(); };
  const wrap = h('div', { class: 'wrap' }), listEl = h('div'), countEl = h('span', { class: 'count', 'aria-live': 'polite' });
  const filtersEl = h('aside', { class: 'filters', 'aria-label': 'Filtros' }), activeEl = h('div', { class: 'active-f', role: 'group', 'aria-label': 'Filtros ativos' }), fbadge = h('i', { class: 'fbadge', hidden: true });
  let facets = { brands: [], subs: [], anyImg: false }, total = 0, page = 1, busy = false, token = 0;
  const sortOf = () => f.sort || 'rel';
  const path = (pg) => {
    const p = new URLSearchParams();
    if (cat) p.set('cat', cat); else p.set('q', query || '');
    if (sub) p.set('sub', sub); if (f.sub && !sub) p.set('fsub', f.sub);
    f.brands.forEach(b => p.append('marca', b));
    if (f.min) p.set('min', f.min); if (f.max) p.set('max', f.max); if (f.img) p.set('foto', '1'); if (f.sort) p.set('ordem', f.sort);
    p.set('page', pg); return '/api/lista?' + p;
  };
  function filterPanel() {
    const chk = (label, n, on, fn) => h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: on, onChange: (e) => fn(e.target.checked) }), label, h('small', null, n));
    const parts = [h('div', { class: 'row', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h3', null, 'Filtros'), h('button', { class: 'btn btn-sm btn-ghost sheet-filters', onClick: () => filtersEl.classList.remove('open') }, 'Fechar'))];
    if (false && cat && !sub && facets.subs.length > 1) parts.push(h('div', null, h('h3', null, 'Subcategoria'), ...facets.subs.map(([n, k]) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'sub', checked: f.sub === n, onChange: () => setQ(u => u.set('sub', n)) }), n, h('small', null, k))), f.sub ? h('button', { class: 'btn btn-sm btn-ghost', style: { marginTop: '6px' }, onClick: () => setQ(u => u.delete('sub')) }, 'Limpar') : null));
    if (facets.brands.length) parts.push(h('div', null, h('h3', null, 'Marca'), ...facets.brands.map(([b, n]) => chk(b, n, f.brands.has(b), (on) => setQ(u => { const cur = new Set(u.getAll('marca')); on ? cur.add(b) : cur.delete(b); u.delete('marca'); cur.forEach(x => u.append('marca', x)); })))));
    if (S.settings.showPrices) parts.push(h('div', null, h('h3', null, 'Preço (R$)'), h('div', { class: 'range' }, h('input', { type: 'number', min: 0, inputmode: 'decimal', placeholder: 'Mín.', value: f.min || '', 'aria-label': 'Preço mínimo', onChange: (e) => setQ(u => e.target.value ? u.set('min', e.target.value) : u.delete('min')) }), h('input', { type: 'number', min: 0, inputmode: 'decimal', placeholder: 'Máx.', value: f.max || '', 'aria-label': 'Preço máximo', onChange: (e) => setQ(u => e.target.value ? u.set('max', e.target.value) : u.delete('max')) }))));
    if (facets.anyImg) parts.push(chk('Somente com foto', '', f.img, (on) => setQ(u => on ? u.set('foto', '1') : u.delete('foto'))));
    parts.push(h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { history.replaceState({}, '', location.pathname + (query != null && !cat ? `?q=${encodeURIComponent(query)}` : '')); filtersEl.classList.remove('open'); draw(); } }, 'Limpar filtros'));
    filtersEl.replaceChildren(...parts);
  }
  // filtros ativos: cada um vira uma etiqueta removível; o botão "Filtros" mostra quantos há
  function paintActive() {
    const tags = [], rm = (fn) => () => setQ(fn), tag = (t, fn) => h('button', { type: 'button', class: 'af', 'aria-label': `Remover filtro ${t}`, onClick: rm(fn) }, t, icon('plus', 14));
    f.brands.forEach((b) => tags.push(tag(b, (u) => { const cur = u.getAll('marca').filter((x) => x !== b); u.delete('marca'); cur.forEach((x) => u.append('marca', x)); })));
    if (f.min || f.max) tags.push(tag(`Preço ${f.min ? 'de R$ ' + f.min : ''}${f.max ? ' até R$ ' + f.max : ''}`.trim(), (u) => { u.delete('min'); u.delete('max'); }));
    if (f.img) tags.push(tag('Só com foto', (u) => u.delete('foto')));
    if (f.sub && !sub) tags.push(tag(f.sub, (u) => u.delete('sub')));
    activeEl.replaceChildren(...tags, tags.length > 1 ? h('button', { type: 'button', class: 'af clr', onClick: () => { history.replaceState({}, '', location.pathname + (query != null && !cat ? `?q=${encodeURIComponent(query)}` : '')); draw(); } }, 'Limpar tudo') : null);
    activeEl.hidden = !tags.length; fbadge.hidden = !tags.length; fbadge.textContent = String(tags.length);
  }
  function emptyBox() {
    return stateBox('search', query ? 'Nenhum produto encontrado' : 'Nada com esses filtros', query ? 'Confira a escrita, procure por uma palavra mais simples (ex.: “cano” ou “tinta”) ou fale com o vendedor.' : 'Remova algum filtro para ver mais produtos.', h('a', { class: 'btn btn-wa', href: C.waUrl(S.settings.whatsapp, `Olá! Não encontrei ${query ? '“' + query + '”' : 'um produto'} na loja virtual. Podem me ajudar?`), target: '_blank', rel: 'noopener' }, icon('whats', 20), 'Perguntar no WhatsApp'));
  }
  function moreBtn(grid, shown) {
    const old = $('.more-wrap', listEl); old?.remove();
    if (shown >= total) return;
    const btn = h('button', { class: 'btn btn-ghost', onClick: async () => {
      if (busy) return; busy = true; btn.disabled = true; btn.textContent = 'Carregando…';
      try { const r = await api(path(page + 1)); page++; grid.append(...r.items.map(card)); moreBtn(grid, (page - 1) * r.size + r.items.length); } catch { btn.disabled = false; btn.textContent = 'Tentar de novo'; }
      busy = false;
    } }, `Mostrar mais (${(total - shown).toLocaleString('pt-BR')})`);
    const mw = h('div', { class: 'more-wrap' }, btn); listEl.append(mw);
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && !busy && btn.isConnected && !btn.disabled) { io.disconnect(); btn.click(); } }, { rootMargin: '700px 0px' }); io.observe(mw); }
  }
  function paintFirst(r, tok) {
    if (tok !== token) return;
    facets = r.facets || facets; total = r.total; page = 1;
    countEl.textContent = `${total.toLocaleString('pt-BR')} ${total === 1 ? 'produto' : 'produtos'}`;
    filterPanel(); paintActive(); listEl.replaceChildren();
    if (!r.items.length) { listEl.append(emptyBox()); return; }
    if (r.via && !r.corrected) listEl.append(h('div', { class: 'fixnote via', role: 'status' }, icon('info', 16), h('span', null, r.via.amb ? [h('b', null, '“' + r.via.term + '”'), ' pode ser mais de um produto. Mostramos o que temos; para refinar: ', ...r.via.options.flatMap((o, i) => [i ? ' · ' : '', link(url('/busca?q=' + encodeURIComponent(o)), { class: 'vopt' }, o)])] : ['Mostrando ', h('b', null, r.via.tec), ' para “' + r.via.term + '”.'])));
    if (r.corrected) listEl.append(h('p', { class: 'fixnote', role: 'status' }, icon('info', 16), h('span', null, 'Não achamos “', query, '”. Mostrando resultados para ', h('b', null, '“' + r.corrected + '”'), '.')));
    const grid = h('div', { class: 'grid' }, ...r.items.map((x, i) => card(x, i, i < 2))); listEl.append(grid); moreBtn(grid, r.items.length);
  }
  function draw() {
    const qq = new URLSearchParams(location.search);
    f.brands = new Set(qq.getAll('marca')); f.min = qq.get('min'); f.max = qq.get('max'); f.img = qq.get('foto') === '1'; f.sort = qq.get('ordem'); f.sub = qq.get('sub') || '';
    const tok = ++token, pth = path(1);
    const sel = $('#ord'); if (sel) sel.value = sortOf();
    const b = takeBoot(pth); if (b) return paintFirst(b, tok);
    if (!listEl.firstChild) listEl.replaceChildren(skeletonGrid(8)); else listEl.style.opacity = .5;
    api(pth).then(r => { listEl.style.opacity = ''; if (alive()) paintFirst(r, tok); }).catch(() => { listEl.style.opacity = ''; if (alive() && tok === token) listEl.replaceChildren(failBox()); });
  }
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Você está em' }, link(home(), null, S.ctx ? 'Início' : 'Loja'), cat ? [icon('chev', 12), link(url(`/categoria/${cat}`), null, c.name)] : null, sub ? [icon('chev', 12), sub] : null);
  const chipList = cat
    ? [link(url(`/categoria/${cat}`), { class: 'chip', 'aria-current': sub ? null : 'true' }, 'Todas'), ...c.subs.map(x => link(url(`/categoria/${cat}/${encodeURIComponent(x.name)}`), { class: 'chip', 'aria-current': sub === x.name ? 'true' : null }, x.name, h('small', null, x.count)))]
    : (!query ? S.categories.map(x => link(url(`/categoria/${x.slug}`), { class: 'chip' }, x.name, h('small', null, x.count))) : []);
  const subs = chipList.length ? h('div', { class: 'subs', role: 'navigation', 'aria-label': cat ? 'Subcategorias' : 'Categorias' }, ...chipList) : null;
  const heroEl = h('header', { class: 'cat-hero', style: { '--c': c ? c.color : null } }, h('div', { class: 'cat-hero-art', 'aria-hidden': 'true' }), h('div', { class: 'wrap' }, crumbs, h('h1', null, title), subs));
  const initialSort = new URLSearchParams(location.search).get('ordem') || 'rel';
  const densKey = 'kk-dens'; let dens = 'g'; try { dens = localStorage.getItem(densKey) || 'g'; } catch { /* sem storage */ }
  const setDens = (d) => { dens = d; listEl.dataset.dens = d; try { localStorage.setItem(densKey, d); } catch { /* sem storage */ } densBtns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === d))); };
  const densBtns = [['g', 'Grade', 'grid'], ['l', 'Lista', 'rows']].map(([k, t, ic]) => [k, h('button', { type: 'button', class: 'dens-b', 'aria-label': t, title: t, onClick: () => setDens(k) }, icon(ic, 18))]);
  const densBox = h('div', { class: 'dens', role: 'group', 'aria-label': 'Modo de exibição' }, ...densBtns.map(([, b]) => b)); setDens(dens);
  const tb = h('div', { class: 'toolbar' }, h('button', { class: 'btn btn-ghost btn-sm sheet-filters', onClick: () => filtersEl.classList.add('open') }, icon('filter', 18), 'Filtros', fbadge), countEl, h('span', { style: { flex: 1 } }), densBox,
    h('label', { class: 'sr', for: 'ord' }, 'Ordenar por'), h('select', { id: 'ord', onChange: (e) => setQ(u => u.set('ordem', e.target.value)) }, ...[['rel', 'Relevância', true], ['nome', 'Nome (A–Z)', true], ['menor', 'Menor preço', S.settings.showPrices], ['maior', 'Maior preço', S.settings.showPrices]].filter(x => x[2]).map(([v, t]) => h('option', { value: v, selected: initialSort === v }, t))));
  wrap.append(...[tb, activeEl, h('div', { class: 'layout' }, filtersEl, listEl)].filter(Boolean));
  draw();
  return h('div', { class: 'list-page' }, heroEl, wrap);
}

// ---------- produto ----------
function productView(id, alive) {
  const root = h('div', { class: 'wrap' }); root.append(h('div', { class: 'pd' }, h('div', { class: 'ph sk', style: { aspectRatio: '1' } }), h('div', { class: 'info' }, h('div', { class: 'sk l' }), h('div', { class: 'sk l s' }))));
  load(`/api/produto/${encodeURIComponent(id)}`, alive, (d) => { if (alive()) root.replaceChildren(...productContent(d.item, d.rel)); }, (e) => { root.replaceChildren(failBox(e)); });
  return root;
}
function productContent(it, relItems) {
  setMeta(it.n);
  const c = catOf(it.c) || {};
  let sel = { ...it.v[0].a }, qty = 1, need = '', resTxt = '';
  const touched = new Set(); let qtyTouched = false, added = false, lastT, lastP;
  const guideEl = h('div', { class: 'guide', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'in' }));
  const buy = h('div'), gal = h('div', { class: 'gal' }), priceEl = h('div'), skuEl = h('div', { class: 'meta' }), optsEl = h('div'), specEl = h('div'), stick = h('div', { class: 'stickybuy', id: 'stickybuy' });
  const cur = () => C.matchVariant(it, sel) || it.v[0];
  const galList = [it.img, ...(it.gal || [])].filter(Boolean);
  let gIdx = 0;
  const picker = it.ax.length ? optionPicker(it, sel, (n, prev, axK) => { sel = n; if (axK) touched.add(axK); for (const a of it.ax) if (prev[a.k] !== n[a.k]) touched.add(a.k); paint(); }) : null;
  function paint() {
    const v = cur(), single = it.v.length === 1, isBox = v.u === 'CX' && v.bx;
    const main = v.img || galList[gIdx] || it.img;
    gal.replaceChildren(main ? h('div', { class: 'ph' }, h('img', { src: main, alt: it.n, width: 900, height: 900, fetchpriority: 'high', decoding: 'async' }), (v.img ? v.il : it.il) ? h('span', { class: 'illus' }, 'Foto ilustrativa — pode variar do produto') : null) : placeholder(it, true),
      galList.length > 1 && !v.img ? h('div', { class: 'thumbs' }, ...galList.map((g, i) => h('button', { class: 'tb', 'aria-label': `Foto ${i + 1}`, 'aria-pressed': i === gIdx, onClick: () => { gIdx = i; paint(); } }, h('img', { src: thumb(g), alt: '', width: 64, height: 64, loading: 'lazy' })))) : null);
    const pv = h('span', { class: 'pv' }, v.p != null ? C.brl(v.p) : ''); if (v.p != null) { countTo(pv, v.p, C.brl, 'pd-p-' + it.id); if (lastP !== undefined && lastP !== v.p) flash(priceEl); } lastP = v.p;
    priceEl.replaceChildren(!S.settings.showPrices ? null : v.p != null ? h('div', { class: 'price' }, pv, h('small', null, ` / ${C.unitName(v.u)}`)) : h('div', { class: 'price' }, h('span', { class: 'consult' }, C.CONSULT)),
      isBox ? h('p', { class: 'yield' }, `Cada caixa contém ${C.fmtArea(v.bx)} m²`) : null,
      !S.settings.showPrices || v.p != null ? null : h('p', { class: 'note', style: { marginTop: '8px' } }, icon('info', 16), v.pend ? 'O valor deste item está em validação pela loja. Envie o pedido e confirmamos o preço pelo WhatsApp.' : 'O vendedor informa o valor quando você enviar o pedido.'));
    skuEl.replaceChildren(h('span', null, `Cód. ${v.sku}`), v.ean ? h('span', null, `EAN ${v.ean}`) : null, h('span', null, `Venda por ${C.unitLabel(v.u).toLowerCase()}`), it.b ? h('span', null, it.b) : null);
    if (picker && !optsEl.firstChild) optsEl.append(h('div', { class: 'opts' }, picker));
    const qtyBlock = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      isBox ? calc(v) : null,
      h('div', { class: 'buyrow' }, qtyControl(v.u, qty, (n) => { qty = n; qtyTouched = true; paintTotal(); updateGuide(); }),
        h('button', { class: 'btn btn-primary', onClick: (e) => { add(e.currentTarget, e); pulse(e.currentTarget); } }, icon('cart', 20), 'Adicionar ao pedido')),
      h('div', { class: 'total-line', id: 'tl' }));
    buy.replaceChildren(qtyBlock);
    function calc(v) {
      const inp = h('input', { type: 'text', inputmode: 'decimal', value: need, placeholder: 'ex.: 25', 'aria-label': 'Área em metros quadrados', id: 'm2need' });
      const go = () => { need = inp.value; const m = parseFloat(String(inp.value).replace(',', '.')); if (!(m > 0)) return; const n = C.boxesFor(m, v.bx); qty = n; resTxt = `Para ${C.fmtArea(m)} m² você precisa de ${n} ${C.unitName('CX', n)} (${C.fmtArea(n * v.bx)} m²).`; paint(); };
      return h('div', { class: 'calc' }, h('label', { for: 'm2need' }, 'Quantos m² você precisa?'), h('div', { class: 'calc-row' }, inp, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: go }, 'Calcular caixas')), h('div', { id: 'calc-res', class: 'calc-out', 'aria-live': 'polite' }, need ? resTxt : ''), h('p', { class: 'note' }, icon('info', 16), 'Vendido por caixa. Calculamos o número de caixas inteiras; confira se precisa de margem para recortes.'));
    }
    function paintTotal() {
      const l = { unit: v.u, price: v.p, qty, bx: v.bx }, t = C.lineTotal(l), ar = C.lineArea(l), subB = h('b', null, t != null ? C.brl(t) : '');
      const sum = () => h('div', { class: 'box-sum' }, h('span', null, 'Quantidade: ', h('b', null, `${C.fmtQty(qty)} ${C.unitName('CX', qty)}`)), h('span', null, 'Área total: ', h('b', null, `${C.fmtArea(ar)} m²`)), t != null ? h('span', null, 'Subtotal: ', subB) : (S.settings.showPrices ? h('span', { style: { color: 'var(--ink-3)' } }, C.CONSULT) : null));
      const tl = $('#tl', buy);
      if (tl) { tl.replaceChildren(isBox ? sum() : (t != null ? h('span', null, 'Subtotal: ', subB) : (S.settings.showPrices ? h('span', { style: { color: 'var(--ink-3)' } }, C.CONSULT) : null))); if (t != null) { countTo(subB, t, C.brl, 'pd-sub-' + it.id); if (lastT !== undefined && lastT !== t) flash(tl); } }
      lastT = t;
      const st = stick.querySelector('#stick-total'); if (st) { if (t != null) countTo(st, t, C.brl, 'pd-stick-' + it.id); else st.textContent = 'Consultar'; }
    }
    stick.replaceChildren(!S.settings.showPrices ? null : h('div', { style: { flex: 1, lineHeight: 1.2 } }, h('small', { style: { color: 'var(--ink-3)', fontWeight: 700 } }, 'Subtotal'), h('div', { id: 'stick-total', style: { fontWeight: 900, fontStyle: 'italic', color: 'var(--blue-700)', fontSize: '18px' } }, '')),
      h('button', { class: 'btn btn-primary', style: S.settings.showPrices ? null : { flex: 1 }, onClick: (e) => { add(e.currentTarget, e); pulse(e.currentTarget); } }, icon('cart', 20), 'Adicionar'));
    paintTotal(); updateGuide();
    const rows = [], vv = cur();
    if (single) for (const [k, val] of Object.entries(it.sp || {})) rows.push([k, val]);
    else { for (const [k, val] of Object.entries(it.cm || {})) rows.push([k, val]); for (const a of it.ax) rows.push([a.l, vv.a[a.k]]); }
    rows.push(['Código (SKU)', vv.sku]); if (vv.ean) rows.push(['Código de barras (EAN)', vv.ean]); if (vv.ref) rows.push(['Referência', vv.ref]);
    rows.push(['Unidade de venda', C.unitLabel(vv.u)]);
    if (it.b) rows.push(['Marca', it.b]); else if (it.bs) rows.push(['Marcas', it.bs.join(', ')]);
    rows.push(['Categoria', `${c.name} › ${it.s}`]);
    const seen = new Set(); for (let i = rows.length - 1; i >= 0; i--) { const k = rows[i][0].toLowerCase().replace(/s$/, ''); if (seen.has(k)) rows.splice(i, 1); else seen.add(k); }
    specEl.replaceChildren(h('section', { class: 'specs' }, h('h2', null, 'Características'), h('dl', null, ...rows.flatMap(([k, val]) => [h('dt', null, k), h('dd', null, val)]))));
    if (it.v.length > 1 && !single) document.title = `${it.n} ${C.variantLabel(it, vv)} | ${S.settings.store}`;
  }
  const add = (from, ev) => { const v = cur(); addToCart(lineFrom(it, v, qty), `${it.n}${it.ax.length ? ' · ' + C.variantLabel(it, v) : ''}`, from, ev); added = true; guideRuns++; updateGuide(); };
  // orientação contextual: uma frase por vez, destaca o próximo controle e some quando o passo é cumprido
  let guideT = 0, guideKey = '';
  function updateGuide() {
    const steps = [...it.ax.filter((a) => !touched.has(a.k)).slice(0, 1).map((a) => ({ k: 'ax' + a.k, t: pick(a.l), tg: () => picker?.group(a.k) })),
      ...(qtyTouched ? [] : [{ k: 'qty', t: 'Defina a quantidade', tg: () => buy.querySelector('.qty') }]), ...(added ? [] : [{ k: 'add', t: qtyTouched ? 'Confira o subtotal e adicione ao pedido' : 'Adicione ao seu pedido', tg: () => buy.querySelector('.buyrow .btn-primary') }])];
    document.querySelectorAll('.pd .nudge').forEach((x) => x.classList.remove('nudge'));
    const quiet = guideRuns >= 2 && !added; // quem já comprou aqui nesta visita não precisa de dicas
    let text = '', ok = false;
    if (added) { text = 'Adicionado ao pedido'; ok = true; } else if (!quiet && steps.length) { text = steps[0].t; steps[0].tg()?.classList.add('nudge'); }
    const inner = guideEl.firstChild;
    if (!text) { guideEl.classList.remove('open'); guideKey = ''; return; }
    if (guideKey !== text) { guideKey = text; inner.replaceChildren(icon(ok ? 'check' : 'info', 16), h('span', null, text)); inner.classList.remove('swap'); void inner.offsetWidth; inner.classList.add('swap'); }
    guideEl.classList.toggle('done', ok); guideEl.classList.add('open');
    if (ok) { clearTimeout(guideT); guideT = setTimeout(() => { guideEl.classList.remove('open'); guideKey = ''; added = false; qtyTouched = true; it.ax.forEach((a) => touched.add(a.k)); }, 2600); }
  }
  const info = h('div', { class: 'info' }, h('nav', { class: 'crumbs', 'aria-label': 'Você está em' }, link(home(), null, S.ctx ? 'Início' : 'Loja'), icon('chev', 12), link(url(`/categoria/${it.c}`), null, c.name), icon('chev', 12), link(url(`/categoria/${it.c}/${encodeURIComponent(it.s)}`), null, it.s)),
    h('h1', null, it.n), it.cm && Object.keys(it.cm).length ? h('p', { style: { fontWeight: 700, color: 'var(--ink-2)', marginTop: '-8px' } }, Object.values(it.cm).join(' · ')) : null, skuEl, priceEl, optsEl, guideEl, buy, h('p', { class: 'note' }, icon('whats', 16), 'Você revisa tudo no carrinho e finaliza pelo WhatsApp. Sem cadastro.'), it.d ? h('p', null, it.d) : null, specEl);
  paint();
  return [h('div', { class: 'pd' }, gal, info), relItems.length ? h('section', { class: 'related' }, h('div', { class: 'sec-h' }, h('h2', null, 'Veja também')), h('div', { class: 'grid lp-grid' }, ...relItems.map((x, i) => card(x, i)))) : null, stick];
}
let guideRuns = 0;
function flash(el) { if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
function pulse(btn) { btn.classList.add('ok'); setTimeout(() => btn.classList.remove('ok'), 700); }

boot();

// ---------- voltar ao topo (aparece depois de rolar bastante; só em listas longas) ----------
{
  const top = h('button', { type: 'button', class: 'to-top', 'aria-label': 'Voltar ao topo', hidden: true, onClick: () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, icon('up', 22));
  document.body.append(top);
  let on = false, tick = false;
  addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; const s = scrollY > innerHeight * 1.6 && !!document.querySelector('.list-page'); if (s !== on) { on = s; top.hidden = !s; top.classList.toggle('on', s); } }); }, { passive: true });
}
