// MascotInteractionManager — traduz eventos da loja em animações, com limites por sessão e respeito às prioridades.
const SS = (() => { try { return sessionStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
const count = (k) => +SS.getItem('mk3d:' + k) || 0; const bump = (k) => SS.setItem('mk3d:' + k, count(k) + 1);

// evento → { clip, max (por sessão, 0 = ilimitado), hold, fade }
export const REACTIONS = {
  welcome: { clip: 'welcome' },
  idle: { clip: 'idle', force: true },
  addToCart: { clip: 'happy' },
  order: { clip: 'celebratePurchase', force: true },
  cartEmpty: { clip: 'emptyCart' },
  notFound: { clip: 'searchNotFound' },
  search: { clip: 'thinking', max: 3 },
  product: { clip: 'presentProduct', max: 1 },
  category: { clip: 'curious', max: 2 },
  error: { clip: 'surprised' },
  whatsapp: { clip: 'point', max: 2 },
  hello: { clip: 'wave' },
  adminHello: { clip: 'welcome', max: 1 },
  bye: { clip: 'goodbye' },
  done: { clip: 'headNod' },
  working: { clip: 'constructionWorker', hold: 4 },
  dance: { clip: 'dance', hold: 5 },
};

export class MascotInteractionManager {
  constructor(ctl) { this.ctl = ctl; this.lastClick = 0; this._mv = (e) => this._pointer(e); }
  react(type, o = {}) {
    const r = type.startsWith('clip:') ? { clip: type.slice(5) } : REACTIONS[type]; if (!r) return false;
    if (r.max && count(type) >= r.max && !o.force) return false;
    const ok = this.ctl.play(r.clip, { force: !!(r.force || o.force), queue: o.queue ?? true, hold: r.hold || 0 });
    if (ok && r.max) bump(type); return ok;
  }
  poke() { // clique no mascote: reação curta, com intervalo mínimo
    const n = performance.now(); if (n - this.lastClick < 2500) return false; this.lastClick = n;
    const pick = ['wave', 'happy', 'curious', 'laugh'][Math.floor(Math.random() * 4)]; return this.ctl.play(pick, { queue: false });
  }
  lookAtPointer(on, hostEl) {
    this.hostEl = hostEl; removeEventListener('pointermove', this._mv);
    if (on && matchMedia('(hover: hover)').matches) addEventListener('pointermove', this._mv, { passive: true }); else this.ctl.lookAt(0, 0);
  }
  _pointer(e) {
    const el = this.hostEl; if (!el) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    const cx = r.left + r.width / 2, cy = r.top + r.height * .3;
    this.ctl.lookAt((e.clientX - cx) / (innerWidth * .5), (cy - e.clientY) / (innerHeight * .5));
  }
  // olhar na direção de um elemento da página (ex.: o card de categoria clicado)
  lookToward(el) { const hr = this.hostEl?.getBoundingClientRect?.(), r = el?.getBoundingClientRect?.(); if (!hr || !r) return; this.ctl.lookAt((r.left + r.width / 2 - (hr.left + hr.width / 2)) / (innerWidth * .5), ((hr.top + hr.height * .3) - (r.top + r.height / 2)) / (innerHeight * .5)); clearTimeout(this._lt); this._lt = setTimeout(() => this.ctl.lookAt(0, 0), 2600); }
  dispose() { removeEventListener('pointermove', this._mv); clearTimeout(this._lt); }
}
