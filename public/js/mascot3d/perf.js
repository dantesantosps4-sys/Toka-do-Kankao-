// MascotPerformanceManager — decide se o 3D roda, em que qualidade, e rebaixa/desliga se o aparelho não aguenta.
export function detectTier() {
  const n = navigator, conn = n.connection || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  let gl = false;
  try { const c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { gl = false; }
  const mem = n.deviceMemory || 4, cores = n.hardwareConcurrency || 4;
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  let tier = 'high';
  if (mem <= 2 || cores <= 2) tier = 'low'; else if (mobile || mem <= 4 || cores <= 4) tier = 'mid';
  return { ok: gl && !reduce && !save && tier !== 'low', reason: !gl ? 'webgl' : reduce ? 'reduced-motion' : save ? 'save-data' : tier === 'low' ? 'low-end' : '', tier, mobile };
}
const PROFILES = { high: { dpr: 2, fps: 60, aa: true }, mid: { dpr: 1.25, fps: 40, aa: false }, low: { dpr: 1, fps: 30, aa: false } };

export class MascotPerformanceManager {
  constructor(info, onFallback) {
    this.info = info; this.level = info.tier; this.onFallback = onFallback;
    this.samples = []; this.last = 0; this.acc = 0; this.hostsVisible = true; this.tabVisible = !document.hidden;
    document.addEventListener('visibilitychange', () => { this.tabVisible = !document.hidden; this.last = 0; this.onChange?.(); });
  }
  get profile() { return PROFILES[this.level]; }
  get active() { return this.tabVisible && this.hostsVisible; }
  // devolve true se este frame deve ser desenhado (limite de FPS)
  gate(now) {
    const step = 1000 / this.profile.fps; if (!this.last) { this.last = now; return true; }
    const d = now - this.last; if (d < step - 1.5) return false;
    this.last = now; this._sample(d); return true;
  }
  _sample(d) {
    if (d > 400) return; // aba voltando / travada pontual: ignora
    this.samples.push(d); if (this.samples.length < 60) return;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length; this.samples = [];
    const target = 1000 / this.profile.fps;
    if (avg > target * 1.3 || (this.level === 'low' && avg > 55)) { // não está dando conta → rebaixa; se já está no mínimo, desiste do 3D (volta ao 2D)
      if (this.level === 'high') this.level = 'mid'; else if (this.level === 'mid') this.level = 'low'; else { this.onFallback?.('lento'); return; }
      this.onChange?.();
    }
  }
}
