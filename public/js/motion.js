// Camada de movimento da loja: revelação em sequência, barra de progresso, ripple/háptico, voo ao carrinho,
// contagem animada e parallax leve. Tudo via transform/opacity; desligado com prefers-reduced-motion;
// aparelhos modestos recebem a versão enxuta (classe "lite").
import { $, $$ } from './dom.js';

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => mq.matches;
const modest = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
export const lite = () => reduced() || modest;
if (modest) document.documentElement.classList.add('lite');
export const haptic = (ms = 10) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* sem suporte */ } };

// ---------- barra superior: carregando (indeterminada) / progresso de rolagem ----------
let bar, busyN = 0, tk = false;
function ensureBar() { if (!bar) { bar = document.createElement('div'); bar.id = 'kkbar'; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar); } return bar; }
export function busy(on) { busyN = Math.max(0, busyN + (on ? 1 : -1)); ensureBar().classList.toggle('busy', busyN > 0); }
function progress() {
  const b = ensureBar(), max = document.documentElement.scrollHeight - innerHeight;
  b.style.setProperty('--sp', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
}

// ---------- ripple + háptico em controles ----------
const RIPPLE = '.btn,.chip,.chip-nav,.qty button,.xs-btn,.tb,.lp-ghost,.catcard';
addEventListener('pointerdown', (e) => {
  const t = e.target.closest && e.target.closest(RIPPLE + ',.icon-btn,.sw'); if (!t) return;
  if (e.pointerType === 'touch') haptic(6);
  if (lite() || !t.matches(RIPPLE) || t.disabled) return;
  const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
  s.className = 'rp'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  t.append(s); s.addEventListener('animationend', () => s.remove());
}, { passive: true });

// ---------- revelação em sequência (stagger) ----------
const REVEAL = '.card,.catcard,.sec-h,.page-h,.filters,.toolbar,.trust>div,.banners .bn,.pd .gal,.related,.footer .wrap>div,.state';
let io;
function observer() {
  if (io) return io;
  io = new IntersectionObserver((es) => {
    const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
    vis.forEach((e, i) => { const t = e.target; t.style.transitionDelay = Math.min(i, 9) * 55 + 'ms'; t.classList.add('rv-in'); io.unobserve(t); setTimeout(() => { t.style.transitionDelay = ''; }, 1200 + i * 55); });
  }, { rootMargin: '0px 0px -6% 0px', threshold: .08 });
  return io;
}
function split(el) {
  if (el.dataset.split || el.children.length) return; el.dataset.split = '1';
  const words = el.textContent.trim().split(/\s+/); el.setAttribute('aria-label', el.textContent.trim());
  el.replaceChildren(...words.flatMap((w, i) => { const mw = document.createElement('span'); mw.className = 'mw'; mw.setAttribute('aria-hidden', 'true'); const x = document.createElement('i'); x.style.setProperty('--i', i); x.textContent = w; mw.append(x); return [i ? ' ' : '', mw]; }));
}
const PAR = '.hero svg.roof,.gal .ph img,.banners .bn img';
let pars = [];
function pass() {
  const app = $('#app'); if (!app || lite()) return;
  for (const el of $$(REVEAL, app)) if (!el.classList.contains('rv') && !el.closest('.lp') && !el.closest('.drawer')) { el.classList.add('rv'); observer().observe(el); }
  $$('.hero h1', app).forEach(split);
  pars = $$(PAR, app);
}
function parallax() {
  const vh = innerHeight;
  for (const el of pars) { const r = el.getBoundingClientRect(); if (r.bottom < -80 || r.top > vh + 80) continue; el.style.setProperty('--py', Math.max(-36, Math.min(36, (r.top + r.height / 2 - vh / 2) * -.08)).toFixed(1) + 'px'); }
}
export function initMotion() {
  document.documentElement.classList.toggle('rm', reduced());
  ensureBar(); progress();
  const onScroll = () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; progress(); parallax(); }); } };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  const app = $('#app'); let q = 0;
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; pass(); progress(); parallax(); }); }).observe(app, { childList: true, subtree: true });
  pass();
}
// reinicia a animação de entrada da página ao trocar de rota
export function pageIn(el) { if (lite()) return; el.classList.remove('pg'); void el.offsetWidth; el.classList.add('pg'); }

