// Kankão na Obra — joguinho da Toca do Kankão. Canvas 2D puro, sem dependências nem rede.
(() => {
  'use strict';
  const W = 360, H = 560, GROUND = H - 34;
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  let best = +store.get('kankao-jogo-best') || 0, muted = store.get('kankao-jogo-mudo') === '1';

  // ---- sprite do Kankão com o carrinho de mão
  const spr = new Image(); spr.src = '/img/mascote/poses/carrinho-de-mao.webp';
  const PH = 150, PW = PH * 395 / 506;

  // ---- estado
  let state = 'menu', S;
  const keys = { l: false, r: false };
  function fresh() {
    return { x: W / 2, tx: W / 2, items: [], fx: [], score: 0, lives: 3, combo: 0, maxCombo: 0, caught: 0, level: 1, t: 0, spawn: 0.6, shake: 0, flash: 0, hurt: 0, bounce: 0 };
  }
  S = fresh();

  // ---- fundo (desenhado uma vez)
  const bg = document.createElement('canvas'); bg.width = W * 2; bg.height = H * 2;
  (function paintBg() {
    const g = bg.getContext('2d'); g.scale(2, 2);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2D2DFF'); sky.addColorStop(.62, '#7C8BFF'); sky.addColorStop(1, '#C8D0FF');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (const [x, y, r] of [[60, 90, 22], [92, 86, 28], [124, 94, 20], [270, 150, 20], [298, 144, 26], [326, 154, 17]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // prédio em obra (silhueta com andaime)
    g.fillStyle = '#5a63c9'; g.fillRect(24, 300, 120, GROUND - 300); g.fillRect(212, 340, 126, GROUND - 340);
    g.fillStyle = '#4650b8';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { g.fillRect(36 + c * 28, 316 + r * 34, 16, 20); }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { g.fillRect(224 + c * 29, 356 + r * 34, 16, 20); }
    g.strokeStyle = 'rgba(250,250,27,.9)'; g.lineWidth = 2;
    for (const x0 of [212, 338]) { g.beginPath(); g.moveTo(x0, 330); g.lineTo(x0, GROUND); g.stroke(); }
    for (let y = 340; y < GROUND; y += 34) { g.beginPath(); g.moveTo(212, y); g.lineTo(338, y); g.stroke(); }
    g.lineWidth = 1.4; g.beginPath(); for (let y = 340; y < GROUND - 34; y += 34) { g.moveTo(212, y); g.lineTo(338, y + 34); g.moveTo(338, y); g.lineTo(212, y + 34); } g.stroke();
    // guindaste
    g.fillStyle = '#FAFA1B'; g.fillRect(176, 200, 6, GROUND - 200); g.fillRect(100, 196, 190, 6);
    g.fillStyle = '#C70104'; g.fillRect(100, 190, 22, 16);
    g.strokeStyle = '#0E0F2B'; g.lineWidth = 1; g.beginPath(); g.moveTo(112, 206); g.lineTo(112, 252); g.stroke();
    // chão
    g.fillStyle = '#3a3d66'; g.fillRect(0, GROUND, W, H - GROUND);
    g.save(); g.beginPath(); g.rect(0, GROUND, W, 14); g.clip(); g.fillStyle = '#FAFA1B'; g.fillRect(0, GROUND, W, 14); g.fillStyle = '#0E0F2B';
    for (let x = -20; x < W + 20; x += 28) { g.beginPath(); g.moveTo(x, GROUND + 14); g.lineTo(x + 14, GROUND + 14); g.lineTo(x + 28, GROUND); g.lineTo(x + 14, GROUND); g.fill(); }
    g.restore();
  })();

  // ---- tipos de item
  const TYPES = {
    tijolo: { pts: 10, w: 34, h: 22, draw(g) { g.fillStyle = '#C8563B'; rr(g, -17, -11, 34, 22, 3); g.fill(); g.fillStyle = '#8E3320'; for (const x of [-9, 0, 9]) { rr(g, x - 3, -5, 6, 10, 2); g.fill(); } g.strokeStyle = '#E58468'; g.lineWidth = 1.5; rr(g, -16, -10, 32, 20, 3); g.stroke(); } },
    cimento: { pts: 15, w: 38, h: 30, draw(g) { g.fillStyle = '#C9C5B8'; rr(g, -19, -15, 38, 30, 5); g.fill(); g.fillStyle = '#9C988B'; g.fillRect(-19, -15, 38, 6); g.fillStyle = '#2D2DFF'; g.fillRect(-19, -2, 38, 12); g.fillStyle = '#fff'; g.font = '800 8px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('CIMENTO', 0, 7); } },
    tinta: { pts: 20, w: 30, h: 34, draw(g, it) { const c = it.cor; g.fillStyle = '#B9BED6'; rr(g, -15, -14, 30, 30, 4); g.fill(); g.fillStyle = c; g.fillRect(-15, -4, 30, 11); g.fillStyle = '#8E94B8'; rr(g, -17, -17, 34, 6, 3); g.fill(); g.strokeStyle = '#6E7194'; g.lineWidth = 2; g.beginPath(); g.arc(0, -17, 12, Math.PI, 0); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(-6, 17, 3, 0, 7); g.fill(); } },
    martelo: { pts: 25, w: 36, h: 30, draw(g) { g.fillStyle = '#B2753C'; rr(g, -3, -14, 6, 32, 2); g.fill(); g.fillStyle = '#6E7194'; rr(g, -16, -17, 32, 12, 3); g.fill(); g.fillStyle = '#9CA0C4'; g.fillRect(-16, -17, 32, 4); g.fillStyle = '#6E7194'; g.fillRect(-18, -15, 4, 8); } },
    capacete: { pts: 0, w: 38, h: 26, vida: true, draw(g) { g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(0, 4, 17, Math.PI, 0); g.lineTo(21, 9); g.lineTo(-21, 9); g.fill(); g.fillStyle = '#E6D800'; g.fillRect(-3, -14, 6, 14); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(0, 4, 20, 0, 7); g.globalAlpha = .6; g.stroke(); g.globalAlpha = 1; g.fillStyle = '#C70104'; g.font = '900 12px sans-serif'; g.textAlign = 'center'; g.fillText('♥', 0, 8); } },
    prego: { pts: 0, w: 14, h: 38, bad: true, draw(g) { g.fillStyle = '#8f93a8'; g.beginPath(); g.moveTo(-1.6, -14); g.lineTo(1.6, -14); g.lineTo(1.2, 16); g.lineTo(0, 20); g.lineTo(-1.2, 16); g.fill(); g.fillStyle = '#B9BDD0'; rr(g, -7, -18, 14, 5, 2); g.fill(); g.strokeStyle = '#C70104'; g.lineWidth = 2; g.globalAlpha = .75; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.stroke(); g.globalAlpha = 1; } },
  };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const CORES = ['#C70104', '#2D2DFF', '#12A05C', '#FF8A00'];
  function pick() {
    const bad = Math.min(.14 + S.level * .03, .36);
    const r = Math.random();
    if (r < bad) return 'prego';
    if (r < bad + (S.lives < 3 ? .06 : .025)) return 'capacete';
    const q = Math.random();
    return q < .38 ? 'tijolo' : q < .66 ? 'cimento' : q < .86 ? 'tinta' : 'martelo';
  }
  function spawn(tipo, x) {
    tipo = tipo || pick(); const T = TYPES[tipo];
    S.items.push({ tipo, T, x: x ?? (24 + Math.random() * (W - 48)), y: -30, vy: 120 + S.level * 17 + Math.random() * 45, rot: (Math.random() - .5) * .6, vr: (Math.random() - .5) * (T.bad ? 1 : 3), cor: CORES[(Math.random() * CORES.length) | 0] });
  }

  // ---- som (WebAudio, sem arquivos)
  let ac = null;
  function beep(f, d, type, vol, slide) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
    } catch {}
  }
  const sfx = {
    pega(c) { beep(520 + Math.min(c, 12) * 40, .09, 'square', .05); },
    vida() { beep(440, .1, 'triangle', .07); setTimeout(() => beep(660, .1, 'triangle', .07), 90); setTimeout(() => beep(880, .16, 'triangle', .07), 180); },
    dano() { beep(200, .3, 'sawtooth', .08, 70); },
    nivel() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .12, 'square', .05), i * 80)); },
    fim() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', .07), i * 160)); },
  };

  // ---- efeitos
  const pop = (x, y, txt, cor) => S.fx.push({ k: 't', x, y, txt, cor, life: .8, max: .8 });
  const sparks = (x, y, cor, n) => { if (reduce) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 110; S.fx.push({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, cor, life: .45, max: .45 }); } };

  // ---- lógica
  function update(dt) {
    S.t += dt;
    // movimento do carrinho (teclado move o alvo; ponteiro define o alvo)
    if (keys.l) S.tx -= 360 * dt; if (keys.r) S.tx += 360 * dt;
    S.tx = Math.max(PW * .42, Math.min(W - PW * .42, S.tx));
    const old = S.x; S.x += (S.tx - S.x) * Math.min(1, dt * 14); S.bounce += Math.abs(S.x - old) * .22;
    // geração
    S.spawn -= dt;
    if (S.spawn <= 0) { spawn(); S.spawn = Math.max(.34, .95 - S.level * .06) * (.75 + Math.random() * .5); }
    const trayY = GROUND - PH + PH * .44, half = PW * .5;
    for (const it of S.items) {
      it.y += it.vy * dt; it.rot += it.vr * dt;
      if (!it.done && it.y + it.T.h * .3 >= trayY && it.y < trayY + 26 && Math.abs(it.x - (S.x + PW * .03)) < half) { it.done = 1; catchIt(it); }
      else if (!it.done && it.y > GROUND - 6) { it.done = 1; if (!it.T.bad && !it.T.vida) { if (S.combo >= 3) pop(it.x, GROUND - 18, 'combo perdido', '#fff'); S.combo = 0; } sparks(it.x, GROUND, '#cfd3ee', 3); }
    }
    S.items = S.items.filter(i => !i.done);
    for (const f of S.fx) { f.life -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; } else f.y -= 38 * dt; }
    S.fx = S.fx.filter(f => f.life > 0);
    S.shake = Math.max(0, S.shake - dt * 2.4); S.flash = Math.max(0, S.flash - dt * 2.2); S.hurt = Math.max(0, S.hurt - dt);
  }
  function catchIt(it) {
    const T = it.T, x = it.x, y = GROUND - PH * .6;
    if (T.bad) {
      S.lives--; S.combo = 0; S.shake = 1; S.flash = 1; S.hurt = .9; sparks(x, y, '#ff6b6e', 14); pop(x, y - 10, '−1 ♥', '#ff8a8c'); sfx.dano();
      if (S.lives <= 0) return end();
      return;
    }
    if (T.vida) { if (S.lives < 5) S.lives++; pop(x, y - 10, '+1 ♥', '#FAFA1B'); sparks(x, y, '#FAFA1B', 12); sfx.vida(); return; }
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.caught++;
    const mult = Math.min(4, 1 + Math.floor(S.combo / 6)), pts = T.pts * mult;
    const prev = S.level; S.score += pts; S.level = 1 + Math.floor(S.score / 200);
    pop(x, y - 10, '+' + pts + (mult > 1 ? ' x' + mult : ''), mult > 1 ? '#FAFA1B' : '#fff'); sparks(x, y, it.tipo === 'tinta' ? it.cor : '#FAFA1B', 6); sfx.pega(S.combo);
    if (S.level > prev) { pop(W / 2, 150, 'Nível ' + S.level + '!', '#FAFA1B'); sfx.nivel(); }
  }
  const TITULOS = [[0, 'Aprendiz de obra', 'Todo mestre começou carregando tijolo. Bora de novo?'], [150, 'Ajudante de pedreiro', 'Já tem pegada de obra! Dá pra ir mais longe.'], [350, 'Pedreiro de primeira', 'Esse carrinho já rodou muito canteiro!'], [650, 'Mestre de obras', 'Obra tocada com mão firme. Respeito!'], [1000, 'Engenheiro do Kankão', 'Lendário! A obra inteira te aplaude.']];
  function end() {
    state = 'over'; sfx.fim();
    const novo = S.score > best; if (novo) { best = S.score; store.set('kankao-jogo-best', String(best)); }
    const t = [...TITULOS].reverse().find(x => S.score >= x[0]);
    $('endScore').textContent = S.score + ' pontos · ' + S.caught + ' materiais';
    $('endMsg').textContent = t[1] + ' — ' + t[2];
    $('recEnd').textContent = novo && S.score > 0 ? '🏆 Novo recorde!' : 'Recorde: ' + best;
    $('endImg').src = S.score >= 350 ? '/img/mascote/comemorando.webp' : '/img/mascote/poses/bracos-cruzados.webp';
    $('ovEnd').hidden = false; $('tools').hidden = true; setTimeout(() => $('again').focus(), 50);
  }

  // ---- desenho
  function draw() {
    const g = ctx, k = cv.width / W;
    g.setTransform(k, 0, 0, k, 0, 0);
    const sh = reduce ? 0 : S.shake * 7;
    g.save(); if (sh) g.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
    g.drawImage(bg, 0, 0, W, H);
    // guindaste balançando
    const sw = Math.sin(S.t * 1.3) * 5; g.strokeStyle = '#0E0F2B'; g.lineWidth = 1; g.beginPath(); g.moveTo(112, 206); g.lineTo(112 + sw, 252); g.stroke();
    g.fillStyle = '#FAFA1B'; g.fillRect(104 + sw, 252, 16, 8);
    // itens
    for (const it of S.items) { g.save(); g.translate(it.x, it.y); g.rotate(it.rot); g.textAlign = 'center'; it.T.draw(g, it); g.restore(); }
    // jogador
    const bob = Math.sin(S.bounce) * 1.6, hurt = S.hurt > 0 && ((S.hurt * 14) | 0) % 2 === 0;
    g.save(); if (hurt) g.globalAlpha = .45;
    if (spr.complete && spr.naturalWidth) g.drawImage(spr, S.x - PW / 2, GROUND - PH + 6 + bob, PW, PH); else { g.fillStyle = '#FAFA1B'; g.fillRect(S.x - 30, GROUND - 60, 60, 60); }
    g.restore();
    // efeitos
    for (const f of S.fx) {
      const a = Math.max(0, f.life / f.max);
      if (f.k === 'p') { g.globalAlpha = a; g.fillStyle = f.cor; g.fillRect(f.x - 2, f.y - 2, 4, 4); g.globalAlpha = 1; }
      else { g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = f.cor; g.font = '900 17px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,11,69,.85)'; g.strokeText(f.txt, f.x, f.y); g.fillText(f.txt, f.x, f.y); g.globalAlpha = 1; }
    }
    g.restore();
    if (S.flash > 0) { g.fillStyle = `rgba(199,1,4,${S.flash * .35})`; g.fillRect(0, 0, W, H); }
    hud(g);
  }
  function hud(g) {
    g.textAlign = 'left'; g.fillStyle = 'rgba(11,11,69,.55)'; rr(g, 8, 8, W - 100, 44, 12); g.fill();
    for (let i = 0; i < Math.max(3, S.lives); i++) { g.fillStyle = i < S.lives ? '#ff4d52' : 'rgba(255,255,255,.25)'; g.font = '20px sans-serif'; g.fillText('♥', 16 + i * 22, 38); }
    g.textAlign = 'right'; g.fillStyle = '#FAFA1B'; g.font = '900 22px Montserrat,sans-serif'; g.fillText(String(S.score), W - 112, 34);
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 11px Montserrat,sans-serif';
    if (S.combo >= 2) { const m = Math.min(4, 1 + Math.floor(S.combo / 6)); g.fillStyle = '#FAFA1B'; g.fillText('Combo ' + S.combo + (m > 1 ? '  ×' + m : ''), 16, 62 + 2); }
    else { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('Nível ' + S.level, 16, 64); }
    if (S.combo >= 2) { g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'right'; g.fillText('Nível ' + S.level, W - 112, 64); }
  }

  // ---- loop
  let last = 0;
  function frame(ts) {
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (state === 'play') update(dt); else if (state === 'menu') { S.t += dt; S.bounce += dt * 2; }
    draw(); requestAnimationFrame(frame);
  }
  function fit() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.round(cv.width * H / W); }
  new ResizeObserver(fit).observe(cv); fit();

  // ---- controles
  function ptr(e) { const r = cv.getBoundingClientRect(); S.tx = (e.clientX - r.left) / r.width * W; }
  cv.addEventListener('pointermove', (e) => { if (state === 'play') ptr(e); });
  cv.addEventListener('pointerdown', (e) => { if (state === 'play') { ptr(e); cv.setPointerCapture?.(e.pointerId); } });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.l = true; if (state === 'play') e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.r = true; if (state === 'play') e.preventDefault(); }
    else if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && (state === 'play' || state === 'pause')) pause();
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false; });
  function start() { S = fresh(); state = 'play'; $('ovStart').hidden = $('ovEnd').hidden = $('ovPause').hidden = true; $('tools').hidden = false; cv.focus?.(); beep(660, .08, 'square', .05); }
  function pause() { if (state === 'play') { state = 'pause'; $('ovPause').hidden = false; $('pause').textContent = '▶'; $('resume').focus(); } else if (state === 'pause') { state = 'play'; $('ovPause').hidden = true; $('pause').textContent = '⏸'; } }
  $('play').onclick = start; $('again').onclick = start; $('resume').onclick = pause; $('pause').onclick = pause;
  function snd() { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); }
  $('snd').onclick = () => { muted = !muted; store.set('kankao-jogo-mudo', muted ? '1' : '0'); snd(); if (!muted) beep(660, .08); }; snd();
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
  $('recStart').textContent = best ? 'Recorde: ' + best : '';
  setTimeout(() => $('play').focus(), 50);
  window.__jogo = { get s() { return S; }, get state() { return state; }, spawn };
  requestAnimationFrame(frame);
})();
