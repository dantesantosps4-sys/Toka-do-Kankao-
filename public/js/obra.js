// Kankão na Obra — joguinho da Toca do Kankão. Canvas 2D puro, sem dependências nem rede.
(() => {
  'use strict';
  const W = 360, H = 560, GROUND = H - 34;
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  let best = +store.get('kankao-jogo-best') || 0, muted = store.get('kankao-jogo-mudo') === '1';
  let top = []; try { top = JSON.parse(store.get('kankao-jogo-top') || '[]').filter(Number.isFinite); } catch {}
  const rnd = (a, b) => a + Math.random() * (b - a), pickOf = (a) => a[(Math.random() * a.length) | 0];

  const spr = new Image(); spr.src = '/img/mascote/poses/carrinho-de-mao.webp';
  const PH = 150, PW = PH * 395 / 506;

  let state = 'menu', S, cd = 0;
  const keys = { l: false, r: false };
  function fresh() {
    return { x: W / 2, tx: W / 2, items: [], fx: [], seq: [], tele: [], score: 0, lives: 3, combo: 0, maxCombo: 0, caught: 0, level: 1, t: 0, spawn: .5, hold: 0,
      shake: 0, flash: 0, hurt: 0, bounce: 0, squash: 0, shield: false, fever: 0, pw: { ima: 0, lento: 0, dobro: 0 }, say: null, banner: null,
      waveT: 13, cx: W / 2, theme: 0, prevTheme: 0, fade: 1, floors: 1, floorAnim: 1, wave: 0 };
  }
  S = fresh();

  // ---------- cenário ----------
  const THEMES = [
    { sky: ['#2D2DFF', '#7C8BFF', '#C8D0FF'], bld: '#5a63c9', win: '#4650b8', lit: 0, cloud: .55 },
    { sky: ['#4b1f8f', '#ff7a59', '#ffd08a'], bld: '#7a4aa8', win: '#5b3388', lit: .5, cloud: .4 },
    { sky: ['#06062b', '#15155c', '#2f2f96'], bld: '#262672', win: '#FAFA1B', lit: 1, cloud: .12 },
    { sky: ['#1c6ad8', '#8fd0ff', '#fff1b8'], bld: '#4f7fd0', win: '#3b66b8', lit: .15, cloud: .6 },
  ];
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
  const stars = Array.from({ length: 46 }, () => [rnd(4, W - 4), rnd(4, 330), rnd(.6, 1.8), rnd(0, 6.28)]);
  const clouds = [[60, 90, 1, 6], [250, 150, 1.15, 4], [330, 60, .8, 8], [150, 230, .9, 5]];
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function drawScene(g) {
    const A = THEMES[S.prevTheme], B = THEMES[S.theme], f = Math.min(1, S.fade);
    const sky = g.createLinearGradient(0, 0, 0, H);
    for (let i = 0; i < 3; i++) sky.addColorStop([0, .62, 1][i], mix(A.sky[i], B.sky[i], f));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const nightness = A.lit * (1 - f) + B.lit * f;
    if (nightness > .5) {
      g.fillStyle = '#fff'; for (const [x, y, r, p] of stars) { g.globalAlpha = (nightness - .5) * 2 * (.55 + .45 * Math.sin(S.t * 2 + p)); g.fillRect(x, y, r, r); } g.globalAlpha = 1;
      g.fillStyle = `rgba(255,248,210,${(nightness - .5) * 2})`; g.beginPath(); g.arc(300, 78, 22, 0, 7); g.fill(); g.fillStyle = mix(A.sky[0], B.sky[0], f); g.beginPath(); g.arc(310, 72, 20, 0, 7); g.fill();
    }
    g.fillStyle = `rgba(255,255,255,${A.cloud * (1 - f) + B.cloud * f})`;
    for (const [x0, y, sc, sp] of clouds) { const x = ((x0 + S.t * sp) % (W + 120)) - 60; for (const [dx, r] of [[-20, 19], [0, 25], [24, 17]]) { g.beginPath(); g.arc(x + dx * sc, y, r * sc, 0, 7); g.fill(); } }
    const bld = mix(A.bld, B.bld, f), win = B.win, lit = B.lit;
    // prédio que cresce com a pontuação
    const FH = 34, bx = 22, bw = 124;
    for (let i = 0; i < S.floors; i++) {
      const last = i === S.floors - 1, prog = last ? S.floorAnim : 1, h = FH * prog, y = GROUND - FH * i - h;
      g.fillStyle = bld; g.fillRect(bx, y, bw, h + .5);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(bx, y, bw, 2);
      if (prog > .6) for (let c = 0; c < 4; c++) { const on = lit > .3 && ((i * 7 + c * 3) % 5 !== 0); g.fillStyle = on ? '#FAFA1B' : (lit > .3 ? 'rgba(0,0,0,.25)' : win); g.fillRect(bx + 12 + c * 28, y + 8, 16, 20); }
    }
    const topY = GROUND - FH * (S.floors - 1) - FH * S.floorAnim; g.fillStyle = '#FAFA1B'; g.fillRect(bx - 4, topY - 4, bw + 8, 4);
    // andaime à direita
    g.strokeStyle = 'rgba(250,250,27,.9)'; g.lineWidth = 2;
    for (const x0 of [212, 338]) { g.beginPath(); g.moveTo(x0, 330); g.lineTo(x0, GROUND); g.stroke(); }
    for (let y = 340; y < GROUND; y += 34) { g.beginPath(); g.moveTo(212, y); g.lineTo(338, y); g.stroke(); }
    g.lineWidth = 1.4; g.beginPath(); for (let y = 340; y < GROUND - 34; y += 34) { g.moveTo(212, y); g.lineTo(338, y + 34); g.moveTo(338, y); g.lineTo(212, y + 34); } g.stroke();
    // guindaste + carrinho (trolley) que se move com as ondas
    g.fillStyle = '#FAFA1B'; g.fillRect(176, 200, 6, GROUND - 200); g.fillRect(100, 196, 200, 6);
    g.fillStyle = '#C70104'; g.fillRect(292, 188, 18, 14);
    const cx = Math.max(110, Math.min(290, S.cx)), sw = Math.sin(S.t * 1.3) * 3;
    g.fillStyle = '#0E0F2B'; g.fillRect(cx - 7, 202, 14, 6); g.strokeStyle = '#0E0F2B'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, 208); g.lineTo(cx + sw, 246); g.stroke();
    g.fillStyle = '#FAFA1B'; g.fillRect(cx + sw - 6, 246, 12, 7);
    // chão
    g.fillStyle = '#3a3d66'; g.fillRect(0, GROUND, W, H - GROUND);
    g.save(); g.beginPath(); g.rect(0, GROUND, W, 14); g.clip(); g.fillStyle = '#FAFA1B'; g.fillRect(0, GROUND, W, 14); g.fillStyle = '#0E0F2B';
    for (let x = -20; x < W + 20; x += 28) { g.beginPath(); g.moveTo(x, GROUND + 14); g.lineTo(x + 14, GROUND + 14); g.lineTo(x + 28, GROUND); g.lineTo(x + 14, GROUND); g.fill(); }
    g.restore();
  }

  // ---------- itens ----------
  const glow = (g, c, r) => { g.save(); g.globalAlpha = .45 + .25 * Math.sin(S.t * 8); g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.globalAlpha = .18; g.fillStyle = c; g.fill(); g.restore(); };
  const TYPES = {
    tijolo: { pts: 10, w: 34, h: 22, draw(g) { g.fillStyle = '#C8563B'; rr(g, -17, -11, 34, 22, 3); g.fill(); g.fillStyle = '#8E3320'; for (const x of [-9, 0, 9]) { rr(g, x - 3, -5, 6, 10, 2); g.fill(); } g.strokeStyle = '#E58468'; g.lineWidth = 1.5; rr(g, -16, -10, 32, 20, 3); g.stroke(); } },
    cimento: { pts: 15, w: 38, h: 30, draw(g) { g.fillStyle = '#C9C5B8'; rr(g, -19, -15, 38, 30, 5); g.fill(); g.fillStyle = '#9C988B'; g.fillRect(-19, -15, 38, 6); g.fillStyle = '#2D2DFF'; g.fillRect(-19, -2, 38, 12); g.fillStyle = '#fff'; g.font = '800 8px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('CIMENTO', 0, 7); } },
    tinta: { pts: 20, w: 30, h: 34, draw(g, it) { const c = it.cor; g.fillStyle = '#B9BED6'; rr(g, -15, -14, 30, 30, 4); g.fill(); g.fillStyle = c; g.fillRect(-15, -4, 30, 11); g.fillStyle = '#8E94B8'; rr(g, -17, -17, 34, 6, 3); g.fill(); g.strokeStyle = '#6E7194'; g.lineWidth = 2; g.beginPath(); g.arc(0, -17, 12, Math.PI, 0); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(-6, 17, 3, 0, 7); g.fill(); } },
    martelo: { pts: 25, w: 36, h: 30, draw(g) { g.fillStyle = '#B2753C'; rr(g, -3, -14, 6, 32, 2); g.fill(); g.fillStyle = '#6E7194'; rr(g, -16, -17, 32, 12, 3); g.fill(); g.fillStyle = '#9CA0C4'; g.fillRect(-16, -17, 32, 4); g.fillStyle = '#6E7194'; g.fillRect(-18, -15, 4, 8); } },
    ouro: { pts: 100, w: 36, h: 24, gold: true, draw(g) { glow(g, '#FFD21F', 26); const gr = g.createLinearGradient(-17, -11, 17, 11); gr.addColorStop(0, '#FFF3A0'); gr.addColorStop(.5, '#FFC400'); gr.addColorStop(1, '#C98A00'); g.fillStyle = gr; rr(g, -17, -11, 34, 22, 3); g.fill(); g.fillStyle = 'rgba(160,100,0,.55)'; for (const x of [-9, 0, 9]) { rr(g, x - 3, -5, 6, 10, 2); g.fill(); } g.fillStyle = '#fff'; g.globalAlpha = .5 + .5 * Math.sin(S.t * 10); g.fillRect(-12, -9, 6, 2); g.globalAlpha = 1; } },
    capacete: { pts: 0, w: 38, h: 26, vida: true, draw(g) { g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(0, 4, 17, Math.PI, 0); g.lineTo(21, 9); g.lineTo(-21, 9); g.fill(); g.fillStyle = '#E6D800'; g.fillRect(-3, -14, 6, 14); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(0, 4, 20, 0, 7); g.globalAlpha = .6; g.stroke(); g.globalAlpha = 1; g.fillStyle = '#C70104'; g.font = '900 12px sans-serif'; g.textAlign = 'center'; g.fillText('♥', 0, 8); } },
    ima: { pts: 0, w: 30, h: 30, pu: 'ima', draw(g) { glow(g, '#43E0FF', 24); g.lineCap = 'butt'; g.strokeStyle = '#E02A2E'; g.lineWidth = 9; g.beginPath(); g.moveTo(-11, -12); g.lineTo(-11, 2); g.arc(0, 2, 11, Math.PI, 0, true); g.lineTo(11, -12); g.stroke(); g.fillStyle = '#fff'; g.fillRect(-15.5, -14, 9, 6); g.fillRect(6.5, -14, 9, 6); } },
    escudo: { pts: 0, w: 30, h: 32, pu: 'escudo', draw(g) { glow(g, '#43E0FF', 24); g.fillStyle = '#2D8CFF'; g.beginPath(); g.moveTo(-13, -14); g.lineTo(13, -14); g.lineTo(13, 3); g.quadraticCurveTo(12, 14, 0, 19); g.quadraticCurveTo(-12, 14, -13, 3); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.moveTo(-6, 1); g.lineTo(-1.5, 6); g.lineTo(7, -5); g.stroke(); } },
    lento: { pts: 0, w: 30, h: 30, pu: 'lento', draw(g) { glow(g, '#43E0FF', 24); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.strokeStyle = '#0E0F2B'; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 0); g.lineTo(6, 4); g.stroke(); g.fillStyle = '#2D2DFF'; g.fillRect(-3, -19, 6, 4); } },
    dobro: { pts: 0, w: 30, h: 30, pu: 'dobro', draw(g) { glow(g, '#43E0FF', 24); g.fillStyle = '#FAFA1B'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 15; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = '#B8B800'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#0E0F2B'; g.font = '900 10px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('×2', 0, 4); } },
    prego: { pts: 0, w: 14, h: 38, bad: true, draw(g) { g.fillStyle = '#8f93a8'; g.beginPath(); g.moveTo(-1.6, -14); g.lineTo(1.6, -14); g.lineTo(1.2, 16); g.lineTo(0, 20); g.lineTo(-1.2, 16); g.fill(); g.fillStyle = '#B9BDD0'; rr(g, -7, -18, 14, 5, 2); g.fill(); g.strokeStyle = '#C70104'; g.lineWidth = 2; g.globalAlpha = .75; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.stroke(); g.globalAlpha = 1; } },
  };
  const CORES = ['#C70104', '#2D2DFF', '#12A05C', '#FF8A00'];
  const PUS = ['ima', 'escudo', 'lento', 'dobro'];
  const material = () => { const q = Math.random(); return q < .38 ? 'tijolo' : q < .66 ? 'cimento' : q < .86 ? 'tinta' : 'martelo'; };
  function pick() {
    const bad = Math.min(.13 + S.level * .03, .34), r = Math.random();
    let a = bad; if (r < a) return 'prego';
    a += .045; if (r < a) return S.shield ? pickOf(['ima', 'lento', 'dobro']) : pickOf(PUS);
    a += S.lives < 3 ? .05 : .02; if (r < a) return 'capacete';
    a += .018; if (r < a) return 'ouro';
    return material();
  }
  function spawn(tipo, x, vy) {
    tipo = tipo || pick(); const T = TYPES[tipo];
    S.items.push({ tipo, T, x: x ?? rnd(24, W - 24), y: -30, vy: vy || Math.min(330, 120 + S.level * 15 + rnd(0, 45)), rot: rnd(-.3, .3), vr: T.bad ? rnd(-.5, .5) : rnd(-1.5, 1.5), cor: pickOf(CORES) });
  }

  // ---------- ondas do guindaste ----------
  function banner(txt, cor) { S.banner = { txt, cor: cor || '#FAFA1B', life: 1.9, max: 1.9 }; }
  function at(dt, fn) { S.seq.push({ t: S.t + dt, fn }); }
  function waveSnake() {
    banner('CARGA DO GUINDASTE!'); const ph = rnd(0, 6.28), n = 10; S.hold = 2.6; S.cx = W / 2 + Math.sin(ph) * 115; sfx.aviso();
    for (let i = 0; i < n; i++) at(.5 + i * .22, () => { const x = W / 2 + Math.sin(i * .75 + ph) * 115; S.cx = x; spawn(i === 4 ? pickOf(PUS) : material(), x, 190); });
  }
  function waveRain() {
    banner('CHUVA DE MATERIAL!', '#7CFFB0'); S.hold = 6; S.cx = W / 2; sfx.aviso();
    for (let i = 0; i < 26; i++) at(.5 + i * .2, () => { const x = rnd(24, W - 24); S.cx = x; spawn(i % 9 === 4 ? 'ouro' : material(), x, 205); });
  }
  function waveCurtain() {
    banner('CUIDADO: CORTINA DE PREGOS!', '#ff8a8c'); S.hold = 3.2; sfx.aviso();
    const gap = rnd(80, W - 80); S.cx = gap;
    for (let x = 22; x <= W - 20; x += 32) if (Math.abs(x - gap) > 54) S.tele.push({ x, until: S.t + 1.3, from: S.t });
    at(1.3, () => { for (let x = 22; x <= W - 20; x += 32) if (Math.abs(x - gap) > 54) spawn('prego', x, 235); });
  }
  function nextWave() {
    S.wave++; const opts = [waveSnake, waveRain]; if (S.level >= 2) opts.push(waveCurtain, waveCurtain);
    pickOf(opts)(); S.waveT = Math.max(10, 17 - S.level * .8) + rnd(0, 6);
  }

  // ---------- som e música (WebAudio, sem arquivos) ----------
  let ac = null;
  const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
  function tone(f, t, d, type, vol, slide) {
    const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
  }
  const beep = (f, d, type, vol, slide) => { if (muted) return; const a = audio(); if (a) tone(f, a.currentTime, d, type, vol, slide); };
  const later = (ms, fn) => setTimeout(() => { if (!muted) fn(); }, ms);
  const sfx = {
    pega(c) { beep(520 + Math.min(c, 14) * 38, .09, 'square', .045); },
    ouro() { [784, 988, 1319, 1568].forEach((f, i) => later(i * 60, () => beep(f, .12, 'triangle', .07))); },
    poder() { [523, 784, 1047].forEach((f, i) => later(i * 70, () => beep(f, .1, 'square', .05))); },
    vida() { beep(440, .1, 'triangle', .07); later(90, () => beep(660, .1, 'triangle', .07)); later(180, () => beep(880, .16, 'triangle', .07)); },
    dano() { beep(200, .3, 'sawtooth', .08, 70); },
    escudo() { beep(300, .12, 'square', .06, 900); },
    nivel() { [523, 659, 784, 1047].forEach((f, i) => later(i * 80, () => beep(f, .12, 'square', .05))); },
    aviso() { beep(660, .1, 'square', .05); later(140, () => beep(660, .1, 'square', .05)); later(280, () => beep(880, .18, 'square', .05)); },
    fim() { [392, 330, 262, 196].forEach((f, i) => later(i * 160, () => beep(f, .2, 'triangle', .07))); },
    tick() { beep(880, .06, 'square', .04); },
  };
  const music = { on: false, step: 0, next: 0, timer: 0, noise: null };
  const ROOTS = [45, 41, 48, 43], QUAL = [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]];
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function mStart() {
    if (muted || music.on) return; const a = audio(); if (!a) return;
    if (!music.noise) { const b = a.createBuffer(1, a.sampleRate * .1, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; music.noise = b; }
    music.on = true; music.next = a.currentTime + .08; music.step = 0; music.timer = setInterval(sched, 90);
  }
  function mStop() { clearInterval(music.timer); music.on = false; }
  function hat(t, vol) { const a = ac, s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); s.buffer = music.noise; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + .06); }
  function sched() {
    if (!ac || state === 'pause') return;
    const bpm = Math.min(170, 112 + S.level * 6 + (S.fever > 0 ? 12 : 0)), sp = 60 / bpm / 2;
    while (music.next < ac.currentTime + .28) {
      const st = music.step, bar = (st >> 3) & 3, k = st & 7, root = ROOTS[bar], q = QUAL[bar], t = music.next, fv = S.fever > 0;
      if (k % 2 === 0) tone(mf(root + (k === 6 ? 12 : 0)), t, sp * 1.6, 'triangle', .07);
      if (k === 0 || k === 4) tone(130, t, .12, 'sine', .11, 45);
      if (k % 2 === 1) hat(t, .035);
      const idx = [0, 1, 2, 1, 2, 1, 0, 1][k]; tone(mf(root + 24 + q[idx] + (bar & 1 ? 12 : 0) + (fv ? 12 : 0)), t, sp * .85, 'square', fv ? .03 : .022);
      music.next += sp; music.step = (st + 1) % 32;
    }
  }

  // ---------- efeitos visuais ----------
  const pop = (x, y, txt, cor) => S.fx.push({ k: 't', x, y, txt, cor, life: .85, max: .85 });
  const sparks = (x, y, cor, n, v0) => { if (reduce) return; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = (v0 || 60) + rnd(0, 110); S.fx.push({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, cor, life: .5, max: .5 }); } };
  const confetti = () => { if (reduce) return; for (let i = 0; i < 40; i++) S.fx.push({ k: 'p', x: rnd(0, W), y: rnd(-20, 40), vx: rnd(-40, 40), vy: rnd(40, 160), cor: pickOf(['#FAFA1B', '#fff', '#ff4d52', '#43E0FF', '#7CFFB0']), life: 1.4, max: 1.4, big: 1 }); };
  const LINHAS = { combo: ['Massa!', 'Arretado!', 'Tá voando!', 'Visse?', 'Bora, bora!'], dano: ['Eita, prego!', 'Aii!', 'Ói o prego!'], poder: ['Bora!', 'Agora vai!', 'Oxente!'], nivel: ['Obra subindo!', 'Mais um andar!'], ouro: ['Ouro puro!', 'Tá rico!'] };
  const say = (k) => { S.say = { txt: pickOf(LINHAS[k]), life: 1.5, max: 1.5 }; };

  // ---------- lógica ----------
  const mult = () => Math.min(4, 1 + Math.floor(S.combo / 5)) * (1 + (S.pw.dobro > 0 ? 1 : 0) + (S.fever > 0 ? 1 : 0));
  const lvlAt = (n) => 150 * (n - 1) * (n - 1);
  function update(dt) {
    S.t += dt;
    if (keys.l) S.tx -= 360 * dt; if (keys.r) S.tx += 360 * dt;
    S.tx = Math.max(PW * .42, Math.min(W - PW * .42, S.tx));
    const old = S.x; S.x += (S.tx - S.x) * Math.min(1, dt * 14); S.bounce += Math.abs(S.x - old) * .22;
    for (const k in S.pw) S.pw[k] = Math.max(0, S.pw[k] - dt);
    S.fever = Math.max(0, S.fever - dt); S.squash = Math.max(0, S.squash - dt * 5);
    const idt = dt * (S.pw.lento > 0 ? .55 : 1);
    S.waveT -= idt; if (S.waveT <= 0 && !S.seq.length) nextWave();
    for (const q of S.seq) if (S.t >= q.t) { q.done = 1; q.fn(); } S.seq = S.seq.filter(q => !q.done);
    S.tele = S.tele.filter(t => S.t < t.until);
    S.hold = Math.max(0, S.hold - idt); S.spawn -= idt;
    if (S.spawn <= 0) { if (!S.hold) spawn(); S.spawn = Math.max(.32, .95 - S.level * .055) * rnd(.75, 1.25); }
    const trayY = GROUND - PH + PH * .44, half = PW * .5;
    for (const it of S.items) {
      if (S.pw.ima > 0 && !it.T.bad && it.y > 90) { const dx = S.x - it.x; if (Math.abs(dx) < 150) it.x += dx * Math.min(1, dt * 4.2); }
      it.y += it.vy * idt; it.rot += it.vr * idt;
      if (!it.done && it.y + it.T.h * .3 >= trayY && it.y < trayY + 26 && Math.abs(it.x - (S.x + PW * .03)) < half) { it.done = 1; catchIt(it); }
      else if (!it.done && it.y > GROUND - 6) { it.done = 1; if (!it.T.bad && !it.T.pu && !it.T.vida) { if (S.combo >= 4) pop(it.x, GROUND - 18, 'combo perdido', '#fff'); S.combo = 0; } sparks(it.x, GROUND, '#cfd3ee', 3); }
    }
    S.items = S.items.filter(i => !i.done);
    for (const f of S.fx) { f.life -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.big ? 160 : 420) * dt; } else f.y -= 38 * dt; }
    S.fx = S.fx.filter(f => f.life > 0);
    S.shake = Math.max(0, S.shake - dt * 2.4); S.flash = Math.max(0, S.flash - dt * 2.2); S.hurt = Math.max(0, S.hurt - dt);
    if (S.say && (S.say.life -= dt) <= 0) S.say = null; if (S.banner && (S.banner.life -= dt) <= 0) S.banner = null;
    S.fade = Math.min(1, S.fade + dt * .8); S.floorAnim = Math.min(1, S.floorAnim + dt * 1.6);
  }
  function addScore(base, x, y) {
    const m = mult(), pts = base * m, prev = S.level; S.score += pts; S.level = 1 + Math.floor(Math.sqrt(S.score / 150));
    pop(x, y, '+' + pts + (m > 1 ? ' ×' + m : ''), m > 1 ? '#FAFA1B' : '#fff');
    const fl = Math.min(9, 1 + Math.floor(S.score / 120)); if (fl > S.floors) { S.floors = fl; S.floorAnim = 0; sparks(85, GROUND - 34 * fl, '#FAFA1B', 10, 40); }
    if (S.level > prev) {
      S.prevTheme = S.theme; S.theme = (S.level - 1) % THEMES.length; S.fade = 0; banner('NÍVEL ' + S.level, '#FAFA1B'); say('nivel'); sfx.nivel(); confetti();
      if (S.lives < 5 && S.level % 2 === 0) { S.lives++; pop(W / 2, 175, '+1 ♥ bônus', '#ff8a8c'); }
    }
  }
  function catchIt(it) {
    const T = it.T, x = it.x, y = GROUND - PH * .6; S.squash = 1;
    if (T.bad) {
      if (S.shield) { S.shield = false; sparks(x, y, '#43E0FF', 16); pop(x, y - 10, 'Escudo!', '#43E0FF'); sfx.escudo(); return; }
      S.lives--; S.combo = 0; S.shake = 1; S.flash = 1; S.hurt = .9; sparks(x, y, '#ff6b6e', 16); pop(x, y - 10, '−1 ♥', '#ff8a8c'); say('dano'); sfx.dano();
      if (S.lives <= 0) end(); return;
    }
    if (T.vida) { if (S.lives < 5) S.lives++; pop(x, y - 10, '+1 ♥', '#FAFA1B'); sparks(x, y, '#FAFA1B', 12); sfx.vida(); return; }
    if (T.pu) {
      sfx.poder(); sparks(x, y, '#43E0FF', 14); say('poder');
      if (T.pu === 'escudo') { S.shield = true; pop(x, y - 10, 'Escudo!', '#43E0FF'); }
      else { S.pw[T.pu] = T.pu === 'lento' ? 7 : 9; pop(x, y - 10, { ima: 'Ímã!', lento: 'Câmera lenta!', dobro: 'Pontos ×2!' }[T.pu], '#43E0FF'); }
      return;
    }
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.caught++;
    if (T.gold) { sfx.ouro(); sparks(x, y, '#FFD21F', 22, 90); say('ouro'); } else { sfx.pega(S.combo); sparks(x, y, it.tipo === 'tinta' ? it.cor : '#FAFA1B', 6); }
    addScore(T.pts, x, y - 10);
    if (S.combo === 15 && S.fever <= 0) { S.fever = 8; banner('MODO OBRA BRABA! ×2', '#FFB000'); say('combo'); sfx.nivel(); S.shake = Math.max(S.shake, .35); }
    else if (S.combo > 0 && S.combo % 10 === 0) say('combo');
  }
  const TITULOS = [[0, 'Aprendiz de obra', 'Todo mestre começou carregando tijolo. Bora de novo?'], [300, 'Ajudante de pedreiro', 'Já tem pegada de obra! Dá pra ir mais longe.'], [800, 'Pedreiro de primeira', 'Esse carrinho já rodou muito canteiro!'], [1600, 'Mestre de obras', 'Obra tocada com mão firme. Respeito!'], [3000, 'Engenheiro do Kankão', 'Lendário! A obra inteira te aplaude.']];
  function end() {
    state = 'over'; mStop(); sfx.fim();
    const novo = S.score > best; if (novo) { best = S.score; store.set('kankao-jogo-best', String(best)); }
    if (S.score > 0) { top = [...top, S.score].sort((a, b) => b - a).slice(0, 5); store.set('kankao-jogo-top', JSON.stringify(top)); }
    const t = [...TITULOS].reverse().find(x => S.score >= x[0]);
    $('endScore').textContent = S.score + ' pontos';
    $('endStats').textContent = S.caught + ' materiais · combo máx. ' + S.maxCombo + ' · nível ' + S.level;
    $('endMsg').textContent = t[1] + ' — ' + t[2];
    $('recEnd').textContent = novo && S.score > 0 ? '🏆 Novo recorde!' : 'Recorde: ' + best;
    $('topEnd').textContent = top.length ? 'Melhores: ' + top.join(' · ') : '';
    $('endImg').src = S.score >= 800 ? '/img/mascote/comemorando.webp' : '/img/mascote/poses/bracos-cruzados.webp';
    const txt = `Fiz ${S.score} pontos (${t[1]}) no Kankão na Obra, o jogo da Toca do Kankão! Consegue me vencer? ${location.origin}/jogo-obra`;
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(txt);
    $('ovEnd').hidden = false; $('tools').hidden = true; setTimeout(() => $('again').focus(), 50);
  }

  // ---------- desenho ----------
  function draw() {
    const g = ctx, k = cv.width / W;
    g.setTransform(k, 0, 0, k, 0, 0);
    const sh = reduce ? 0 : S.shake * 7;
    g.save(); if (sh) g.translate(rnd(-.5, .5) * sh, rnd(-.5, .5) * sh);
    drawScene(g);
    for (const t of S.tele) { g.globalAlpha = .35 + .5 * Math.abs(Math.sin((S.t - t.from) * 12)); g.fillStyle = '#ff4d52'; g.beginPath(); g.moveTo(t.x - 7, 40); g.lineTo(t.x + 7, 40); g.lineTo(t.x, 58); g.fill(); g.globalAlpha = 1; }
    for (const it of S.items) { g.save(); g.translate(it.x, it.y); g.rotate(it.rot); g.textAlign = 'center'; it.T.draw(g, it); g.restore(); }
    // jogador
    const bob = Math.sin(S.bounce) * 1.6, hurt = S.hurt > 0 && ((S.hurt * 14) | 0) % 2 === 0, sq = 1 - .06 * Math.sin(Math.min(1, S.squash) * Math.PI);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(S.x + 4, GROUND + 3, PW * .5, 5, 0, 0, 7); g.fill();
    g.save(); if (hurt) g.globalAlpha = .45;
    g.translate(S.x, GROUND + 6 + bob); g.scale(1 / sq, sq);
    const ga = hurt ? .45 : 1;
    if (S.pw.ima > 0) { g.globalAlpha = .5 * ga; g.strokeStyle = '#43E0FF'; g.lineWidth = 2; g.beginPath(); g.arc(PW * .03, -PH * .55, 74 + 4 * Math.sin(S.t * 8), 0, 7); g.stroke(); g.globalAlpha = ga; }
    if (S.shield) { g.globalAlpha = .85 * ga; g.fillStyle = 'rgba(67,224,255,.18)'; g.strokeStyle = '#43E0FF'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -PH * .5, PW * .62, PH * .56, 0, 0, 7); g.fill(); g.stroke(); g.globalAlpha = ga; }
    if (spr.complete && spr.naturalWidth) g.drawImage(spr, -PW / 2, -PH, PW, PH); else { g.fillStyle = '#FAFA1B'; g.fillRect(-30, -60, 60, 60); }
    g.restore();
    if (S.say) { const a = Math.min(1, S.say.life * 3), tx = Math.max(62, Math.min(W - 62, S.x)), ty = GROUND - PH - 8 - (1 - a) * 6; g.globalAlpha = a; g.font = '800 13px Montserrat,sans-serif'; const w = g.measureText(S.say.txt).width + 22; g.fillStyle = '#fff'; rr(g, tx - w / 2, ty - 26, w, 26, 13); g.fill(); g.beginPath(); g.moveTo(tx - 6, ty - 1); g.lineTo(tx + 2, ty + 8); g.lineTo(tx + 6, ty - 1); g.fill(); g.fillStyle = '#0E0F2B'; g.textAlign = 'center'; g.fillText(S.say.txt, tx, ty - 8); g.globalAlpha = 1; }
    for (const f of S.fx) {
      const a = Math.max(0, f.life / f.max);
      if (f.k === 'p') { g.globalAlpha = a; g.fillStyle = f.cor; const s = f.big ? 6 : 4; g.fillRect(f.x - s / 2, f.y - s / 2, s, s); g.globalAlpha = 1; }
      else { g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = f.cor; g.font = '900 17px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,11,69,.85)'; g.strokeText(f.txt, f.x, f.y); g.fillText(f.txt, f.x, f.y); g.globalAlpha = 1; }
    }
    g.restore();
    if (S.fever > 0) { const p = .5 + .5 * Math.sin(S.t * 9); g.strokeStyle = `rgba(255,176,0,${.45 + .4 * p})`; g.lineWidth = 7; g.strokeRect(3, 3, W - 6, H - 6); }
    if (S.pw.lento > 0) { g.fillStyle = 'rgba(80,120,255,.10)'; g.fillRect(0, 0, W, H); }
    if (S.flash > 0) { g.fillStyle = `rgba(199,1,4,${S.flash * .35})`; g.fillRect(0, 0, W, H); }
    if (S.banner) { const b = S.banner, a = Math.min(1, b.life * 2.5, (b.max - b.life) * 6), sc = 1 + (1 - Math.min(1, (b.max - b.life) * 5)) * .25; g.save(); g.globalAlpha = a; g.translate(W / 2, 125); g.scale(sc, sc); g.font = '900 21px Montserrat,sans-serif'; const bw = g.measureText(b.txt).width; if (bw > W - 28) g.scale((W - 28) / bw, (W - 28) / bw); g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(11,11,69,.9)'; g.strokeText(b.txt, 0, 0); g.fillStyle = b.cor; g.fillText(b.txt, 0, 0); g.restore(); }
    if (state === 'count') { const n = Math.ceil(cd), txt = n > 0 ? String(n) : 'BORA!', f = cd % 1; g.save(); g.translate(W / 2, 250); g.scale(1 + f * .35, 1 + f * .35); g.globalAlpha = .35 + .65 * (1 - f); g.font = '900 84px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 10; g.strokeStyle = '#0B0B45'; g.strokeText(txt, 0, 0); g.fillStyle = '#FAFA1B'; g.fillText(txt, 0, 0); g.restore(); }
    hud(g);
  }
  function hud(g) {
    g.textAlign = 'left'; g.fillStyle = 'rgba(11,11,69,.6)'; rr(g, 8, 8, W - 100, 44, 12); g.fill();
    for (let i = 0; i < Math.max(3, S.lives); i++) { g.fillStyle = i < S.lives ? '#ff4d52' : 'rgba(255,255,255,.25)'; g.font = '19px sans-serif'; g.fillText('♥', 15 + i * 21, 38); }
    g.textAlign = 'right'; g.fillStyle = '#FAFA1B'; g.font = '900 22px Montserrat,sans-serif'; g.fillText(String(S.score), W - 112, 34);
    const into = Math.min(1, (S.score - lvlAt(S.level)) / (lvlAt(S.level + 1) - lvlAt(S.level))); g.fillStyle = 'rgba(255,255,255,.2)'; rr(g, 12, 56, W - 108, 5, 2.5); g.fill(); g.fillStyle = '#FAFA1B'; rr(g, 12, 56, Math.max(5, (W - 108) * into), 5, 2.5); g.fill();
    g.textAlign = 'left'; g.font = '800 11px Montserrat,sans-serif';
    const m = mult(); g.fillStyle = S.combo >= 2 ? '#FAFA1B' : 'rgba(255,255,255,.85)';
    g.fillText(S.combo >= 2 ? 'Combo ' + S.combo + (m > 1 ? '  ×' + m : '') : 'Nível ' + S.level, 14, 76);
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Nível ' + S.level, W - 112, 76);
    let px = 14; const chip = (ic, frac, cor) => { g.fillStyle = 'rgba(11,11,69,.65)'; rr(g, px, 84, 40, 22, 11); g.fill(); g.font = '12px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(ic, px + 6, 100); g.fillStyle = cor; rr(g, px + 22, 91, 14 * Math.max(.1, frac), 8, 4); g.fill(); px += 46; };
    if (S.shield) chip('🛡', 1, '#43E0FF'); if (S.pw.ima > 0) chip('🧲', S.pw.ima / 9, '#43E0FF'); if (S.pw.lento > 0) chip('⏱', S.pw.lento / 7, '#43E0FF'); if (S.pw.dobro > 0) chip('★', S.pw.dobro / 9, '#FAFA1B'); if (S.fever > 0) chip('🔥', S.fever / 8, '#FFB000');
  }

  // ---------- loop ----------
  let last = 0;
  function frame(ts) {
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (state === 'play') update(dt);
    else if (state === 'count') { const old = Math.ceil(cd); cd -= dt; S.t += dt; S.x += (S.tx - S.x) * Math.min(1, dt * 14); if (Math.ceil(cd) !== old) { if (cd > 0) sfx.tick(); else { beep(1175, .25, 'square', .06); state = 'play'; mStart(); } } }
    else if (state === 'menu') { S.t += dt; S.bounce += dt * 2; S.fade = 1; }
    else if (state === 'over') { S.t += dt; S.shake = 0; for (const f of S.fx) { f.life -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 300 * dt; } } S.fx = S.fx.filter(f => f.life > 0); }
    draw(); requestAnimationFrame(frame);
  }
  function fit() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.round(cv.width * H / W); }
  new ResizeObserver(fit).observe(cv); fit();

  // ---------- controles ----------
  function ptr(e) { const r = cv.getBoundingClientRect(); S.tx = (e.clientX - r.left) / r.width * W; }
  cv.addEventListener('pointermove', (e) => { if (state === 'play' || state === 'count') ptr(e); });
  cv.addEventListener('pointerdown', (e) => { if (state === 'play' || state === 'count') { ptr(e); cv.setPointerCapture?.(e.pointerId); } });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.l = true; if (state === 'play') e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.r = true; if (state === 'play') e.preventDefault(); }
    else if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && (state === 'play' || state === 'pause')) pause();
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false; });
  function start() { mStop(); S = fresh(); state = 'count'; cd = 3; $('ovStart').hidden = $('ovEnd').hidden = $('ovPause').hidden = true; $('tools').hidden = false; $('pause').textContent = '⏸'; cv.focus?.(); sfx.tick(); }
  function pause() {
    if (state === 'play') { state = 'pause'; mStop(); $('ovPause').hidden = false; $('pause').textContent = '▶'; $('resume').focus(); }
    else if (state === 'pause') { state = 'play'; $('ovPause').hidden = true; $('pause').textContent = '⏸'; mStart(); }
  }
  $('play').onclick = start; $('again').onclick = start; $('resume').onclick = pause; $('pause').onclick = pause;
  function snd() { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); }
  $('snd').onclick = () => { muted = !muted; store.set('kankao-jogo-mudo', muted ? '1' : '0'); snd(); if (muted) mStop(); else { beep(660, .08); if (state === 'play') mStart(); } }; snd();
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
  $('recStart').textContent = best ? 'Recorde: ' + best : '';
  setTimeout(() => $('play').focus(), 50);
  window.__jogo = { get s() { return S; }, get state() { return state; }, spawn, nextWave, waves: { snake: waveSnake, rain: waveRain, curtain: waveCurtain }, skip() { cd = .01; } };
  requestAnimationFrame(frame);
})();
