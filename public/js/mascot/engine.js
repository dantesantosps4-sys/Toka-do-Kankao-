// Motor 3D do cancão: carrega o GLB oficial, controla o AnimationMixer e mantém câmera/luz fixas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// nome do clipe -> rótulo, descrição, se repete por natureza (ciclo) e duração de transição
export const CLIPS = {
  idle:       { label: 'Idle',        desc: 'Pose de descanso: asas recolhidas, respira, olha de leve e balança a cauda.', loop: true },
  wave:       { label: 'Acenar',      desc: 'Asa direita sobe e acena; penas abrem e fecham.' },
  nodYes:     { label: 'Sim',         desc: 'Três acenos de cabeça para baixo e para cima.' },
  shakeNo:    { label: 'Não',         desc: 'Cabeça balança de lado a lado; a cauda responde.' },
  lookAround: { label: 'Olhar ao redor', desc: 'Gira a cabeça para os dois lados, pescoço e tronco seguem.' },
  think:      { label: 'Pensar',      desc: 'Asa no bico, cabeça inclinada, outra asa atrás das costas.' },
  walk:       { label: 'Andar',       desc: 'Passos alternados com balanço de corpo, asas e cauda.', loop: true },
  hop:        { label: 'Saltar',      desc: 'Agacha, impulsiona, sai do chão, aterrissa e assenta.' },
  flap:       { label: 'Bater asas',  desc: 'Quatro batidas completas das duas asas juntas.' },
  flapL:      { label: 'Asa esquerda', desc: 'Só a asa esquerda bate; a direita fica parada.' },
  flapR:      { label: 'Asa direita', desc: 'Só a asa direita bate; a esquerda fica parada.' },
  celebrate:  { label: 'Comemorar',   desc: 'Três saltos com as duas asas para cima.' },
  bow:        { label: 'Reverência',  desc: 'Inclina o tronco, asa no peito, segura e volta.' },
};
export const ORDER = ['idle', 'wave', 'nodYes', 'shakeNo', 'lookAround', 'think', 'walk', 'hop', 'flap', 'flapL', 'flapR', 'celebrate', 'bow'];

export class Mascot {
  constructor(canvas, { url = '/models/mascote.glb', onState = () => {} } = {}) {
    this.canvas = canvas; this.url = url; this.onState = onState;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3a66, 1.5));
    const key = new THREE.DirectionalLight(0xfff2e0, 2.6); key.position.set(-1.6, 2.4, 2.8); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9db4ff, 1.4); rim.position.set(2, 1.6, -2); this.scene.add(rim);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.clock = new THREE.Clock(); this.current = null; this.loop = false; this.running = false; this.queue = []; this.speed = 1;
  }
  async load() {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
    const g = await l.loadAsync(this.url);
    this.model = g.scene; this.model.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {}; for (const c of g.animations) this.actions[c.name] = this.mixer.clipAction(c);
    this.mixer.addEventListener('finished', (e) => { if (e.action === this.actions[this.current]) this._ended(); });
    this.resize(); this.play('idle', { loop: true, fade: 0 });
    return this;
  }
  // câmera fixa: enquadra corpo + asas abertas + altura do salto; igual em qualquer clipe
  resize() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 380; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 600 ? 1.5 : 2)); this.r.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a; const fov = THREE.MathUtils.degToRad(this.cam.fov);
    const needH = 1.42, needW = 1.34, dist = Math.max(needH / (2 * Math.tan(fov / 2)), needW / (2 * Math.tan(fov / 2) * a));
    this.cam.position.set(0, 0.62, dist); this.cam.lookAt(0, 0.5, 0); this.cam.updateProjectionMatrix();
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
  interrupt() { this.queue = []; this.play('idle', { loop: true, fade: 0.3 }); }
  sequence(names) { const [first, ...rest] = names; this.play(first, { loop: false, queue: rest.map((n) => ({ name: n, opts: { loop: false, fade: 0.25 } })) }); }
  setSpeed(s) { this.speed = s; const a = this.actions[this.current]; a?.setEffectiveTimeScale(s); }
  setLoop(b) { this.loop = b; if (this.current && this.current !== 'idle') this.play(this.current, { loop: b, fade: 0 }); }
  start() { if (this.running) return; this.running = true; this.clock.getDelta(); const tick = () => { if (!this.running) return; this.raf = requestAnimationFrame(tick); const dt = Math.min(this.clock.getDelta(), 0.1); this.mixer.update(dt); this.r.render(this.scene, this.cam); }; tick(); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  // posição de um osso (para testes automáticos)
  bonePos(name) { const b = this.model.getObjectByName(name); return b ? b.getWorldPosition(new THREE.Vector3()).toArray() : null; }
  time() { const a = this.actions[this.current]; return a ? a.time : 0; }
}
