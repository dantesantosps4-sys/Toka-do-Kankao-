// MascotAnimationController — estados, prioridades, transições suaves (crossfade) e retorno ao Idle.
// Prioridade: idle 0 < ambient 1 < gesture 2 < reaction 3 < critical 4. Um clipe de prioridade menor não interrompe um maior
// (a menos que force:true); com queue:true ele espera sua vez. Clipes que não repetem voltam sozinhos ao Idle.
import { AnimationMixer, LoopRepeat, LoopOnce, Quaternion, Euler, Vector3, Box3 } from 'three';
import { buildClip, META } from './library.js';
import { MascotProps } from './props.js';

export const FACE = { y: 46, body: 0 };
const bb = new Box3(), TOE = [new Vector3(0, -.07, .11), new Vector3(0, -.07, -.03)], v3 = new Vector3(), R = Math.PI / 180, qa = new Quaternion(), qb = new Quaternion(), ea = new Euler();
export class MascotAnimationController {
  constructor(root, bones) {
    this.root = root; this.bones = bones; root.traverse?.((o) => { if (o.isSkinnedMesh) this.mesh = o; }); let up = root; while (up.parent) up = up.parent; up.traverse((o) => { if (o.isSkinnedMesh) this.mesh = o; }); this.mixer = new AnimationMixer(root); this.props = new MascotProps(bones);
    this.actions = new Map(); this.cur = null; this.queued = null; this.hold = 0; this.lift = 0; this.lk = { head: new Quaternion(), neck: new Quaternion(), spine: new Quaternion(), hips: new Quaternion() }; this.lkOn = {}; this.listeners = new Set();
    this.look = { x: 0, y: 0, tx: 0, ty: 0, w: 1, on: true };
    this.mixer.addEventListener('finished', (e) => this._finished(e.action));
    this.play('idle', { fade: 0 });
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _emit(type, name) { this.listeners.forEach((f) => f(type, name)); }
  _action(name) {
    let a = this.actions.get(name);
    if (!a) { a = this.mixer.clipAction(buildClip(name)); const m = META[name]; a.setLoop(m.loop ? LoopRepeat : LoopOnce, Infinity); a.clampWhenFinished = true; this.actions.set(name, a); }
    return a;
  }
  get name() { return this.cur?.name || 'idle'; }
  get busy() { return !!this.cur && this.cur.name !== 'idle' && !this.cur.done; }
  // opts: fade (s) · force · queue · hold (s: para clipes em loop, volta ao idle depois) · speed
  play(name, { fade = .28, force = false, queue = false, hold = 0, speed = 1 } = {}) {
    const m = META[name]; if (!m) return false;
    const c = this.cur, cm = c && META[c.name];
    if (c && c.name === name && m.loop && !c.done) { if (hold) this.hold = hold; return true; }
    if (!force && c && !c.done && cm.prio > m.prio) { if (queue) this.queued = { name, opts: { fade, hold, speed } }; return false; }
    const a = this._action(name);
    if (c && c.name !== name) this.actions.get(c.name).fadeOut(fade);
    a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1); if (fade) a.fadeIn(fade); a.play();
    this.cur = { name, done: false }; this.hold = hold; this.queued = null;
    this.props.show(m.props); this._emit('play', name); return true;
  }
  stop() { this.play('idle', { fade: .35, force: true }); }
  _finished(action) {
    const name = action.getClip().name; if (!this.cur || this.cur.name !== name) return;
    this.cur.done = true; this._emit('end', name);
    const q = this.queued; this.queued = null;
    if (q) this.play(q.name, { ...q.opts, force: true }); else this.play('idle', { fade: .45, force: true });
  }
  lookAt(x, y) { this.look.tx = Math.max(-1, Math.min(1, x)); this.look.ty = Math.max(-1, Math.min(1, y)); }
  update(dt) {
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) this.play('idle', { fade: .45, force: true }); }
    const m = this.cur && META[this.cur.name];
    // desfaz o olhar aplicado no quadro anterior (ossos sem trilha no clipe não podem acumular rotação)
    for (const b of ['head', 'neck', 'spine', 'hips']) if (this.lkOn[b]) { this.bones[b].quaternion.premultiply(qb.copy(this.lk[b]).invert()); this.lkOn[b] = false; }
    this.bones.root.position.y -= this.lift;
    this.mixer.update(dt);
    // trava no chão: nenhum pé afunda abaixo do piso (confere ponta e calcanhar de cada pé, pelo osso)
    const b = this.bones; b.root.updateMatrixWorld(true); let low = 9;
    for (const f of [b.footL, b.footR]) for (const p of TOE) low = Math.min(low, v3.copy(p).applyMatrix4(f.matrixWorld).y);
    if (m && m.ground && this.mesh) { this.mesh.skeleton.update(); this.mesh.computeBoundingBox(); low = Math.min(low, bb.copy(this.mesh.boundingBox).applyMatrix4(this.mesh.matrixWorld).min.y); }
    this.lift += ((low < 0 ? -low : 0) - this.lift) * Math.min(1, dt * 30); b.root.position.y += this.lift;
    const L = this.look, k = Math.min(1, dt * 5);
    L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k;
    const w = (!m || m.prio <= 1) ? 1 : .25; L.w += (w - L.w) * Math.min(1, dt * 4);
    // postura de frente: o modelo oficial repousa com a cabeça virada para a esquerda; corrige sempre e soma o olhar do mouse
    const yaw = FACE.y * R + (L.on ? L.x * 26 * R * L.w : 0), pit = L.on ? -L.y * 12 * R * L.w : 0;
    const by = FACE.body * R; for (const [b, f] of [['head', 1], ['neck', .4], ['spine', 0], ['hips', 0]]) { const bo = this.bones[b]; if (!bo) continue; ea.set(pit * f, (b === 'spine' || b === 'hips' ? by * .5 : yaw * f), 0, 'YXZ'); const d = this.lk[b].copy(qa.setFromEuler(ea)); bo.quaternion.premultiply(d); this.lkOn[b] = true; }
    this.props.update(dt);
  }
}
