// Sistema do mascote (cancão): poses oficiais + animações reutilizáveis.
// Todas as imagens ficam em /img/mascote (webp com fundo transparente). As animações usam só transform/opacity
// (classes .mk-* em app.css) e são desligadas por prefers-reduced-motion (fica a pose estática).
import { h } from './dom.js';

const BASE = '/img/mascote/';
// pose -> [largura, altura] reais do arquivo (evita deslocamento de layout)
export const POSES = {
  'boas-vindas-bracos': [396, 512], 'joinha-cintura': [327, 513], apontando: [416, 511], tijolo: [362, 514],
  prancheta: [310, 481], 'carrinho-de-mao': [395, 506], celular: [366, 506], 'bracos-cruzados': [319, 510],
};
// animação por contexto: in (entrada) · point (apresenta) · cheer (comemora) · search (procura) · idle (respira)
export const pose = (name, { a = 'in', cls = '', eager = false, view = false } = {}) => {
  const [w, hh] = POSES[name];
  return h('img', { class: `mk mk-${a}${view ? ' mk-v' : ''}${cls ? ' ' + cls : ''}`, src: `${BASE}poses/${name}.webp`, alt: '', width: w, height: hh, decoding: 'async', loading: eager ? 'eager' : 'lazy', 'aria-hidden': 'true' });
};

// Mascote da abertura: corpo + asa em camadas separadas (a asa acena girando no ombro; o corpo respira e inclina).
// As duas camadas têm a mesma geometria do recorte original, então em repouso formam a imagem oficial inteira.
export const heroFigure = () => h('span', { class: 'mk-fig' },
  h('img', { class: 'mk-body', src: BASE + 'acenando-corpo.webp', alt: '', width: 640, height: 915, fetchpriority: 'high', decoding: 'async' }),
  h('img', { class: 'mk-wing', src: BASE + 'acenando-asa.webp', alt: '', width: 215, height: 324, decoding: 'async' }));

// toca a animação de elementos .mk-v só quando entram na tela (e de novo a cada nova montagem da página)
export function playOnView(root) {
  const els = [...root.querySelectorAll('.mk-v')]; if (!els.length) return () => {};
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('mk-go'); io.unobserve(e.target); } }, { threshold: .25 });
  els.forEach((el) => io.observe(el)); return () => io.disconnect();
}
