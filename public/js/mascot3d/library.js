// MascotAnimationLibrary — biblioteca de clipes do mascote 3D (cancão).
// O GLB oficial NÃO traz animações. O esqueleto (16 ossos: root, hips, spine, chest, neck, head, shoulderL/R, elbowL/R,
// thighL/R, footL/R, tail1/2) foi criado em tools/mascote-rig. Cada clipe é escrito com quadros-chave por osso (graus, Euler XYZ),
// com fases de preparação → ação → ponto alto → retorno, interpolados por curva suave (Hermite) e amostrados a 30 Hz.
// Eixos (personagem olha para +z): x = inclina para frente (+) · y = gira (+ = para a direita da tela) · z = rola.
// Asa esquerda (esq. da tela): o modelo repousa com ela erguida; a postura-base do site é com ela ABAIXADA ao lado do corpo (NEUTRO).
// Limites do rig (sem inventar): sem dedos/polegar, sem olhos/pálpebras/bico/crista independentes (são pintados na malha única);
// a asa direita é presa à cintura (só amplitudes moderadas). Nada aqui deforma a malha: é tudo rotação de ossos reais.
import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, Quaternion, Euler } from 'three';

const R = Math.PI / 180, S = Math.sin, TAU = Math.PI * 2;
export const PRIORITY = { idle: 0, ambient: 1, gesture: 2, reaction: 3, critical: 4 };
export const ARM = { dz: 40, de: 12 }; // calibração da asa esquerda baixada
export const NEUTRAL = { shoulderL: [0, 0, 98], elbowL: [0, 0, 28] }; // asa esquerda baixada (postura-base)

// ---- curva suave por quadros-chave: pts = [[u, a, b, c…], …] com u em 0..1 ----
function curve(pts, loop) {
  const n = pts.length, dim = pts[0].length - 1;
  // tangente (por unidade de u) no ponto j: diferença central; nas pontas, lateral (ou ciclo, se loop)
  const tan = (j, k) => {
    let a = j - 1, b = j + 1, ua, ub, va, vb;
    if (loop) { ua = a < 0 ? pts[n - 2][0] - 1 : pts[a][0]; va = a < 0 ? pts[n - 2][k] : pts[a][k]; ub = b > n - 1 ? pts[1][0] + 1 : pts[b][0]; vb = b > n - 1 ? pts[1][k] : pts[b][k]; }
    else { a = Math.max(0, a); b = Math.min(n - 1, b); ua = pts[a][0]; va = pts[a][k]; ub = pts[b][0]; vb = pts[b][k]; }
    return (vb - va) / ((ub - ua) || 1);
  };
  return (u) => {
    if (loop) u = ((u % 1) + 1) % 1; else u = Math.min(1, Math.max(0, u));
    let i = 0; while (i < n - 2 && u > pts[i + 1][0]) i++;
    const p0 = pts[i], p1 = pts[i + 1], span = (p1[0] - p0[0]) || 1e-6, s = Math.min(1, Math.max(0, (u - p0[0]) / span)), s2 = s * s, s3 = s2 * s, out = [];
    for (let k = 1; k <= dim; k++) {
      const m0 = tan(i, k) * span, m1 = tan(i + 1, k) * span;
      out.push((2 * s3 - 3 * s2 + 1) * p0[k] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1[k] + (s3 - s2) * m1);
    }
    return out;
  };
}

const D = {};
// def(nome, { dur, loop, prio, props, ground, k:{osso:[[u,x,y,z]…]}, p:[[u,x,y,z]…], ry:[[u,graus]…], add:(u,t)=>({osso:[x,y,z]}) })
const def = (name, o) => { D[name] = { loop: false, prio: 'gesture', props: [], k: {}, ...o }; };

// ============================== PERSONALIDADE ==============================
// Idle: parado, respirando, trocando o peso de perna, olhando de leve para os lados, cauda viva. (Sem piscar: os olhos são pintados na malha.)
def('idle', { dur: 8, loop: true, prio: 'idle', k: {
  head: [[0, 0, 0, 0], [.18, 1, 5, 2], [.34, -1.5, -3, -2], [.5, 2, -7, 1], [.68, 0, 3, 3], [.84, 1.5, 7, -1], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.2, 0, 2, 0], [.5, 0, -3, 0], [.84, 0, 3, 0], [1, 0, 0, 0]],
  hips: [[0, 0, 0, 0], [.25, 0, 0, 2.2], [.5, 0, 0, 0], [.75, 0, 0, -2.2], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.3, 2, 0, 96], [.6, -1, 0, 100], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.4, 0, 0, 33], [.8, 0, 0, 26], [1, 0, 0, 28]],
  tail1: [[0, 0, 0, 0], [.3, 0, 5, 0], [.6, 0, -4, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.35, 0, 7, 0], [.7, 0, -6, 0], [1, 0, 0, 0]] },
  add: (u) => ({ chest: [1.3 * S(TAU * u * 3), 0, .5 * S(TAU * u * 3 + 1)], spine: [.6 * S(TAU * u * 3), 0, 0] }), p: [[0, 0, 0, 0], [.17, 0, .004, 0], [.33, 0, 0, 0], [.5, 0, .004, 0], [.67, 0, 0, 0], [.83, 0, .004, 0], [1, 0, 0, 0]] });

// Welcome: percebe o visitante, vira para ele, ABRE as asas e se curva num cumprimento caloroso.
def('welcome', { dur: 3.6, ground: true, prio: 'reaction', k: {
  head: [[0, 0, 0, 0], [.12, -3, -14, 0], [.28, -4, 8, -4], [.5, 5, 6, 6], [.66, 8, 4, 4], [.84, -2, 2, 0], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.28, -3, 4, 0], [.6, 6, 3, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.12, -3, 0, 0], [.3, -6, 0, 0], [.55, 14, 0, 0], [.72, 12, 0, 0], [.9, 2, 0, 0], [1, 0, 0, 0]],
  chest: [[0, 0, 0, 0], [.3, -4, 0, 0], [.55, 6, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.12, 0, 0, 98], [.32, 0, 0, 62], [.5, 0, 0, 46], [.72, 0, 0, 50], [.92, 0, 0, 90], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.32, 0, 0, 10], [.5, 0, 0, 6], [.72, 0, 0, 12], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.32, 0, 0, 30], [.5, 0, 0, 40], [.72, 0, 0, 36], [.92, 0, 0, 6], [1, 0, 0, 0]],
  elbowR: [[0, 0, 0, 0], [.5, 0, 0, 10], [1, 0, 0, 0]],
  hips: [[0, 0, 0, 0], [.14, 0, -8, 0], [.4, 0, 6, 0], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.55, -8, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.4, 0, 0, 0], [.55, -8, 8, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.55, -10, -10, 0], [1, 0, 0, 0]] },
  p: [[0, 0, 0, 0], [.3, 0, .012, 0], [.5, 0, 0, 0], [1, 0, 0, 0]] });

