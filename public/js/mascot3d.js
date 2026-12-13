// Ponte leve do mascote 3D: só carrega three.js/GLB (chunk separado) se o aparelho puder e depois que a página estiver ociosa.
// Se não puder (movimento reduzido, economia de dados, aparelho fraco, sem WebGL), nada acontece e o mascote 2D permanece.
let mod = null;
// Mascote 3D DESATIVADO por decisão do cliente: o site usa só as imagens 2D do mascote. Para reativar, troque para true.
const ENABLED = false;
const can = () => {
  try {
    if (!ENABLED) return false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const c = navigator.connection || {}; if (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')) return false;
    if (navigator.deviceMemory && navigator.deviceMemory <= 2) return false; return true;
  } catch { return false; }
};
const load = () => (mod ||= import('./mascot3d/index.js').catch(() => null));
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));

// Monta o mascote 3D num <div>. Resolve com um handle ou null (nesse caso o 2D continua).
export function mount3d(host, o) { if (!can()) return Promise.resolve(null); return new Promise((ok) => idle(async () => { const m = await load(); ok(m ? await m.mount(host, o).catch(() => null) : null); })); }
// Dispara uma reação contextual (addToCart, order, cartEmpty, notFound, search, product, category, error, whatsapp…)
export function react3d(type, o) { if (!can()) return; load().then((m) => m?.react(type, o)).catch(() => {}); }
export const look3d = (el) => { mod?.then((m) => m?.lookToward(el)); };
