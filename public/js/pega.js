// Pega-Ladrão do Kankão — corrida 2D da Toca do Kankão (canvas puro, sem dependências).
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 360, H = 560, GY = 440, KX = 70, NEED = 8;
  const cv = $('cv'), ctx = cv.getContext('2d');
  function fit() { const d = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
  addEventListener('resize', fit); fit();
  const img = new Image(); img.src = '/img/mascote/festa.webp';

  let best = +store.get('kankao-pega-best') || 0, muted = store.get('kankao-pega-mudo') === '1', nome = store.get('kankao-pega-nome') || '';
  let figs; try { figs = JSON.parse(store.get('kankao-pega-figs') || '[]'); if (!Array.isArray(figs)) figs = []; } catch { figs = []; }
  const STK = [
    { id: 'oi', n: 'Oi, Kankão', img: 'acenando-corpo', p: 100 }, { id: 'joinha', n: 'Joinha', img: 'joinha', p: 250 },
    { id: 'tijolo', n: 'Tijolo na mão', img: 'poses/tijolo', p: 450 }, { id: 'prancheta', n: 'Planejando', img: 'poses/prancheta', p: 700 },
    { id: 'furadeira', n: 'Furadeira', img: 'furadeira', p: 1000 }, { id: 'carrinho', n: 'Carrinho de mão', img: 'poses/carrinho-de-mao', p: 1400 },
    { id: 'comemora', n: 'Comemorando', img: 'comemorando', p: 1900 }, { id: 'festa', n: 'Festa na obra', img: 'festa', p: 2500 },
    { id: 'encosta', n: 'Hora do descanso', img: 'encostado-no-carrinho', p: 3200 }, { id: 'entrega', n: 'Entrega rápida', img: 'entrega', p: 4000 },
    { id: 'celular', n: 'Chamando a turma', img: 'poses/celular', acao: 'Desafie um amigo no WhatsApp' },
    { id: 'bracos', n: 'Craque do ranking', img: 'poses/bracos-cruzados', acao: 'Entre no ranking da semana' }
  ];
  const stkUrl = (s) => `/img/mascote/${s.img}.webp`, hasFig = (id) => figs.includes(id);
  function unlock(id) { if (hasFig(id)) return false; figs.push(id); store.set('kankao-pega-figs', JSON.stringify(figs)); const s = STK.find((x) => x.id === id); toast(stkUrl(s), `Figurinha nova: ${s.n}`); return true; }

  let ac = null;
  function beep(f, d = .09, type = 'square', v = .05, f2) {
    if (muted) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch {}
  }
  const sndBtn = () => { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); };
  $('snd').onclick = () => { muted = !muted; store.set('kankao-pega-mudo', muted ? '1' : '0'); sndBtn(); if (!muted) beep(660, .08); }; sndBtn();

  // Cenários por fase: [céu topo, céu base, chão, faixa do chão, casas, luz das janelas]
  const THEMES = [
    { n: 'Rua da loja', sky: ['#4aa8ff', '#bfe6ff'], gr: '#7a6a5a', st: '#9c8b78', bd: ['#e8c9a0', '#d9a066', '#f2e0c0', '#c97b5a'], win: '#fff6b0', sun: true },
    { n: 'Obra', sky: ['#5ab4ff', '#d9f0ff'], gr: '#8a7a68', st: '#a89880', bd: ['#b9b9c9', '#9aa0b8', '#d0d0e0'], win: '#7ec8ff', crane: true },
    { n: 'Praça da matriz', sky: ['#3a8fe8', '#a9dcff'], gr: '#6d6a5a', st: '#8f8a76', bd: ['#f5ead0', '#e6c47c', '#cfe3c0'], win: '#fff6b0', church: true },
    { n: 'Fim de tarde', sky: ['#ff8a4a', '#ffd9a0'], gr: '#6a5446', st: '#8a6e5a', bd: ['#c97b5a', '#a85e48', '#e0a070'], win: '#ffe27a', sun: true },
    { n: 'Noite na cidade', sky: ['#0b0b45', '#2d2d9a'], gr: '#2f2f46', st: '#45456a', bd: ['#1a1a66', '#222280', '#151555'], win: '#ffe27a', night: true }
  ];
  const TOOLS = ['🔨', '🔧', '📏', '🧰', '⚙️'];
  const rnd = (a, b) => a + Math.random() * (b - a);

  let state = 'ready', S;
  function reset() {
    S = { t: 0, pts: 0, dist: 0, v: 220, y: GY, vy: 0, jumps: 0, hearts: 3, inv: 0, meter: 0, catches: 0, stage: 0, obs: [], tools: [], parts: [], texts: [], nextObs: 300, nextTool: 200, nextThrow: 2.2, thief: { x: 290, ph: 0, mode: 'run', t: 0, throwT: 0 }, phase: 'run', phT: 0, kx: KX, shake: 0, bg: 0, land: 0, over: false, overT: 0 };
    S.shop = 400;
  }
  const speed = () => Math.min(430, 220 + S.pts * 0.11);
  function jump() {
    if (state !== 'play' || S.over || S.phase !== 'run') return;
    if (S.y >= GY - 0.5) { S.vy = -600; S.jumps = 1; beep(520, .12, 'square', .05, 900); }
    else if (S.jumps < 2) { S.vy = -540; S.jumps = 2; beep(700, .1, 'triangle', .05, 1100); if (!reduce) for (let i = 0; i < 6; i++) S.parts.push({ x: KX, y: S.y, vx: rnd(-60, 20), vy: rnd(10, 60), t: 0, c: '#fff' }); }
  }
  function addObs() {
    const types = [{ k: 'cone', w: 22, h: 30 }, { k: 'caixa', w: 34, h: 34 }, { k: 'tijolos', w: 46, h: 22 }, { k: 'balde', w: 26, h: 28 }, { k: 'cao', w: 40, h: 28, run: 90 }];
    const t = types[(Math.random() * (S.stage > 0 ? 5 : 4)) | 0];
    S.obs.push({ ...t, x: W + 30, vx: 0 });
  }
  function throwItem() { // o ladrão joga um tijolo rolando
    S.thief.throwT = .4; S.obs.push({ k: 'tijolos', w: 30, h: 18, x: S.thief.x - 10, run: 150, thrown: true });
    beep(260, .12, 'sawtooth', .04, 160);
  }
  function hit() {
    if (S.inv > 0 || S.phase !== 'run') return;
    S.hearts--; S.inv = 1.3; S.shake = reduce ? 0 : 8; S.meter = Math.max(0, S.meter - 2); beep(200, .35, 'sawtooth', .07, 60);
    S.texts.push({ s: 'Ai!', x: KX, y: S.y - 70, t: 0 });
    if (S.hearts <= 0) { S.over = true; S.overT = 0; S.vy = -400; }
  }
  function catchThief() {
    S.phase = 'catch'; S.phT = 0; S.catches++; S.obs = []; S.inv = 3; beep(660, .3, 'triangle', .08, 1320);
    S.pts += 300; S.texts.push({ s: 'PEGOU O LADRÃO! +300', x: W / 2, y: 190, t: 0, big: 1 });
    S.meter = 0;
  }

  function update(dt) {
    S.t += dt; S.bg += dt;
    if (state !== 'play') { S.bg += 0; return; }
    const v = S.phase === 'run' ? speed() : speed() * .6; S.v = v;
    if (!S.over) { S.dist += v * dt; S.pts += v * dt / 20 * (S.phase === 'run' ? 1 : .3); }
    // Kankão
    S.vy += 1800 * dt; S.y += S.vy * dt; if (S.y >= GY) { if (S.vy > 200) S.land = .15; S.y = GY; S.vy = 0; S.jumps = 0; }
    S.land = Math.max(0, S.land - dt); S.inv = Math.max(0, S.inv - dt); S.shake = Math.max(0, S.shake - dt * 30);
    const th = S.thief; th.ph += dt * 9; th.throwT = Math.max(0, th.throwT - dt);
    if (S.over) { S.overT += dt; if (S.overT > 1.1) end(); }
    else if (S.phase === 'run') {
      S.nextObs -= v * dt; if (S.nextObs <= 0) { addObs(); S.nextObs = v * .95 + rnd(70, 190); }
      S.nextTool -= v * dt; if (S.nextTool <= 0) { const n = 3, h = rnd(40, 110), tool = TOOLS[(Math.random() * TOOLS.length) | 0]; for (let i = 0; i < n; i++) S.tools.push({ x: W + 30 + i * 34, y: GY - h - Math.sin(i / (n - 1) * Math.PI) * 30, tool, ph: i }); S.nextTool = v * 1.4 + rnd(120, 260); }
      S.nextThrow -= dt; if (S.nextThrow <= 0) { throwItem(); S.nextThrow = Math.max(1.5, 3.6 - S.stage * .3) + rnd(0, 1.5); }
      if (S.nextThrow < .5 && th.throwT === 0) th.pose = 1;
    } else { // captura: dash até o ladrão
      S.phT += dt; const k = Math.min(1, S.phT / .5);
      if (S.phT < 1.2) { S.kx = KX + (th.x - KX - 36) * Math.min(1, S.phT / .5); if (S.phT > .5) th.mode = 'caught'; }
      else { S.kx += (KX - S.kx) * Math.min(1, dt * 5); }
      if (S.phT > 1.2 && th.mode === 'caught') { th.mode = 'enter'; th.x = W + 120; S.stage++; if (!reduce) for (let i = 0; i < 24; i++) S.parts.push({ x: th.x - 130, y: GY - 40, vx: rnd(-140, 140), vy: rnd(-260, -60), t: 0, c: i % 2 ? '#FAFA1B' : '#fff' }); }
      if (th.mode === 'enter') { th.x += (290 - th.x) * Math.min(1, dt * 3); }
      if (S.phT > 2.2) { S.phase = 'run'; th.mode = 'run'; th.x = 290; S.kx = KX; S.nextThrow = 2; }
    }
    // movimento
    for (const o of S.obs) { o.x -= (v + (o.run || 0)) * dt; if (o.thrown && o.x < -60) o.dead = 1; }
    S.obs = S.obs.filter((o) => o.x > -60 && !o.dead);
    for (const t of S.tools) t.x -= v * dt; S.tools = S.tools.filter((t) => t.x > -30 && !t.got);
    // colisões
    if (!S.over && S.phase === 'run') {
      const kb = { x: KX - 14, y: S.y - 62, w: 28, h: 58 };
      for (const o of S.obs) { const ob = { x: o.x - o.w / 2 + 3, y: GY - o.h + 3, w: o.w - 6, h: o.h - 3 }; if (kb.x < ob.x + ob.w && kb.x + kb.w > ob.x && kb.y < ob.y + ob.h && kb.y + kb.h > ob.y) { hit(); o.dead = 1; } }
      for (const t of S.tools) if (Math.hypot(t.x - KX, t.y - (S.y - 34)) < 30) {
        t.got = 1; S.pts += 10; S.meter++; beep(900 + S.meter * 60, .08, 'triangle', .06);
        if (!reduce) for (let i = 0; i < 5; i++) S.parts.push({ x: t.x, y: t.y, vx: rnd(-70, 70), vy: rnd(-90, 0), t: 0, c: '#FAFA1B' });
        if (S.meter >= NEED) { catchThief(); break; }
      }
    }
    for (const p of S.parts) { p.t += dt; p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } S.parts = S.parts.filter((p) => p.t < .7);
    for (const t of S.texts) t.t += dt; S.texts = S.texts.filter((t) => t.t < 1.3);
    for (const s of STK) if (s.p && S.pts >= s.p && !hasFig(s.id)) unlock(s.id);
  }

  // Desenho ---------------------------------------------------------------
  const lay = (off, sp) => ((off * sp) % 1 + 1) % 1;
  function houses(th, par, base, hMin, hMax, seed, alpha) {
    const gw = 96, off = (S.dist * par) % gw; ctx.globalAlpha = alpha;
    for (let i = -1; i < W / gw + 2; i++) {
      const idx = i + Math.floor(S.dist * par / gw), r = Math.abs(Math.sin(idx * 12.9898 + seed) * 43758.5453) % 1, x = i * gw - off, h = hMin + r * (hMax - hMin), c = th.bd[(r * 10 | 0) % th.bd.length];
      ctx.fillStyle = c; ctx.fillRect(x, base - h, gw - 10, h);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, base - h, gw - 10, 5);
      if (r > .5) { ctx.fillStyle = th.bd[((r * 7) | 0) % th.bd.length]; ctx.beginPath(); ctx.moveTo(x - 4, base - h); ctx.lineTo(x + (gw - 10) / 2, base - h - 16); ctx.lineTo(x + gw - 6, base - h); ctx.fill(); }
      ctx.fillStyle = th.win; for (let j = 0; j < 3; j++) for (let k = 0; k < Math.floor(h / 36); k++) ctx.fillRect(x + 10 + j * 26, base - h + 14 + k * 30, 12, 16);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + (gw - 10) / 2 - 8, base - 26, 16, 26);
    }
    ctx.globalAlpha = 1;
  }
  function scene() {
    const th = THEMES[S.stage % THEMES.length], g = ctx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (th.sun) { ctx.fillStyle = 'rgba(255,240,170,.9)'; ctx.beginPath(); ctx.arc(280, 90, 34, 0, 7); ctx.fill(); }
    if (th.night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 30; i++) ctx.fillRect((i * 83) % W, (i * 47) % 260, 1.6, 1.6); ctx.fillStyle = '#fffbd0'; ctx.beginPath(); ctx.arc(70, 80, 22, 0, 7); ctx.fill(); }
    ctx.fillStyle = th.night ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.65)'; for (let i = 0; i < 4; i++) { const x = (i * 140 - S.dist * .05 % 560 + 560) % 560 - 100; ctx.beginPath(); ctx.ellipse(x, 60 + i * 38, 46, 13, 0, 0, 7); ctx.fill(); }
    // serra distante (Serra da Ibiapaba ao fundo, silhueta genérica)
    ctx.fillStyle = th.night ? '#16165a' : 'rgba(80,110,160,.35)'; ctx.beginPath(); ctx.moveTo(0, GY - 120); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, GY - 150 + Math.sin((x + S.dist * .02) / 55) * 26); ctx.lineTo(W, GY - 120); ctx.fill();
    houses(th, .15, GY - 20, 70, 120, 1.7, .55); houses(th, .35, GY, 55, 95, 5.3, 1);
    if (th.church) { const x = ((260 - S.dist * .35) % 700 + 700) % 700 - 100; ctx.fillStyle = '#f5ead0'; ctx.fillRect(x, GY - 150, 44, 150); ctx.fillStyle = '#c97b5a'; ctx.beginPath(); ctx.moveTo(x - 4, GY - 150); ctx.lineTo(x + 22, GY - 190); ctx.lineTo(x + 48, GY - 150); ctx.fill(); ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x + 18, GY - 40, 8, 40); }
    if (th.crane) { const x = ((200 - S.dist * .25) % 600 + 600) % 600 - 100; ctx.strokeStyle = '#ffcf1b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x, GY - 210); ctx.lineTo(x + 100, GY - 210); ctx.moveTo(x - 30, GY - 210); ctx.lineTo(x, GY - 210); ctx.moveTo(x + 90, GY - 210); ctx.lineTo(x + 90, GY - 170); ctx.stroke(); }
    // Loja Toca do Kankão passa no início de cada fase
    const px = 340 - (S.dist % 3000); if (px > -230) { ctx.fillStyle = '#fafaf5'; ctx.fillRect(px, GY - 110, 200, 110); ctx.fillStyle = '#0B0B45'; ctx.fillRect(px - 6, GY - 132, 212, 28); ctx.fillStyle = '#FAFA1B'; ctx.font = '900 15px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TOCA DO KANKÃO', px + 100, GY - 118); ctx.fillStyle = '#2D2DFF'; ctx.fillRect(px + 14, GY - 90, 66, 90); ctx.fillStyle = '#bfe6ff'; ctx.fillRect(px + 100, GY - 86, 84, 48); ctx.fillStyle = '#0B0B45'; ctx.font = '700 9px Montserrat,system-ui,sans-serif'; ctx.fillText('Materiais de construção', px + 142, GY - 20); }
    // chão
    ctx.fillStyle = th.st; ctx.fillRect(0, GY, W, 18); ctx.fillStyle = th.gr; ctx.fillRect(0, GY + 18, W, H - GY);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; const o = S.dist % 60; for (let x = -o; x < W; x += 60) ctx.fillRect(x, GY + 40, 30, 4);
  }
  function drawObs(o) {
    const x = o.x, y = GY; ctx.save(); ctx.translate(x, y);
    if (o.k === 'cone') { ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(0, -30); ctx.lineTo(11, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-7, -14, 14, 5); ctx.fillStyle = '#c4531d'; ctx.fillRect(-14, -3, 28, 3); }
    else if (o.k === 'caixa') { ctx.fillStyle = '#c99a5a'; ctx.fillRect(-17, -34, 34, 34); ctx.strokeStyle = '#8a6430'; ctx.lineWidth = 2; ctx.strokeRect(-17, -34, 34, 34); ctx.beginPath(); ctx.moveTo(-17, -34); ctx.lineTo(17, 0); ctx.moveTo(17, -34); ctx.lineTo(-17, 0); ctx.stroke(); }
    else if (o.k === 'tijolos') { const n = o.thrown ? 1 : 2; if (o.thrown) ctx.rotate(-S.t * 8 % 6.28); for (let i = 0; i < n; i++) { ctx.fillStyle = '#c4531d'; ctx.fillRect(-o.w / 2 + i * 2, o.thrown ? -9 : -11 * (i + 1), o.w - 4, 10); ctx.fillStyle = '#e07a40'; ctx.fillRect(-o.w / 2 + i * 2, o.thrown ? -9 : -11 * (i + 1), o.w - 4, 2); } }
    else if (o.k === 'balde') { ctx.fillStyle = '#2D2DFF'; ctx.beginPath(); ctx.moveTo(-13, -28); ctx.lineTo(13, -28); ctx.lineTo(10, 0); ctx.lineTo(-10, 0); ctx.fill(); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(-13, -28, 26, 4); }
    else { ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-20, -22, 36, 14); ctx.fillRect(10, -30, 14, 14); ctx.fillRect(-18, -8, 5, 8 + Math.sin(S.t * 18) * 3); ctx.fillRect(8, -8, 5, 8 - Math.sin(S.t * 18) * 3); ctx.fillStyle = '#000'; ctx.fillRect(18, -26, 3, 3); }
    ctx.restore();
  }
  function drawThief(th) {
    const bob = Math.abs(Math.sin(th.ph)) * 6, x = th.x, y = GY - bob; ctx.save(); ctx.translate(x, y);
    if (th.mode === 'caught') { ctx.rotate(Math.min(1.4, (S.phT - .5) * 4)); ctx.translate(0, Math.min(0, 0)); }
    ctx.fillStyle = '#15151f'; ctx.fillRect(-12, -52, 24, 38); // corpo
    ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) ctx.fillRect(-12, -48 + i * 11, 24, 4); // camisa listrada
    ctx.fillStyle = '#15151f'; ctx.fillRect(-10 + Math.sin(th.ph) * 6, -16, 8, 16); ctx.fillRect(2 - Math.sin(th.ph) * 6, -16, 8, 16);
    ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(0, -62, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#15151f'; ctx.fillRect(-11, -68, 22, 7); ctx.fillStyle = '#fff'; ctx.fillRect(-6, -66, 4, 3); ctx.fillRect(2, -66, 4, 3); // máscara
    ctx.fillStyle = '#6b5a3a'; ctx.beginPath(); ctx.arc(14, -40, 15, 0, 7); ctx.fill(); ctx.fillStyle = '#FAFA1B'; ctx.font = '900 13px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🔨', 14, -40); // saco com ferramentas
    ctx.restore();
    if (th.mode === 'caught' && !reduce) { ctx.fillStyle = '#FAFA1B'; for (let i = 0; i < 4; i++) { const a = S.t * 6 + i * 1.6; ctx.fillText('★', x + Math.cos(a) * 24, GY - 70 + Math.sin(a) * 8); } }
  }
  function drawKankao() {
    const run = S.y >= GY - 1, bob = run ? Math.abs(Math.sin(S.t * 14)) * 5 : 0, sq = S.land > 0 ? 1 - S.land * 1.2 : 1;
    if (S.inv > 0 && S.phase === 'run' && Math.floor(S.t * 14) % 2) return;
    const h = 92, w = h * (640 / 796); ctx.save(); ctx.translate(S.kx, S.y - bob); ctx.rotate((run ? Math.sin(S.t * 14) * .06 : .12) + (S.over ? S.overT * 4 : 0)); ctx.scale(1 / Math.sqrt(sq), sq);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; if (run) { ctx.save(); ctx.scale(1, .25); ctx.beginPath(); ctx.ellipse(0, 0, 24, 24, 0, 0, 7); ctx.restore(); }
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -w / 2, -h, w, h); else { ctx.fillStyle = '#2D2DFF'; ctx.fillRect(-16, -70, 32, 70); }
    ctx.restore();
    if (!run) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(S.kx, GY + 2, 22 * (1 - Math.min(.5, (GY - S.y) / 300)), 5, 0, 0, 7); ctx.fill(); }
  }
  function draw() {
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); ctx.lineJoin = 'round';
    ctx.save(); if (S.shake) ctx.translate(rnd(-S.shake, S.shake) * .5, rnd(-S.shake, S.shake) * .5);
    scene();
    for (const t of S.tools) { ctx.font = '22px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t.tool, t.x, t.y + Math.sin(S.t * 5 + t.ph) * 3); }
    for (const o of S.obs) drawObs(o);
    drawThief(S.thief); drawKankao();
    for (const p of S.parts) { ctx.globalAlpha = 1 - p.t / .7; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4); } ctx.globalAlpha = 1;
    for (const t of S.texts) { ctx.globalAlpha = Math.min(1, 1.3 - t.t); ctx.font = `900 ${t.big ? 22 : 18}px Montserrat,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 4; ctx.strokeStyle = '#0B0B45'; ctx.fillStyle = '#FAFA1B'; ctx.strokeText(t.s, t.x, t.y - t.t * 30); ctx.fillText(t.s, t.x, t.y - t.t * 30); } ctx.globalAlpha = 1;
    ctx.restore();
    if (state === 'play') {
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '900 40px Montserrat,system-ui,sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#0B0B45'; ctx.fillStyle = '#fff'; const p = String(Math.floor(S.pts)); ctx.strokeText(p, W / 2, 50); ctx.fillText(p, W / 2, 50);
      ctx.font = '700 12px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.strokeText(`Recorde ${Math.max(best, Math.floor(S.pts))}`, 12, 24); ctx.fillText(`Recorde ${Math.max(best, Math.floor(S.pts))}`, 12, 24);
      ctx.font = '18px system-ui,sans-serif'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = i < S.hearts ? 1 : .25; ctx.fillText('❤️', 12 + i * 24, 48); } ctx.globalAlpha = 1;
      // medidor de captura
      ctx.fillStyle = 'rgba(11,11,69,.6)'; ctx.fillRect(12, 62, 120, 12); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(12, 62, 120 * S.meter / NEED, 12); ctx.font = '700 10px Montserrat,system-ui,sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('Alcance o ladrão: pegue ferramentas', 12, 90);
    }
  }
  let last = 0; function loop(ts) { const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts; update(dt); draw(); requestAnimationFrame(loop); }

  // Fluxo -----------------------------------------------------------------
  const ovs = ['ovStart', 'ovEnd', 'ovAlbum', 'ovShop'];
  function show(id) { for (const o of ovs) $(o).hidden = o !== id; }
  function toast(im, tx) { $('toastImg').src = im; $('toastTx').textContent = tx; const t = $('toast'); t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }
  function start() { reset(); state = 'play'; show(null); $('tools').hidden = false; beep(440, .08, 'triangle'); }
  const dq = new URLSearchParams(location.search).get('d'); const chal = /^\d{1,5}$/.test(dq || '') && +dq >= 1 && +dq <= 99999 ? +dq : 0;
  if (chal) { $('chal').hidden = false; $('chal').textContent = `Seu amigo fez ${chal} pontos. Consegue passar?`; }
  $('recStart').textContent = best ? `Seu recorde: ${best} pontos` : '';
  let sentFor = -1, final = 0;
  const MSG = [[0, 'O ladrão escapou. Tente de novo!'], [150, 'Bom começo!'], [500, 'Corre bem!'], [1200, 'Perseguição de respeito!'], [2500, 'Pega-ladrão de ouro!']];
  function end() {
    state = 'over'; $('tools').hidden = true; final = Math.floor(S.pts);
    const novo = final > best; if (novo) { best = final; store.set('kankao-pega-best', String(best)); }
    $('endN').textContent = `${final} ${final === 1 ? 'ponto' : 'pontos'}`;
    let m = MSG[0][1]; for (const [n, t] of MSG) if (final >= n) m = t;
    if (S.catches) m = `${S.catches} ${S.catches === 1 ? 'ladrão pego' : 'ladrões pegos'}! ${m}`;
    if (chal) m = final > chal ? `Você passou seu amigo (${chal})!` : final === chal ? 'Empatou com seu amigo!' : `Seu amigo fez ${chal}. Tente de novo!`;
    $('endMsg').textContent = m; $('recEnd').textContent = novo && final > 0 ? 'Novo recorde!' : `Recorde: ${best} pontos`;
    $('endImg').src = final >= 500 ? '/img/mascote/comemorando.webp' : '/img/mascote/poses/boas-vindas-bracos.webp';
    $('nome').value = nome; $('send').disabled = final < 1; $('send').textContent = 'Entrar no ranking'; $('nameBox').hidden = final < 1; sentFor = -1; loadRank();
    const txt = `Fiz ${final} pontos no Pega-Ladrão do Kankão, o jogo da Toca do Kankão! Consegue passar? ${location.origin}/jogo?d=${Math.min(99999, Math.max(1, final))}`;
    const wa = $('wa'); wa.href = 'https://wa.me/?text=' + encodeURIComponent(txt); wa.hidden = final < 1;
    wa.onclick = () => { if (!hasFig('celular')) setTimeout(() => unlock('celular'), 600); };
    $('shopBtn').hidden = final < 1; show('ovEnd');
  }
  async function loadRank(me) {
    const ol = $('rank'); ol.textContent = '';
    const row = (t) => { const li = document.createElement('li'); li.textContent = t; ol.append(li); };
    try { const d = await (await fetch('/api/game/ranking')).json(); if (!d.top.length) return row('Ainda ninguém. Seja o primeiro!');
      d.top.forEach((x, i) => { const li = document.createElement('li'); if (me && x.nome === me) li.className = 'me'; const b = document.createElement('b'), s = document.createElement('span'), a = document.createElement('em'); b.textContent = i + 1; s.textContent = x.nome; a.textContent = x.andares; a.style.fontStyle = 'normal'; li.append(b, s, a); ol.append(li); });
    } catch { row('Ranking indisponível agora.'); }
  }
  $('send').onclick = async () => {
    const n = $('nome').value.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (n.length < 2) { $('nome').focus(); $('priv').textContent = 'Digite um apelido de 2 a 14 letras.'; return; }
    if (sentFor === final) return; $('send').disabled = true; $('send').textContent = 'Enviando...';
    try {
      const r = await fetch('/api/game/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: n, score: final }) }), d = await r.json();
      if (!r.ok) { $('priv').textContent = d.error || 'Não foi possível enviar.'; $('send').disabled = false; $('send').textContent = 'Entrar no ranking'; return; }
      nome = n; store.set('kankao-pega-nome', n); sentFor = final; $('send').textContent = 'Enviado!'; $('priv').textContent = 'Pronto! Seu apelido aparece no ranking da semana.';
      unlock('bracos'); loadRank(n);
    } catch { $('priv').textContent = 'Sem conexão. Tente de novo.'; $('send').disabled = false; $('send').textContent = 'Entrar no ranking'; }
  };
  function album(back) {
    const g = $('grid'); g.textContent = '';
    for (const s of STK) { const on = hasFig(s.id), d = document.createElement('div'); d.className = 'st' + (on ? '' : ' lock'); const im = document.createElement('img'); im.src = stkUrl(s); im.alt = on ? s.n : 'Figurinha bloqueada'; im.loading = 'lazy'; const t = document.createElement('span'); t.textContent = on ? s.n : (s.p ? `${s.p} pontos` : s.acao); d.append(im, t); g.append(d); }
    $('albumCount').textContent = `${figs.filter((f) => STK.some((s) => s.id === f)).length} de ${STK.length} figurinhas`; $('albumClose').onclick = () => show(back); show('ovAlbum');
  }
  $('albumBtn').onclick = () => album('ovStart'); $('albumBtn2').onclick = () => album('ovEnd');
  $('shopBtn').onclick = () => { $('shopNome').textContent = nome || 'Jogador'; $('shopN').textContent = final; $('shopData').textContent = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }); $('shopImg').src = final >= 500 ? '/img/mascote/comemorando.webp' : '/img/mascote/joinha.webp'; show('ovShop'); };
  $('shopClose').onclick = () => show('ovEnd'); $('play').onclick = start; $('again').onclick = start;
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'ArrowUp') && state === 'play') { e.preventDefault(); jump(); } });
  document.addEventListener('visibilitychange', () => { last = 0; });
  reset(); show('ovStart');
  window.__pega = { get s() { return S; }, get state() { return state; }, start, jump, get figs() { return figs; }, set(k, v) { S[k] = v; } };
  requestAnimationFrame(loop);
})();