// Wave: único clipe que levanta a asa — aceno lateral com várias oscilações, cabeça inclinada para a mão e peso numa perna.
def('wave', { dur: 3.2, prio: 'gesture', k: {
  shoulderL: [[0, 0, 0, 98], [.2, 0, 0, 20], [.34, 0, 0, -6], [.8, 0, 0, -6], [.94, 0, 0, 80], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.2, 0, 0, 5], [.34, 0, 0, 0], [.8, 0, 0, 0], [1, 0, 0, 28]],
  head: [[0, 0, 0, 0], [.2, 0, 5, -3], [.36, 3, 5, 9], [.8, 3, 4, 9], [1, 0, 0, 0]],
  hips: [[0, 0, 0, 0], [.25, 0, 0, -4], [.8, 0, 0, -4], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.3, 0, 0, 3], [.8, 0, 0, 3], [1, 0, 0, 0]],
  thighR: [[0, 0, 0, 0], [.3, 0, 0, 0], [.35, 0, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.4, 0, 8, 0], [.8, 0, -8, 0], [1, 0, 0, 0]] },
  add: (u) => { const a = u > .3 && u < .85 ? S(Math.PI * (u - .3) / .55) : 0; return { elbowL: [0, 0, 26 * a * S(TAU * 5.5 * (u - .3))], shoulderL: [0, 0, 7 * a * S(TAU * 5.5 * (u - .3) + 1.2)] }; } });

// Happy: saltinhos rítmicos de alegria, cauda abanando, bico para o alto, asas abertas vibrando de leve.
def('happy', { dur: 2.2, prio: 'reaction', k: {
  head: [[0, 0, 0, 0], [.2, -10, 0, 5], [.5, -12, 0, -5], [.8, -6, 0, 4], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.2, -18, 0, 98], [.7, -14, 0, 98], [1, 0, 0, 98]], shoulderR: [[0, 0, 0, 0], [.2, 0, 0, 10], [.7, 0, 0, 12], [1, 0, 0, 0]],
  chest: [[0, 0, 0, 0], [.2, -6, 0, 0], [.8, -6, 0, 0], [1, 0, 0, 0]] },
  add: (u) => { const b = S(TAU * 3 * u); const w = S(Math.PI * u); return { tail1: [0, 20 * S(TAU * 6 * u), 0], tail2: [0, 24 * S(TAU * 6 * u + .8), 0], thighL: [8 * Math.max(0, b) * w, 0, 0], thighR: [8 * Math.max(0, -b) * w, 0, 0], hips: [0, 0, 3 * b * w] }; },
  p: [[0, 0, 0, 0], [.1, 0, .0, 0], [.25, 0, .06, 0], [.4, 0, 0, 0], [.55, 0, .06, 0], [.7, 0, 0, 0], [.85, 0, .05, 0], [1, 0, 0, 0]] });

// Excited: sapateado rápido e vibração de corpo inteiro, asas abertas tremendo, cabeça balançando.
def('excited', { dur: 2.4, ground: true, prio: 'reaction', k: {
  shoulderL: [[0, 0, 0, 98], [.15, 46, 0, 98], [.85, 46, 0, 98], [1, 0, 0, 98]], shoulderR: [[0, 0, 0, 0], [.15, 0, 0, 14], [.85, 0, 0, 14], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.2, 5, 0, 0], [.8, 5, 0, 0], [1, 0, 0, 0]] },
  add: (u) => { const w = S(Math.PI * u), f = S(TAU * 7 * u); return { thighL: [14 * Math.max(0, f) * w, 0, 0], thighR: [14 * Math.max(0, -f) * w, 0, 0], elbowL: [0, 0, 14 * f * w], head: [3 * f * w, 14 * S(TAU * 2.5 * u) * w, 0], chest: [0, 3 * S(TAU * 7 * u) * w, 0], tail1: [0, 16 * f * w, 0], hips: [0, 0, 4 * f * w] }; },
  p: [[0, 0, 0, 0], [.07, 0, .03, 0], [.14, 0, 0, 0], [.21, 0, .03, 0], [.28, 0, 0, 0], [.35, 0, .03, 0], [.42, 0, 0, 0], [.5, 0, .03, 0], [.57, 0, 0, 0], [.64, 0, .03, 0], [.71, 0, 0, 0], [.78, 0, .03, 0], [.85, 0, 0, 0], [1, 0, 0, 0]] });

// Dance: balanço de quadril para os lados, passos alternados, cabeça no ritmo, asas e cauda ao compasso.
def('dance', { dur: 3.2, loop: true, prio: 'gesture', ground: true, k: {
  hips: [[0, 0, -10, 9], [.25, 0, 0, 0], [.5, 0, 10, -9], [.75, 0, 0, 0], [1, 0, -10, 9]],
  spine: [[0, 0, 6, -5], [.5, 0, -6, 5], [1, 0, 6, -5]], chest: [[0, 3, 0, 0], [.25, -3, 0, 0], [.5, 3, 0, 0], [.75, -3, 0, 0], [1, 3, 0, 0]],
  head: [[0, 4, 8, -8], [.25, -3, 0, 0], [.5, 4, -8, 8], [.75, -3, 0, 0], [1, 4, 8, -8]],
  thighL: [[0, -22, 0, 0], [.25, 0, 0, 0], [.5, 4, 0, 0], [.75, 0, 0, 0], [1, -22, 0, 0]], thighR: [[0, 4, 0, 0], [.25, 0, 0, 0], [.5, -22, 0, 0], [.75, 0, 0, 0], [1, 4, 0, 0]],
  footL: [[0, 14, 0, 0], [.5, 0, 0, 0], [1, 14, 0, 0]], footR: [[0, 0, 0, 0], [.5, 14, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 38, 0, 98], [.25, 0, 0, 98], [.5, -38, 0, 98], [.75, 0, 0, 98], [1, 38, 0, 98]], elbowL: [[0, 0, 0, 20], [.5, 0, 0, 36], [1, 0, 0, 20]],
  shoulderR: [[0, 0, 0, 14], [.5, 0, 0, 0], [1, 0, 0, 14]],
  tail1: [[0, 0, 16, 0], [.5, 0, -16, 0], [1, 0, 16, 0]], tail2: [[0, 0, 22, 0], [.5, 0, -22, 0], [1, 0, 22, 0]] },
  p: [[0, 0, 0, 0], [.125, 0, .02, 0], [.25, 0, 0, 0], [.375, 0, .02, 0], [.5, 0, 0, 0], [.625, 0, .02, 0], [.75, 0, 0, 0], [.875, 0, .02, 0], [1, 0, 0, 0]] });

