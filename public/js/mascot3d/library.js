// MascotAnimationLibrary — biblioteca de clipes do mascote 3D.
// O GLB oficial NÃO traz animações. O esqueleto (16 ossos: root, hips, spine, chest, neck, head, shoulderL/R, elbowL/R,
// thighL/R, footL/R, tail1/2) foi criado em tools/mascote-rig. Cada clipe abaixo é uma função contínua (u: 0..1, t: s)
// que devolve a rotação (graus, Euler XYZ) dos ossos que ele usa; ela é amostrada a 24 Hz e vira um THREE.AnimationClip.
// Eixos (personagem olha para +z): x = inclina para frente (+) · y = gira · z = rola (asa esquerda: + abaixa, − levanta).
// Limites do rig: sem dedos/polegar, sem bico/olhos/pálpebras/crista independentes; asa direita está fundida à cintura
// (movimentos amplos esticam a pele), por isso fica em amplitudes moderadas.
import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, Quaternion, Euler } from 'three';

const R = Math.PI / 180, S = Math.sin, TAU = Math.PI * 2;
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const PRIORITY = { idle: 0, ambient: 1, gesture: 2, reaction: 3, critical: 4 };

// Cada definição: dur (s) · loop · prio · props (objetos 3D separados) · fn(u,t) → { osso:[x,y,z], p:[x,y,z] (root), ry (giro do root, graus) }
// Em clipes que não repetem, o desvio do repouso é multiplicado por um envelope (entra e sai suave) → começa/termina na pose base.
const D = {};
const def = (name, o) => { D[name] = { loop: false, raw: false, prio: 'gesture', i: .16, o: .22, props: [], ...o }; };

// ---------- personalidade ----------
def('idle', { dur: 4.2, loop: true, prio: 'idle', fn: (u) => ({
  chest: [1.1 * S(TAU * u), 0, .6 * S(TAU * u + 1)], spine: [.5 * S(TAU * u), 0, 0], head: [-1.2 * S(TAU * u + .6), 2.5 * S(TAU * u + .3), 1.6 * S(TAU * u + 1.1)],
  elbowL: [0, 0, 3 * S(TAU * u * 2 + .5)], shoulderL: [1.2 * S(TAU * u * 2), 0, 1.5 * S(TAU * u)], shoulderR: [0, 0, .8 * S(TAU * u + 2)],
  hips: [0, 0, .7 * S(TAU * u + .4)], tail1: [0, 3 * S(TAU * u + 1), 0], tail2: [0, 4 * S(TAU * u + 1.6), 0], p: [0, .003 * S(TAU * u * 2 + 1), 0] }) });

def('wave', { dur: 2.6, prio: 'gesture', fn: (u) => ({
  elbowL: [0, 0, 24 * S(TAU * 4 * u)], shoulderL: [10 * S(TAU * 4 * u + 1.6), 0, -8 + 6 * S(TAU * 4 * u)], head: [-2, -8 * S(TAU * 2 * u), 7], chest: [-2, 0, -2], shoulderR: [0, 0, 6], hips: [0, 0, -2] }) });

def('happy', { dur: 1.8, prio: 'reaction', fn: (u) => ({
  shoulderL: [0, 0, -14 + 22 * S(TAU * 3 * u)], elbowL: [0, 0, 16 * S(TAU * 3 * u + 1)], shoulderR: [0, 0, 36 + 12 * S(TAU * 3 * u + 3)], elbowR: [0, 0, 8],
  head: [-10, 6 * S(TAU * 2 * u), 6 * S(TAU * 3 * u)], chest: [-4, 0, 3 * S(TAU * 3 * u)], tail1: [0, 12 * S(TAU * 3 * u), 0], tail2: [0, 14 * S(TAU * 3 * u + .8), 0],
  p: [0, .045 * Math.abs(S(TAU * 1.5 * u)), 0] }) });

def('excited', { dur: 2.4, prio: 'reaction', fn: (u) => ({
  shoulderL: [0, 0, 8 * S(TAU * 5 * u)], elbowL: [0, 0, 22 * S(TAU * 5 * u + 1)], shoulderR: [0, 0, 28 + 14 * S(TAU * 5 * u + 3)], head: [-5 + 6 * S(TAU * 5 * u), 5 * S(TAU * 2.5 * u), 0], chest: [3 * S(TAU * 5 * u + 1), 0, 0],
  thighL: [10 * S(TAU * 2.5 * u), 0, 0], thighR: [-10 * S(TAU * 2.5 * u), 0, 0], tail1: [0, 14 * S(TAU * 5 * u), 0], p: [0, .03 * Math.abs(S(TAU * 2.5 * u)), 0] }) });

