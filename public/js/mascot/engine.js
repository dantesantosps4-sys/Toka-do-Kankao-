// Motor 3D do cancão: carrega o GLB oficial, controla o AnimationMixer e mantém câmera/luz fixas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// nome do clipe -> rótulo, descrição, se repete por natureza (ciclo) e duração de transição
export const CLIPS = {
  idle:       { label: 'Idle',        desc: 'Pose de descanso: asas recolhidas, respira, olha de leve e balança a cauda.', loop: true },
  wave:       { label: 'Acenar',      desc: 'Asa direita sobe e acena; penas abrem e fecham.' },
  nodYes:     { label: 'Sim',         desc: 'Três acenos de cabeça para baixo e para cima.' },
  shakeNo:    { label: 'Não',         desc: 'Cabeça balança de lado a lado; a cauda responde.' },
  lookAround: { label: 'Olhar ao redor', desc: 'Gira a cabeça para os dois lados, pescoço e tronco seguem.' },
  think:      { label: 'Pensar',      desc: 'Asa no bico, cabeça inclinada, outra asa atrás das costas.' },
  walk:       { label: 'Andar',       desc: 'Passada normal: contato, queda, passagem e impulso; pés plantados, corpo balança e cauda compensa.', loop: true, gait: 'walk' },
  walkSlow:   { label: 'Andar calmo', desc: 'Passada curta e pausada, corpo quase reto.', loop: true, gait: 'walkSlow' },
  walkHappy:  { label: 'Andar animado', desc: 'Passada saltitante, mais balanço de asas, cabeça e cauda.', loop: true, gait: 'walkHappy' },
  walkFast:   { label: 'Andar rápido', desc: 'Passada longa e ritmo acelerado; tronco inclina para a frente.', loop: true, gait: 'walkFast' },
  run:        { label: 'Correr',      desc: 'Corrida com fase de voo curta, tronco inclinado e asas compensando.', loop: true, gait: 'run' },
  walkStart:  { label: 'Começar a andar', desc: 'Sai do Idle: inclina o corpo, primeiro passo e acelera até o passo normal.' },
  walkStop:   { label: 'Parar de andar', desc: 'Desacelera, passos encurtam, junta os pés e volta à postura de descanso.' },
  welcome:    { label: 'Boas-vindas', desc: 'Abre as duas asas num abraço acolhedor, peito aberto, bico sorrindo, e fecha com reverência curta.' },
  goodbye:    { label: 'Tchau',       desc: 'Acena devagar com a asa esquerda, olha para o visitante e se despede com aceno de cabeça.' },
  hop:        { label: 'Saltar',      desc: 'Agacha, impulsiona, sai do chão, aterrissa e assenta.' },
  flap:       { label: 'Bater asas',  desc: 'Quatro batidas completas das duas asas juntas.' },
  flapL:      { label: 'Asa esquerda', desc: 'Só a asa esquerda bate; a direita fica parada.' },
  flapR:      { label: 'Asa direita', desc: 'Só a asa direita bate; a esquerda fica parada.' },
  celebrate:  { label: 'Comemorar',   desc: 'Três saltos com as duas asas para cima.' },
  bow:        { label: 'Reverência',  desc: 'Inclina o tronco, asa no peito, segura e volta.' },
};
export const ORDER = ['idle', 'welcome', 'wave', 'goodbye', 'nodYes', 'shakeNo', 'lookAround', 'think', 'walkSlow', 'walk', 'walkHappy', 'walkFast', 'run', 'hop', 'flap', 'flapL', 'flapR', 'celebrate', 'bow'];
// velocidade do chão (unidades/s) que cada marcha exige para os pés não deslizarem: passada / (fração de apoio × período)
export const GAIT_SPEED = { walk: 0.161, walkSlow: 0.0731, walkHappy: 0.178, walkFast: 0.368, run: 0.787 };
const sstep0 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function groundSpeed(name, t) { // velocidade do chão no instante t do clipe
  if (GAIT_SPEED[name]) return GAIT_SPEED[name];
  if (name === 'walkStart') return GAIT_SPEED.walk * sstep0(0.15, 1.4, t);
  if (name === 'walkStop') return GAIT_SPEED.walk * (t < 1 ? 1 : 1 - sstep0(1.05, 1.95, t));
  return 0;
}