// Laugh: cabeça jogada para trás, tronco sacudindo em pequenas oscilações rápidas, asas caídas tremendo, cauda para cima.
def('laugh', { dur: 2.6, ground: true, prio: 'reaction', k: {
  head: [[0, 0, 0, 0], [.15, -18, 0, 4], [.5, -14, 0, -3], [.82, -8, 0, 2], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.15, -7, 0, 0], [.8, -5, 0, 0], [1, 0, 0, 0]], neck: [[0, 0, 0, 0], [.2, -6, 0, 0], [.8, -4, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.2, -16, 0, 0], [.8, -12, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.2, -14, 0, 0], [.8, -10, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.15, 0, 0, 108], [.8, 0, 0, 106], [1, 0, 0, 98]], shoulderR: [[0, 0, 0, 0], [.2, 0, 0, 14], [.8, 0, 0, 12], [1, 0, 0, 0]] },
  add: (u) => { const w = Math.min(1, u / .12) * Math.min(1, (1 - u) / .15), f = S(TAU * 9 * u); return { chest: [4.5 * f * w, 0, 0], head: [3 * S(TAU * 9 * u + 1) * w, 0, 0], shoulderL: [0, 0, 5 * f * w], shoulderR: [0, 0, 4 * f * w], hips: [0, 0, 1.5 * S(TAU * 4.5 * u) * w] }; },
  p: [[0, 0, 0, 0], [.5, 0, .004, 0], [1, 0, 0, 0]] });

// Thinking: pende a cabeça, olha para cima, asa vai ao peito (mão no queixo) e pensa; peso num dos pés.
def('thinking', { dur: 4.4, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.2, 4, -6, 10], [.4, -10, 8, 14], [.62, -8, 10, 12], [.8, 5, 4, 8], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.3, -3, 4, 5], [.7, -3, 5, 5], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.2, -40, 0, 90], [.38, -62, 0, 96], [.75, -62, 0, 96], [.92, -15, 0, 98], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.38, -40, 0, 38], [.75, -44, 0, 40], [.92, 0, 0, 30], [1, 0, 0, 28]],
  hips: [[0, 0, 0, 0], [.3, 0, 0, 5], [.75, 0, 0, 5], [1, 0, 0, 0]], spine: [[0, 0, 0, 0], [.3, 4, 0, 0], [.75, 4, 0, 0], [1, 0, 0, 0]],
  thighR: [[0, 0, 0, 0], [.4, -10, 0, 0], [.8, -10, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.5, 0, 7, 0], [1, 0, 0, 0]] } });

// Curious: avança o corpo, inclina a cabeça para um lado, observa, depois troca de lado e olha em outra direção.
def('curious', { dur: 3.8, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.18, 3, -8, -18], [.4, 5, -10, -20], [.52, 0, 0, 0], [.7, 4, 14, 18], [.88, 3, 12, 16], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.2, 4, -3, -6], [.45, 4, -3, -6], [.55, 0, 0, 0], [.75, 4, 4, 6], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.2, 9, 0, 0], [.45, 9, 0, 0], [.55, 2, 0, 0], [.75, 8, 0, 0], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.2, 4, 0, 0], [.45, 4, 0, 0], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.2, -14, 0, 0], [.45, -14, 0, 0], [.6, 0, 0, 0], [1, 0, 0, 0]], footL: [[0, 0, 0, 0], [.2, 10, 0, 0], [.45, 10, 0, 0], [.6, 0, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.3, 0, -10, 0], [.7, 0, 10, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.3, -6, -12, 0], [.7, -6, 12, 0], [1, 0, 0, 0]] } });

// Surprised: recua de súbito, asas se abrem de uma vez, cabeça para trás e inclinada, pequeno pulo e depois relaxa.
def('surprised', { dur: 2.6, prio: 'reaction', ground: true, k: {
  head: [[0, 0, 0, 0], [.07, -16, 0, 10], [.14, -20, 0, 14], [.55, -14, 0, 10], [.85, -3, 0, 2], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.08, -10, 0, 0], [.55, -6, 0, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.08, -14, 0, 0], [.16, -16, 0, 0], [.55, -10, 0, 0], [.9, -2, 0, 0], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.1, -5, 0, 0], [.6, -3, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.08, 0, 0, 56], [.16, 0, 0, 44], [.6, 0, 0, 54], [.9, 0, 0, 92], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.1, 0, 0, 8], [.6, 0, 0, 12], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.08, 0, 0, 36], [.16, 0, 0, 46], [.6, 0, 0, 38], [.9, 0, 0, 4], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.08, 10, 0, 0], [.6, 6, 0, 0], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.08, 10, 0, 0], [.6, 6, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.1, -22, 0, 0], [.6, -14, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.1, -24, 0, 0], [.6, -12, 0, 0], [1, 0, 0, 0]] },
  p: [[0, 0, 0, 0], [.06, 0, .0, 0], [.13, 0, .07, 0], [.24, 0, 0, 0], [1, 0, 0, 0]] });