// ---------- voo da imagem até o carrinho ----------
export function wob(el) { if (!el) return; el.classList.remove('wob'); void el.offsetWidth; el.classList.add('wob'); haptic(14); }
export function fly(src, target) {
  if (!target) return;
  if (lite()) return wob(target);
  const a = src && src.getBoundingClientRect(), t = target.getBoundingClientRect();
  if (!a || !a.width || a.bottom < 0 || a.top > innerHeight) return wob(target);
  const el = src.tagName === 'IMG' && src.currentSrc ? Object.assign(document.createElement('img'), { src: src.currentSrc, alt: '' }) : document.createElement('span');
  el.className = 'fly'; const size = Math.min(a.width, a.height, 140);
  el.style.cssText = `left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px`;
  document.body.append(el);
  const dx = t.left + t.width / 2 - (a.left + a.width / 2), dy = t.top + t.height / 2 - (a.top + a.height / 2);
  const an = el.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { offset: .55, transform: `translate(${dx * .55}px,${dy * .3 - 70}px) scale(.55) rotate(8deg)`, opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(.08) rotate(20deg)`, opacity: .3 }], { duration: 720, easing: 'cubic-bezier(.5,0,.25,1)' });
  an.onfinish = () => { el.remove(); wob(target); };
}

// ---------- contagem animada de valores ----------
const prev = new Map();
export function countTo(el, value, fmt, key) {
  const from = prev.get(key); prev.set(key, value);
  if (lite() || from === undefined || from === value) { el.textContent = fmt(value); return; }
  const t0 = performance.now(), dur = 500; el.classList.add('tick');
  const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (value - from) * e); if (p < 1 && el.isConnected) requestAnimationFrame(step); else { el.textContent = fmt(value); el.classList.remove('tick'); } };
  requestAnimationFrame(step);
}
// saída suave de uma linha da lista
export function leave(el, done) { if (lite() || !el) return done(); el.style.height = el.offsetHeight + 'px'; el.classList.add('leaving'); setTimeout(done, 300); }

// ---------- SPLASH ao adicionar: compressão + ondas + gotas, tudo recortado dentro do botão ----------
// Só transform/opacity (compositor). Não bloqueia: o clique já executou a operação real antes de chamar isto.
export function splash(btn, ev) {
  if (!btn || !btn.isConnected) return;
  if (lite()) return;
  const r = btn.getBoundingClientRect(); if (!r.width) return;
  btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93)', offset: .22 }, { transform: 'scale(1.035)', offset: .6 }, { transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' });
  const px = ev && ev.clientX ? Math.max(0, Math.min(r.width, ev.clientX - r.left)) : r.width / 2, py = ev && ev.clientY ? Math.max(0, Math.min(r.height, ev.clientY - r.top)) : r.height / 2;
  btn.classList.add('spl-host');
  const box = document.createElement('span'); box.className = 'spl'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = `left:${px}px;top:${py}px`;
  const reach = Math.hypot(Math.max(px, r.width - px), Math.max(py, r.height - py));
  const ring = document.createElement('i'); ring.className = 'spl-ring'; box.append(ring);
  ring.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: .75 }, { transform: `translate(-50%,-50%) scale(${(reach * 2) / 24})`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
  const N = 7, anims = [];
  for (let k = 0; k < N; k++) {
    const d = document.createElement('i'); d.className = 'spl-dot' + (k % 2 ? ' y' : ''); box.append(d);
    const a = (Math.PI * 2 * k) / N + (Math.random() - .5) * .6, dist = Math.min(34, reach * .5) * (.7 + Math.random() * .5);
    anims.push(d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { offset: .5, opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px),calc(-50% + ${Math.sin(a) * dist}px)) scale(1)`, opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }));
  }
  btn.append(box);
  setTimeout(() => { box.remove(); }, 680);
}
// o carrinho reage: onda azul/amarela que nasce no ícone
export function cartPulse(el) { if (!el || lite()) return; el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
