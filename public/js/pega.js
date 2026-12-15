// Pega-Ladrão do Kankão — corrida 2D da Toca do Kankão (canvas puro, sem dependências).
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 360, H = 560, NEED = 8;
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

  // Cenários por fase (fundo procedural; se existirem fotos em /img/cenarios/N.webp elas entram no horizonte)
  const THEMES = [
    { kind: 'com', cloud: 1, sky: ['#8fa0b4', '#dfe4ea'], road: '#5a5560', side: '#9c8b78', bd: ['#f2efe6', '#e9e1cf', '#d9d4c6'], win: '#7b8aa0' },
    { kind: 'res', sky: ['#5aa0ea', '#cfe6fa'], road: '#605c58', side: '#a89a82', bd: ['#e8c870', '#f0d890', '#e3b85c'], win: '#fff', sun: true },
    { kind: 'pra', cloud: 1, sky: ['#8c9db2', '#e2e7ee'], road: '#6a6660', side: '#b8a890', bd: ['#f5efdc', '#ece3c8', '#fffaf0'], win: '#6a4a2e' },
    { kind: 'com', sky: ['#ff8a4a', '#ffd9a0'], road: '#54453c', side: '#8a6e5a', bd: ['#f0d8c0', '#e8c8a8', '#e0b890'], win: '#ffe27a', sun: true },
    { kind: 'res', sky: ['#0b0b45', '#2d2d9a'], road: '#2b2b40', side: '#45456a', bd: ['#b89850', '#a88a48', '#9a7c40'], win: '#ffe27a', night: true }
  ];
  const photos = [];
  const FOTOS = []; // índices de fase (1 a 5) com foto em /img/cenarios/N.webp
  for (const i0 of FOTOS) { const i = i0 - 1, im = new Image(); im.onload = () => { photos[i] = im; }; im.src = `/img/cenarios/${i + 1}.webp`; }
  const TOOLS = ['🔨', '🔧', '📏', '🧰', '⚙️'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const HZ = 175, GY = 470, FOC = 300, ZMAX = 1500, LW = 86, PY = GY;
  const sc = (z) => FOC / (FOC + Math.max(-40, z)), sy = (z) => HZ + (GY - HZ) * sc(z), sx = (lane, z) => W / 2 + lane * LW * sc(z);

  let state = 'ready', S;
  function reset() {
    S = { t: 0, pts: 0, dist: 0, v: 520, lane: 0, px: 0, jy: 0, jv: 0, slide: 0, hearts: 3, inv: 0, meter: 0, catches: 0, stage: 0, obs: [], tools: [], parts: [], texts: [], nextObs: 700, nextTool: 500, nextThrow: 2.5, thief: { lane: 0, x: 0, z: 460, mode: 'run', ph: 0, t: 0, lt: 2 }, phase: 'run', phT: 0, shake: 0, over: false, overT: 0, tilt: 0 };
  }
  const speed = () => Math.min(1000, 520 + S.pts * 0.28);
  function move(d) { if (state !== 'play' || S.over || S.phase !== 'run') return; const n = Math.max(-1, Math.min(1, S.lane + d)); if (n !== S.lane) { S.lane = n; S.tilt = d; beep(420, .06, 'triangle', .04, 520); } }
  function jump() { if (state !== 'play' || S.over || S.phase !== 'run' || S.jy > 2) return; S.jv = 760; S.slide = 0; beep(520, .12, 'square', .05, 900); }
  function slide() { if (state !== 'play' || S.over || S.phase !== 'run') return; if (S.jy > 2) S.jv = -900; S.slide = .7; beep(240, .15, 'sine', .06, 140); }
  function addObs() {
    const r = Math.random(), lane = ((Math.random() * 3) | 0) - 1, st = S.stage;
    const lanes = r < .22 && st > 0 ? [-1, 0, 1].filter((l) => l !== lane) : [lane]; // às vezes duas faixas bloqueadas
    for (const l of lanes) { const q = Math.random(); const k = q < .38 ? ['cone', 'moto', 'tijolos'][(Math.random() * 3) | 0] : q < .66 ? 'barra' : 'cacamba'; S.obs.push({ k, lane: l, z: ZMAX, extra: 0 }); }
  }
  function throwItem() { const th = S.thief; th.throwT = .35; S.obs.push({ k: 'tijolos', lane: th.lane, z: th.z, extra: 260, thrown: 1 }); beep(260, .12, 'sawtooth', .04, 160); }
  function hit() {
    if (S.inv > 0 || S.phase !== 'run') return;
    S.hearts--; S.inv = 1.3; S.shake = reduce ? 0 : 8; S.meter = Math.max(0, S.meter - 2); beep(200, .35, 'sawtooth', .07, 60);
    S.texts.push({ s: 'Ai!', x: W / 2, y: 340, t: 0 });
    if (S.hearts <= 0) { S.over = true; S.overT = 0; }
  }
  function catchThief() { S.phase = 'catch'; S.phT = 0; S.catches++; S.obs = []; S.inv = 3.5; S.pts += 300; S.meter = 0; beep(660, .3, 'triangle', .08, 1320); S.texts.push({ s: 'PEGOU O LADRÃO! +300', x: W / 2, y: 230, t: 0, big: 1 }); }

  function update(dt) {
    S.t += dt; if (state !== 'play') return;
    const v = S.phase === 'run' ? speed() : speed() * .6; S.v = v;
    if (!S.over) { S.dist += v * dt; S.pts += v * dt / 100 * (S.phase === 'run' ? 1 : .3); }
    const tx = S.lane * LW; S.px += (tx - S.px) * Math.min(1, dt * 14); S.tilt *= Math.max(0, 1 - dt * 6);
    S.jv -= 2300 * dt; S.jy = Math.max(0, S.jy + S.jv * dt); if (S.jy === 0 && S.jv < 0) S.jv = 0;
    S.slide = Math.max(0, S.slide - dt); S.inv = Math.max(0, S.inv - dt); S.shake = Math.max(0, S.shake - dt * 30);
    const th = S.thief; th.ph += dt * 9; th.throwT = Math.max(0, (th.throwT || 0) - dt); th.x += (th.lane * LW - th.x) * Math.min(1, dt * 6);
    if (S.over) { S.overT += dt; if (S.overT > 1.1) end(); }
    else if (S.phase === 'run') {
      S.nextObs -= v * dt; if (S.nextObs <= 0) { addObs(); S.nextObs = v * 0.85 + rnd(250, 520); }
      S.nextTool -= v * dt; if (S.nextTool <= 0) { const lane = ((Math.random() * 3) | 0) - 1, up = Math.random() < .35; for (let i = 0; i < 5; i++) S.tools.push({ lane, z: ZMAX + i * 110, h: up ? 70 : 14, tool: TOOLS[(Math.random() * TOOLS.length) | 0], ph: i }); S.nextTool = v * 1.3 + rnd(300, 700); }
      th.lt -= dt; if (th.lt <= 0) { th.lane = ((Math.random() * 3) | 0) - 1; th.lt = rnd(1.4, 2.6); }
      S.nextThrow -= dt; if (S.nextThrow <= 0) { throwItem(); S.nextThrow = Math.max(1.4, 3.4 - S.stage * .3) + rnd(0, 1.5); }
    } else {
      S.phT += dt;
      if (S.phT < 1.1) { th.z = 460 - 440 * Math.min(1, S.phT / 1); th.lane = S.lane; if (S.phT > .9) th.mode = 'caught'; }
      else if (S.phT < 2.2) { if (th.mode === 'caught') { th.mode = 'enter'; S.stage++; if (!reduce) for (let i = 0; i < 24; i++) S.parts.push({ x: W / 2 + rnd(-60, 60), y: 400, vx: rnd(-140, 140), vy: rnd(-300, -80), t: 0, c: i % 2 ? '#FAFA1B' : '#fff' }); th.z = 1300; } th.z += (460 - th.z) * Math.min(1, dt * 2.2); }
      else { S.phase = 'run'; th.mode = 'run'; th.z = 460; S.nextThrow = 2; }
    }
    for (const o of S.obs) o.z -= (v + o.extra) * dt; S.obs = S.obs.filter((o) => o.z > -80 && !o.dead);
    for (const t of S.tools) t.z -= v * dt; S.tools = S.tools.filter((t) => t.z > -80 && !t.got);
    if (!S.over && S.phase === 'run') {
      for (const o of S.obs) if (o.lane === S.lane && o.z < 36 && o.z > -30) {
        const sl = S.slide > 0, up = S.jy > 38;
        const safe = o.k === 'barra' ? sl : o.k === 'cacamba' ? false : up;
        if (!safe) { hit(); o.dead = 1; }
      }
      for (const t of S.tools) if (t.lane === S.lane && t.z < 40 && t.z > -40 && Math.abs(t.h - S.jy) < 60) {
        t.got = 1; S.pts += 10; S.meter++; beep(900 + S.meter * 60, .08, 'triangle', .06);
        if (!reduce) for (let i = 0; i < 5; i++) S.parts.push({ x: sx(t.lane, 0), y: PY - 40 - t.h, vx: rnd(-70, 70), vy: rnd(-90, 0), t: 0, c: '#FAFA1B' });
        if (S.meter >= NEED) { catchThief(); break; }
      }
    }
    for (const p of S.parts) { p.t += dt; p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } S.parts = S.parts.filter((p) => p.t < .7);
    for (const t of S.texts) t.t += dt; S.texts = S.texts.filter((t) => t.t < 1.3);
    for (const s of STK) if (s.p && S.pts >= s.p && !hasFig(s.id)) unlock(s.id);
  }

  // Desenho (pseudo-3D) ----------------------------------------------------
  function bgLayer(th) {
    const g = ctx.createLinearGradient(0, 0, 0, HZ + 30); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HZ + 30);
    const ph = photos[S.stage % THEMES.length]; if (ph) { const k = Math.max(W / ph.naturalWidth, (HZ + 30) / ph.naturalHeight); ctx.drawImage(ph, (W - ph.naturalWidth * k) / 2, HZ + 30 - ph.naturalHeight * k, ph.naturalWidth * k, ph.naturalHeight * k); return; }
    if (th.sun) { ctx.fillStyle = 'rgba(255,240,170,.9)'; ctx.beginPath(); ctx.arc(270, 70, 30, 0, 7); ctx.fill(); }
    if (th.cloud) for (let i = 0; i < 7; i++) { const x = ((i * 97 - S.dist * .01) % 460 + 460) % 460 - 50, y = 30 + (i * 37) % 110; ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.7)' : 'rgba(95,105,122,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 70, 22, 0, 0, 7); ctx.ellipse(x + 40, y + 8, 55, 18, 0, 0, 7); ctx.fill(); }
    if (th.night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 26; i++) ctx.fillRect((i * 83) % W, (i * 47) % 140, 1.6, 1.6); ctx.fillStyle = '#fffbd0'; ctx.beginPath(); ctx.arc(70, 60, 20, 0, 7); ctx.fill(); }
    ctx.fillStyle = th.night ? '#16165a' : 'rgba(80,110,160,.4)'; ctx.beginPath(); ctx.moveTo(0, HZ + 4); for (let x = 0; x <= W; x += 18) ctx.lineTo(x, HZ - 34 + Math.sin((x + S.dist * .01) / 50) * 20); ctx.lineTo(W, HZ + 4); ctx.fill();
  }
  // Marcos do cenário (ilustrações próprias inspiradas nos pontos reais; origem = canto inferior esquerdo, y negativo para cima)
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  function lojaKankao() { // largura 200
    R(0, -200, 200, 120, '#efeee8'); ctx.strokeStyle = 'rgba(120,130,140,.35)'; ctx.lineWidth = .6; for (let x = 0; x <= 200; x += 8) { ctx.beginPath(); ctx.moveTo(x, -200); ctx.lineTo(x, -80); ctx.stroke(); } for (let y = -200; y <= -80; y += 8) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(200, y); ctx.stroke(); }
    R(14, -192, 26, 18, '#f7f7f5'); R(14, -192, 26, 3, '#aab'); R(18, -186, 18, 8, '#cfd4d8'); R(60, -196, 120, 10, '#d9dbd6'); // ar-condicionado e platibanda
    R(-6, -124, 212, 64, '#2538c4'); R(-6, -124, 212, 3, '#5566e0'); R(-6, -63, 212, 3, '#16227f');
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = 'italic 900 24px Montserrat,system-ui,sans-serif'; ctx.fillText('TOCA', 22, -92);
    ctx.strokeStyle = '#e0453a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(98, -88); ctx.lineTo(128, -108); ctx.lineTo(160, -96); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'italic 900 30px Montserrat,system-ui,sans-serif'; ctx.fillText('KANKÃO', 34, -70);
    ctx.strokeStyle = '#f2c400'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(16, -66); ctx.quadraticCurveTo(100, -72, 176, -76); ctx.stroke();
    ctx.fillStyle = '#f2d000'; ctx.font = 'italic 800 9px Montserrat,system-ui,sans-serif'; ctx.fillText('Tudo para construção', 48, -57);
    R(0, -56, 200, 56, '#16161c'); // vão
    for (let i = 0; i < 4; i++) R(24 + i * 14, -52, 12, 40 + (i % 2) * 6, '#e8e1d2'); // porcelanatos à esquerda
    R(120, -40, 22, 38, '#e0701c'); R(146, -34, 18, 32, '#e0701c'); // equipamentos laranja
    for (let i = 0; i < 6; i++) R(170 + i * 2, -50 + i * 8, 26 - i * 3, 5, '#9a9aa2'); // escada
    for (const x of [0, 92, 180]) { R(x, -58, 20, 58, '#f4f4f2'); ctx.strokeStyle = '#c8ccd0'; ctx.lineWidth = .6; for (let y = -58; y < 0; y += 7) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20, y); ctx.stroke(); } }
    R(0, 0, 200, 8, '#b9b4aa'); // calçada
    R(94, -218, 11, 224, '#8e8c86'); R(70, -206, 60, 5, '#7a7872'); R(88, -176, 24, 30, '#a9a8a2'); R(85, -170, 30, 5, '#6a6a66'); // poste e transformador
    ctx.strokeStyle = 'rgba(20,20,30,.7)'; ctx.lineWidth = 1; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, -214 + k * 4); ctx.quadraticCurveTo(100, -200 + k * 3, 200, -216 + k * 5); ctx.stroke(); }
    R(84, -2, 20, 22, '#c9b690'); // saco de cimento
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(30, 14, 7, 0, 7); ctx.arc(58, 14, 7, 0, 7); ctx.fill(); R(32, -2, 26, 12, '#c0392b'); R(36, -14, 8, 12, '#2d6fd0'); R(40, -22, 16, 10, '#2d6fd0'); // moto com galões
    R(130, 0, 70, 22, '#14141a'); R(150, -8, 44, 10, '#14141a'); ctx.fillStyle = '#9ab'; ctx.fillRect(156, -6, 30, 6); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(152, 22, 9, 0, 7); ctx.fill(); // carro preto
  }
  function igrejaMatriz() { // largura 190
    R(70, -78, 120, 78, '#f3ecd6'); R(70, -84, 120, 6, '#e6dec4'); R(70, -78, 120, 2, '#d8cfb4');
    R(84, -50, 30, 50, '#e9e0c6'); ctx.fillStyle = '#e9e0c6'; ctx.beginPath(); ctx.arc(99, -50, 15, Math.PI, 0); ctx.fill(); R(90, -44, 18, 44, '#5a3a24'); ctx.fillStyle = '#5a3a24'; ctx.beginPath(); ctx.arc(99, -44, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(160, -46, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.arc(160, -46, 5, 0, 7); ctx.fill(); R(126, -34, 10, 22, '#5a3a24');
    R(34, -176, 58, 176, '#f1e9d0'); R(34, -176, 6, 176, '#e2d9be'); R(86, -176, 6, 176, '#e2d9be'); // torre
    R(40, -236, 46, 62, '#f1e9d0'); for (const x of [46, 66]) { ctx.fillStyle = '#3c3a34'; ctx.beginPath(); ctx.moveTo(x, -190); ctx.lineTo(x, -216); ctx.arc(x + 7, -216, 7, Math.PI, 0); ctx.lineTo(x + 14, -190); ctx.fill(); } R(50, -214, 8, 14, '#4a9a5a');
    ctx.fillStyle = '#f6f0dc'; ctx.beginPath(); ctx.moveTo(36, -236); ctx.lineTo(63, -310); ctx.lineTo(90, -236); ctx.fill(); ctx.strokeStyle = '#d8cfb4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(63, -310); ctx.lineTo(56, -236); ctx.moveTo(63, -310); ctx.lineTo(70, -236); ctx.stroke();
    R(62, -338, 3, 30, '#f6f0dc'); R(55, -328, 17, 3, '#f6f0dc'); ctx.fillStyle = '#777'; ctx.beginPath(); ctx.arc(40, -226, 4, 0, 7); ctx.arc(86, -226, 4, 0, 7); ctx.fill();
    for (let i = 0; i < 3; i++) R(20 - i * 4, -4 * (i + 1) + 4, 150 + i * 8 + 40, 4, i % 2 ? '#b98a6a' : '#cfa88a'); // degraus
    ctx.fillStyle = '#3f8f3a'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(178 + (k % 2) * 8, -30 - k * 8, 8, 20, k * .5 - .6, 0, 7); ctx.fill(); }
  }
  function casaVeranda() { // largura 180
    R(0, -46, 180, 46, '#efdfa2'); R(0, -50, 180, 5, '#d6d3c8'); R(110, -42, 50, 42, '#e8ecef'); ctx.strokeStyle = '#c7ccd0'; ctx.lineWidth = .8; for (let x = 114; x < 160; x += 5) { ctx.beginPath(); ctx.moveTo(x, -42); ctx.lineTo(x, 0); ctx.stroke(); } R(8, -16, 22, 16, '#6d9fb8');
    R(16, -130, 148, 80, '#f0d46e'); R(20, -92, 140, 5, '#f7f7f7'); // varanda
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#fbf8ea'; ctx.beginPath(); ctx.moveTo(24 + i * 46, -92); ctx.lineTo(24 + i * 46, -112); ctx.arc(46 + i * 46, -112, 22, Math.PI, 0); ctx.lineTo(68 + i * 46, -92); ctx.fill(); R(32 + i * 46, -108, 28, 16, '#f3f3f3'); ctx.strokeStyle = '#444'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(46 + i * 46, -108); ctx.lineTo(46 + i * 46, -92); ctx.stroke(); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; for (let x = 20; x < 160; x += 6) { ctx.beginPath(); ctx.moveTo(x, -92); ctx.lineTo(x, -76); ctx.stroke(); } R(20, -80, 140, 2, '#fff');
    ctx.fillStyle = '#c0553a'; ctx.beginPath(); ctx.moveTo(8, -128); ctx.lineTo(40, -158); ctx.lineTo(150, -158); ctx.lineTo(176, -128); ctx.fill(); ctx.strokeStyle = '#9c3f28'; ctx.lineWidth = 1; for (let y = -126; y > -158; y -= 5) { ctx.beginPath(); ctx.moveTo(10 + (-128 - y) * .9, y); ctx.lineTo(174 - (-128 - y) * .9, y); ctx.stroke(); }
  }
  function tree(x, base, s, c) { ctx.fillStyle = '#5a4630'; ctx.fillRect(x - 3 * s, base - 50 * s, 6 * s, 50 * s); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, base - 70 * s, 30 * s, 0, 7); ctx.arc(x - 20 * s, base - 55 * s, 20 * s, 0, 7); ctx.arc(x + 20 * s, base - 55 * s, 20 * s, 0, 7); ctx.fill(); }
  function palm(x, base, s) { ctx.fillStyle = '#8a8a86'; ctx.fillRect(x - 5 * s, base - 150 * s, 10 * s, 150 * s); ctx.strokeStyle = '#2f7a3a'; ctx.lineWidth = 5 * s; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x, base - 150 * s); ctx.quadraticCurveTo(x + k * 22 * s, base - 185 * s, x + k * 34 * s, base - 140 * s); ctx.stroke(); } }
  function sideBuildings(th) {
    const seg = 170, off = S.dist % seg, night = th.night;
    for (let i = 9; i >= 0; i--) for (const side of [-1, 1]) {
      const z = i * seg - off + 20, idx = i + Math.floor(S.dist / seg), r = Math.abs(Math.sin(idx * 12.9898 + side * 7.1) * 43758.5453) % 1; if (z > ZMAX || z < -35) continue;
      const s = sc(z), bw = (100 + r * 40) * s, bh = (110 + r * 90) * s, base = sy(z), x0 = side < 0 ? W / 2 - 2.0 * LW * s - bw : W / 2 + 2.0 * LW * s, col = th.bd[(r * 10 | 0) % th.bd.length];
      ctx.globalAlpha = Math.min(1, (ZMAX - z) / 300);
      const lmk = th.kind === 'com' ? (side > 0 && idx % 5 === 0 ? [lojaKankao, 200] : null) : th.kind === 'pra' ? (side > 0 && idx % 4 === 0 ? [igrejaMatriz, 190] : null) : (idx % 3 === (side > 0 ? 0 : 1) ? [casaVeranda, 180] : null);
      if (lmk) { const [fn, w] = lmk, k = 1.15, lx = side < 0 ? W / 2 - 1.75 * LW * s - w * k * s : W / 2 + 1.75 * LW * s; ctx.save(); ctx.translate(lx, base); ctx.scale(s * k, s * k); fn(); ctx.restore(); }
      else if (th.kind === 'com') {
        const loja = side > 0 && idx % 6 === 0, gh = 52 * s;
        ctx.fillStyle = col; ctx.fillRect(x0, base - bh, bw, bh); // fachada
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x0, base - bh, bw, 4 * s);
        ctx.fillStyle = th.win; for (let a = 0; a < 3; a++) ctx.fillRect(x0 + (12 + a * 32) * s, base - bh + 18 * s, 18 * s, 22 * s);
        ctx.fillStyle = '#9aa7a0'; ctx.fillRect(x0, base - gh - 22 * s, bw, 3 * s); // grade da sacada
        ctx.fillStyle = '#12121c'; ctx.fillRect(x0 + 10 * s, base - gh, bw - 20 * s, gh); // vão da loja
        ctx.fillStyle = '#fff'; ctx.fillRect(x0, base - gh, 10 * s, gh); ctx.fillRect(x0 + bw - 10 * s, base - gh, 10 * s, gh); // colunas de azulejo
        ctx.strokeStyle = '#c8ccd0'; ctx.lineWidth = Math.max(.5, s); for (let g = 1; g < 5; g++) { ctx.beginPath(); ctx.moveTo(x0, base - gh + g * 10 * s); ctx.lineTo(x0 + 10 * s, base - gh + g * 10 * s); ctx.stroke(); }
        const sg = loja ? '#1f33c8' : ['#c0392b', '#7a3fb0', '#1f6fd0', '#d68a00'][(r * 10 | 0) % 4]; ctx.fillStyle = sg; ctx.fillRect(x0 - 4 * s, base - gh - 40 * s, bw + 8 * s, 36 * s);
        if (loja) { ctx.fillStyle = '#fff'; ctx.font = `italic 900 ${Math.max(6, 17 * s)}px Montserrat,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TOCA DO KANKÃO', x0 + bw / 2, base - gh - 28 * s); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(x0 + bw * .15, base - gh - 18 * s, bw * .7, 2 * s); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.max(4, 7 * s)}px Montserrat,system-ui,sans-serif`; ctx.fillText('Tudo para construção', x0 + bw / 2, base - gh - 11 * s); }
        else { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x0 + bw * .15, base - gh - 26 * s, bw * .7, 5 * s); ctx.fillRect(x0 + bw * .25, base - gh - 16 * s, bw * .5, 3 * s); }
      } else if (th.kind === 'res') {
        const wh = 46 * s;
        ctx.fillStyle = '#e6dcc8'; ctx.fillRect(x0, base - bh, bw, bh - wh); // casa de cima
        ctx.fillStyle = '#c0553a'; ctx.beginPath(); ctx.moveTo(x0 - 6 * s, base - bh); ctx.lineTo(x0 + bw / 2, base - bh - 26 * s); ctx.lineTo(x0 + bw + 6 * s, base - bh); ctx.fill(); // telhado
        ctx.fillStyle = '#fff'; for (let a = 0; a < 3; a++) ctx.fillRect(x0 + (10 + a * 34) * s, base - bh + 14 * s, 22 * s, 26 * s);
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x0, base - wh - 8 * s, bw, 8 * s); // guarda-corpo
        ctx.fillStyle = col; ctx.fillRect(x0 - 4 * s, base - wh, bw + 8 * s, wh); // muro
        ctx.fillStyle = '#e8ecef'; ctx.fillRect(x0 + bw * .55, base - wh + 4 * s, bw * .35, wh - 4 * s); // portão
        ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x0 - 4 * s, base - wh, bw + 8 * s, 3 * s);
        if (r > .45) tree(side < 0 ? x0 + bw + 14 * s : x0 - 14 * s, base, s, night ? '#173a22' : '#3f8f3a');
      } else {
        if (side > 0 && r > .55) { const tw = 54 * s, th2 = 250 * s; ctx.fillStyle = col; ctx.fillRect(x0 + 8 * s, base - th2, tw, th2); ctx.fillStyle = '#e4dcc4'; ctx.beginPath(); ctx.moveTo(x0 + 4 * s, base - th2); ctx.lineTo(x0 + 8 * s + tw / 2, base - th2 - 60 * s); ctx.lineTo(x0 + 12 * s + tw, base - th2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x0 + 8 * s + tw / 2 - 1.5 * s, base - th2 - 82 * s, 3 * s, 24 * s); ctx.fillRect(x0 + 8 * s + tw / 2 - 8 * s, base - th2 - 74 * s, 16 * s, 3 * s); ctx.fillStyle = '#6a8a5a'; ctx.fillRect(x0 + 8 * s + tw / 2 - 7 * s, base - th2 + 24 * s, 14 * s, 36 * s); ctx.fillStyle = th.win; ctx.fillRect(x0 + 8 * s + tw / 2 - 7 * s, base - 50 * s, 14 * s, 50 * s); }
        else { ctx.fillStyle = col; ctx.fillRect(x0, base - bh * .75, bw, bh * .75); for (let a = 0; a < 3; a++) { ctx.fillStyle = th.win; ctx.beginPath(); ctx.moveTo(x0 + (12 + a * 32) * s, base - 26 * s); ctx.lineTo(x0 + (12 + a * 32) * s, base - 62 * s); ctx.arc(x0 + (22 + a * 32) * s, base - 62 * s, 10 * s, Math.PI, 0); ctx.lineTo(x0 + (32 + a * 32) * s, base - 26 * s); ctx.fill(); } }
        if (side < 0) palm(x0 + bw + 16 * s, base, s);
      }
      // poste com fios
      const px = W / 2 + side * 1.8 * LW * s, ph = 175 * s; ctx.fillStyle = '#8c8a84'; ctx.fillRect(px - 2.5 * s, base - ph, 5 * s, ph); ctx.fillRect(px - 16 * s, base - ph + 6 * s, 32 * s, 3 * s);
      const z2 = z + seg, s2 = sc(z2), px2 = W / 2 + side * 1.8 * LW * s2, ph2 = 175 * s2, b2 = sy(z2); ctx.strokeStyle = 'rgba(20,20,30,.55)'; ctx.lineWidth = Math.max(.6, 1.2 * s);
      if (z2 < ZMAX) for (const d of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(px + d * s, base - ph + 8 * s); ctx.quadraticCurveTo((px + px2) / 2 + d * s, (base - ph + b2 - ph2) / 2 + 12 * s, px2 + d * s2, b2 - ph2 + 8 * s2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function road(th) {
    ctx.fillStyle = th.side; ctx.fillRect(0, HZ, W, H - HZ);
    const kb = (H - HZ) / (GY - HZ); ctx.fillStyle = th.road; ctx.beginPath(); ctx.moveTo(sx(-1.5, ZMAX), HZ); ctx.lineTo(sx(1.5, ZMAX), HZ); ctx.lineTo(W / 2 + 1.5 * LW * kb, H); ctx.lineTo(W / 2 - 1.5 * LW * kb, H); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (const l of [-.5, .5]) { ctx.beginPath(); ctx.moveTo(sx(l, ZMAX), HZ); ctx.lineTo(W / 2 + l * LW * kb, H); ctx.stroke(); }
    // marcas de velocidade
    ctx.fillStyle = 'rgba(255,255,255,.18)'; const seg = 120, off = S.dist % seg; for (let i = 12; i >= 0; i--) { const z = i * seg - off; if (z < -30 || z > ZMAX) continue; const s = sc(z), y = sy(z); ctx.fillRect(W / 2 - 1.5 * LW * s, y, 3 * LW * s, 3 * s); }
  }
  function drawObs(o) {
    const s = sc(o.z), x = sx(o.lane, o.z), y = sy(o.z); if (o.z > ZMAX) return; ctx.save(); ctx.globalAlpha = Math.min(1, (ZMAX - o.z) / 250); ctx.translate(x, y); ctx.scale(s, s);
    if (o.k === 'cone') { ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(0, -52); ctx.lineTo(18, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-11, -26, 22, 8); ctx.fillStyle = '#c4531d'; ctx.fillRect(-24, -4, 48, 5); }
    else if (o.k === 'moto') { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-26, -14, 14, 0, 7); ctx.arc(26, -14, 14, 0, 7); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.fillRect(-22, -40, 40, 16); ctx.fillRect(10, -52, 14, 14); ctx.fillStyle = '#1f33c8'; ctx.fillRect(-18, -64, 22, 24); ctx.fillStyle = '#eee'; ctx.fillRect(-12, -62, 10, 12); }
    else if (o.k === 'tijolos') { if (o.thrown) ctx.rotate(-S.t * 9 % 6.28); for (let i = 0; i < (o.thrown ? 1 : 3); i++) { ctx.fillStyle = '#c4531d'; ctx.fillRect(-30, -18 * (i + 1), 60, 17); ctx.fillStyle = '#e07a40'; ctx.fillRect(-30, -18 * (i + 1), 60, 4); } }
    else if (o.k === 'barra') { ctx.fillStyle = '#6b6b78'; ctx.fillRect(-40, -130, 6, 130); ctx.fillRect(34, -130, 6, 130); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(-42, -112, 84, 26); ctx.fillStyle = '#0B0B45'; for (let i = -40; i < 40; i += 20) { ctx.beginPath(); ctx.moveTo(i, -112); ctx.lineTo(i + 10, -112); ctx.lineTo(i + 20, -86); ctx.lineTo(i + 10, -86); ctx.fill(); } }
    else { ctx.fillStyle = '#b8322a'; ctx.fillRect(-40, -104, 80, 84); ctx.fillStyle = '#8a2420'; ctx.fillRect(-40, -34, 80, 10); ctx.fillStyle = '#b8322a'; ctx.fillRect(-40, -60, -0, 0); ctx.fillStyle = '#d8d8d8'; ctx.fillRect(-14, -20, 28, 4); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-24, -10, 12, 0, 7); ctx.arc(24, -10, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-36, -98, 72, 3); }
    ctx.restore();
  }
  function drawTool(t) { if (t.z > ZMAX) return; const s = sc(t.z); ctx.globalAlpha = Math.min(1, (ZMAX - t.z) / 250); ctx.font = `${30 * s}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(sx(t.lane, t.z), sy(t.z), 14 * s, 4 * s, 0, 0, 7); ctx.fill(); ctx.fillText(t.tool, sx(t.lane, t.z), sy(t.z) - (30 + t.h + Math.sin(S.t * 5 + t.ph) * 4) * s); ctx.globalAlpha = 1; }
  function drawThief() {
    const th = S.thief, s = sc(th.z), x = W / 2 + th.x * s, y = sy(th.z) - Math.abs(Math.sin(th.ph)) * 8 * s; ctx.save(); ctx.translate(x, y); ctx.scale(s * 1.5, s * 1.5);
    if (th.mode === 'caught') ctx.rotate(Math.min(1.4, Math.max(0, S.phT - .9) * 6));
    ctx.fillStyle = '#15151f'; ctx.fillRect(-12, -52, 24, 38); ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) ctx.fillRect(-12, -48 + i * 11, 24, 4);
    ctx.fillStyle = '#15151f'; ctx.fillRect(-10 + Math.sin(th.ph) * 6, -16, 8, 16); ctx.fillRect(2 - Math.sin(th.ph) * 6, -16, 8, 16);
    ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(0, -62, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#15151f'; ctx.fillRect(-11, -68, 22, 7); ctx.fillStyle = '#fff'; ctx.fillRect(-6, -66, 4, 3); ctx.fillRect(2, -66, 4, 3);
    ctx.fillStyle = '#6b5a3a'; ctx.beginPath(); ctx.arc(14, -40, 15, 0, 7); ctx.fill(); ctx.font = '13px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🔨', 14, -40);
    ctx.restore();
  }
  function drawKankao() {
    if (S.inv > 0 && S.phase === 'run' && Math.floor(S.t * 14) % 2) return;
    const x = W / 2 + S.px, ground = S.jy < 2, bob = ground ? Math.abs(Math.sin(S.t * 14)) * 5 : 0, h = 112 * (S.slide > 0 ? .6 : 1), w = 112 * (640 / 796) * (S.slide > 0 ? 1.15 : 1);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, PY + 2, 28 - S.jy * .05, 7, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, PY - S.jy - bob); ctx.rotate(S.tilt * .18 + (S.over ? S.overT * 4 : 0) + (ground && S.slide <= 0 ? Math.sin(S.t * 14) * .05 : 0));
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -w / 2, -h, w, h); else { ctx.fillStyle = '#2D2DFF'; ctx.fillRect(-18, -90, 36, 90); }
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); ctx.lineJoin = 'round';
    ctx.save(); if (S.shake) ctx.translate(rnd(-S.shake, S.shake) * .5, rnd(-S.shake, S.shake) * .5);
    const th = THEMES[S.stage % THEMES.length]; bgLayer(th); road(th); sideBuildings(th); if (th.night) { ctx.fillStyle = 'rgba(6,6,50,.3)'; ctx.fillRect(0, HZ - 130, W, H); }
    // objetos do mais distante ao mais próximo
    const items = [...S.obs.map((o) => ({ z: o.z, f: () => drawObs(o) })), ...S.tools.map((t) => ({ z: t.z, f: () => drawTool(t) })), { z: S.thief.z, f: drawThief }, { z: 0, f: drawKankao }].sort((a, b) => b.z - a.z);
    for (const i of items) i.f();
    for (const p of S.parts) { ctx.globalAlpha = 1 - p.t / .7; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4); } ctx.globalAlpha = 1;
    for (const t of S.texts) { ctx.globalAlpha = Math.min(1, 1.3 - t.t); ctx.font = `900 ${t.big ? 22 : 18}px Montserrat,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 4; ctx.strokeStyle = '#0B0B45'; ctx.fillStyle = '#FAFA1B'; ctx.strokeText(t.s, t.x, t.y - t.t * 30); ctx.fillText(t.s, t.x, t.y - t.t * 30); } ctx.globalAlpha = 1;
    ctx.restore();
    if (state === 'play') {
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '900 40px Montserrat,system-ui,sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#0B0B45'; ctx.fillStyle = '#fff'; const p = String(Math.floor(S.pts)); ctx.strokeText(p, W / 2, 50); ctx.fillText(p, W / 2, 50);
      ctx.font = '700 12px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.lineWidth = 4; const rc = `Recorde ${Math.max(best, Math.floor(S.pts))}`; ctx.strokeText(rc, 12, 24); ctx.fillText(rc, 12, 24);
      ctx.font = '18px system-ui,sans-serif'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = i < S.hearts ? 1 : .25; ctx.fillText('❤️', 12 + i * 24, 48); } ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(11,11,69,.6)'; ctx.fillRect(12, 62, 120, 12); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(12, 62, 120 * S.meter / NEED, 12); ctx.font = '700 10px Montserrat,system-ui,sans-serif'; ctx.fillStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeText('Pegue ferramentas e alcance o ladrão', 12, 90); ctx.fillText('Pegue ferramentas e alcance o ladrão', 12, 90);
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
  let pt = null;
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); pt = { x: e.clientX, y: e.clientY, done: 0 }; try { cv.setPointerCapture(e.pointerId); } catch {} });
  cv.addEventListener('pointermove', (e) => { if (!pt || pt.done) return; const dx = e.clientX - pt.x, dy = e.clientY - pt.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; pt.done = 1; if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else slide(); });
  cv.addEventListener('pointerup', () => { if (pt && !pt.done) jump(); pt = null; });
  addEventListener('keydown', (e) => { if (state !== 'play') return; const m = { ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: jump, ArrowDown: slide, Space: jump, KeyA: () => move(-1), KeyD: () => move(1), KeyW: jump, KeyS: slide }[e.code]; if (m) { e.preventDefault(); m(); } });
  document.addEventListener('visibilitychange', () => { last = 0; });
  reset(); show('ovStart');
  window.__pega = { get s() { return S; }, get state() { return state; }, start, jump, move, slide, get figs() { return figs; }, set(k, v) { S[k] = v; } };
  requestAnimationFrame(loop);
})();