// Shy: vira o corpo para o lado, abaixa a cabeça, encolhe, asa cruza o peito e balança o pé.
def('shy', { dur: 3.8, prio: 'gesture', k: {
  hips: [[0, 0, 0, 0], [.25, 0, -18, 3], [.75, 0, -18, 3], [1, 0, 0, 0]], spine: [[0, 0, 0, 0], [.25, 8, -8, 0], [.75, 8, -8, 0], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.22, 22, -20, 10], [.5, 18, -26, 12], [.62, 24, -14, 8], [.8, 20, -22, 10], [1, 0, 0, 0]], neck: [[0, 0, 0, 0], [.25, 8, -6, 0], [.75, 8, -6, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.25, -36, 0, 100], [.75, -36, 0, 100], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.25, -50, 0, 34], [.75, -52, 0, 34], [1, 0, 0, 28]],
  thighR: [[0, 0, 0, 0], [.4, 0, 0, 0], [.5, 12, 0, 0], [.6, 0, 0, 0], [.7, 12, 0, 0], [.8, 0, 0, 0], [1, 0, 0, 0]], footR: [[0, 0, 0, 0], [.5, -10, 0, 0], [.7, -10, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.3, 14, 0, 0], [.75, 14, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.3, 16, 0, 0], [.75, 16, 0, 0], [1, 0, 0, 0]] } });

// ============================== MOVIMENTO ==============================
// Walk: passos alternados, balanço do tronco contra os quadris, asa esquerda balançando de leve, cabeça estável.
def('walk', { dur: 1.2, loop: true, prio: 'gesture', ground: true, k: {
  thighL: [[0, -26, 0, 0], [.25, 0, 0, 0], [.5, 24, 0, 0], [.75, 0, 0, 0], [1, -26, 0, 0]], thighR: [[0, 24, 0, 0], [.25, 0, 0, 0], [.5, -26, 0, 0], [.75, 0, 0, 0], [1, 24, 0, 0]],
  footL: [[0, 16, 0, 0], [.25, -6, 0, 0], [.5, -14, 0, 0], [.75, 12, 0, 0], [1, 16, 0, 0]], footR: [[0, -14, 0, 0], [.25, 12, 0, 0], [.5, 16, 0, 0], [.75, -6, 0, 0], [1, -14, 0, 0]],
  hips: [[0, 0, -6, 3], [.5, 0, 6, -3], [1, 0, -6, 3]], spine: [[0, 0, 5, 0], [.5, 0, -5, 0], [1, 0, 5, 0]], chest: [[0, 2, 0, 0], [.25, -1, 0, 0], [.5, 2, 0, 0], [.75, -1, 0, 0], [1, 2, 0, 0]],
  head: [[0, 0, -4, 0], [.5, 0, 4, 0], [1, 0, -4, 0]],
  shoulderL: [[0, 14, 0, 98], [.5, -14, 0, 98], [1, 14, 0, 98]], elbowL: [[0, 0, 0, 30], [1, 0, 0, 30]], shoulderR: [[0, 0, 0, 6], [1, 0, 0, 6]],
  tail1: [[0, 0, 8, 0], [.5, 0, -8, 0], [1, 0, 8, 0]], tail2: [[0, 0, 12, 0], [.5, 0, -12, 0], [1, 0, 12, 0]] },
  p: [[0, 0, .004, 0], [.25, 0, -.004, 0], [.5, 0, .004, 0], [.75, 0, -.004, 0], [1, 0, .004, 0]] });

// Run: passos curtos e rápidos com tronco inclinado, braço batendo atrás, cabeça à frente.
def('run', { dur: .64, loop: true, prio: 'gesture', ground: true, k: {
  thighL: [[0, -38, 0, 0], [.25, 0, 0, 0], [.5, 34, 0, 0], [.75, 0, 0, 0], [1, -38, 0, 0]], thighR: [[0, 34, 0, 0], [.25, 0, 0, 0], [.5, -38, 0, 0], [.75, 0, 0, 0], [1, 34, 0, 0]],
  footL: [[0, 22, 0, 0], [.5, -20, 0, 0], [1, 22, 0, 0]], footR: [[0, -20, 0, 0], [.5, 22, 0, 0], [1, -20, 0, 0]],
  spine: [[0, 16, 4, 0], [.5, 16, -4, 0], [1, 16, 4, 0]], chest: [[0, 4, 0, 0], [.5, 4, 0, 0], [1, 4, 0, 0]], hips: [[0, 8, -4, 2], [.5, 8, 4, -2], [1, 8, -4, 2]],
  head: [[0, -14, 0, 0], [1, -14, 0, 0]], neck: [[0, -6, 0, 0], [1, -6, 0, 0]],
  shoulderL: [[0, 38, 0, 100], [.5, -38, 0, 100], [1, 38, 0, 100]], elbowL: [[0, 0, 0, 36], [.5, 0, 0, 24], [1, 0, 0, 36]], shoulderR: [[0, 0, 0, 14], [.5, 0, 0, 22], [1, 0, 0, 14]],
  tail1: [[0, -12, 8, 0], [.5, -12, -8, 0], [1, -12, 8, 0]], tail2: [[0, -10, 10, 0], [.5, -10, -10, 0], [1, -10, 10, 0]] },
  p: [[0, 0, .0, 0], [.25, 0, .035, 0], [.5, 0, 0, 0], [.75, 0, .035, 0], [1, 0, 0, 0]] });

// Jump: agacha e joga os braços para trás, estica as pernas e salta com asas para o alto, cai e amortece.
def('jump', { dur: 1.7, ground: true, prio: 'gesture', k: {
  spine: [[0, 0, 0, 0], [.22, 16, 0, 0], [.34, -4, 0, 0], [.5, -8, 0, 0], [.7, 4, 0, 0], [.8, 14, 0, 0], [.92, 3, 0, 0], [1, 0, 0, 0]],
  hips: [[0, 0, 0, 0], [.22, 12, 0, 0], [.34, -6, 0, 0], [.7, 0, 0, 0], [.8, 10, 0, 0], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.22, -34, 0, 0], [.34, 14, 0, 0], [.5, 22, 0, 0], [.7, -18, 0, 0], [.8, -32, 0, 0], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.22, -34, 0, 0], [.34, 14, 0, 0], [.5, 22, 0, 0], [.7, -18, 0, 0], [.8, -32, 0, 0], [1, 0, 0, 0]],
  footL: [[0, 0, 0, 0], [.22, 28, 0, 0], [.34, -26, 0, 0], [.5, -20, 0, 0], [.8, 24, 0, 0], [1, 0, 0, 0]], footR: [[0, 0, 0, 0], [.22, 28, 0, 0], [.34, -26, 0, 0], [.5, -20, 0, 0], [.8, 24, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.22, 40, 0, 104], [.36, -10, 0, 20], [.5, -4, 0, 12], [.72, 0, 0, 50], [.82, 24, 0, 96], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.36, 0, 0, 8], [.5, 0, 0, 6], [.82, 0, 0, 30], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.22, 18, 0, 8], [.36, 0, 0, 50], [.5, 0, 0, 54], [.8, 0, 0, 10], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.22, 10, 0, 0], [.36, -14, 0, 0], [.5, -8, 0, 0], [.8, 8, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.22, 10, 0, 0], [.36, -16, 0, 0], [.7, 8, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.4, -14, 0, 0], [.7, 10, 0, 0], [1, 0, 0, 0]] },
  p: [[0, 0, 0, 0], [.22, 0, 0, 0], [.36, 0, .02, 0], [.5, 0, .2, 0], [.64, 0, .13, 0], [.8, 0, 0, 0], [1, 0, 0, 0]] });