// enquadramentos de apresentação (câmera sempre fixa dentro de cada vista)
export const VIEWS = { body: { ry: 0, h: 1.12, w: 1.02, y: 0.5 }, full: { ry: 0 }, tq: { ry: -0.6, h: 1.12, w: 1.1, y: 0.5 }, side: { ry: -1.45, h: 1.12, w: 1.1, y: 0.5 }, face: { ry: 0, face: 0.46, y: 0.745 }, faceTq: { ry: -0.55, face: 0.46, y: 0.745 } };
export class Mascot {
  constructor(canvas, { url = '/models/mascote.glb', onState = () => {} } = {}) {
    this.canvas = canvas; this.url = url; this.onState = onState;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    // estúdio: ambiente suave (reflexo dos materiais) + luz principal quente, preenchimento frio e recorte
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environmentIntensity = 0.55;
    this.scene.add(new THREE.HemisphereLight(0xe6ecff, 0x40407a, 0.55));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.1); key.position.set(-1.7, 2.5, 2.9); this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xbcd0ff, 0.7); fill.position.set(2.4, 0.9, 2.2); this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xa9bcff, 1.5); rim.position.set(2, 1.8, -2.4); this.scene.add(rim);
    // sombra de contato (disco suave sob os pés): barata, sem shadow map
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,20,.55)'); gr.addColorStop(.6, 'rgba(0,0,20,.18)'); gr.addColorStop(1, 'rgba(0,0,20,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.002; this.scene.add(this.shadow);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.clock = new THREE.Clock(); this.maxFps = (navigator.hardwareConcurrency || 8) <= 4 ? 30 : 0; this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.current = null; this.view = 'full'; this.loop = false; this.running = false; this.queue = []; this.speed = 1;
  }
  async load() {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
    const g = await l.loadAsync(this.url);
    this.model = g.scene; this.model.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.model);
    this.model.traverse((o) => { if (o.isMesh && o.material) { o.material.envMapIntensity = 0.7; o.material.roughness = Math.max(o.material.roughness ?? 1, 0.55); o.material.metalness = Math.min(o.material.metalness ?? 0, 0.12); } });
    this.face = new Face(this);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {}; for (const c of g.animations) this.actions[c.name] = this.mixer.clipAction(c);
    this.mixer.addEventListener('finished', (e) => { if (e.action === this.actions[this.current]) this._endPending = true; }); // adiado: trocar de ação no meio do update do mixer causa 1 quadro com pose errada
    this.mixer.addEventListener('loop', (e) => { if (this.stopPending && e.action === this.actions[this.current] && CLIPS[this.current]?.gait) this._stopNow = true; });
    this.jaw = this.model.getObjectByName('beakLow'); this.jawOff = 0; this.jawTarget = 0; this.qj = new THREE.Quaternion(); this.XA = new THREE.Vector3(1, 0, 0);
    this.resize(); this.play('idle', { loop: true, fade: 0 });
    return this;
  }
  // câmera fixa: enquadra corpo + asas abertas + altura do salto; igual em qualquer clipe
  resize() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 380; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 600 ? 1.5 : 2)); this.r.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a; const fov = THREE.MathUtils.degToRad(this.cam.fov);
    const V = VIEWS[this.view] || VIEWS.full;
    const needH = V.h || 1.42, needW = V.w || 1.34, dist = Math.max(needH / (2 * Math.tan(fov / 2)), needW / (2 * Math.tan(fov / 2) * a));
    if (this.ground) this.ground.rotation.y = V.ry + (this.turnYaw || 0); if (this.model) this.model.rotation.y = V.ry + (this.turnYaw || 0);
    if (V.face) { const d = V.face / (2 * Math.tan(fov / 2)); this.cam.position.set(0, V.y, Math.max(d, 0.35)); this.cam.lookAt(0, V.y - 0.02, 0); }
    else { this.cam.position.set(0, V.h ? 0.5 : 0.62, dist); this.cam.lookAt(0, V.y || 0.5, 0); }
    this.cam.updateProjectionMatrix();
  }
  _ended() { // clipe de uma vez terminou: volta ao idle (ou fila)
    const next = this.queue.shift(); if (next) return this.play(next.name, next.opts);
    this.play('idle', { loop: true, fade: 0.4 });
  }
  play(name, { loop, fade = 0.25, queue } = {}) {
    const a = this.actions[name]; if (!a) return false;
    if (queue) { this.queue = queue.slice(); }
    const rep = loop ?? (CLIPS[name]?.loop || this.loop);
    a.reset(); a.enabled = true; a.setEffectiveTimeScale(this.speed); a.setEffectiveWeight(1);
    a.setLoop(rep ? THREE.LoopRepeat : THREE.LoopOnce, rep ? Infinity : 1); a.clampWhenFinished = !rep;
    const prev = this.current && this.actions[this.current];
    for (const k in this.actions) { const x = this.actions[k]; if (x !== a && x !== prev && x.isRunning()) x.fadeOut(Math.max(fade, 0.1)); } // nunca sobra ação antiga ativa (evita asas abertas residuais)
    if (prev && prev !== a) { a.play(); prev.crossFadeTo(a, fade, false); } else a.play();
    this.current = name; this.onState({ name, loop: rep, duration: a.getClip().duration });
    return true;
  }
  // locomoção: Idle -> começar -> marcha (troca de marcha mantém a fase do passo) -> parar -> Idle
  walkTo(gait = 'walk') {
    if (!CLIPS[gait]?.gait) return false; this.stopPending = false; const cur = this.current;
    if (CLIPS[cur]?.gait) { // já andando: cruza para a nova marcha na mesma fase do ciclo, sem tranco
      if (cur === gait) return true; const A = this.actions[cur], B = this.actions[gait]; const ph = (A.time % A.getClip().duration) / A.getClip().duration;
      this.play(gait, { loop: true, fade: 0.35 }); B.time = ph * B.getClip().duration; return true;
    }
    if (cur === 'walkStart') { this.queue = [{ name: gait, opts: { loop: true, fade: 0.1 } }]; return true; }
    return this.play('walkStart', { loop: false, fade: 0.25, queue: [{ name: gait, opts: { loop: true, fade: 0 } }] });
  }
  halt() { // para no próximo apoio de passo normal; 'walkStop' termina no Idle
    const cur = this.current; if (cur === 'walkStart') { this.queue = [{ name: 'walkStop', opts: { loop: false, fade: 0.1 } }]; return true; }
    if (!CLIPS[cur]?.gait) return false; if (cur !== 'walk') this.walkTo('walk'); this.stopPending = true; return true;
  }
  // chão de listras que rola na velocidade exata da marcha: prova visual de que os pés não deslizam
  showGround(on) {
    if (on && !this.ground) {
      this.ground = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }); this.gstripes = [];
      for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.012), mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.001; this.ground.add(m); this.gstripes.push(m); }
      this.gscroll = 0; this.scene.add(this.ground); this.resize();
    }
    if (this.ground) this.ground.visible = !!on;
  }
  // mudança de direção: gira o corpo com suavidade (velocidade angular limitada), inclina para dentro da curva e a cabeça vai na frente
  turn(deg) { this.turnGoal = (this.turnGoal || 0) + deg * Math.PI / 180; }
  _turn(dt) {
    const V = VIEWS[this.view] || VIEWS.full; this.turnYaw ??= 0; this.turnGoal ??= 0; this.turnRate ??= 0;
    const rem = this.turnGoal - this.turnYaw, want = THREE.MathUtils.clamp(rem * 3.2, -2.2, 2.2);
    this.turnRate += (want - this.turnRate) * (1 - Math.exp(-9 * dt)); this.turnYaw += this.turnRate * dt;
    if (Math.abs(rem) < 0.002 && Math.abs(this.turnRate) < 0.01) { this.turnYaw = this.turnGoal; this.turnRate = 0; }
    this.model.rotation.y = V.ry + this.turnYaw; if (this.ground) this.ground.rotation.y = V.ry + this.turnYaw;
    const moving = !!CLIPS[this.current]?.gait; const bank = moving ? THREE.MathUtils.clamp(this.turnRate * 0.07, -0.14, 0.14) : 0;
    this.bank = (this.bank || 0) + (bank - (this.bank || 0)) * (1 - Math.exp(-8 * dt)); this.model.rotation.z = this.bank;
    // a cabeça e o pescoço olham para onde vai o giro (antes do corpo)
    const lead = THREE.MathUtils.clamp(-rem, -0.7, 0.7);
    for (const [n, k] of [['head', 0.38], ['neck', 0.16]]) { const b = this._hb?.[n] || ((this._hb ??= {})[n] = this.model.getObjectByName(n)); if (b) { this.qj.setFromAxisAngle(this.YA ??= new THREE.Vector3(0, 1, 0), lead * k); b.quaternion.multiply(this.qj); } }
  }
  expression(name) { this.face.expr = name && name !== 'neutro' ? name : null; }
  setView(v) { if (VIEWS[v]) { this.view = v; this.resize(); } }
  interrupt() { this.queue = []; this.play('idle', { loop: true, fade: 0.3 }); }
  sequence(names) { const [first, ...rest] = names; this.play(first, { loop: false, queue: rest.map((n) => ({ name: n, opts: { loop: false, fade: 0.25 } })) }); }
  setSpeed(s) { this.speed = s; const a = this.actions[this.current]; a?.setEffectiveTimeScale(s); }
  setLoop(b) { this.loop = b; if (this.current && this.current !== 'idle') this.play(this.current, { loop: b, fade: 0 }); }
  // avança animação corporal e depois o rosto (que só escreve nos ossos de olhos/pálpebras: sem conflito com os clipes)
  step(dt) {
    this.mixer.update(dt);
    if (this._stopNow) { this._stopNow = false; this.stopPending = false; this.queue = []; this.play('walkStop', { loop: false, fade: 0.12 }); this.mixer.update(0); }
    else if (this._endPending) { this._endPending = false; this._ended(); this.mixer.update(0); }
    const a = this.actions[this.current]; const d = a ? a.getClip().duration : 1;
    if (this.ground?.visible) { const v = groundSpeed(this.current, a ? a.time % d : 0) * this.speed; this.gscroll = (this.gscroll + v * dt) % 0.12; this.gstripes.forEach((m, i) => { m.position.z = (i - 7) * 0.12 - this.gscroll; m.material.opacity = 0.55; }); }
    this._turn(dt);
    if (this.jaw) { this.jawOff += (this.jawTarget - this.jawOff) * (1 - Math.exp(-12 * dt)); if (Math.abs(this.jawOff) > 0.05) { this.qj.setFromAxisAngle(this.XA, this.jawOff * Math.PI / 180); this.jaw.quaternion.multiply(this.qj); } }
    this.face.update(dt, this.current, a ? (a.time % d) / d : 0);
    const rb = this.rootBone || (this.rootBone = this.model.getObjectByName('root')); if (rb && this.shadow) { const h = Math.max(0, rb.position.y); const k = 1 / (1 + h * 4); this.shadow.scale.setScalar(k); this.shadow.material.opacity = k; }
  }
  start() {
    if (this.running) return; this.running = true; this.clock.getDelta(); let acc = 0;
    const tick = () => { if (!this.running) return; this.raf = requestAnimationFrame(tick); const dt = Math.min(this.clock.getDelta(), 0.1); acc += dt;
      if (this.maxFps && acc < 1 / this.maxFps - 0.002) return; this.step(acc); acc = 0; this.r.render(this.scene, this.cam); };
    tick();
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  // posição de um osso (para testes automáticos)
  bonePos(name) { const b = this.model.getObjectByName(name); return b ? b.getWorldPosition(new THREE.Vector3()).toArray() : null; }
  time() { const a = this.actions[this.current]; return a ? a.time : 0; }
}