def('dance', { ground: true, dur: 4, loop: true, prio: 'gesture', fn: (u) => ({
  hips: [0, 6 * S(TAU * 2 * u), 9 * S(TAU * 2 * u + 1.57)], spine: [0, -7 * S(TAU * 2 * u), 0], chest: [2 * S(TAU * 4 * u), -6 * S(TAU * 2 * u), 0],
  shoulderL: [0, 0, 10 * S(TAU * 4 * u)], elbowL: [0, 0, 26 * S(TAU * 4 * u + 1)], shoulderR: [0, 0, 22 + 14 * S(TAU * 4 * u + 3.14)], head: [3 * S(TAU * 4 * u), 8 * S(TAU * 2 * u), -8 * S(TAU * 2 * u + 1.57)],
  thighL: [14 * Math.max(0, S(TAU * 2 * u)), 0, 0], thighR: [14 * Math.max(0, -S(TAU * 2 * u)), 0, 0], tail1: [0, 18 * S(TAU * 2 * u), 0], tail2: [0, 22 * S(TAU * 2 * u + .8), 0],
  p: [.025 * S(TAU * 2 * u), .012 * Math.abs(S(TAU * 4 * u)), 0] }) });

def('laugh', { dur: 2, prio: 'reaction', fn: (u) => ({
  head: [-8 + 7 * S(TAU * 9 * u), 0, 5 * S(TAU * 4.5 * u)], neck: [3 * S(TAU * 9 * u + 1), 0, 0], chest: [-3 + 3 * S(TAU * 9 * u), 0, 0], shoulderL: [0, 0, 6 * S(TAU * 9 * u)], elbowL: [0, 0, 8 * S(TAU * 9 * u + 1)],
  shoulderR: [0, 0, 10], tail1: [0, 10 * S(TAU * 4.5 * u), 0], p: [0, .008 * Math.abs(S(TAU * 9 * u)), 0] }) });

def('thinking', { dur: 3.6, loop: true, prio: 'ambient', fn: (u) => ({
  head: [-5, -16, 14 + 2 * S(TAU * u)], neck: [0, -6, 4], chest: [2, -6, 0], shoulderL: [-62, 0, 14], elbowL: [0, 0, 22 + 3 * S(TAU * u)], shoulderR: [0, 0, 4], tail1: [0, 6 * S(TAU * u), 0] }) });

def('curious', { dur: 2.8, prio: 'ambient', fn: (u) => ({
  head: [-3, 10 * S(TAU * u), 17 * S(TAU * u)], neck: [0, 4 * S(TAU * u), 6 * S(TAU * u)], chest: [5, 0, 0], hips: [0, 0, -2 * S(TAU * u)], elbowL: [0, 0, 6 * S(TAU * 2 * u)] }) });

def('surprised', { ground: true, dur: 1.7, prio: 'reaction', i: .07, fn: (u) => ({
  head: [-11, 0, 0], neck: [-4, 0, 0], chest: [-9, 0, 0], shoulderL: [0, 0, 28], elbowL: [0, 0, 18], shoulderR: [0, 0, 40], thighL: [-6, 0, 0], thighR: [-6, 0, 0], tail1: [0, 0, 8],
  p: [0, .04 * S(Math.min(1, u * 5) * Math.PI), -.02] }) });

def('shy', { dur: 3.4, prio: 'ambient', fn: (u) => ({
  head: [20, 24, 9 * S(TAU * u)], neck: [8, 8, 0], chest: [7, 6, 0], shoulderL: [-50, 0, 28], elbowL: [0, 0, 36], shoulderR: [-26, 0, 6], hips: [0, 0, 3 * S(TAU * u)], p: [0, 0, -.012] }) });