// Turn: gira o corpo inteiro numa volta com passinhos e asas abertas para equilibrar.
def('turn', { dur: 2.2, prio: 'gesture', ground: true, k: {
  head: [[0, 0, 0, 0], [.2, 0, 0, -6], [.8, 0, 0, 0], [1, 0, 0, 0]], hips: [[0, 0, 0, 0], [.2, 0, 0, 5], [.8, 0, 0, 0], [1, 0, 0, 0]], spine: [[0, 0, 0, 0], [.2, 4, 0, 0], [.8, 3, 0, 0], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.15, -20, 0, 0], [.3, 16, 0, 0], [.45, -18, 0, 0], [.6, 14, 0, 0], [.75, -10, 0, 0], [.9, 4, 0, 0], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.15, 14, 0, 0], [.3, -18, 0, 0], [.45, 16, 0, 0], [.6, -16, 0, 0], [.75, 10, 0, 0], [.9, -4, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.2, 0, 0, 62], [.8, 0, 0, 64], [1, 0, 0, 98]], shoulderR: [[0, 0, 0, 0], [.2, 0, 0, 34], [.8, 0, 0, 34], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.4, 0, -18, 0], [.8, 0, -8, 0], [1, 0, 0, 0]] },
  ry: [[0, 0], [.1, 0], [.9, 360], [1, 360]] });

// Fly: sobe do chão com as pernas encolhidas, asa esquerda bate em amplitude larga (a direita bate curto), cauda desce de leme.
def('fly', { dur: 2, loop: true, prio: 'gesture', k: {
  thighL: [[0, -28, 0, 0], [1, -28, 0, 0]], thighR: [[0, -30, 0, 0], [1, -30, 0, 0]], footL: [[0, 30, 0, 0], [1, 30, 0, 0]], footR: [[0, 30, 0, 0], [1, 30, 0, 0]],
  spine: [[0, 12, 0, 0], [1, 12, 0, 0]], head: [[0, -8, 0, 0], [1, -8, 0, 0]], tail1: [[0, 18, 0, 0], [1, 18, 0, 0]], tail2: [[0, 14, 0, 0], [1, 14, 0, 0]] },
  add: (u) => { const f = S(TAU * 3 * u); return { shoulderL: [0, 0, 52 + 52 * f], elbowL: [0, 0, 10 + 14 * S(TAU * 3 * u - .8)], shoulderR: [0, 0, 20 + 22 * f], chest: [2 * S(TAU * 6 * u), 0, 0] }; },
  p: [[0, 0, .1, 0], [.17, 0, .125, 0], [.33, 0, .1, 0], [.5, 0, .125, 0], [.67, 0, .1, 0], [.83, 0, .125, 0], [1, 0, .1, 0]] });

// Land: desce com as asas abertas, estende as pernas, amortece agachando e se ergue.
def('land', { dur: 1.5, prio: 'gesture', k: {
  shoulderL: [[0, 0, 0, 40], [.25, 0, 0, 36], [.5, 0, 0, 70], [.8, 0, 0, 96], [1, 0, 0, 98]], shoulderR: [[0, 0, 0, 40], [.25, 0, 0, 44], [.5, 0, 0, 24], [.85, 0, 0, 4], [1, 0, 0, 0]],
  thighL: [[0, 0, -0, 0], [.1, 24, 0, 0], [.4, -26, 0, 0], [.6, -34, 0, 0], [.85, -6, 0, 0], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.1, 24, 0, 0], [.4, -26, 0, 0], [.6, -34, 0, 0], [.85, -6, 0, 0], [1, 0, 0, 0]],
  footL: [[0, 0, 0, 0], [.1, -24, 0, 0], [.4, 24, 0, 0], [.6, 30, 0, 0], [1, 0, 0, 0]], footR: [[0, 0, 0, 0], [.1, -24, 0, 0], [.4, 24, 0, 0], [.6, 30, 0, 0], [1, 0, 0, 0]],
  spine: [[0, 6, 0, 0], [.4, 6, 0, 0], [.6, 16, 0, 0], [.85, 2, 0, 0], [1, 0, 0, 0]], hips: [[0, 0, 0, 0], [.6, 10, 0, 0], [1, 0, 0, 0]], head: [[0, -6, 0, 0], [.4, -4, 0, 0], [.6, 8, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 12, 0, 0], [.6, -12, 0, 0], [1, 0, 0, 0]] },
  p: [[0, 0, .12, 0], [.2, 0, .1, 0], [.5, 0, .0, 0], [1, 0, 0, 0]] });

// Look Around: só a cabeça e o pescoço (com um giro leve do tronco) varrem o ambiente; as asas ficam quietas.
def('lookAround', { dur: 4.6, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.14, 2, -34, -4], [.3, 3, -36, -4], [.42, -2, 0, 0], [.58, -4, 34, 4], [.72, -3, 36, 4], [.84, -10, 6, 0], [.92, -9, 0, 0], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.14, 0, -12, 0], [.3, 0, -12, 0], [.58, 0, 12, 0], [.72, 0, 12, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.2, 0, -8, 0], [.3, 0, -8, 0], [.62, 0, 8, 0], [.74, 0, 8, 0], [1, 0, 0, 0]], hips: [[0, 0, 0, 0], [.2, 0, -4, 0], [.64, 0, 4, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.3, 0, 5, 0], [.7, 0, -5, 0], [1, 0, 0, 0]] } });

