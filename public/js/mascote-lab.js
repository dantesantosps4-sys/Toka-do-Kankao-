// Central de validação das animações do cancão (página /mascote-lab, sem índice nos buscadores).
import { Mascot, CLIPS, ORDER } from './mascot/engine.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s);
const canvas = $('#cv'), grid = $('#clips'), st = $('#status'), msg = $('#msg');
const fmt = (n) => n.toFixed(1).replace('.', ',');
let m;
const setActive = (name) => { grid.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.n === name)); };
async function boot() {
  try {
    m = new Mascot(canvas, { onState: ({ name, loop, duration }) => { setActive(name); st.textContent = `${CLIPS[name]?.label || name} · ${fmt(duration)} s${loop ? ' · em repetição' : ''}`; $('#desc').textContent = CLIPS[name]?.desc || ''; } });
    await m.load(); m.setView('body'); window.__mascot = m;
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
$('#stop').onclick = () => { token++; m?.interrupt(); };
$('#idle').onclick = () => m?.play('idle', { loop: true, fade: 0.4 });
$('#seq').onclick = () => m?.sequence(ORDER.filter((n) => n !== 'idle'));
$('#views').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; m?.setView(b.dataset.v); $('#views').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
$('#blink').onclick = () => m?.face.blink(false);
$('#auto').onchange = (e) => { if (m?.face) m.face.enabled = e.target.checked; };
$('#spd').onchange = (e) => m?.setSpeed(+e.target.value);
$('#views').querySelector('[data-v=body]')?.classList.add('on');
// locomoção
$('#go').onclick = () => m?.walkTo($('#gait').value);
$('#halt').onclick = () => m?.halt();
$('#gait').onchange = (e) => { if (CLIPS[m?.current]?.gait) m.walkTo(e.target.value); };
$('#ground').onchange = (e) => m?.showGround(e.target.checked);
// mudança de direção
$('#turns').onclick = (e) => { const b = e.target.closest('button'); if (b) m?.turn(+b.dataset.d); };
// expressões
$('#expr').onclick = (e) => { const b = e.target.closest('button'); if (b) m?.expression(b.dataset.e); };
// olhar acompanha o dedo/mouse
$('#track').onchange = (e) => { if (!m?.face) return; if (!e.target.checked) { m.face.pointer = null; return; } m.face.pointer = { x: 0, y: 0 }; };
addEventListener('pointermove', (e) => { const f = m?.face; if (!f?.pointer) return; const r = canvas.getBoundingClientRect(); f.pointer = { x: Math.max(-1.5, Math.min(1.5, ((e.clientX - r.left) / r.width - 0.5) * 2)), y: Math.max(-1.5, Math.min(1.5, ((e.clientY - r.top) / r.height - 0.5) * 2)) }; });
// testes de transição (cada um termina no Idle)
let token = 0;
const TESTS = {
  'idle-walk-idle': async (t) => { m.walkTo('walk'); await wait(6000); if (t !== token) return; m.halt(); },
  'walk-run-walk': async (t) => { m.walkTo('walk'); await wait(4500); if (t !== token) return; m.walkTo('run'); await wait(4000); if (t !== token) return; m.walkTo('walk'); await wait(3500); if (t !== token) return; m.halt(); },
  'idle-celebrate-idle': async () => { m.play('celebrate', { loop: false, fade: 0.25 }); },
  'idle-think-walk': async (t) => { m.play('think', { loop: false, fade: 0.25, queue: [{ name: 'walkStart', opts: { loop: false, fade: 0.3 } }, { name: 'walk', opts: { loop: true, fade: 0 } }] }); await wait(9500); if (t !== token) return; m.halt(); },
  'andar-virar': async (t) => { m.walkTo('walk'); await wait(2500); if (t !== token) return; m.turn(90); await wait(3000); if (t !== token) return; m.turn(-180); await wait(3800); if (t !== token) return; m.turn(90); await wait(2500); if (t !== token) return; m.halt(); },
  'lento-rapido': async (t) => { for (const g of ['walkSlow', 'walk', 'walkHappy', 'walkFast', 'run']) { if (t !== token) return; m.walkTo(g); await wait(3200); } if (t === token) m.halt(); },
};
$('#tests').onclick = (e) => { const b = e.target.closest('button'); if (!b || !m) return; const t = ++token; m.queue = []; m.stopPending = false; if (!CLIPS[m.current]?.gait && b.dataset.t !== 'idle-think-walk') m.play('idle', { loop: true, fade: 0.2 }); TESTS[b.dataset.t](t); };
boot();