// ---------- movimento ----------
def('walk', { ground: true, dur: 1.05, loop: true, prio: 'gesture', fn: (u) => ({
  thighL: [30 * S(TAU * u), 0, 0], footL: [-18 * S(TAU * u + 1.2), 0, 0], thighR: [-30 * S(TAU * u), 0, 0], footR: [18 * S(TAU * u + 1.2), 0, 0],
  hips: [0, 6 * S(TAU * u), 2.5 * S(TAU * 2 * u)], chest: [2, -6 * S(TAU * u), 0], head: [1.5 * S(TAU * 2 * u), 4 * S(TAU * u), 0], shoulderL: [8 * S(TAU * u), 0, 0], elbowL: [0, 0, 6 * S(TAU * u)],
  tail1: [0, 8 * S(TAU * u + 1), 0], tail2: [0, 10 * S(TAU * u + 1.8), 0], p: [0, .012 * Math.abs(S(TAU * u)), 0] }) });

def('run', { ground: true, dur: .62, loop: true, prio: 'gesture', fn: (u) => ({
  thighL: [48 * S(TAU * u), 0, 0], footL: [-30 * S(TAU * u + 1.2), 0, 0], thighR: [-48 * S(TAU * u), 0, 0], footR: [30 * S(TAU * u + 1.2), 0, 0],
  hips: [0, 8 * S(TAU * u), 3 * S(TAU * 2 * u)], chest: [14, -9 * S(TAU * u), 0], head: [-6, 3 * S(TAU * u), 0], shoulderL: [26 * S(TAU * u), 0, 14], elbowL: [0, 0, 20 + 8 * S(TAU * u)], shoulderR: [-18 * S(TAU * u), 0, 10],
  tail1: [0, 12 * S(TAU * u + 1), 0], tail2: [-8, 14 * S(TAU * u + 1.8), 0], p: [0, .03 * Math.abs(S(TAU * u)), 0] }) });

def('jump', { dur: 1.1, prio: 'reaction', i: .08, o: .12, fn: (u) => {
  const cr = u < .22 ? sm(u / .22) : 1 - sm((u - .22) / .08), air = u > .26 && u < .78 ? S(((u - .26) / .52) * Math.PI) : 0, land = u > .78 ? S(((u - .78) / .22) * Math.PI) : 0;
  return { thighL: [26 * cr + 18 * air - 18 * land, 0, 0], thighR: [26 * cr + 18 * air - 18 * land, 0, 0], footL: [-22 * cr, 0, 0], footR: [-22 * cr, 0, 0], chest: [10 * cr - 6 * air + 8 * land, 0, 0], head: [-8 * air + 6 * cr, 0, 0],
    shoulderL: [0, 0, -10 * air + 14 * cr], shoulderR: [0, 0, 38 * air + 6], tail1: [0, 0, -12 * air], p: [0, .14 * air - .03 * cr - .02 * land, 0] }; } });

def('turn', { dur: 1.5, prio: 'gesture', raw: true, fn: (u) => ({ ry: 360 * sm(u), head: [0, -12 * S(Math.PI * sm(u)), 0], shoulderL: [0, 0, 8 * S(Math.PI * sm(u))], tail1: [0, 18 * S(Math.PI * u), 0], p: [0, .008 * S(Math.PI * u), 0] }) });

def('fly', { dur: .5, loop: true, prio: 'gesture', fn: (u) => ({
  shoulderL: [0, 0, 24 * S(TAU * u)], elbowL: [0, 0, 18 * S(TAU * u + .7)], shoulderR: [0, 0, 30 + 26 * S(TAU * u)], elbowR: [0, 0, 8 * S(TAU * u + .7)],
  thighL: [-34, 0, 0], thighR: [-34, 0, 0], footL: [26, 0, 0], footR: [26, 0, 0], chest: [10, 0, 0], head: [-6, 0, 0], tail1: [0, 0, -10 + 6 * S(TAU * u)], tail2: [0, 0, -8],
  p: [0, .13 + .02 * S(TAU * u + 1.5), 0] }) });

def('land', { dur: 1.1, prio: 'reaction', i: .05, fn: (u) => {
  const down = 1 - sm(u / .45), cr = u > .4 ? S(Math.min(1, (u - .4) / .5) * Math.PI) : 0;
  return { thighL: [28 * cr, 0, 0], thighR: [28 * cr, 0, 0], footL: [-20 * cr, 0, 0], footR: [-20 * cr, 0, 0], chest: [8 * cr, 0, 0], shoulderL: [0, 0, -10 * down + 10 * cr], shoulderR: [0, 0, 36 * down], tail1: [0, 0, -10 * down], p: [0, .13 * down - .02 * cr, 0] }; } });