// Head Nod: afirmação clara, três acenos de cabeça com o tronco acompanhando.
def('headNod', { dur: 1.9, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.1, -8, 0, 0], [.22, 22, 0, 0], [.34, -4, 0, 0], [.46, 22, 0, 0], [.58, -2, 0, 0], [.7, 20, 0, 0], [.86, 0, 0, 0], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.22, 8, 0, 0], [.46, 8, 0, 0], [.7, 8, 0, 0], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.22, 4, 0, 0], [.46, 4, 0, 0], [.7, 4, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.3, -6, 0, 0], [.7, -6, 0, 0], [1, 0, 0, 0]] } });

// Shake Head: negação — cabeça gira de um lado a outro, tronco recua um pouco e a cauda acompanha em contramovimento.
def('shakeHead', { dur: 2, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.1, 2, 4, 0], [.2, 3, -26, -3], [.32, 3, 24, 3], [.44, 3, -24, -3], [.56, 3, 22, 3], [.68, 3, -16, -2], [.8, 2, 6, 0], [1, 0, 0, 0]],
  neck: [[0, 0, 0, 0], [.2, 0, -8, 0], [.32, 0, 8, 0], [.44, 0, -8, 0], [.56, 0, 7, 0], [.8, 0, 0, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.15, -5, 0, 0], [.75, -4, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.2, 0, 10, 0], [.32, 0, -10, 0], [.44, 0, 10, 0], [.56, 0, -8, 0], [1, 0, 0, 0]] } });

// Point: gira o corpo e a cabeça para o lado e ESTICA a asa esquerda horizontalmente apontando; a asa volta devagar.
def('point', { dur: 2.8, prio: 'gesture', k: {
  hips: [[0, 0, 0, 0], [.22, 0, -14, 0], [.8, 0, -14, 0], [1, 0, 0, 0]], spine: [[0, 0, 0, 0], [.22, 4, -10, 0], [.8, 4, -10, 0], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.2, 0, -26, 0], [.8, 0, -26, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.14, 0, 0, 98], [.3, -12, 0, 60], [.42, -26, 0, 62], [.58, -26, 0, 62], [.84, -6, 0, 90], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.3, 0, 0, 4], [.58, 0, 0, 2], [.84, 0, 0, 20], [1, 0, 0, 28]],
  thighL: [[0, 0, 0, 0], [.25, -10, 0, 0], [.8, -10, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.3, 0, 10, 0], [.8, 0, 10, 0], [1, 0, 0, 0]] },
  add: (u) => { const w = u > .42 && u < .6 ? S(Math.PI * (u - .42) / .18) : 0; return { shoulderL: [-8 * w, 0, 0] }; } });

// ============================== LOJA ==============================
// Present Product: vira o corpo para o produto, estende a asa esquerda com a lata, gira o punho e faz uma pequena reverência.
def('presentProduct', { dur: 3.4, prio: 'gesture', props: ['can'], k: {
  hips: [[0, 0, 0, 0], [.2, 0, -12, 0], [.75, 0, -12, 0], [1, 0, 0, 0]], spine: [[0, 0, 0, 0], [.25, 6, -8, 0], [.5, 12, -8, 0], [.75, 6, -6, 0], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.2, 6, -22, 0], [.5, 12, -18, 0], [.75, 0, -10, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.2, -30, 0, 96], [.4, -66, 0, 70], [.5, -66, 0, 66], [.64, -58, 0, 76], [.8, -30, 0, 92], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.4, -22, 0, 14], [.5, -24, 0, 8], [.64, -30, 0, 16], [.8, -10, 0, 24], [1, 0, 0, 28]],
  thighL: [[0, 0, 0, 0], [.3, -14, 0, 0], [.75, -14, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.4, 0, 12, 0], [.8, 0, 10, 0], [1, 0, 0, 0]] },
  add: (u) => { const w = u > .46 && u < .72 ? S(Math.PI * (u - .46) / .26) : 0; return { elbowL: [0, 0, 12 * w * S(TAU * 2 * (u - .46))] }; } });

// Hold Box: carrega a caixa junto ao peito com as duas asas à frente, andando de leve; olha por cima da caixa.
def('holdBox', { dur: 2.4, loop: true, prio: 'ambient', props: ['box'], ground: true, k: {
  shoulderL: [[0, -34, 0, 84], [1, -34, 0, 84]], elbowL: [[0, -28, 0, 20], [1, -28, 0, 20]], shoulderR: [[0, -30, 0, 22], [1, -30, 0, 22]], elbowR: [[0, -20, 0, 10], [1, -20, 0, 10]],
  spine: [[0, -5, 0, 0], [1, -5, 0, 0]], head: [[0, -10, 0, 0], [.5, -12, 0, 3], [1, -10, 0, 0]],
  thighL: [[0, -14, 0, 0], [.25, 0, 0, 0], [.5, 12, 0, 0], [.75, 0, 0, 0], [1, -14, 0, 0]], thighR: [[0, 12, 0, 0], [.25, 0, 0, 0], [.5, -14, 0, 0], [.75, 0, 0, 0], [1, 12, 0, 0]],
  hips: [[0, 0, -4, 2], [.5, 0, 4, -2], [1, 0, -4, 2]], tail1: [[0, 0, 6, 0], [.5, 0, -6, 0], [1, 0, 6, 0]] },
  p: [[0, 0, .004, 0], [.25, 0, -.003, 0], [.5, 0, .004, 0], [.75, 0, -.003, 0], [1, 0, .004, 0]] });

// Shopping Bag: passeia orgulhoso com a sacola na asa baixada, queixo erguido e balanço gostoso de quadril; sacola balança.
def('shoppingBag', { dur: 2.6, loop: true, prio: 'ambient', props: ['bag'], ground: true, k: {
  head: [[0, -6, 6, 0], [.5, -8, -6, 3], [1, -6, 6, 0]], chest: [[0, -3, 0, 0], [1, -3, 0, 0]],
  thighL: [[0, -16, 0, 0], [.25, 0, 0, 0], [.5, 14, 0, 0], [.75, 0, 0, 0], [1, -16, 0, 0]], thighR: [[0, 14, 0, 0], [.25, 0, 0, 0], [.5, -16, 0, 0], [.75, 0, 0, 0], [1, 14, 0, 0]],
  hips: [[0, 0, -8, 6], [.5, 0, 8, -6], [1, 0, -8, 6]], spine: [[0, 0, 5, -3], [.5, 0, -5, 3], [1, 0, 5, -3]],
  shoulderL: [[0, 12, 0, 92], [.5, -12, 0, 96], [1, 12, 0, 92]], elbowL: [[0, -14, 0, 18], [.5, -4, 0, 24], [1, -14, 0, 18]], shoulderR: [[0, 0, 0, 10], [.5, 0, 0, 14], [1, 0, 0, 10]],
  tail1: [[0, 0, 10, 0], [.5, 0, -10, 0], [1, 0, 10, 0]], tail2: [[0, 0, 14, 0], [.5, 0, -14, 0], [1, 0, 14, 0]] },
  p: [[0, 0, .004, 0], [.25, 0, -.003, 0], [.5, 0, .004, 0], [.75, 0, -.003, 0], [1, 0, .004, 0]] });

