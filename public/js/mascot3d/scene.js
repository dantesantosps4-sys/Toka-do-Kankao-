// MascotScene — uma única instância de WebGLRenderer/canvas, reaproveitada entre os "hosts" (hero, estados, companheiro).
import { WebGLRenderer, Scene, PerspectiveCamera, SRGBColorSpace, NeutralToneMapping, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, PMREMGenerator, Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MascotAnimationController } from './controller.js';

export const MODEL_URL = '/models/mascote.glb';
const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'shoulderR', 'elbowR', 'thighL', 'footL', 'thighR', 'footR', 'tail1', 'tail2'];

function shadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.5, 'rgba(0,0,0,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
}

export class MascotScene {
  constructor(perf) {
    this.perf = perf; this.hosts = []; this.ready = false; this.failed = false; this.raf = 0; this._t = 0; this.ctl = null; this.disposed = false;
    this.scene = new Scene(); this.cam = new PerspectiveCamera(26, 1, .1, 20); this.cam.position.set(0, .56, 2.6); this.cam.lookAt(0, .49, 0);
    this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    this.io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => { for (const e of es) { e.target.__vis = e.isIntersecting; e.target.__ratio = e.intersectionRatio; } this._vis(); }, { threshold: [0, .15, .3, .5, .75, 1] }) : null;
  }
  async load() {
    if (this._p) return this._p;
    this._p = (async () => {
      const p = this.perf.profile;
      this.renderer = new WebGLRenderer({ antialias: p.aa, alpha: true, powerPreference: 'low-power', premultipliedAlpha: true });
      this.renderer.setClearColor(0x000000, 0); this.renderer.outputColorSpace = SRGBColorSpace; this.renderer.toneMapping = NeutralToneMapping; this.renderer.toneMappingExposure = 1.18;
      const cv = this.canvas = this.renderer.domElement; cv.className = 'mk3d-cv'; cv.setAttribute('aria-hidden', 'true');
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('contexto perdido'); });
      const pm = new PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
      this.scene.add(new HemisphereLight(0xffffff, 0xd8d2c4, .8));
      const key = new DirectionalLight(0xffffff, 2.2); key.position.set(1.4, 2.2, 2.4); this.scene.add(key);
      const rim = new DirectionalLight(0xbfd0ff, .9); rim.position.set(-2, 1.4, -1.8); this.scene.add(rim);
      // A CSP do site não libera fetch() de blob:. Sem createImageBitmap o GLTFLoader usa <img>, coberto por img-src blob:.
      const cib = window.createImageBitmap; window.createImageBitmap = undefined;
      let gltf; try { gltf = await new GLTFLoader().loadAsync(MODEL_URL); } finally { window.createImageBitmap = cib; }
      this.model = new Group(); this.model.add(gltf.scene); this.scene.add(this.model);
      gltf.scene.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.frustumCulled = false; });
      const bones = {}; for (const n of BONES) bones[n] = gltf.scene.getObjectByName(n);
      if (!bones.head || !bones.shoulderL) throw new Error('rig incompleto');
      this.shadow = new Mesh(new PlaneGeometry(.7, .7), new MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = .002; this.scene.add(this.shadow);
      this.ctl = new MascotAnimationController(bones.root, bones); this.bones = bones; this.ready = true; this.perf.onChange = () => this.resize();
      this._vis(); return this;
    })().catch((e) => { this.fail(e.message || 'erro'); throw e; });
    return this._p;
  }
  fail(why) { if (this.failed) return; this.failed = true; this.ready = false; cancelAnimationFrame(this.raf); this.onFail?.(why); }
  // um host é um <div> visível; o canvas fica dentro do último host montado e visível
  addHost(el) { if (!this.hosts.includes(el)) { this.hosts.push(el); el.__vis = true; this.ro?.observe(el); this.io?.observe(el); } this._vis(); }
  removeHost(el) { this.hosts = this.hosts.filter((h) => h !== el); this.ro?.unobserve(el); this.io?.unobserve(el); if (this.canvas?.parentNode === el) { el.removeChild(this.canvas); el.dispatchEvent(new CustomEvent('mk3d:detach')); } this._vis(); }
  // host que segura o canvas: o companheiro tem prioridade; senão mantém o atual enquanto estiver bem visível; senão o mais visível
  get host() {
    const vis = this.hosts.filter((x) => x.__vis !== false); if (!vis.length) return null;
    const pr = vis.filter((x) => x.__prio); if (pr.length) return pr[pr.length - 1];
    const cur = this.canvas?.parentNode; if (cur && vis.includes(cur) && (cur.__ratio ?? 1) >= .85) return cur;
    return vis.reduce((a, b) => ((b.__ratio ?? 1) >= (a.__ratio ?? 1) ? b : a));
  }
  _vis() {
    this.hosts = this.hosts.filter((x) => x.isConnected);
    const h = this.host; this.perf.hostsVisible = !!h;
    if (this.canvas && h && this.canvas.parentNode !== h) { const old = this.canvas.parentNode; h.appendChild(this.canvas); this.resize(); old?.dispatchEvent?.(new CustomEvent('mk3d:detach')); h.dispatchEvent(new CustomEvent('mk3d:attach')); }
    if (this.ready && h && this.perf.active) this.start(); else this.stop();
  }
  resize() {
    const h = this.host; if (!h || !this.renderer) return; const r = h.getBoundingClientRect(); const w = Math.max(2, Math.round(r.width)), ht = Math.max(2, Math.round(r.height));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.perf.profile.dpr)); this.renderer.setSize(w, ht, false);
    this.cam.aspect = w / ht;
    const fit = 1.18 / (2 * Math.tan(this.cam.fov * Math.PI / 360)); // distância p/ caber ~1.2 de altura
    const need = this.cam.aspect < .8 ? fit / this.cam.aspect * .8 : fit; this.cam.position.z = Math.max(fit, need * (this.cam.aspect < .8 ? 1 : 1)); this.cam.updateProjectionMatrix();
  }
  start() { if (this.raf || this.failed) return; this._t = performance.now(); const loop = (now) => { this.raf = requestAnimationFrame(loop); if (!this.perf.gate(now)) return; const dt = Math.min(.1, (now - this._t) / 1000); this._t = now; this.ctl.update(dt); this.renderer.render(this.scene, this.cam); }; this.raf = requestAnimationFrame(loop); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose() {
    this.disposed = true; this.stop(); this.ro?.disconnect(); this.io?.disconnect();
    this.scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) [].concat(m).forEach((x) => { for (const k in x) x[k]?.isTexture && x[k].dispose(); x.dispose?.(); }); });
    this.renderer?.dispose(); this.renderer?.forceContextLoss?.(); this.canvas?.remove();
  }
}