def('lookAround', { dur: 3.6, prio: 'ambient', fn: (u) => ({
  head: [-2 + 3 * S(TAU * 2 * u), -44 * S(TAU * u), 3 * S(TAU * u)], neck: [0, -14 * S(TAU * u), 0], chest: [0, -10 * S(TAU * u), 0], tail1: [0, 5 * S(TAU * u), 0] }) });

def('headNod', { dur: 1.3, prio: 'gesture', fn: (u) => ({ head: [18 * S(TAU * 2 * u), 0, 0], neck: [5 * S(TAU * 2 * u), 0, 0], chest: [2 * S(TAU * 2 * u + .5), 0, 0] }) });
def('shakeHead', { dur: 1.4, prio: 'gesture', fn: (u) => ({ head: [3, 24 * S(TAU * 3 * u), 0], neck: [0, 8 * S(TAU * 3 * u), 0], chest: [0, -4 * S(TAU * 3 * u), 0] }) });

def('point', { dur: 2.6, prio: 'gesture', fn: (u) => ({
  shoulderL: [-6, 0, 58], elbowL: [0, 0, 8 + 4 * S(TAU * 3 * u)], head: [4, -18, 6], neck: [0, -6, 0], chest: [3, -8, 0], hips: [0, -4, 0], shoulderR: [0, 0, 6], tail1: [0, 6 * S(TAU * 2 * u), 0] }) });

// ---------- loja (com objetos 3D separados) ----------
def('presentProduct', { dur: 3, prio: 'gesture', props: ['can'], fn: (u) => ({
  shoulderL: [-42, 0, 34 + 2 * S(TAU * u * 1.5)], elbowL: [-10, 0, 14], head: [-4, -14, 7], neck: [0, -4, 0], chest: [5, -8, 0], hips: [0, -3, 0], shoulderR: [0, 0, 8], tail1: [0, 8 * S(TAU * u), 0], p: [0, .006 * S(TAU * 2 * u), 0] }) });

def('holdBox', { dur: 3, loop: true, prio: 'gesture', props: ['box'], fn: (u) => ({
  shoulderL: [-58, 0, 56], elbowL: [0, 0, 6], shoulderR: [-48, 0, 8], elbowR: [-6, 0, 0], chest: [4, 0, 0], head: [5 + 1.5 * S(TAU * u), 0, 0], p: [0, .004 * S(TAU * 2 * u), 0] }) });

def('shoppingBag', { dur: 3, prio: 'gesture', props: ['bag'], fn: (u) => ({
  shoulderL: [-26, 0, 92], elbowL: [0, 0, 30], head: [-3, 12, 6], chest: [0, 6, 0], hips: [0, 4, 0], shoulderR: [0, 0, 6], tail1: [0, 8 * S(TAU * u), 0], p: [0, .004 * S(TAU * 2 * u), 0] }) });

def('celebratePurchase', { dur: 3.2, prio: 'critical', props: ['bag'], i: .08, fn: (u) => ({
  shoulderL: [-30, 0, 70 - 34 * Math.abs(S(TAU * 2 * u))], elbowL: [0, 0, 24], shoulderR: [0, 0, 42 + 12 * S(TAU * 4 * u)], elbowR: [0, 0, 8],
  head: [-12, 8 * S(TAU * 2 * u), 7 * S(TAU * 4 * u)], chest: [-5, 0, 3 * S(TAU * 4 * u)], thighL: [8 * S(TAU * 2 * u), 0, 0], thighR: [-8 * S(TAU * 2 * u), 0, 0],
  tail1: [0, 16 * S(TAU * 4 * u), 0], tail2: [0, 18 * S(TAU * 4 * u + .8), 0], p: [0, .07 * Math.abs(S(TAU * 2 * u)), 0] }) });

def('emptyCart', { ground: true, dur: 3.2, prio: 'reaction', props: ['basket'], fn: (u) => ({
  head: [24 - 3 * S(TAU * u), 10 * S(TAU * u), 0], neck: [8, 0, 0], chest: [8, 0, 0], shoulderL: [-30, 0, 58 + 6 * S(TAU * u)], elbowL: [0, 0, 20], shoulderR: [-18, 0, 24 + 6 * S(TAU * u + 1)], elbowR: [0, 0, 4], tail1: [0, 0, 6] }) });