// Celebrate Purchase: sequência de festa — agacha, dois saltos com sacola no alto e asas alternadas, giro de 360° e pose de vitória.
def('celebratePurchase', { dur: 4.2, ground: true, prio: 'critical', props: ['bag'], k: {
  spine: [[0, 0, 0, 0], [.1, 12, 0, 0], [.2, -8, 0, 0], [.34, 8, 0, 0], [.42, -8, 0, 0], [.58, 0, 0, 0], [.8, -6, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.1, 36, 0, 100], [.2, -10, 0, 10], [.3, -4, 0, 4], [.4, -10, 0, 12], [.55, -6, 0, 4], [.8, -6, 0, 6], [.94, 0, 0, 70], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.2, 0, 0, 6], [.55, 0, 0, 0], [.8, 0, 0, 0], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.1, 14, 0, 6], [.2, 0, 0, 44], [.34, 0, 0, 22], [.42, 0, 0, 50], [.6, 0, 0, 36], [.8, 0, 0, 48], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.1, -30, 0, 0], [.2, 12, 0, 0], [.28, -16, 0, 0], [.34, -28, 0, 0], [.42, 12, 0, 0], [.52, -10, 0, 0], [.6, 0, 0, 0], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.1, -30, 0, 0], [.2, 12, 0, 0], [.28, -16, 0, 0], [.34, -28, 0, 0], [.42, 12, 0, 0], [.52, -10, 0, 0], [.6, 0, 0, 0], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.1, 8, 0, 0], [.2, -16, 0, 6], [.42, -14, 0, -6], [.6, -8, 0, 4], [.8, -10, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.2, -18, 0, 0], [.42, -18, 0, 0], [.8, -12, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.2, -22, 0, 0], [.42, -22, 0, 0], [.8, -10, 0, 0], [1, 0, 0, 0]] },
  add: (u) => ({ tail1: [0, 14 * S(TAU * 5 * u) * Math.min(1, u * 4), 0] }),
  p: [[0, 0, 0, 0], [.1, 0, 0, 0], [.2, 0, .14, 0], [.28, 0, 0, 0], [.34, 0, 0, 0], [.42, 0, .15, 0], [.52, 0, 0, 0], [.58, 0, .05, 0], [.66, 0, 0, 0], [1, 0, 0, 0]],
  ry: [[0, 0], [.52, 0], [.74, 360], [1, 360]] });

// Empty Cart: segura a cesta vazia, olha dentro, dá de ombros, suspira abaixando o tronco e balança a cabeça.
def('emptyCart', { dur: 4, prio: 'reaction', props: ['basket'], ground: true, k: {
  head: [[0, 0, 0, 0], [.14, 26, 0, 0], [.34, 26, 8, 4], [.46, 20, -8, -4], [.62, 0, 0, 0], [.74, -4, 18, 10], [.86, -4, -4, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.14, 12, 0, 0], [.5, 12, 0, 0], [.62, 2, 0, 0], [.82, 5, 0, 0], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.14, 5, 0, 0], [.55, 5, 0, 0], [.64, -4, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.14, -34, 0, 82], [.6, -34, 0, 82], [.68, -22, 0, 108], [.8, -30, 0, 84], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.14, -28, 0, 20], [.6, -30, 0, 20], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.14, -26, 0, 16], [.6, -26, 0, 16], [.68, -22, 0, 30], [.8, -26, 0, 16], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.2, 18, 0, 0], [.6, 18, 0, 0], [.7, 8, 0, 0], [1, 0, 0, 0]], tail2: [[0, 0, 0, 0], [.2, 20, 0, 0], [.6, 20, 0, 0], [1, 0, 0, 0]] },
  p: [[0, 0, 0, 0], [.64, 0, 0, 0], [.7, 0, .012, 0], [.78, 0, 0, 0], [1, 0, 0, 0]] });

// Search Not Found: lupa na asa, inclina o corpo e varre o chão com o olhar; encolhe e abaixa a lupa balançando a cabeça.
def('searchNotFound', { dur: 4.4, prio: 'reaction', props: ['magnifier'], ground: true, k: {
  shoulderL: [[0, 0, 0, 98], [.14, -40, 0, 92], [.28, -70, 0, 70], [.6, -70, 0, 72], [.72, -50, 0, 96], [.9, -10, 0, 98], [1, 0, 0, 98]],
  elbowL: [[0, 0, 0, 28], [.28, -34, 0, 18], [.6, -34, 0, 18], [.8, -12, 0, 26], [1, 0, 0, 28]],
  spine: [[0, 0, 0, 0], [.18, 10, 0, 0], [.6, 12, 0, 0], [.74, 4, 0, 0], [1, 0, 0, 0]],
  head: [[0, 0, 0, 0], [.18, 12, -22, 0], [.3, 14, -10, 0], [.42, 14, 14, 0], [.54, 12, -8, 0], [.62, 10, 12, 0], [.72, 6, 0, 8], [.8, 6, 12, 0], [.88, 6, -10, 0], [.95, 2, 4, 0], [1, 0, 0, 0]],
  thighL: [[0, 0, 0, 0], [.2, -12, 0, 0], [.6, -12, 0, 0], [.8, 0, 0, 0], [1, 0, 0, 0]], footL: [[0, 0, 0, 0], [.2, 8, 0, 0], [.6, 8, 0, 0], [.8, 0, 0, 0], [1, 0, 0, 0]],
  tail1: [[0, 0, 0, 0], [.3, 10, 0, 0], [.6, 12, 0, 0], [.8, 4, 0, 0], [1, 0, 0, 0]] } });