// Controlador do rosto: piscadas, olhar e humor por clipe. Escreve só em eyeL/R e lidL/R; o corpo é dos clipes.
const MOOD = {
  idle: { lid: .07 }, rest: { lid: .07 }, wave: { lid: .13 }, nodYes: { lid: .1 }, shakeNo: { lid: .24, gaze: [0, 3] }, lookAround: { lid: .05, follow: 1 },
  hop: { lid: .1 }, walk: { lid: .06 }, think: { lid: .22, gaze: [10, -10] }, celebrate: { lid: .3 }, bow: { lid: .1, shut: [.2, .34, .72, .86] },
  flap: { lid: .1 }, flapL: { lid: .1 }, flapR: { lid: .1 },
  walkSlow: { lid: .08 }, walkHappy: { lid: .1 }, walkFast: { lid: .05 }, run: { lid: .04, gaze: [0, -2] }, walkStart: { lid: .06 }, walkStop: { lid: .07 },
  welcome: { lid: .14 }, goodbye: { lid: .12 },
};
// expressões do rosto (laboratório): pálpebra, olhar [yaw, pitch] e abertura do bico em graus
const EXPR = { sorriso: { lid: .3, jaw: 0 }, surpresa: { lid: 0, gaze: [0, -3], jaw: 8 }, pensando: { lid: .22, gaze: [10, -10], jaw: 0 }, 'bico-abre': { jaw: 12 }, 'bico-fecha': { jaw: -26 } };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
class Face {
  constructor(m) {
    const g = (n) => m.model.getObjectByName(n); this.m = m;
    this.B = { eyeL: g('eyeL'), eyeR: g('eyeR'), lidL: g('lidL'), lidR: g('lidR') };
    this.ok = Object.values(this.B).every(Boolean); if (!this.ok) return;
    this.rest = {}; for (const k in this.B) this.rest[k] = this.B[k].quaternion.clone();
    this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.X = new THREE.Vector3(1, 0, 0); this.Y = new THREE.Vector3(0, 1, 0);
    this.base = .07; this.blinkT = -1; this.blinkDur = .2; this.nextBlink = rnd(1.2, 3); this.pendingDouble = false;
    this.gy = 0; this.gp = 0; this.ty = 0; this.tp = 0; this.nextGaze = rnd(1, 2.5); this.fy = 0; this.lastYaw = null; this.vA = new THREE.Vector3(); this.vB = new THREE.Vector3(); this.follow = 0;
    this.manual = null;
  }
  blink(quick) { if (this.blinkT >= 0) return; this.blinkT = 0; this.blinkDur = quick ? .13 : rnd(.17, .24); }
  // fechamento 0..1 de uma piscada: fecha rápido (35%), pausa curta, abre mais devagar
  _blinkAmt() { const u = this.blinkT / this.blinkDur; return u < .38 ? sstep(0, .38, u) : u < .5 ? 1 : 1 - sstep(.5, 1, u); }
  update(dt, clip, u) {
    if (!this.ok) return; const m = this.m, ex = this.expr ? EXPR[this.expr] : null, mood = ex ? { ...(MOOD[clip] || MOOD.idle), ...ex } : (MOOD[clip] || MOOD.idle), k = 1 - Math.exp(-7 * dt);
    m.jawTarget = ex?.jaw ?? 0;
    // pálpebra base (humor) com transição suave; reverência fecha os olhos
    let target = mood.lid; if (mood.shut) { const [a, b, c, d] = mood.shut; target = Math.max(target, .92 * sstep(a, b, u) * (1 - sstep(c, d, u))); }
    this.base += (target - this.base) * k;
    // piscadas: intervalos irregulares, ocasionalmente dupla ou rápida; mais provável logo após grandes movimentos do olhar
    this.nextBlink -= dt;
    if (this.enabled !== false && this.blinkT < 0 && this.nextBlink <= 0) { const dbl = !this.pendingDouble && Math.random() < .18; this.blink(Math.random() < .2); if (dbl) { this.pendingDouble = true; this.nextBlink = rnd(.12, .22); } else { this.pendingDouble = false; this.nextBlink = 1.8 + -Math.log(1 - Math.random()) * 1.7; if (this.nextBlink > 7) this.nextBlink = rnd(3, 7); } }
    let bl = 0; if (this.blinkT >= 0) { this.blinkT += dt; if (this.blinkT >= this.blinkDur) this.blinkT = -1; else bl = this._blinkAmt(); }
    // olhar: sacadas rápidas para pontos aleatórios; micro-movimentos; clipes podem fixar o olhar
    let ty = this.ty, tp = this.tp;
    if (this.pointer) { ty = -this.pointer.x * 9; tp = THREE.MathUtils.clamp(this.pointer.y * 4, -5, 3); this.nextGaze = 1; }
    else if (mood.gaze) { ty = mood.gaze[0]; tp = mood.gaze[1]; this.nextGaze = 1; }
    else if (!m.reduced && this.enabled !== false) { this.nextGaze -= dt; if (this.nextGaze <= 0) { const back = Math.random() < .3; ty = back ? 0 : rnd(-9, 9); tp = back ? 0 : rnd(-5, 3); this.nextGaze = rnd(1.1, 3.8); if (Math.abs(ty - this.ty) > 7 && Math.random() < .45) this.blink(false); } }
    this.ty = ty; this.tp = tp;
    // olhos antecipam o giro da cabeça: velocidade angular medida pela linha entre os olhos
    this.B.eyeL.getWorldPosition(this.vA); this.B.eyeR.getWorldPosition(this.vB); const yaw = Math.atan2(this.vB.z - this.vA.z, this.vB.x - this.vA.x);
    let lead = 0; if (this.lastYaw !== null && dt > 0) { let dy = yaw - this.lastYaw; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; lead = THREE.MathUtils.clamp(dy / dt * .16, -.26, .26) * (mood.follow ? 1 : .6); }
    this.lastYaw = yaw; this.follow += (lead - this.follow) * (1 - Math.exp(-14 * dt));
    const sk = 1 - Math.exp(-(mood.gaze ? 8 : 30) * dt); this.gy += (ty * Math.PI / 180 - this.gy) * sk; this.gp += (tp * Math.PI / 180 - this.gp) * sk;
    const eyeYaw = this.gy + this.follow, eyePitch = this.gp;       // yaw + = olhar para a esquerda da imagem; pitch + = para baixo
    // pálpebra: máximo entre humor e piscada; olhar para baixo abaixa um pouco a pálpebra
    const close = Math.min(1, Math.max(this.base + Math.max(0, eyePitch) * 1.2, bl)), ang = this.manual?.lid ?? close * 112 * Math.PI / 180;
    for (const sd of ['L', 'R']) {
      this.q1.setFromAxisAngle(this.X, -ang); this.B['lid' + sd].quaternion.copy(this.rest['lid' + sd]).multiply(this.q1);
      this.q1.setFromAxisAngle(this.Y, THREE.MathUtils.clamp(eyeYaw, -.3, .3)); this.q2.setFromAxisAngle(this.X, THREE.MathUtils.clamp(eyePitch, -.2, .2)); this.q1.multiply(this.q2);
      this.B['eye' + sd].quaternion.copy(this.rest['eye' + sd]).multiply(this.q1);
    }
  }
}