def('searchNotFound', { dur: 3.4, prio: 'reaction', props: ['magnifier'], fn: (u) => ({
  head: [4, -26 * S(TAU * u), 8 * S(TAU * 2 * u)], neck: [0, -8 * S(TAU * u), 0], chest: [4, -8 * S(TAU * u), 0], shoulderL: [-52, 0, 30], elbowL: [0, 0, 14 + 8 * S(TAU * u)], shoulderR: [0, 0, 22 + 12 * sm((u - .6) / .3)],
  elbowR: [0, 0, 6], tail1: [0, 8 * S(TAU * u), 0] }) });

def('welcome', { dur: 3, prio: 'critical', i: .1, fn: (u) => ({
  elbowL: [0, 0, 20 * S(TAU * 3 * u + 3.14) * sm(u * 3)], shoulderL: [6 * S(TAU * 3 * u + 4.7), 0, -6], shoulderR: [0, 0, 36 * sm(u * 3.5)], elbowR: [0, 0, 6],
  head: [-3 + 6 * S(TAU * u), -6, 9], chest: [8 * Math.max(0, S(Math.min(1, u * 2.4) * Math.PI)), 0, 0], hips: [0, 0, -2], p: [0, .006 * S(TAU * 3 * u), 0] }) });

def('goodbye', { dur: 2.8, prio: 'gesture', fn: (u) => ({
  elbowL: [0, 0, 26 * S(TAU * 3.5 * u)], shoulderL: [8 * S(TAU * 3.5 * u + 1.6), 0, -10], head: [2, -4 * S(TAU * 2 * u), 10], chest: [4, 0, 0], shoulderR: [0, 0, 22], p: [0, 0, -.012] }) });

def('constructionWorker', { dur: 4, loop: true, prio: 'ambient', fn: (u) => ({
  shoulderL: [0, 0, 104], elbowL: [0, 0, 30], shoulderR: [0, 0, 4], chest: [-4 + S(TAU * u), 0, 0], head: [-3, 8 * S(TAU * u), 0], neck: [-2, 0, 0], tail1: [0, 5 * S(TAU * u + 1), 0] }) });

export const NAMES = Object.keys(D);
export const META = Object.fromEntries(NAMES.map((n) => [n, { dur: D[n].dur, loop: D[n].loop, prio: PRIORITY[D[n].prio], props: D[n].props, ground: !!D[n].ground }]));
// Não suportado pelo rig: thumbsUp (a mão é uma asa de penas, sem polegar/dedos articulados).
export const UNSUPPORTED = { thumbsUp: 'Sem polegar articulado: a mão do cancão é uma asa de penas.' };

const FPS = 24, q = new Quaternion(), eu = new Euler(0, 0, 0, 'XYZ');
export function buildClip(name) {
  const d = D[name], n = Math.max(2, Math.round(d.dur * FPS)), times = [], rows = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = u * d.dur;
    let e = 1; if (!d.loop && !d.raw) e = sm(u / d.i) * (1 - sm((u - (1 - d.o)) / d.o));
    const fr = d.fn(u, t), out = {};
    for (const k in fr) { const v = fr[k]; out[k] = Array.isArray(v) ? v.map((x) => x * e) : v * e; }
    times.push(t); rows.push(out);
  }
  const bones = new Set(); rows.forEach((r) => { for (const k in r) if (k !== 'p' && k !== 'ry') bones.add(k); });
  const tracks = [];
  for (const b of bones) {
    const vals = []; rows.forEach((r) => { const v = r[b] || [0, 0, 0]; eu.set(v[0] * R, v[1] * R, v[2] * R); q.setFromEuler(eu); vals.push(q.x, q.y, q.z, q.w); });
    tracks.push(new QuaternionKeyframeTrack(`${b}.quaternion`, times, vals));
  }
  if (rows.some((r) => r.p)) tracks.push(new VectorKeyframeTrack('root.position', times, rows.flatMap((r) => r.p || [0, 0, 0])));
  if (rows.some((r) => r.ry !== undefined)) { const vals = []; rows.forEach((r) => { eu.set(0, (r.ry || 0) * R, 0); q.setFromEuler(eu); vals.push(q.x, q.y, q.z, q.w); }); tracks.push(new QuaternionKeyframeTrack('root.quaternion', times, vals)); }
  return new AnimationClip(name, d.dur, tracks);
}