// Goodbye: olha para o visitante, acena amplo com o braço inteiro (balanço largo), e fecha com uma reverência amigável.
def('goodbye', { dur: 3.8, prio: 'gesture', k: {
  head: [[0, 0, 0, 0], [.12, -2, 6, 6], [.3, 0, 4, 10], [.7, 0, 4, 10], [.8, 14, 2, 0], [.9, 14, 0, 0], [1, 0, 0, 0]],
  spine: [[0, 0, 0, 0], [.2, -3, 0, 0], [.74, -3, 0, 0], [.83, 16, 0, 0], [.92, 14, 0, 0], [1, 0, 0, 0]], chest: [[0, 0, 0, 0], [.8, 6, 0, 0], [1, 0, 0, 0]],
  shoulderL: [[0, 0, 0, 98], [.2, 0, 0, 40], [.32, 0, 0, 0], [.7, 0, 0, 0], [.82, 0, 0, 40], [.92, 0, 0, 90], [1, 0, 0, 98]], elbowL: [[0, 0, 0, 28], [.32, 0, 0, 0], [.7, 0, 0, 0], [1, 0, 0, 28]],
  shoulderR: [[0, 0, 0, 0], [.3, 0, 0, 22], [.74, 0, 0, 18], [.9, 0, 0, 4], [1, 0, 0, 0]],
  hips: [[0, 0, 0, 0], [.2, 0, 8, -3], [.74, 0, 8, -3], [1, 0, 0, 0]], thighR: [[0, 0, 0, 0], [.25, 8, 0, 0], [.74, 8, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.4, 0, -10, 0], [.8, 0, 10, 0], [1, 0, 0, 0]] },
  add: (u) => { const a = u > .3 && u < .74 ? S(Math.PI * (u - .3) / .44) : 0; return { shoulderL: [20 * a * S(TAU * 3 * (u - .3)), 0, 0], elbowL: [0, 0, 14 * a * S(TAU * 3 * (u - .3) + 1.4)] }; } });

// Construction Worker: martela — golpes ritmados da asa à frente com impacto, tronco acompanha, olha para o prego e bate o pé.
def('constructionWorker', { dur: 2, loop: true, prio: 'ambient', props: ['hammer'], ground: true, k: {
  shoulderL: [[0, -50, 0, 80], [.2, -52, 0, 82], [.34, 20, 0, 90], [.42, 24, 0, 90], [.6, -50, 0, 80], [.8, -52, 0, 82], [.94, 20, 0, 90], [1, -50, 0, 80]],
  elbowL: [[0, -34, 0, 16], [.34, 0, 0, 26], [.6, -34, 0, 16], [.94, 0, 0, 26], [1, -34, 0, 16]],
  spine: [[0, 6, 0, 0], [.34, 14, 0, 0], [.6, 6, 0, 0], [.94, 14, 0, 0], [1, 6, 0, 0]], head: [[0, 14, -8, 0], [.34, 20, -8, 0], [.6, 14, -8, 0], [.94, 20, -8, 0], [1, 14, -8, 0]],
  hips: [[0, 0, -8, 0], [1, 0, -8, 0]], thighR: [[0, 0, 0, 0], [.36, 0, 0, 0], [.4, 10, 0, 0], [.5, 0, 0, 0], [1, 0, 0, 0]], tail1: [[0, 0, 0, 0], [.34, 8, 0, 0], [.6, 0, 0, 0], [.94, 8, 0, 0], [1, 0, 0, 0]] },
  p: [[0, 0, 0, 0], [.34, 0, -.0, 0], [.4, 0, .006, 0], [.5, 0, 0, 0], [1, 0, 0, 0]] });

export const NAMES = Object.keys(D);
export const META = Object.fromEntries(NAMES.map((n) => [n, { dur: D[n].dur, loop: D[n].loop, prio: PRIORITY[D[n].prio], props: D[n].props, ground: !!D[n].ground }]));
// Não suportado pelo rig: thumbsUp (a mão é uma asa de penas, sem polegar/dedos) e piscar/olhos/bico/crista independentes.
export const UNSUPPORTED = { thumbsUp: 'Sem polegar articulado: a mão do cancão é uma asa de penas.', blink: 'Os olhos são pintados na malha única do modelo (sem pálpebras separadas).' };

const FPS = 30, q = new Quaternion(), eu = new Euler(0, 0, 0, 'XYZ');
export function buildClip(name) {
  const d = D[name], n = Math.max(2, Math.round(d.dur * FPS)), times = [];
  const fns = {}; for (const b in d.k) fns[b] = curve(d.k[b], d.loop);
  const pf = d.p ? curve(d.p, d.loop) : null, rf = d.ry ? curve(d.ry.map(([u, v]) => [u, v]), false) : null;
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = u * d.dur, out = {};
    for (const b in NEUTRAL) out[b] = NEUTRAL[b].slice();
    for (const b in fns) out[b] = fns[b](u);
    { const sh = out.shoulderL, el = out.elbowL; if (sh && sh[2] > 40) out.shoulderL = [sh[0], sh[1], sh[2] + ARM.dz * Math.min(1, (sh[2] - 40) / 58)]; if (el) out.elbowL = [el[0], el[1], el[2] + ARM.de * Math.min(1, Math.abs(el[2]) / 28)]; }
    if (d.add) { const a = d.add(u, t); for (const b in a) { const base = out[b] || [0, 0, 0]; out[b] = [base[0] + a[b][0], base[1] + a[b][1], base[2] + a[b][2]]; } }
    if (pf) out.p = pf(u); if (rf) out.ry = rf(u)[0];
    times.push(t); rows.push(out);
  }
  const bones = new Set(); rows.forEach((r) => { for (const k in r) if (k !== 'p' && k !== 'ry') bones.add(k); });
  const tracks = [];
  for (const b of bones) {
    const vals = []; rows.forEach((r) => { const v = r[b] || [0, 0, 0]; eu.set(v[0] * R, v[1] * R, v[2] * R); q.setFromEuler(eu); vals.push(q.x, q.y, q.z, q.w); });
    tracks.push(new QuaternionKeyframeTrack(`${b}.quaternion`, times, vals));
  }
  if (pf) tracks.push(new VectorKeyframeTrack('root.position', times, rows.flatMap((r) => r.p)));
  if (rf) { const vals = []; rows.forEach((r) => { eu.set(0, (r.ry || 0) * R, 0); q.setFromEuler(eu); vals.push(q.x, q.y, q.z, q.w); }); tracks.push(new QuaternionKeyframeTrack('root.quaternion', times, vals)); }
  return new AnimationClip(name, d.dur, tracks);
}
