// Central de validação das animações do cancão (página /mascote-lab, sem índice nos buscadores).
import { Mascot, CLIPS, ORDER } from './mascot/engine.js';
const $ = (s) => document.querySelector(s);
const canvas = $('#cv'), grid = $('#clips'), st = $('#status'), msg = $('#msg');
const fmt = (n) => n.toFixed(1).replace('.', ',');
let m;
const setActive = (name) => { grid.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.n === name)); };
async function boot() {
  try {
    m = new Mascot(canvas, { onState: ({ name, loop, duration }) => { setActive(name); st.textContent = `${CLIPS[name]?.label || name} · ${fmt(duration)} s${loop ? ' · em repetição' : ''}`; $('#desc').textContent = CLIPS[name]?.desc || ''; } });
    await m.load(); window.__mascot = m;
    $('#loading').hidden = true; document.body.dataset.ready = '1'; m.start();
    new ResizeObserver(() => m.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? m.stop() : m.start()));
  } catch (e) { msg.textContent = 'Não foi possível iniciar o 3D neste aparelho (WebGL indisponível ou arquivo não carregou).'; msg.hidden = false; $('#loading').hidden = true; console.error(e); }
}
for (const n of ORDER) {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.textContent = CLIPS[n].label; b.setAttribute('aria-label', `Reproduzir: ${CLIPS[n].label}`);
  b.onclick = () => m?.play(n, { loop: n === 'idle' || CLIPS[n].loop ? true : $('#rep').checked, fade: 0.2 }); grid.append(b);
}
$('#rep').onchange = (e) => m?.setLoop(e.target.checked);
$('#stop').onclick = () => m?.interrupt();
$('#idle').onclick = () => m?.play('idle', { loop: true, fade: 0.4 });
$('#seq').onclick = () => m?.sequence(ORDER.filter((n) => n !== 'idle'));
$('#views').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; m?.setView(b.dataset.v); $('#views').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
$('#blink').onclick = () => m?.face.blink(false);
$('#auto').onchange = (e) => { if (m?.face) m.face.enabled = e.target.checked; };
$('#spd').onchange = (e) => m?.setSpeed(+e.target.value);
boot();
