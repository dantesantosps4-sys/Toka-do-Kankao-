// Mascot3D — fachada do sistema 3D: um mascote (cancão) compartilhado entre hero, estados vazios e o "companheiro" flutuante.
import { detectTier, MascotPerformanceManager } from './perf.js';
import { MascotScene } from './scene.js';
import { MascotInteractionManager } from './interaction.js';

const CSS = `:where(.mk3d-host){position:relative}.mk3d-cv{display:block;width:100%;height:100%;touch-action:pan-y;outline:none}
.mk3d-comp{position:fixed;left:6px;bottom:calc(86px + env(safe-area-inset-bottom,0px));width:150px;height:190px;z-index:98;pointer-events:none;transform:translate3d(-130%,0,0);opacity:0;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .3s}
.mk3d-comp.on{transform:none;opacity:1}
@media(max-width:700px){.mk3d-comp{width:112px;height:140px;bottom:calc(150px + env(safe-area-inset-bottom,0px));left:2px}}
@media(prefers-reduced-motion:reduce){.mk3d-comp{transition:none}}`;
let styled = false; const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };

const PASSIVE = new Set(['product', 'category', 'search']);
let sc = null, im = null, starting = null, off = false;

async function start() {
  if (off) return null; if (sc?.ready) return sc; if (starting) return starting;
  starting = (async () => {
    const info = detectTier(); if (!info.ok) { off = true; return null; }
    style(); const perf = new MascotPerformanceManager(info, () => teardown('lento'));
    const s = new MascotScene(perf); s.onFail = () => teardown('falha');
    try { await s.load(); } catch { off = true; return null; }
    document.body.classList.add('mk3d-on');
    sc = s; im = new MascotInteractionManager(s.ctl); sc.ctl.on((t, n) => { if (t === 'end' || t === 'play') comp.tick(n, t); });
    return sc;
  })();
  const r = await starting; starting = null; return r;
}
function teardown(why) {
  off = true; document.body.classList.remove('mk3d-on'); const hosts = sc?.hosts.slice() || []; sc?.dispose(); sc = null; im = null; comp.hide(true);
  hosts.forEach((h) => { h.classList.remove('mk3d-host'); h.dispatchEvent(new CustomEvent('mk3d:detach')); h.dispatchEvent(new CustomEvent('mk3d:off', { detail: why })); });
}

// ---- companheiro flutuante (aparece, reage e some) ----
const comp = {
  el: null, timer: 0, inHero: false,
  ensure() { if (this.el) return this.el; style(); const e = document.createElement('div'); e.className = 'mk3d-comp'; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); return (this.el = e); },
  show() { const e = this.ensure(); clearTimeout(this.timer); e.__prio = true; sc.addHost(e); requestAnimationFrame(() => e.classList.add('on')); this.timer = setTimeout(() => this.hide(), 7000); },
  hide(now) { const e = this.el; if (!e) return; clearTimeout(this.timer); e.classList.remove('on'); const done = () => { if (sc) sc.removeHost(e); }; now ? done() : (this.timer = setTimeout(done, 520)); },
  tick(name, t) { if (!this.el || !this.el.classList.contains('on')) return; if (t === 'end') { clearTimeout(this.timer); this.timer = setTimeout(() => this.hide(), 900); } },
};

export async function mount(el, o = {}) {
  const s = await start(); if (!s || !el.isConnected) return null;
  style(); el.classList.add('mk3d-host'); s.addHost(el); im.lookAtPointer(o.look !== false, el);
  const click = () => im.poke(); if (o.click !== false) { el.style.cursor = 'pointer'; el.addEventListener('click', click); }
  const on = () => { if (o.react) im.react(o.react, { force: true }); }; el.addEventListener('mk3d:attach', on); if (s.canvas.parentNode === el) on();
  return { el, react: (t, x) => im.react(t, x), lookToward: (n) => im.lookToward(n), unmount() { el.removeEventListener('click', click); el.removeEventListener('mk3d:attach', on); el.classList.remove('mk3d-host'); sc?.removeHost(el); } };
}
export async function react(type, o = {}) {
  const s = await start(); if (!s) return false;
  if (PASSIVE.has(type) && matchMedia('(max-width:700px)').matches && !sc.hosts.some((h) => h !== comp.el && h.isConnected && h.__vis !== false)) return false; // celular: nada passivo por cima do conteúdo
  const inView = s.hosts.some((h) => h !== comp.el && h.__vis !== false && h.isConnected);
  if (!inView && o.companion !== false) comp.show();
  const ok = im.react(type, o); if (!ok && !inView) comp.hide(); return ok;
}
export const hasHero = () => !!sc && sc.hosts.some((h) => h !== comp.el && h.isConnected && h.__vis !== false);
export const lookToward = (el) => im?.lookToward(el);
export const api = () => ({ scene: sc, interaction: im });
