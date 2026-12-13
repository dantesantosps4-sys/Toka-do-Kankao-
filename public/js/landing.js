// Landing cinematográfica da Toca do Kankão (carregada só na página inicial da loja principal).
// Sem bibliotecas: CSS 3D + IntersectionObserver + um único laço rAF para rolagem/parallax.
// Direção de arte: o universo da obra — piso cerâmico em perspectiva, telhado da logo, fita métrica, placas de porcelanato.
import { h } from './dom.js';
import { pose, heroFigure, playOnView } from './mascote.js';
import { mount3d } from './mascot3d.js';
import { with3d } from './k3d.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function mount(ctx) {
  const { d, S, link, go, url, icon, card, priceText, thumb, itemUrl, C } = ctx;
  const s = S.settings, cats = d.categories || [], total = d.total || 0;
  const shown = cats.filter((c) => !/^revis[aã]o pendente$/i.test(c.name.trim()));
  const rm = reduced();
  const cleanups = [];
  const root = h('div', { class: 'lp' + (rm ? ' lp-static' : '') });

  // ---------- transição para o catálogo (rápida: ~0,45 s) ----------
  const toCatalog = (e, to) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const href = to || url('/loja');
    if (rm) return go(href);
    const x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
    const ws = ['y', 'r', 'b'].map((k) => h('div', { class: 'lp-wipe ' + k, style: { '--x': x + 'px', '--y': y + 'px' } }));
    document.body.append(...ws); document.body.classList.add('is-leaving');
    requestAnimationFrame(() => requestAnimationFrame(() => ws.forEach((w) => w.classList.add('go'))));
    setTimeout(() => { go(href); document.body.classList.remove('is-leaving'); requestAnimationFrame(() => { ws.forEach((w) => w.classList.add('out')); setTimeout(() => ws.forEach((w) => w.parentNode && w.parentNode.removeChild(w)), 520); }); }, 520);
  };
  const wlink = (href, props, ...kids) => h('a', { href, ...props, onClick: (e) => toCatalog(e, href) }, ...kids);
  const ctaBtn = (label, cls = '') => {
    const a = h('a', { class: `lp-cta ${cls}`, href: url('/loja'), onClick: (e) => toCatalog(e) }, h('span', { class: 'fill' }), h('span', { class: 'tx' }, label), h('span', { class: 'ar' }, icon('chev', 22)));
    if (fine() && !rm) {
      a.addEventListener('pointermove', (e) => { const r = a.getBoundingClientRect(); a.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + 'px'); a.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * .28).toFixed(1) + 'px'); });
      a.addEventListener('pointerleave', () => { a.style.setProperty('--mx', '0px'); a.style.setProperty('--my', '0px'); });
    }
    return a;
  };

  // ---------- 1. HERO ----------
  const words = String(s.tagline || 'Tudo para construção').toUpperCase().split(/\s+/).filter(Boolean);
  const last = words.length > 1 ? words.pop() : null, lines = last ? [words.join(' '), last] : [words.join(' ')];
  const len = Math.max(...lines.map(l => l.length));
  const title = h('h1', { class: 'lp-title', style: { '--len': len } }, ...lines.map((ln, li) => h('span', { class: 'ln' + (li ? ' y' : '') },
    ...ln.split(' ').flatMap((w, wi) => [wi ? ' ' : null, h('span', { class: 'mw' }, h('i', { style: { '--i': li * 2 + wi } }, w))]))));
  const picks = [];
  for (const r of d.rails || []) { const it = r.items.find(x => x.img && !x.il); if (it && picks.length < 3) picks.push(it); }
  // fundo branco da foto -> transparente (preenchimento a partir das bordas; só no hero, imagens do mesmo domínio)
  const cutout = (img) => {
    const run = () => {
      try {
        const W = 240, H = 240, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
        const k = Math.min(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, hh = img.naturalHeight * k; g.drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh);
        const im = g.getImageData(0, 0, W, H), d = im.data, seen = new Uint8Array(W * H), st = [];
        const white = (i) => d[i + 3] < 8 || Math.min(d[i], d[i + 1], d[i + 2]) >= 236;
        for (let x = 0; x < W; x++) { st.push(x, (H - 1) * W + x); } for (let y = 0; y < H; y++) { st.push(y * W, y * W + W - 1); }
        while (st.length) { const p = st.pop(); if (seen[p]) continue; const i = p * 4; if (!white(i)) continue; seen[p] = 1; const x = p % W; if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (p >= W) st.push(p - W); if (p < W * (H - 1)) st.push(p + W); }
        for (let p = 0; p < W * H; p++) { const i = p * 4; if (seen[p]) d[i + 3] = 0; else if (Math.min(d[i], d[i + 1], d[i + 2]) > 205 && ((p % W > 0 && seen[p - 1]) || (p % W < W - 1 && seen[p + 1]) || (p >= W && seen[p - W]) || (p < W * (H - 1) && seen[p + W]))) d[i + 3] = 110; }
        g.putImageData(im, 0, 0); cv.className = 'cut'; cv.setAttribute('aria-hidden', 'true'); img.replaceWith(cv);
      } catch { /* mantém a foto original */ }
    };
    if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true });
  };
  const floats = picks.map((it, i) => {
    const el = link(itemUrl(it), { class: `lp-prod p${i}`, 'data-depth': [1.1, .7, 1.5, .9][i], 'aria-label': it.n },
      h('span', { class: 'pic' }, h('img', { src: thumb(it.img), alt: '', width: 220, height: 220, decoding: 'async', loading: 'eager', crossorigin: 'anonymous' })),
      h('span', { class: 'nm' }, it.n), S.settings.showPrices ? h('span', { class: 'pr' }, priceText(it)) : null);
    el.classList.add('free'); cutout(el.querySelector('img'));
    return el;
  });
  // Abertura SEMPRE reproduzida a cada montagem da landing (acesso direto, link, navegação interna, voltar, atualizar):
  // nada de "primeira visita" em sessionStorage/localStorage. A sequência é disparada por .ready (ver play()).
  const mascot = h('div', { class: 'lp-k', 'aria-hidden': 'true' }, h('i', { class: 'sh' }), h('span', { class: 'kb' }, heroFigure()), h('div', { class: 'k3d', id: 'k3d-hero' }));
  const roof = h('div', { class: 'lp-roof', 'aria-hidden': 'true' });
  roof.innerHTML = '<svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" focusable="false"><path class="r1" d="M30 290 L300 40 L570 290" pathLength="100"/><path class="r3" d="M80 262 L300 76 L520 262" pathLength="100"/><path class="r2" d="M300 40 L440 40" pathLength="100"/></svg>';
  const tape = h('div', { class: 'lp-tape', 'aria-hidden': 'true' }, h('div', { class: 'in' }));
  const qs = (q) => go(url(`/busca?q=${encodeURIComponent(q)}`));
  const qin = h('input', { type: 'search', name: 'q', placeholder: 'O que você precisa?', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': 'Buscar produtos' });
  const searchBox = h('div', { class: 'lp-find', 'data-r': '', style: { '--d': '.62s' } },
    h('form', { role: 'search', onSubmit: (e) => { e.preventDefault(); const q = qin.value.trim(); if (q) qs(q); else qin.focus(); } }, icon('search', 22), qin, h('button', { type: 'submit' }, 'Buscar')),
    h('div', { class: 'chips', 'aria-label': 'Buscas rápidas' }, ...['cimento', 'tinta', 'porcelanato', 'torneira', 'fio', 'cano'].map((t) => wlink(url(`/busca?q=${t}`), { class: 'chip' }, t))));
  const props = h('div', { class: 'lp-props', 'aria-hidden': 'true' });
  props.innerHTML = `
  <svg class="pr lamp" viewBox="0 0 80 120"><g class="gl"><circle cx="40" cy="42" r="38"/></g><path d="M24 44a16 16 0 1 1 32 0c0 8-5 11-8 18H32c-3-7-8-10-8-18z" fill="#FFE30F"/><path d="M33 70h14M34 77h12M36 84h8" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M33 40l7 10 7-10" stroke="#0B0B48" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>
  <svg class="pr tap" viewBox="0 0 120 150"><path d="M0 26h62a30 30 0 0 1 30 30v6H72v-6a10 10 0 0 0-10-10H0z" fill="#C9CCF5"/><rect x="62" y="56" width="30" height="16" rx="4" fill="#9EA3E8"/><rect x="40" y="8" width="8" height="18" fill="#FFE30F"/><rect x="28" y="2" width="32" height="8" rx="4" fill="#C8101A"/><circle class="d d1" cx="77" cy="84" r="5" fill="#6FD0FF"/><circle class="d d2" cx="77" cy="84" r="5" fill="#6FD0FF"/><circle class="d d3" cx="77" cy="84" r="5" fill="#6FD0FF"/></svg>
  <svg class="pr bucket" viewBox="0 0 120 130"><path d="M16 38h88l-10 82H26z" fill="#1818B4" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><ellipse cx="60" cy="38" rx="44" ry="10" fill="#FFE30F"/><path class="dr" d="M26 40v22a6 6 0 0 0 12 0V44M70 44v32a6 6 0 0 0 12 0V44" fill="#FFE30F"/><rect x="34" y="70" width="52" height="26" rx="6" fill="#fff"/><path d="M42 84h36" stroke="#C8101A" stroke-width="5" stroke-linecap="round"/><path d="M20 38c0-30 80-30 80 0" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/></svg>`;
  const hero = h('section', { class: 'lp-hero', 'aria-label': 'Apresentação' },
    h('div', { class: 'lp-glow', 'aria-hidden': 'true' }),
    h('div', { class: 'lp-floor', 'aria-hidden': 'true' }, h('div', { class: 'tiles' })),
    h('div', { class: 'lp-slab a', 'aria-hidden': 'true' }), h('div', { class: 'lp-slab b', 'aria-hidden': 'true' }), h('div', { class: 'lp-slab c', 'aria-hidden': 'true' }),
    roof, tape, props, mascot,
    h('div', { class: 'lp-hero-in' },
      h('p', { class: 'lp-kicker', 'data-r': '' }, h('span', { class: 'dot' }), 'Monsenhor Tabosa – CE · ' + total.toLocaleString('pt-BR') + ' produtos'),
      title,
      h('p', { class: 'lp-sub', 'data-r': '', style: { '--d': '.55s' } }, s.heroSub || 'Milhares de itens para construção e acabamento. Monte seu pedido e finalize direto no WhatsApp.'),
      searchBox,
      h('div', { class: 'lp-actions', 'data-r': '', style: { '--d': '.7s' } }, ctaBtn('EXPLORAR CATÁLOGO'),
        h('a', { class: 'lp-ghost', href: C.waUrl(s.whatsapp, 'Olá! Vim pelo site da loja.'), target: '_blank', rel: 'noopener' }, icon('whats', 20), 'Falar no WhatsApp'))),
    h('div', { class: 'lp-floats' }, ...floats),
    h('a', { class: 'lp-scroll', href: '#lp-uni', 'aria-label': 'Rolar para baixo', onClick: (e) => { e.preventDefault(); document.getElementById('lp-uni')?.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' }); } }, h('span', null, 'ROLE'), h('i')));

  // ---------- 2. UNIVERSO: marquee + números ----------
  const names = shown.map(c => c.name.toUpperCase());
  const mq = (cls, list) => h('div', { class: 'lp-mq ' + cls, 'aria-hidden': 'true' }, h('div', { class: 'tk' }, ...[...list, ...list, ...list].map((n, i) => h('span', { class: i % 2 ? 'o' : '' }, n, h('em', null, '✦')))));
  const counter = (n, label) => h('div', { class: 'lp-num', 'data-r': '' }, h('b', { 'data-count': n }, n.toLocaleString('pt-BR')), h('span', null, label));
  const uni = h('section', { class: 'lp-uni', id: 'lp-uni' },
    mq('m1', names), mq('m2', [...names].reverse()),
    with3d(h('img', { class: 'lp-uni-k', src: '/img/mascote/furadeira.webp', alt: '', width: 640, height: 819, loading: 'lazy', decoding: 'async' }), 'clip:presentProduct'),
    h('div', { class: 'lp-wrap lp-uni-in' },
      h('div', { class: 'lp-uni-t' }, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'O universo da construção'),
        h('h2', { 'data-r': '', style: { '--d': '.08s' } }, 'Da fundação ao acabamento, tudo em um só lugar.'),
        h('p', { 'data-r': '', style: { '--d': '.16s' } }, s.heroTitle || 'A obra dos seus sonhos é garantida')),
      h('div', { class: 'lp-nums' }, counter(total, 'produtos cadastrados'), counter(shown.length, 'categorias'), h('div', { class: 'lp-num', 'data-r': '' }, h('b', null, 'WhatsApp'), h('span', null, 'pedido direto, sem cadastro')))));

  // ---------- 3. CATEGORIAS (grade compacta; sem carrossel cortado) ----------
  const panels = shown.map((c) => wlink(url(`/categoria/${c.slug}`), { class: 'lp-cat', 'data-r': '', style: { '--c': c.color } },
    h('span', { class: 'ic' }, c.image ? h('img', { src: c.image, alt: '', width: 96, height: 96, loading: 'lazy', decoding: 'async' }) : icon(c.icon || 'box', 28)),
    h('span', { class: 'tx' }, h('b', null, c.name), h('small', null, `${(c.count ?? 0).toLocaleString('pt-BR')} produtos`)), h('span', { class: 'go' }, icon('chev', 18))));
  const pin = h('section', { class: 'lp-cats', id: 'lp-categorias', 'aria-label': 'Categorias' }, h('div', { class: 'lp-wrap' },
    h('div', { class: 'lp-hd' }, h('div', null, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Compre por categoria'), h('h2', { 'data-r': '' }, 'Escolha por onde começar')), with3d(pose('boas-vindas-bracos', { a: 'point', cls: 'lp-hd-k', view: true }), 'clip:welcome')), h('div', { class: 'lp-catgrid' }, ...panels)));

  // ---------- 4. DESTAQUES (produtos reais e ativos) ----------
  const railSec = (r) => h('section', { class: 'lp-wrap lp-rail', 'data-r': '' },
    h('div', { class: 'lp-sec-h' }, h('h2', null, r.title), r.slug ? wlink(url(`/categoria/${r.slug}`), null, 'Ver tudo', icon('chev', 16)) : null),
    h('div', { class: 'grid lp-grid' }, ...r.items.slice(0, 8).map((it, i) => card(it, i))));
  const allRails = (d.rails || []).filter((r) => r.items.length);
  const feat = h('section', { class: 'lp-feat', id: 'lp-destaques' }, h('div', { class: 'lp-wrap' }, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Destaques da loja')), ...allRails.slice(0, 2).map(railSec));
  const more = h('section', { class: 'lp-more', 'aria-label': 'Mais seleções' }, h('div', { class: 'lp-wrap' }, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Mais para a sua obra')), ...allRails.slice(2, 4).map(railSec),
    h('div', { class: 'lp-wrap lp-more-cta', 'data-r': '' }, ctaBtn('VER TODO O CATÁLOGO')));
  // ---------- parede sendo erguida (divisor) ----------
  const wall = h('div', { class: 'lp-wall', 'data-wall': '', 'aria-hidden': 'true' }, ...[0, 1].map((r) => h('div', { class: 'row r' + r }, ...Array.from({ length: 30 }, (_, i) => h('i', { style: { '--i': (i * 7 + r * 3) % 30, '--k': (i + r) % 5 } })))));
  // ---------- divisores em telhado ----------
  const roofDiv = (prev, cur) => h('div', { class: 'lp-rf', 'data-rf': '', 'aria-hidden': 'true', style: { '--p': prev, '--c': cur } });
  const rf1 = roofDiv('var(--brand-accent,#FFE30F)', '#fff');
  const rf2 = roofDiv('#fff', 'var(--bg)');
  const rf3 = roofDiv('#fff', 'var(--blue)');
  const rf4 = roofDiv('var(--bg)', '#fff');
  // ---------- âncoras integradas ao cabeçalho (sem barra extra; só telas largas) ----------
  const anchors = [['lp-categorias', 'Categorias'], ['lp-destaques', 'Destaques'], ['lp-como', 'Como comprar'], ['lp-loja', 'Loja']];
  const jump = (id) => (e) => { e.preventDefault(); const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' }); };
  const alinks = anchors.map(([id, t]) => h('a', { href: '#' + id, 'data-id': id, onClick: jump(id) }, t));
  const hnav = h('nav', { class: 'lp-hnav', 'aria-label': 'Seções da página' }, ...alinks);
  const hwrap = document.querySelector('.header .wrap');
  if (hwrap) { const cart = hwrap.lastElementChild; hwrap.insertBefore(hnav, cart); cleanups.push(() => hnav.remove()); }
  // ---------- 4b. OFERTA (regra real do checkout: pagamento à vista) ----------
  const deal = h('section', { class: 'lp-deal', id: 'lp-oferta', 'aria-label': 'Condição à vista' }, h('div', { class: 'lp-wrap lp-deal-in' },
    h('div', { class: 'lp-pctw', 'data-r': '', 'aria-hidden': 'true' }, h('div', { class: 'lp-pct' }, h('b', { 'data-count': 20 }, '20'), h('span', null, '%')), h('div', { class: 'lp-tag' }, h('i'), h('span', null, 'À VISTA'))),
    h('div', { class: 'lp-deal-t' }, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Pagamento à vista'),
      h('h2', { 'data-r': '', style: { '--d': '.08s' } }, 'Desconto de 20% no pedido à vista.'),
      h('p', { 'data-r': '', style: { '--d': '.16s' } }, 'Escolha "À vista" na finalização e o desconto aparece no resumo do pedido. Condições confirmadas no atendimento.'),
      h('div', { 'data-r': '', style: { '--d': '.24s' } }, ctaBtn('MONTAR MEU PEDIDO')))));

  // ---------- 4c. COMO COMPRAR (sequência real do site) ----------
  const steps = [['search', 'Encontre', 'Busque pelo nome popular ou navegue pelas categorias.'], ['cart', 'Monte o pedido', 'Escolha marca, medida e quantidade e adicione ao carrinho.'], ['whats', 'Finalize no WhatsApp', 'Retire na loja ou combine a entrega; a conversa já chega pronta.']];
  const how = h('section', { class: 'lp-how', id: 'lp-como', 'aria-label': 'Como comprar' }, h('div', { class: 'lp-wrap' },
    h('div', { class: 'lp-hd' }, h('div', null, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Como comprar'), h('h2', { 'data-r': '' }, 'Do catálogo ao balcão em 3 passos')), with3d(pose('celular', { a: 'point', cls: 'lp-hd-k', view: true }), 'clip:point')),
    h('ol', { class: 'lp-steps' }, ...steps.map(([ic, t, d], i) => h('li', { 'data-r': '', style: { '--d': `${i * .12}s` } }, h('span', { class: 'sn' }, String(i + 1)), h('span', { class: 'ic' }, icon(ic, 26)), h('b', null, t), h('span', { class: 'tx' }, d))))));

  // ---------- 5. INSTITUCIONAL (textos vêm das configurações do painel) ----------
  const inst = h('section', { class: 'lp-inst', id: 'lp-loja' }, h('div', { class: 'lp-wrap lp-inst-in' },
    h('div', null, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Sobre a loja'),
      h('h2', { 'data-r': '', style: { '--d': '.08s' } }, s.store || 'Toca do Kankão'),
      h('p', { class: 'big', 'data-r': '', style: { '--d': '.16s' } }, `${s.tagline}. ${s.heroSub || ''}`.trim())),
    h('ul', { class: 'lp-info' },
      h('li', { 'data-r': '', style: { '--d': '.1s' } }, icon('pin', 22), h('div', null, h('b', null, 'Endereço'), s.address)),
      h('li', { 'data-r': '', style: { '--d': '.2s' } }, icon('clock', 22), h('div', null, h('b', null, 'Horário'), s.hours)),
      h('li', { 'data-r': '', style: { '--d': '.3s' } }, icon('whats', 22), h('div', null, h('b', null, 'Atendimento'), 'Monte o pedido no site e finalize direto no WhatsApp.')),
      h('li', { class: 'lp-visit', 'data-r': '', style: { '--d': '.4s' } }, h('a', { class: 'btn btn-primary', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address || ''), target: '_blank', rel: 'noopener' }, icon('pin', 18), 'Como chegar'),
        h('a', { class: 'btn btn-ghost', href: C.waUrl(s.whatsapp, 'Olá! Vim pelo site da loja.'), target: '_blank', rel: 'noopener' }, icon('whats', 18), 'WhatsApp'),
        s.instagram ? h('a', { class: 'btn btn-ghost', href: 'https://instagram.com/' + String(s.instagram).replace(/^@/, ''), target: '_blank', rel: 'noopener' }, icon('insta', 18), 'Instagram') : null))));

  // ---------- 5b. QUEM ESTÁ À FRENTE (somente o proprietário; imagem oficial sem alterações) ----------
  const own = h('section', { class: 'lp-own', id: 'lp-proprietario', 'aria-labelledby': 'lp-own-h' }, h('div', { class: 'lp-wrap lp-own-in' },
    h('figure', { class: 'lp-own-fig', 'data-r': '' },
      h('i', { class: 'lp-own-sq', 'aria-hidden': 'true' }), h('i', { class: 'lp-own-rf', 'aria-hidden': 'true' }),
      h('img', { src: '/img/tiberio-720.webp?v=1', srcset: '/img/tiberio-720.webp?v=1 720w, /img/tiberio.webp?v=1 1404w', sizes: '(min-width:900px) 520px, 90vw', width: 1404, height: 1536, alt: 'Tibério Carvalho Melo, proprietário da Toca do Kankão, com os braços cruzados e uniforme da loja', loading: 'lazy', decoding: 'async' })),
    h('div', { class: 'lp-own-t' },
      h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Quem está à frente da Toca do Kankão'),
      h('h2', { id: 'lp-own-h', 'data-r': '', style: { '--d': '.08s' } }, 'Tibério Carvalho Melo'),
      h('p', { class: 'role', 'data-r': '', style: { '--d': '.14s' } }, h('span', null, 'Proprietário da Toca do Kankão')),
      h('p', { class: 'tx', 'data-r': '', style: { '--d': '.22s' } }, 'À frente da Toca do Kankão está Tibério Carvalho Melo, responsável pela condução da empresa.'),
      h('p', { class: 'tx', 'data-r': '', style: { '--d': '.3s' } }, 'A loja atua no comércio de materiais de construção em Monsenhor Tabosa, Ceará, oferecendo uma estrutura voltada às necessidades de quem constrói e reforma.'),
      h('ul', { class: 'chips', 'data-r': '', style: { '--d': '.38s' } }, h('li', null, icon('pin', 16), 'Monsenhor Tabosa, Ceará'), h('li', null, icon('home', 16), 'Materiais de construção'))),
    h('p', { class: 'lp-own-leg', 'data-r': '', style: { '--d': '.45s' } }, h('span', null, 'TIBERIO CARVALHO MELO LTDA.'), h('span', null, 'CNPJ 06.139.129/0001-61 (matriz)'))));

  // ---------- 6. CHAMADA FINAL ----------
  const fin = h('section', { class: 'lp-final' }, h('div', { class: 'lp-final-roof', 'aria-hidden': 'true' }), with3d(h('img', { class: 'lp-final-k', src: '/img/mascote/festa.webp', alt: '', width: 640, height: 796, loading: 'lazy', decoding: 'async' }), 'clip:celebratePurchase'),
    h('div', { class: 'lp-wrap' }, h('p', { class: 'lp-eyebrow', 'data-r': '' }, 'Pronto para a sua obra?'),
      h('h2', { 'data-r': '', style: { '--d': '.08s' } }, 'Monte seu pedido agora.'),
      h('div', { 'data-r': '', style: { '--d': '.2s' } }, ctaBtn('EXPLORAR CATÁLOGO', 'xl'))));

  root.append(hero, uni, pin, feat, wall, ...(S.settings.showPrices ? [deal] : []), more, rf1, how, rf2, inst, rf4, own, rf3, fin);
  // títulos de seção: revelação por máscara, palavra por palavra
  root.querySelectorAll('h2[data-r]').forEach((el) => {
    if (el.children.length) return; el.removeAttribute('data-r'); el.dataset.m = '';
    const ws = el.textContent.trim().split(/\s+/); el.setAttribute('aria-label', el.textContent.trim());
    el.replaceChildren(...ws.flatMap((w, i) => [i ? ' ' : null, h('span', { class: 'mw', 'aria-hidden': 'true' }, h('i', { style: { '--i': i } }, w))]));
  });
  [...(S.settings.showPrices ? [deal] : []), inst, fin].forEach((el) => { el.classList.add('lp-cur'); el.dataset.cur = ''; });

  // ---------- motor de animação (só quando há movimento permitido) ----------
  // revelação por entrada na tela
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.dataset.count) countUp(e.target); } }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  const arm = () => { root.querySelectorAll('[data-r],[data-m],[data-cur],[data-count],[data-wall],[data-rf]').forEach(el => { io.observe(el); }); };
  function countUp(el) {
    const to = +el.dataset.count; if (rm || !to) return; const t0 = performance.now(), dur = 1300;
    const step = (t) => { const p = clamp((t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e).toLocaleString('pt-BR'); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  }
  cleanups.push(() => io.disconnect());

  // pausa as animações contínuas do hero quando ele sai da tela
  const hio = new IntersectionObserver(([e]) => { hero.classList.toggle('paused', !e.isIntersecting); }, { threshold: 0 });
  hio.observe(hero); cleanups.push(() => hio.disconnect());

  let ticking = false, px = 0, py = 0, tx = 0, ty = 0, rafPtr = 0;
  const layout = () => { onScroll(); };
  const onScroll = () => {
    ticking = false; const vh = innerHeight, y = scrollY;
    // hero: parallax por camadas e saída suave
    const hp = clamp(y / (vh * 1.1)); hero.style.setProperty('--hp', hp.toFixed(3));
    // marquee em sentidos opostos
    const ur = uni.getBoundingClientRect(); const up = (vh - ur.top) / (vh + ur.height); uni.style.setProperty('--mq', (up * 520).toFixed(1));
  };
  const aio = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) alinks.forEach((a) => a.classList.toggle('on', a.dataset.id === e.target.id)); }, { rootMargin: '-35% 0px -60% 0px' });
  anchors.forEach(([id]) => { const t = document.getElementById(id) || root.querySelector('#' + id); if (t) aio.observe(t); }); cleanups.push(() => aio.disconnect());
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  if (!rm) {
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', layout);
    cleanups.push(() => { removeEventListener('scroll', req); removeEventListener('resize', layout); });
    // parallax do ponteiro no hero (somente mouse)
    if (fine()) {
      const move = (e) => { tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; if (!rafPtr) rafPtr = requestAnimationFrame(tick); };
      const tick = () => { px += (tx - px) * .08; py += (ty - py) * .08; hero.style.setProperty('--px', px.toFixed(3)); hero.style.setProperty('--py', py.toFixed(3)); rafPtr = (Math.abs(tx - px) + Math.abs(ty - py) > .002 && document.body.contains(hero)) ? requestAnimationFrame(tick) : 0; };
      hero.addEventListener('pointermove', move); cleanups.push(() => hero.removeEventListener('pointermove', move));
    }
  }
  if (fine() && !rm) root.querySelectorAll('.lp-steps li,.lp-info li').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--ry', (((e.clientX - r.left) / r.width - .5) * 9).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((.5 - (e.clientY - r.top) / r.height) * 7).toFixed(2) + 'deg'); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });
  cleanups.push(playOnView(root));
  // Sequência de abertura (fundo/telhado → identidade → mascote acenando → título → textos e CTAs → categorias).
  // play() reinicia tudo a partir do estado inicial; roda ao montar e quando o navegador restaura a página do cache
  // (voltar/avançar usa bfcache e NÃO remonta a landing). Não depende de nenhum indicador de "primeira visita".
  const play = () => {
    root.classList.remove('ready'); void root.offsetWidth;
    requestAnimationFrame(() => { arm(); layout(); requestAnimationFrame(() => root.classList.add('ready')); });
  };
  const onShow = (e) => { if (e.persisted && document.body.contains(root)) { scrollTo(0, 0); play(); } };
  addEventListener('pageshow', onShow); cleanups.push(() => removeEventListener('pageshow', onShow));
  play();
  // Mascote 3D (GLB oficial): substitui a figura 2D só depois de carregado; se o aparelho não puder, o 2D continua.
  { const slot = root.querySelector('#k3d-hero'), box = root.querySelector('.lp-k'); let hd = null, gone = false;
    slot.addEventListener('mk3d:attach', () => box.classList.add('has3d')); slot.addEventListener('mk3d:detach', () => box.classList.remove('has3d'));
    cleanups.push(() => { gone = true; hd?.unmount(); });
    mount3d(slot, { react: 'welcome' }).then((r) => { if (gone || !r) { r?.unmount(); return; } hd = r; }); }
  root.unmount = () => cleanups.forEach(f => f());
  return root;
}
