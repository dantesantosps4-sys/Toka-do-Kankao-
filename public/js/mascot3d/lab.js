// Laboratório de animações do mascote — página interna SÓ de desenvolvimento (/dev/mascote). Não faz parte do site público.
import { WebGLRenderer, Scene, PerspectiveCamera, SRGBColorSpace, NeutralToneMapping, HemisphereLight, DirectionalLight, PMREMGenerator, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MascotAnimationController } from './controller.js';
import { NAMES, META, UNSUPPORTED } from './library.js';

const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'shoulderR', 'elbowR', 'thighL', 'footL', 'thighR', 'footR', 'tail1', 'tail2'];
const LABEL = { idle: 'Idle (parado)', welcome: 'Boas-vindas', wave: 'Aceno', happy: 'Feliz', excited: 'Empolgado', dance: 'Dança', laugh: 'Rir', thinking: 'Pensando', curious: 'Curioso', surprised: 'Surpreso', shy: 'Tímido', walk: 'Andar', run: 'Correr', jump: 'Pular', turn: 'Girar', fly: 'Voar (aprox.)', land: 'Pousar', lookAround: 'Olhar ao redor', headNod: 'Acenar com a cabeça (sim)', shakeHead: 'Negar com a cabeça', point: 'Apontar', presentProduct: 'Apresentar produto', holdBox: 'Segurar caixa', shoppingBag: 'Sacola de compras', celebratePurchase: 'Comemorar compra', emptyCart: 'Carrinho vazio', searchNotFound: 'Busca sem resultado', goodbye: 'Tchau', constructionWorker: 'Obra (martelo)' };
const W = 220, H = 280, DPR = Math.min(devicePixelRatio || 1, 2);
const $ = (s, r = document) => r.querySelector(s);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const x in a) x === 'class' ? (e.className = a[x]) : x.startsWith('on') ? e.addEventListener(x.slice(2), a[x]) : e.setAttribute(x, a[x]); k.flat().forEach((c) => e.append(c)); return e; };

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(DPR); renderer.setSize(W, H, false); renderer.setClearColor(0, 0); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.18;
const scene = new Scene(), cam = new PerspectiveCamera(26, W / H, .1, 20);
{ const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); }
scene.add(new HemisphereLight(0xffffff, 0xd8d2c4, .8)); const key = new DirectionalLight(0xffffff, 2.2); key.position.set(1.4, 2.2, 2.4); scene.add(key);
const rim = new DirectionalLight(0xbfd0ff, .9); rim.position.set(-2, 1.4, -1.8); scene.add(rim);
{ const fit = 1.18 / (2 * Math.tan(cam.fov * Math.PI / 360)), a = W / H; cam.position.set(0, .56, a < .8 ? fit / a * .8 : fit); cam.lookAt(0, .49, 0); }
const sh = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.5, 'rgba(0,0,0,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c); })();

const cards = [];
function makeCard(base, name) {
  const group = new Group(), obj = clone(base); group.add(obj); obj.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  const shadow = new Mesh(new PlaneGeometry(.7, .7), new MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002; group.add(shadow);
  group.visible = false; scene.add(group);
  const bones = {}; for (const n of BONES) bones[n] = obj.getObjectByName(n);
  const ctl = new MascotAnimationController(bones.root, bones);
  const canvas = el('canvas', { width: W * DPR, height: H * DPR, style: `width:${W}px;height:${H}px` }), ctx = canvas.getContext('2d');
  const st = el('span', { class: 'st' }, 'idle'), m = META[name];
  const c = { name, group, ctl, canvas, ctx, repeat: false, vis: true, st };
  const play = () => { ctl.play(name, { force: true, fade: .25 }); };
  const rep = el('label', { class: 'rp' }, el('input', { type: 'checkbox', onchange: (e) => { c.repeat = e.target.checked; if (c.repeat && ctl.name === 'idle') play(); } }), ' repetir');
  ctl.on((t, n) => { if (t === 'end' && n === name && c.repeat) setTimeout(play, 350); c.st.textContent = ctl.name; });
  c.node = el('article', { class: 'cd', 'data-n': name }, canvas, el('h3', {}, LABEL[name] || name), el('code', {}, `${name} · ${m.dur.toFixed(1)} s · ${m.loop ? 'loop' : 'única'}${m.ground ? ' · pés no chão' : ''}`),
    el('div', { class: 'bt' }, el('button', { onclick: play }, '▶ Tocar'), rep, el('button', { onclick: () => { c.repeat = false; rep.firstChild.checked = false; ctl.stop(); } }, '■ Parar → idle')), st);
  new IntersectionObserver((es) => { c.vis = es[0].isIntersecting; }).observe(c.node);
  cards.push(c); return c;
}
const seqState = { on: false };
async function main() {
  const cib = window.createImageBitmap; window.createImageBitmap = undefined; let gltf; try { gltf = await new GLTFLoader().loadAsync('/models/mascote.glb'); } finally { window.createImageBitmap = cib; }
  const grid = $('#grid'); NAMES.forEach((n) => grid.append(makeCard(gltf.scene, n).node));
  const all = $('#all'), stop = $('#stop'), seq = $('#seq'), rp = $('#rpall');
  all.onclick = () => { seqState.on = false; cards.forEach((c) => c.ctl.play(c.name, { force: true, fade: .2 })); };
  stop.onclick = () => { seqState.on = false; cards.forEach((c) => { c.repeat = false; c.node.querySelector('input').checked = false; c.ctl.stop(); }); $('#seqn').textContent = ''; };
  rp.onclick = () => cards.forEach((c) => { c.repeat = true; c.node.querySelector('input').checked = true; c.ctl.play(c.name, { force: true }); });
  seq.onclick = async () => {
    stop.click(); seqState.on = true;
    for (const c of cards) { if (!seqState.on) break; $('#seqn').textContent = `Sequência: ${LABEL[c.name] || c.name}`; c.node.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.ctl.play(c.name, { force: true });
      await new Promise((r) => setTimeout(r, Math.min(5200, META[c.name].dur * 1000 + 700))); c.ctl.stop(); await new Promise((r) => setTimeout(r, 450)); }
    $('#seqn').textContent = seqState.on ? 'Sequência concluída' : ''; seqState.on = false;
  };
  $('#uns').textContent = Object.entries(UNSUPPORTED).map(([k, v]) => `${k}: ${v}`).join('  ·  ');
  let last = performance.now(); window.__ready = true;
  (function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now;
    for (const c of cards) { if (!c.vis) continue; c.ctl.update(dt); for (const x of cards) x.group.visible = x === c; renderer.render(scene, cam); c.ctx.clearRect(0, 0, c.canvas.width, c.canvas.height); c.ctx.drawImage(renderer.domElement, 0, 0, c.canvas.width, c.canvas.height); if (!c.ctl.busy) c.st.textContent = 'idle'; else c.st.textContent = c.ctl.name; } })(last);
}
main().catch((e) => { $('#uns').textContent = 'Erro: ' + e.message; });
