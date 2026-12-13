// Troca uma imagem 2D do mascote por um espaço 3D. O 3D só aparece (e a imagem some) enquanto o canvas único está neste espaço;
// sem 3D (aparelho fraco, movimento reduzido, WebGL ausente) a imagem original continua.
import { h } from './dom.js';
import { mount3d } from './mascot3d.js';
export function with3d(img, react) {
  const w = h('span', { class: `k3w ${img.className}` }), host = h('span', { class: 'k3h', 'aria-hidden': 'true' });
  img.className = 'k3i'; w.append(img, host);
  host.addEventListener('mk3d:attach', () => w.classList.add('has3d')); host.addEventListener('mk3d:detach', () => w.classList.remove('has3d'));
  let m = null, gone = false; const mo = new MutationObserver(() => { if (m && !w.isConnected) { gone = true; m.unmount(); m = null; mo.disconnect(); } });
  mount3d(host, { react, look: true }).then((r) => { if (!r) return; if (gone || !w.isConnected && !document.contains(w)) { r.unmount(); return; } m = r; mo.observe(document.body, { childList: true, subtree: true }); });
  return w;
}
