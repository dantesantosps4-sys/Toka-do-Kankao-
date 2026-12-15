// Arremesso do Kankão — lançamento estilo "toss" da Toca do Kankão. Canvas 2D puro, sem dependências nem rede.
(() => {
  'use strict';
  const VH = 500, GP = 56, GRAV = 760, R = 20, M = 16; // altura lógica, folga do chão, gravidade, raio do Kankão, unidades por metro
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const rnd = (a, b) => a + Math.random() * (b - a), pickOf = (a) => a[(Math.random() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const tri = (u) => { const x = ((u % 2) + 2) % 2; return x < 1 ? x : 2 - x; };

  // ---------- progresso salvo ----------
  const KEYS = ['forca', 'quica', 'foguete', 'aero', 'capacete', 'ima'];
  let save = { money: 0, best: 0, throws: 0, up: {} };
  try { const s = JSON.parse(store.get('kankao-arremesso') || '{}'); if (s && typeof s === 'object') save = { ...save, ...s }; } catch {}
  save.up = Object.fromEntries(KEYS.map(k => [k, clamp(+(save.up && save.up[k]) || 0, 0, 12)]));
  save.money = Math.max(0, +save.money || 0); save.best = Math.max(0, +save.best || 0); save.throws = Math.max(0, +save.throws || 0);
  const persist = () => store.set('kankao-arremesso', JSON.stringify(save));
  let muted = store.get('kankao-arremesso-mudo') === '1';
  const UPG = [
    { id: 'forca', ic: '💥', nome: 'Canhão de cimento', desc: 'Lança com mais força' },
    { id: 'quica', ic: '🦘', nome: 'Mola nos pés', desc: 'Quica mais alto no chão' },
    { id: 'foguete', ic: '🚀', nome: 'Foguete na mochila', desc: 'Mais impulsos, mais fortes' },
    { id: 'aero', ic: '🪶', nome: 'Penas aerodinâmicas', desc: 'Menos resistência do ar' },
    { id: 'capacete', ic: '⛑️', nome: 'Capacete reforçado', desc: 'Obstáculos freiam menos' },
    { id: 'ima', ic: '🧲', nome: 'Ímã de tijolinhos', desc: 'Pega tijolinhos de mais longe' },
  ];
  const MAXL = 12, cost = (l) => Math.round(14 * Math.pow(1.5, l));
  const stats = () => { const u = save.up; return { vmax: 560 * (1 + .11 * u.forca), e: Math.min(.78, .34 + .035 * u.quica), drag: .05 * (1 - .05 * u.aero), charges: 1 + Math.floor(u.foguete / 2), boost: 230 + 26 * u.foguete, slow: Math.min(.94, .70 + .02 * u.capacete), magnet: 26 + 11 * u.ima }; };

  // ---------- imagens ----------
  const spr = new Image(); spr.src = '/img/mascote/comemorando.webp';
  const sprB = new Image(); sprB.src = '/img/mascote/joinha.webp';

  // ---------- estado ----------
  let VW = 800, kk = 1, state = 'menu', G = null, lastT = 0;
  function newRun() {
    const st = stats();
    return { phase: 'aim1', t: 0, ang: 45, m: 0, perfect: false, bx: 0, by: 0, vx: 0, vy: 0, a: 0, w: 0, sq: 0, charges: st.charges, st,
      objs: [], genX: 520, fx: [], trail: [], coins: 0, pops: 0, bounces: 0, maxAlt: 0, restT: 0, boostT: 0, shake: 0, recoil: 0, signs: 0,
      cam: { x: -100, y: 0, z: 1 }, flightT: 0, hint: 0, bonusPerfect: 0, lastBounce: 0 };
  }
  G = newRun();

  // ---------- geração do mundo ----------
  function addCoins(pts) { for (const [x, y] of pts) G.objs.push({ t: 'coin', x, y, v: 1, a: rnd(0, 6) }); }
  const arc = (x0, n, gap, base, h) => Array.from({ length: n }, (_, i) => [x0 + i * gap, base + Math.sin(i / (n - 1) * Math.PI) * h]);
  function gen() {
    const horizon = G.cam.x + VW / G.cam.z + 900;
    while (G.genX < horizon) {
      const x = G.genX, dm = x / M, hard = clamp(dm / 900, 0, 1);
      while ((G.signs + 1) * 100 * M <= x + 400) { G.signs++; G.objs.push({ t: 'sign', x: G.signs * 100 * M, label: G.signs * 100 + ' m' }); }
      const early = dm < 25, r = Math.random();
      let len = 300;
      if (r < .2) { addCoins(arc(x, 8, 34, 60, rnd(60, 190))); len = 330; }
      else if (r < .32) { addCoins(Array.from({ length: 6 }, (_, i) => [x + i * 32, 26])); len = 240; }
      else if (r < .46) { G.objs.push({ t: 'tramp', x: x + 40, sq: 0 }); addCoins(arc(x + 10, 6, 28, 110, 90)); len = 260; }
      else if (r < .6) { const bx = x; for (let i = 0; i < 3; i++) G.objs.push({ t: 'balloon', x: bx + i * rnd(34, 70), y: rnd(110, 330), col: pickOf(['#C70104', '#FAFA1B', '#2D8CFF', '#12A05C', '#FF8A00']), ph: rnd(0, 6) }); len = 260; }
      else if (r < .72 && !early) { const h = 1 + ((Math.random() * (2 + hard * 1.6)) | 0); G.objs.push({ t: 'box', x: x + 30, h: Math.min(3, h) }); addCoins(arc(x - 10, 5, 24, 70 + h * 40, 40)); len = 220; }
      else if (r < .8) { G.objs.push({ t: 'turbo', x: x + 40 }); addCoins(Array.from({ length: 5 }, (_, i) => [x + 100 + i * 36, 34])); len = 300; }
      else if (r < .88 && !early) { for (let i = 0; i < 3; i++) G.objs.push({ t: 'cone', x: x + i * 44 }); len = 200; }
      else if (r < .94 && dm > 40) { addCoins(Array.from({ length: 7 }, (_, i) => [x + i * 30, 380 + i * 38])); G.objs.push({ t: 'balloon', x: x + 230, y: 620, col: '#FAFA1B', ph: 1 }); len = 340; }
      else { addCoins(arc(x, 5, 30, 90, 40)); len = 220; }
      G.genX = x + len + rnd(120, 300 - hard * 60);
    }
  }

  // ---------- som (WebAudio, sem arquivos) ----------
  let ac = null;
  const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
  function tone(f, d, type, vol, slide, delay) {
    if (muted) return; const a = audio(); if (!a) return; const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
  }
  const sfx = {
    tick() { tone(880, .06, 'square', .04); }, lock() { tone(660, .08, 'square', .05); tone(990, .08, 'square', .05, 0, .07); },
    boom() { tone(160, .35, 'sawtooth', .12, 40); tone(90, .4, 'square', .08, 30); },
    coin() { tone(1100, .07, 'square', .04); tone(1650, .1, 'square', .04, 0, .05); },
    thump(v) { tone(120, .12, 'sine', clamp(v / 900, .04, .13), 50); },
    boost() { tone(300, .3, 'sawtooth', .07, 900); }, pop() { tone(500, .1, 'triangle', .07, 1100); },
    spring() { tone(260, .25, 'triangle', .09, 780); }, turbo() { tone(500, .3, 'sawtooth', .06, 1300); },
    crash() { tone(110, .2, 'sawtooth', .08, 50); }, buy() { tone(523, .08, 'square', .05); tone(784, .1, 'square', .05, 0, .08); tone(1047, .14, 'square', .05, 0, .16); },
    perfect() { [784, 988, 1319].forEach((f, i) => tone(f, .12, 'triangle', .07, 0, i * .07)); },
  };

  // ---------- efeitos ----------
  const part = (x, y, vx, vy, cor, life, s) => { if (G.fx.length < 320) G.fx.push({ k: 'p', x, y, vx, vy, cor, life, max: life, s: s || 4 }); };
  const burst = (x, y, cor, n, v) => { if (reduce) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * (v || 160); part(x, y, Math.cos(a) * s, Math.sin(a) * s, cor, rnd(.3, .6)); } };
  const text = (x, y, txt, cor) => G.fx.push({ k: 't', x, y, txt, cor, life: .9, max: .9 });
  const shake = (v) => { if (!reduce) G.shake = Math.max(G.shake, v); };

  // ---------- física ----------
  function launch() {
    const st = G.st, a = G.ang * Math.PI / 180, perfect = G.m >= .86;
    const sp = st.vmax * (.38 + .62 * G.m) * (perfect ? 1.07 : 1);
    G.perfect = perfect; G.bonusPerfect = perfect ? 10 : 0;
    G.bx = Math.cos(a) * 66; G.by = 52 + Math.sin(a) * 66; G.vx = Math.cos(a) * sp; G.vy = Math.sin(a) * sp; G.w = rnd(5, 9) * (Math.random() < .5 ? -1 : 1);
    G.phase = 'fly'; G.recoil = 1; sfx.boom(); shake(.8);
    for (let i = 0; i < 18; i++) part(G.bx, G.by, Math.cos(a) * rnd(60, 260) + rnd(-60, 60), Math.sin(a) * rnd(60, 260) + rnd(-60, 60), pickOf(['#fff', '#cfd3ee', '#FAFA1B']), rnd(.4, .8), rnd(4, 9));
    if (perfect) { text(G.bx + 30, G.by + 40, 'LANÇAMENTO PERFEITO!', '#7CFFB0'); sfx.perfect(); }
    save.throws++; persist();
  }
  function boost() {
    if (G.phase !== 'fly' || G.charges <= 0) return;
    G.charges--; const sp = Math.hypot(G.vx, G.vy), dx = sp > 60 ? G.vx / sp : .93, dy = sp > 60 ? G.vy / sp : .36, p = G.st.boost;
    G.vx += dx * p; G.vy += dy * p + p * .16; G.boostT = .45; sfx.boost(); shake(.25);
    for (let i = 0; i < 14; i++) part(G.bx - dx * 20, G.by - dy * 20, -dx * rnd(120, 300) + rnd(-50, 50), -dy * rnd(120, 300) + rnd(-50, 50), pickOf(['#FFB000', '#FAFA1B', '#fff', '#ff6b3d']), rnd(.25, .5), rnd(4, 8));
  }
  function stepFly(dt) {
    const st = G.st;
    G.flightT += dt; G.vy -= GRAV * dt; const air = Math.max(0, 1 - st.drag * dt); G.vx *= air; G.vy *= 1 - st.drag * .5 * dt;
    G.bx += G.vx * dt; G.by += G.vy * dt; G.a += G.w * dt; G.boostT = Math.max(0, G.boostT - dt); G.sq = Math.max(0, G.sq - dt * 3);
    G.maxAlt = Math.max(G.maxAlt, G.by);
    if (G.by <= R) {
      G.by = R;
      if (G.vy < -50) { const v = -G.vy; G.vy = v * st.e; G.vx *= .9; G.w = -G.vx / R * rnd(.6, 1.1); G.bounces++; G.sq = clamp(v / 900, .1, .45); sfx.thump(v); burst(G.bx, 4, '#c9c3b0', Math.min(10, 3 + v / 120), 90); if (v > 380) shake(clamp(v / 1200, .1, .5)); }
      else { G.vy = 0; const f = 80 * dt; G.vx = Math.abs(G.vx) <= f ? 0 : G.vx - Math.sign(G.vx) * f; G.w = -G.vx / R; if (Math.abs(G.vx) > 120 && Math.random() < .5) part(G.bx - 10, 3, rnd(-40, 10), rnd(20, 60), '#c9c3b0', .35, 3); }
    }
    if (G.vx < 0 && G.bx < 0) { G.bx = 0; G.vx = Math.abs(G.vx) * .3; }
    // colisões com objetos
    const mg = st.magnet;
    for (const o of G.objs) {
      if (o.gone) continue;
      if (o.t === 'coin') { const dx = G.bx - o.x, dy = G.by - o.y, d = Math.hypot(dx, dy); if (d < mg * 2.1 && d > 1) { const pull = clamp(1 - d / (mg * 2.1), 0, 1) * 520 * dt; o.x += dx / d * pull; o.y += dy / d * pull; }
        if (d < R + 8 + mg * .35) { o.gone = 1; G.coins += o.v; sfx.coin(); burst(o.x, o.y, '#FAFA1B', 4, 90); } }
      else if (o.t === 'tramp') { if (Math.abs(G.bx - o.x) < 46 && G.by < R + 18 && G.vy <= 0 && o.cd !== G.flightT) { G.vy = Math.max(-G.vy * 1.12, 560) * (1 + .05 * save.up.quica); G.vx *= 1.04; o.sq = 1; o.cd = G.flightT + .3; sfx.spring(); burst(o.x, 14, '#fff', 8, 120); text(o.x, 70, 'BOING!', '#7CFFB0'); } }
      else if (o.t === 'turbo') { if (Math.abs(G.bx - o.x) < 48 && G.by < R + 30 && !(o.cd > G.flightT)) { o.cd = G.flightT + .5; G.vx += 380; G.vy = Math.max(G.vy, 140); sfx.turbo(); burst(o.x, 12, '#43E0FF', 14, 200); text(o.x, 60, 'TURBO!', '#43E0FF'); } }
      else if (o.t === 'balloon') { const dx = G.bx - o.x, dy = G.by - (o.y + Math.sin(G.t * 2 + o.ph) * 5); if (dx * dx + dy * dy < 30 * 30) { o.gone = 1; G.pops++; G.vy = Math.max(G.vy, 0) + 230; G.coins += 3; sfx.pop(); burst(o.x, o.y, o.col, 12, 150); text(o.x, o.y + 20, '+3', '#FAFA1B'); } }
      else if (o.t === 'box') { const top = 40 * o.h; if (Math.abs(G.bx - o.x) < 20 + R * .8 && G.by - R * .6 < top) { if (G.vy < -200 && G.by > top) { G.vy = -G.vy * .55; G.by = top + R * .6; sfx.thump(300); } else { o.gone = 1; G.vx *= st.slow; G.vy = Math.abs(G.vy) * .35 + 130; G.w *= -1; sfx.crash(); shake(.45); text(o.x, top + 20, '-' + Math.round((1 - st.slow) * 100) + '%', '#ff8a8c'); for (let i = 0; i < 14; i++) part(o.x + rnd(-14, 14), rnd(8, top), rnd(-160, 160), rnd(40, 240), pickOf(['#B2753C', '#8c5a2b', '#d19a5b']), rnd(.5, .9), rnd(4, 8)); } } }
      else if (o.t === 'cone') { if (Math.abs(G.bx - o.x) < 14 + R * .7 && G.by < 28 + R) { o.gone = 1; G.vx *= Math.min(.97, st.slow + .08); G.vy = Math.abs(G.vy) * .3 + 160; sfx.crash(); burst(o.x, 14, '#FF6A00', 8, 140); } }
    }
    // trilha
    G.trail.push({ x: G.bx, y: G.by, a: 1 }); if (G.trail.length > 28) G.trail.shift();
  }
  function finish() {
    G.phase = 'rest'; const dist = Math.floor(Math.max(0, G.bx) / M), bonusDist = Math.floor(dist / 4), earn = G.coins + bonusDist + G.bonusPerfect, novo = dist > save.best;
    save.money += earn; if (novo) save.best = dist; persist(); G.res = { dist, earn, novo, bonusDist };
    text(G.bx, G.by + 50, 'Parou!', '#fff'); setTimeout(showResult, 900);
  }
  function showResult() {
    if (state !== 'play' || G.phase !== 'rest') return;
    state = 'res'; const r = G.res;
    $('resDist').textContent = r.dist + ' m';
    $('resTitle').textContent = r.novo && r.dist > 0 ? '🏆 Novo recorde!' : 'Recorde: ' + save.best + ' m';
    $('resStats').innerHTML = `<span>🧱 <b>${G.coins}</b> tijolinhos</span><span>🎈 <b>${G.pops}</b> balões</span><span>🦘 <b>${G.bounces}</b> quicadas</span><span>⛰ <b>${Math.round(G.maxAlt / M)}</b> m de altura</span>`;
    $('resRec').textContent = '';
    $('resEarn').innerHTML = `<span>Ganhou <b>${r.earn}</b> 🧱</span><span>(${G.coins} coletados + ${r.bonusDist} pela distância${G.bonusPerfect ? ' + ' + G.bonusPerfect + ' perfeito' : ''})</span>`;
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(`Lancei o Kankão a ${r.dist} metros no Arremesso do Kankão, da Toca do Kankão! Consegue passar? ${location.origin}/jogo`);
    $('ovRes').hidden = false; $('tools').hidden = true; setTimeout(() => $('again').focus(), 50);
  }

  // ---------- atualização ----------
  function update(dt) {
    G.t += dt;
    const c = G.cam, ph = G.phase;
    if (ph === 'aim1') { G.ang = 20 + 55 * tri(G.t * .62); }
    else if (ph === 'aim2') { G.m = tri(G.t * .85 + .3); }
    else if (ph === 'fly') {
      const n = 2; for (let i = 0; i < n; i++) stepFly(dt / n);
      const sp = Math.hypot(G.vx, G.vy);
      if (G.by <= R + .5 && Math.abs(G.vx) < 22 && Math.abs(G.vy) < 30) { G.restT += dt; if (G.restT > .7) finish(); } else G.restT = 0;
      if (G.flightT > 80 && sp < 400) finish();
    }
    G.recoil = Math.max(0, G.recoil - dt * 4); G.shake = Math.max(0, G.shake - dt * 2.6);
    // objetos e efeitos
    for (const o of G.objs) { if (o.t === 'tramp') o.sq = Math.max(0, (o.sq || 0) - dt * 4); }
    for (const f of G.fx) { f.life -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 520 * dt; } else f.y += 34 * dt; }
    G.fx = G.fx.filter(f => f.life > 0);
    for (const t of G.trail) t.a -= dt * 2.2; G.trail = G.trail.filter(t => t.a > 0);
    if (G.objs.length > 260 || (G.objs[0] && G.objs[0].x < c.x - 800)) G.objs = G.objs.filter(o => !o.gone && o.x > c.x - 700);
    // câmera
    const tz = clamp(1 - G.by / 2600, .55, 1); c.z += (tz - c.z) * Math.min(1, dt * 3);
    const vw = VW / c.z, tx = ph === 'fly' || ph === 'rest' ? G.bx - vw * .28 : -vw * .22;
    c.x += (tx - c.x) * Math.min(1, dt * (ph === 'fly' ? 7 : 4)); if (ph === 'fly' && c.x < -vw * .22) c.x = -vw * .22;
    const ty = ph === 'fly' || ph === 'rest' ? Math.max(0, G.by - VH * .38 / c.z) : 0; c.y += (ty - c.y) * Math.min(1, dt * 4);
    gen();
  }

  // ---------- cenário ----------
  const THEMES = [
    { sky: ['#2D2DFF', '#7C8BFF', '#C8D0FF'], bld: '#5a63c9', cloud: .55, night: 0 },
    { sky: ['#4b1f8f', '#ff7a59', '#ffd08a'], bld: '#7a4aa8', cloud: .4, night: .2 },
    { sky: ['#06062b', '#15155c', '#2f2f96'], bld: '#262672', cloud: .12, night: 1 },
    { sky: ['#1c6ad8', '#8fd0ff', '#fff1b8'], bld: '#4f7fd0', cloud: .6, night: 0 },
  ];
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return [0, 1, 2].map(i => Math.round(A[i] + (B[i] - A[i]) * t)); };
  const rgb = (c) => `rgb(${c.join(',')})`;
  const stars = Array.from({ length: 70 }, () => [Math.random(), Math.random(), rnd(.7, 2), rnd(0, 6.28)]);
  const skyline = Array.from({ length: 16 }, (_, i) => ({ x: i * 90 + rnd(0, 30), w: rnd(50, 86), h: rnd(70, 210), crane: Math.random() < .25 }));
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function draw() {
    const g = ctx; g.setTransform(kk, 0, 0, kk, 0, 0);
    const c = G.cam, z = c.z, sx = (x) => (x - c.x) * z, sy = (y) => VH - GP - (y - c.y) * z;
    const dm = Math.max(0, G.bx) / M, f = dm / 450, idx = Math.floor(f), tt = clamp((f - idx - .75) / .25, 0, 1);
    const A = THEMES[idx % 4], B = THEMES[(idx + 1) % 4], alt = clamp((c.y + 200 - 500) / 1700, 0, 1);
    const sky = g.createLinearGradient(0, 0, 0, VH);
    const SP = hex('#05051a'); [0, .62, 1].forEach((s, i) => { const c0 = mixc(A.sky[i], B.sky[i], tt), k = alt * (i === 2 ? .8 : 1); sky.addColorStop(s, rgb(c0.map((v, j) => Math.round(v + (SP[j] - v) * k)))); });
    g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    const night = Math.max(A.night * (1 - tt) + B.night * tt, alt);
    if (night > .15) { g.fillStyle = '#fff'; for (const [x, y, r, p] of stars) { g.globalAlpha = night * (.5 + .5 * Math.sin(G.t * 2 + p)); g.fillRect(x * VW, y * (VH - GP - 40), r, r); } g.globalAlpha = 1; }
    if (alt < .9) { g.fillStyle = `rgba(255,255,255,${(A.cloud * (1 - tt) + B.cloud * tt) * (1 - alt)})`; for (let i = 0; i < 7; i++) { const x = (((i * 210 - c.x * .1) % (VW + 220)) + VW + 220) % (VW + 220) - 110, y = 70 + (i * 53) % 190 + c.y * .06; for (const [dx, r] of [[-22, 18], [0, 24], [24, 16]]) { g.beginPath(); g.arc(x + dx, y, r, 0, 7); g.fill(); } } }
    // skyline em paralaxe
    const base = VH - GP + c.y * z * .3, bcol = rgb(mixc(A.bld, B.bld, tt));
    g.fillStyle = bcol; const span = 16 * 90 + 40;
    for (let rep = Math.floor((c.x * .3) / span) - 1; rep <= Math.floor((c.x * .3 + VW) / span) + 1; rep++) for (const b of skyline) { const x = b.x + rep * span - c.x * .3; if (x < -120 || x > VW + 40) continue; g.fillRect(x, base - b.h, b.w, b.h + 2); if (b.crane) { g.fillRect(x + b.w * .5 - 2, base - b.h - 60, 4, 60); g.fillRect(x - 10, base - b.h - 60, b.w + 40, 4); } }
    // chão
    const gy = sy(0);
    if (gy < VH) {
      g.fillStyle = '#3a3d66'; g.fillRect(0, gy, VW, VH - gy + 2);
      g.save(); g.beginPath(); g.rect(0, gy, VW, 14 * z); g.clip(); g.fillStyle = '#FAFA1B'; g.fillRect(0, gy, VW, 14 * z); g.fillStyle = '#0E0F2B';
      const o = -((c.x * z) % (28 * z)); for (let x = o - 28 * z; x < VW + 28 * z; x += 28 * z) { g.beginPath(); g.moveTo(x, gy + 14 * z); g.lineTo(x + 14 * z, gy + 14 * z); g.lineTo(x + 28 * z, gy); g.lineTo(x + 14 * z, gy); g.fill(); }
      g.restore();
    }
    // tremida
    g.save(); const sh = G.shake * 6; if (sh) g.translate(rnd(-sh, sh), rnd(-sh, sh));
    // recorde
    if (save.best > 0) { const x = sx(save.best * M); if (x > -20 && x < VW + 20) { g.strokeStyle = 'rgba(124,255,176,.8)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(x, gy); g.lineTo(x, gy - 150 * z); g.stroke(); g.setLineDash([]); g.fillStyle = '#7CFFB0'; g.font = '800 12px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('SEU RECORDE', x, gy - 156 * z); } }
    // objetos
    for (const o of G.objs) {
      if (o.gone) continue; const x = sx(o.x); if (x < -90 || x > VW + 90) continue;
      if (o.t === 'coin') { const y = sy(o.y), w = 11 * z * (.75 + .25 * Math.cos(G.t * 5 + o.a)); const gr = g.createLinearGradient(x - w, y - 6 * z, x + w, y + 6 * z); gr.addColorStop(0, '#FFF3A0'); gr.addColorStop(.5, '#FFC400'); gr.addColorStop(1, '#C98A00'); g.fillStyle = gr; rr(g, x - w, y - 6 * z, w * 2, 12 * z, 3 * z); g.fill(); }
      else if (o.t === 'tramp') { const sq = o.sq || 0, h = (14 - sq * 7) * z, w = 90 * z; g.fillStyle = '#0E0F2B'; g.fillRect(x - w * .42, gy - 8 * z, 5 * z, 8 * z); g.fillRect(x + w * .42 - 5 * z, gy - 8 * z, 5 * z, 8 * z); g.fillStyle = '#C70104'; rr(g, x - w / 2, gy - h - 4 * z, w, 8 * z, 4 * z); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(x - w * .2, gy - h - 4 * z, w * .4, 8 * z); }
      else if (o.t === 'turbo') { const w = 96 * z; g.fillStyle = '#12123a'; g.fillRect(x - w / 2, gy - 4 * z, w, 4 * z); g.fillStyle = '#43E0FF'; for (let i = 0; i < 3; i++) { const a = .4 + .6 * ((Math.sin(G.t * 9 - i * 1.2) + 1) / 2); g.globalAlpha = a; g.beginPath(); g.moveTo(x - 30 * z + i * 24 * z, gy - 3 * z); g.lineTo(x - 14 * z + i * 24 * z, gy - 14 * z); g.lineTo(x - 30 * z + i * 24 * z, gy - 25 * z); g.lineTo(x - 22 * z + i * 24 * z, gy - 14 * z); g.fill(); } g.globalAlpha = 1; }
      else if (o.t === 'balloon') { const y = sy(o.y + Math.sin(G.t * 2 + o.ph) * 5); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 26 * z); g.quadraticCurveTo(x + 6 * z, y + 40 * z, x, y + 54 * z); g.stroke(); g.fillStyle = o.col; g.beginPath(); g.ellipse(x, y, 17 * z, 22 * z, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x - 6 * z, y - 8 * z, 4 * z, 7 * z, -.4, 0, 7); g.fill(); g.fillStyle = o.col; g.beginPath(); g.moveTo(x - 4 * z, y + 28 * z); g.lineTo(x + 4 * z, y + 28 * z); g.lineTo(x, y + 21 * z); g.fill(); }
      else if (o.t === 'box') { for (let i = 0; i < o.h; i++) { const y = gy - (i + 1) * 40 * z; g.fillStyle = '#B2753C'; g.fillRect(x - 20 * z, y, 40 * z, 40 * z); g.strokeStyle = '#7b4e22'; g.lineWidth = 3 * z; g.strokeRect(x - 19 * z, y + 1, 38 * z, 38 * z); g.beginPath(); g.moveTo(x - 19 * z, y + 1); g.lineTo(x + 19 * z, y + 39 * z); g.moveTo(x + 19 * z, y + 1); g.lineTo(x - 19 * z, y + 39 * z); g.stroke(); } }
      else if (o.t === 'cone') { g.fillStyle = '#FF6A00'; g.beginPath(); g.moveTo(x - 9 * z, gy); g.lineTo(x + 9 * z, gy); g.lineTo(x + 3 * z, gy - 28 * z); g.lineTo(x - 3 * z, gy - 28 * z); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 6 * z, gy - 14 * z, 12 * z, 5 * z); g.fillStyle = '#0E0F2B'; g.fillRect(x - 12 * z, gy - 3 * z, 24 * z, 3 * z); }
      else if (o.t === 'sign') { g.fillStyle = '#0E0F2B'; g.fillRect(x - 2 * z, gy - 70 * z, 4 * z, 70 * z); g.fillStyle = '#FAFA1B'; rr(g, x - 38 * z, gy - 100 * z, 76 * z, 34 * z, 6 * z); g.fill(); g.fillStyle = '#0E0F2B'; g.font = `900 ${17 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText(o.label, x, gy - 77 * z); }
    }
    // canhão
    const px = sx(0), py = sy(52), aim = G.phase === 'aim1' || G.phase === 'aim2', ang = (aim ? G.ang : G.ang) * Math.PI / 180, rec = G.recoil * 10;
    g.fillStyle = '#0E0F2B'; g.beginPath(); g.arc(px - 22 * z, gy - 14 * z, 14 * z, 0, 7); g.arc(px + 22 * z, gy - 14 * z, 14 * z, 0, 7); g.fill();
    g.fillStyle = '#C8C5B8'; g.beginPath(); g.arc(px - 22 * z, gy - 14 * z, 7 * z, 0, 7); g.arc(px + 22 * z, gy - 14 * z, 7 * z, 0, 7); g.fill();
    g.fillStyle = '#1717AD'; rr(g, px - 40 * z, gy - 46 * z, 80 * z, 30 * z, 7 * z); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(px - 40 * z, gy - 34 * z, 80 * z, 6 * z);
    g.save(); g.translate(px, py); g.rotate(-ang); g.translate(-rec * z, 0);
    g.fillStyle = '#2D2DFF'; rr(g, -14 * z, -17 * z, 82 * z, 34 * z, 8 * z); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(40 * z, -18 * z, 8 * z, 36 * z); g.fillRect(60 * z, -18 * z, 8 * z, 36 * z);
    g.fillStyle = '#0B0B45'; g.beginPath(); g.ellipse(68 * z, 0, 5 * z, 17 * z, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#1717AD'; g.beginPath(); g.arc(px, py, 14 * z, 0, 7); g.fill(); g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(px, py, 6 * z, 0, 7); g.fill();
    // trilha
    if (G.trail.length > 2) { g.lineCap = 'round'; for (let i = 1; i < G.trail.length; i++) { const a = G.trail[i - 1], b = G.trail[i]; g.strokeStyle = `rgba(255,255,255,${Math.max(0, b.a) * .55})`; g.lineWidth = (3 + i * .35) * z; g.beginPath(); g.moveTo(sx(a.x), sy(a.y)); g.lineTo(sx(b.x), sy(b.y)); g.stroke(); } }
    // Kankão
    if (G.phase === 'aim1' || G.phase === 'aim2') drawBuddy(g, px + Math.cos(ang) * 44 * z, py - Math.sin(ang) * 44 * z, -ang + 1.5708, 1, z * .85);
    else {
      const sp = Math.hypot(G.vx, G.vy), st = clamp(sp / 1700, 0, .3), sqx = 1 + st - G.sq * .5, sqy = 1 - st * .6 + G.sq * .6;
      if (G.boostT > 0) { g.fillStyle = '#FFB000'; g.globalAlpha = .8; g.beginPath(); g.ellipse(sx(G.bx - G.vx / Math.max(sp, 1) * 26), sy(G.by - G.vy / Math.max(sp, 1) * 26), 12 * z, 7 * z, -Math.atan2(G.vy, G.vx), 0, 7); g.fill(); g.globalAlpha = 1; }
      drawBuddy(g, sx(G.bx), sy(G.by), -G.a, 1, z, sqx, sqy, G.phase === 'rest');
    }
    // partículas
    for (const p of G.fx) {
      const a = Math.max(0, p.life / p.max);
      if (p.k === 'p') { g.globalAlpha = a; g.fillStyle = p.cor; g.fillRect(sx(p.x) - p.s * z / 2, sy(p.y) - p.s * z / 2, p.s * z, p.s * z); g.globalAlpha = 1; }
      else { g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = p.cor; g.font = '900 17px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,11,69,.85)'; g.strokeText(p.txt, sx(p.x), sy(p.y)); g.fillText(p.txt, sx(p.x), sy(p.y)); g.globalAlpha = 1; }
    }
    g.restore();
    hud(g);
  }
  function drawBuddy(g, x, y, rot, _a, z, sqx = 1, sqy = 1, dizzy = false) {
    const im = spr.complete && spr.naturalWidth ? spr : null, h = 78 * z, w = im ? h * im.naturalWidth / im.naturalHeight : 50 * z;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sqx, sqy);
    g.fillStyle = 'rgba(0,0,0,.0)';
    if (im) g.drawImage(im, -w / 2, -h * .56, w, h); else { g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(0, 0, 20 * z, 0, 7); g.fill(); }
    g.restore();
    if (dizzy) { g.font = '16px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = G.t * 4 + i * 2.1; g.fillText('⭐', x + Math.cos(a) * 26 * z, y - 38 * z + Math.sin(a) * 6 * z); } }
  }
  function hud(g) {
    const dm = Math.floor(Math.max(0, G.bx) / M), ph = G.phase;
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.lineWidth = 5; g.strokeStyle = 'rgba(11,11,69,.85)';
    if (ph === 'fly' || ph === 'rest') { const oy = VW < 420 ? 62 : 0, alt = 'altura ' + Math.round(Math.max(0, G.by - R) / M) + ' m'; g.font = '900 34px Montserrat,sans-serif'; g.strokeText(dm + ' m', VW / 2, 46 + oy); g.fillStyle = '#FAFA1B'; g.fillText(dm + ' m', VW / 2, 46 + oy); g.font = '700 12px Montserrat,sans-serif'; g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeText(alt, VW / 2, 64 + oy); g.fillText(alt, VW / 2, 64 + oy); }
    // dinheiro
    g.textAlign = 'left'; g.fillStyle = 'rgba(11,11,69,.6)'; rr(g, 8, 8, 112, 30, 15); g.fill(); g.fillStyle = '#FFC400'; rr(g, 18, 17, 16, 12, 3); g.fill(); g.fillStyle = '#fff'; g.font = '800 15px Montserrat,sans-serif'; g.fillText(String(save.money + (ph === 'fly' ? G.coins : 0)), 42, 29);
    if (ph === 'fly' || ph === 'rest') { g.fillStyle = 'rgba(11,11,69,.6)'; rr(g, 8, 44, 112, 26, 13); g.fill(); g.fillStyle = '#FAFA1B'; g.font = '800 12px Montserrat,sans-serif'; g.fillText('+' + G.coins + ' nesta jogada', 18, 62); }
    // foguetes
    if (ph === 'fly') { const n = G.st.charges; for (let i = 0; i < n; i++) { const x = VW - 24 - i * 30, y = VH - 24; g.globalAlpha = i < G.charges ? 1 : .25; g.font = '22px sans-serif'; g.textAlign = 'center'; g.fillText('🚀', x, y); } g.globalAlpha = 1; if (G.charges > 0 && G.flightT < 5) { g.font = '800 14px Montserrat,sans-serif'; g.fillStyle = '#fff'; g.strokeText('Toque para usar o foguete!', VW / 2, VH - 24); g.fillText('Toque para usar o foguete!', VW / 2, VH - 24); } }
    // medidores
    if (ph === 'aim1' || ph === 'aim2') {
      g.textAlign = 'center'; g.font = '800 15px Montserrat,sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(11,11,69,.9)'; g.lineWidth = 5;
      const msg = ph === 'aim1' ? 'Toque para travar o ângulo' : 'Toque para lançar!'; g.strokeText(msg, VW / 2, 120); g.fillText(msg, VW / 2, 120);
      if (ph === 'aim1') { g.font = '900 24px Montserrat,sans-serif'; g.fillStyle = '#FAFA1B'; g.strokeText(Math.round(G.ang) + '°', VW / 2, 90); g.fillText(Math.round(G.ang) + '°', VW / 2, 90); }
      if (ph === 'aim2') {
        const bw = Math.min(300, VW - 60), bx = VW / 2 - bw / 2, by = 142;
        g.fillStyle = 'rgba(11,11,69,.75)'; rr(g, bx - 4, by - 4, bw + 8, 26, 13); g.fill();
        const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#ff4d52'); gr.addColorStop(.55, '#FAFA1B'); gr.addColorStop(1, '#7CFFB0'); g.fillStyle = gr; rr(g, bx, by, bw, 18, 9); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(bx + bw * .86, by, bw * .14, 18); g.fillStyle = '#fff'; g.font = '800 10px Montserrat,sans-serif'; g.fillText('PERFEITO', bx + bw * .93, by + 13);
        const mx = bx + bw * G.m; g.fillStyle = '#fff'; g.strokeStyle = '#0B0B45'; g.lineWidth = 3; g.beginPath(); g.moveTo(mx, by - 6); g.lineTo(mx + 7, by - 14); g.lineTo(mx - 7, by - 14); g.closePath(); g.stroke(); g.fill(); g.fillRect(mx - 2, by - 2, 4, 22);
      }
    }
  }

  // ---------- loop ----------
  function frame(ts) {
    const dt = Math.min(.05, (ts - lastT) / 1000 || 0); lastT = ts;
    if (state === 'play' || state === 'menu' || state === 'res') update(state === 'menu' ? dt * .5 : dt);
    draw(); requestAnimationFrame(frame);
  }
  function fit() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); kk = cv.height / VH; VW = cv.width / kk; }
  new ResizeObserver(fit).observe(cv); fit();

  // ---------- entrada ----------
  function tap() {
    if (state !== 'play') return;
    if (G.phase === 'aim1') { G.phase = 'aim2'; G.t = 0; sfx.lock(); }
    else if (G.phase === 'aim2') { launch(); }
    else if (G.phase === 'fly') boost();
  }
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
  addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && state === 'play') { e.preventDefault(); tap(); } });
  function begin() { G = newRun(); state = 'play'; $('ovStart').hidden = $('ovShop').hidden = $('ovRes').hidden = true; $('tools').hidden = false; sfx.tick(); }
  function renderShop() {
    $('shopMoney').textContent = '🧱 ' + save.money + ' tijolinhos';
    $('shopList').innerHTML = '';
    for (const u of UPG) {
      const l = save.up[u.id], max = l >= MAXL, c = cost(l), row = document.createElement('div'); row.className = 'up';
      row.innerHTML = `<div class="ic" aria-hidden="true">${u.ic}</div><div><b>${u.nome}</b><small>${u.desc}</small><div class="pips" aria-label="Nível ${l} de ${MAXL}">${Array.from({ length: MAXL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>`;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = max ? 'Máximo' : '🧱 ' + c; b.disabled = max || save.money < c;
      b.onclick = () => { if (save.money >= c && !max) { save.money -= c; save.up[u.id]++; persist(); sfx.buy(); renderShop(); } };
      row.append(b); $('shopList').append(row);
    }
  }
  function openShop(from) { renderShop(); $('ovStart').hidden = $('ovRes').hidden = true; $('ovShop').hidden = false; state = 'shop'; $('shopClose').focus(); }
  $('play').onclick = begin; $('again').onclick = begin; $('shopOpen').onclick = openShop; $('resShop').onclick = openShop; $('shopClose').onclick = begin;
  function snd() { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); }
  $('snd').onclick = (e) => { e.stopPropagation(); muted = !muted; store.set('kankao-arremesso-mudo', muted ? '1' : '0'); snd(); }; snd();
  $('recStart').textContent = save.best ? 'Recorde: ' + save.best + ' m' : '';
  setTimeout(() => $('play').focus(), 50);
  window.__arr = { get G() { return G; }, get state() { return state; }, get save() { return save; }, launch, tap };
  requestAnimationFrame(frame);
})();
