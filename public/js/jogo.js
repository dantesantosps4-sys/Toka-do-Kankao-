// Arremesso do Kankão — lançamento estilo "toss" da Toca do Kankão. Canvas 2D puro, sem dependências nem rede.
(() => {
  'use strict';
  const VH = 500, GP = 56, GRAV = 480, R = 22, M = 16; // altura lógica, folga do chão, gravidade, raio do Kankão, unidades por metro
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const rnd = (a, b) => a + Math.random() * (b - a), pickOf = (a) => a[(Math.random() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const tri = (u) => { const x = ((u % 2) + 2) % 2; return x < 1 ? x : 2 - x; };
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- progresso salvo ----------
  const KEYS = ['forca', 'quica', 'foguete', 'aero', 'capacete', 'ima'];
  let save = { money: 0, best: 0, bestAlt: 0, throws: 0, up: {} };
  try { const s = JSON.parse(store.get('kankao-arremesso') || '{}'); if (s && typeof s === 'object') save = { ...save, ...s }; } catch {}
  save.up = Object.fromEntries(KEYS.map(k => [k, clamp(+(save.up && save.up[k]) || 0, 0, 12)]));
  for (const k of ['money', 'best', 'bestAlt', 'throws']) save[k] = Math.max(0, +save[k] || 0);
  const persist = () => store.set('kankao-arremesso', JSON.stringify(save));
  let muted = store.get('kankao-arremesso-mudo') === '1';
  const UPG = [
    { id: 'forca', ic: '💥', nome: 'Força', full: 'Canhão de cimento: lança com mais força' },
    { id: 'quica', ic: '🦘', nome: 'Mola', full: 'Mola nos pés: quica mais alto no chão' },
    { id: 'foguete', ic: '🚀', nome: 'Foguete', full: 'Foguete na mochila: mais impulsos, mais fortes' },
    { id: 'aero', ic: '🪶', nome: 'Penas', full: 'Penas aerodinâmicas: menos resistência do ar' },
    { id: 'capacete', ic: '⛑️', nome: 'Capacete', full: 'Capacete reforçado: obstáculos freiam menos' },
    { id: 'ima', ic: '🧲', nome: 'Ímã', full: 'Ímã de tijolinhos: pega tijolinhos de mais longe' },
  ];
  const MAXL = 12, cost = (l) => Math.round(14 * Math.pow(1.5, l));
  const stats = () => { const u = save.up; return { vmax: 1250 * (1 + .12 * u.forca), e: Math.min(.85, .5 + .03 * u.quica), drag: .045 * (1 - .05 * u.aero), charges: 1 + Math.floor(u.foguete / 2), boost: 330 + 40 * u.foguete, slow: Math.min(.94, .70 + .02 * u.capacete), magnet: 26 + 11 * u.ima }; };

  const spr = new Image(); spr.src = '/img/mascote/comemorando.webp';

  // ---------- estado ----------
  let VW = 800, CH = 400, kk = 1, G = null, lastT = 0, gp = 150;
  function newRun() {
    const st = stats();
    return { phase: 'aim1', t: 0, ang: 72, m: 0, perfect: false, bx: 0, by: 0, vx: 0, vy: 0, a: 0, w: 0, sq: 0, charges: st.charges, st,
      objs: [], genX: 520, fx: [], trail: [], coins: 0, pops: 0, bounces: 0, maxAlt: 0, restT: 0, boostT: 0, shake: 0, recoil: 0, signs: 0,
      cam: { x: -100, y: 0, z: 1 }, flightT: 0, bonusPerfect: 0, hiPop: false, speed: 0 };
  }
  G = newRun();

  // ---------- geração do mundo ----------
  const addCoins = (pts) => { for (const [x, y] of pts) G.objs.push({ t: 'coin', x, y, v: 1, a: rnd(0, 6) }); };
  const arc = (x0, n, gap, base, h) => Array.from({ length: n }, (_, i) => [x0 + i * gap, base + Math.sin(i / (n - 1) * Math.PI) * h]);
  const BCOL = ['#E53946', '#FAFA1B', '#2D8CFF', '#12A05C', '#FF8A00', '#B14BFF'];
  function gen() {
    const horizon = G.cam.x + VW / G.cam.z + 900;
    while (G.genX < horizon) {
      const x = G.genX, dm = x / M, hard = clamp(dm / 900, 0, 1);
      while ((G.signs + 1) * 100 * M <= x + 400) { G.signs++; G.objs.push({ t: 'sign', x: G.signs * 100 * M, label: G.signs * 100 + ' m' }); if (G.signs % 2 === 0) G.objs.push({ t: 'ad', x: G.signs * 100 * M + 300, txt: ['TOCA DO KANKÃO', 'Monsenhor Tabosa – CE', 'TOCA DO KANKÃO'][(G.signs / 2) % 3 | 0] }); }
      const early = dm < 25, r = Math.random();
      let len = 300;
      if (r < .17) { addCoins(arc(x, 8, 34, 80, rnd(100, 380))); len = 330; }
      else if (r < .27) { addCoins(Array.from({ length: 6 }, (_, i) => [x + i * 32, 26])); len = 240; }
      else if (r < .4) { G.objs.push({ t: 'tramp', x: x + 40, sq: 0 }); addCoins(arc(x + 10, 6, 28, 160, 200)); len = 260; }
      else if (r < .54) { for (let i = 0; i < 3; i++) G.objs.push({ t: 'balloon', x: x + i * rnd(34, 70), y: rnd(160, 760), col: pickOf(BCOL), ph: rnd(0, 6) }); len = 260; }
      else if (r < .64 && !early) { const h = 1 + ((Math.random() * (2 + hard * 1.6)) | 0); const mx = Math.random() < .35; G.objs.push({ t: 'box', x: x + 30, h: mx ? 2 : Math.min(3, h), mixer: mx }); addCoins(arc(x - 10, 5, 24, 70 + h * 40, 40)); len = 220; }
      else if (r < .72) { G.objs.push({ t: 'turbo', x: x + 40 }); addCoins(Array.from({ length: 5 }, (_, i) => [x + 100 + i * 36, 34])); len = 300; }
      else if (r < .8 && !early) { for (let i = 0; i < 3; i++) G.objs.push({ t: 'cone', x: x + i * 44 }); len = 200; }
      else if (r < .92 && dm > 12) { for (let i = 0; i < 7; i++) { G.objs.push({ t: 'balloon', x: x + rnd(-26, 26) + i * 6, y: 300 + i * 250, col: pickOf(BCOL), ph: rnd(0, 6) }); if (i < 6) addCoins([[x + 30 + i * 6, 300 + i * 250 + 120]]); } len = 300; }
      else { addCoins(arc(x, 5, 30, 110, 60)); len = 220; }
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
    boom() { tone(160, .4, 'sawtooth', .12, 40); tone(90, .45, 'square', .08, 30); },
    coin() { tone(1100, .07, 'square', .04); tone(1650, .1, 'square', .04, 0, .05); },
    thump(v) { tone(120, .12, 'sine', clamp(v / 900, .04, .13), 50); },
    boost() { tone(300, .3, 'sawtooth', .07, 900); }, pop() { tone(500, .1, 'triangle', .07, 1100); },
    spring() { tone(260, .25, 'triangle', .09, 780); }, turbo() { tone(500, .3, 'sawtooth', .06, 1300); },
    crash() { tone(110, .2, 'sawtooth', .08, 50); }, buy() { tone(523, .08, 'square', .05); tone(784, .1, 'square', .05, 0, .08); tone(1047, .14, 'square', .05, 0, .16); },
    perfect() { [784, 988, 1319].forEach((f, i) => tone(f, .12, 'triangle', .07, 0, i * .07)); },
    rec() { [659, 784, 988, 1319].forEach((f, i) => tone(f, .14, 'triangle', .07, 0, i * .08)); },
  };

  // ---------- efeitos ----------
  const part = (x, y, vx, vy, cor, life, s) => { if (G.fx.length < 360) G.fx.push({ k: 'p', x, y, vx, vy, cor, life, max: life, s: s || 4 }); };
  const burst = (x, y, cor, n, v) => { if (reduce) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * (v || 160); part(x, y, Math.cos(a) * s, Math.sin(a) * s, cor, rnd(.3, .6)); } };
  const puff = (x, y, r, cor, life) => { if (G.fx.length < 360) G.fx.push({ k: 'c', x, y, r, cor: cor || '#e9ecff', life: life || .7, max: life || .7, vx: rnd(-30, 30), vy: rnd(10, 60) }); };
  const ring = (x, y, r) => G.fx.push({ k: 'r', x, y, r, life: .35, max: .35 });
  const text = (x, y, txt, cor) => G.fx.push({ k: 't', x, y, txt, cor, life: 1, max: 1 });
  const shake = (v) => { if (!reduce) G.shake = Math.max(G.shake, v); };

  // ---------- física ----------
  function launch() {
    const st = G.st, a = G.ang * Math.PI / 180, perfect = G.m >= .86;
    const sp = st.vmax * (.38 + .62 * G.m) * (perfect ? 1.07 : 1);
    G.perfect = perfect; G.bonusPerfect = perfect ? 10 : 0;
    G.bx = Math.cos(a) * 66; G.by = 52 + Math.sin(a) * 66; G.vx = Math.cos(a) * sp; G.vy = Math.sin(a) * sp * 1.12; G.w = rnd(5, 9) * (Math.random() < .5 ? -1 : 1);
    G.phase = 'fly'; G.recoil = 1; sfx.boom(); shake(.9);
    for (let i = 0; i < 20; i++) part(G.bx, G.by, Math.cos(a) * rnd(60, 300) + rnd(-60, 60), Math.sin(a) * rnd(60, 300) + rnd(-60, 60), pickOf(['#fff', '#cfd3ee', '#FAFA1B', '#ff9d3d']), rnd(.4, .8), rnd(4, 9));
    for (let i = 0; i < 7; i++) puff(G.bx - Math.cos(a) * 10 + rnd(-10, 10), G.by + rnd(-10, 10), rnd(14, 26), '#dfe3f5', rnd(.6, 1));
    ring(G.bx, G.by, 40);
    if (perfect) { text(G.bx + 60, G.by + 70, 'LANÇAMENTO PERFEITO!', '#7CFFB0'); sfx.perfect(); }
    save.throws++; persist();
  }
  const hitWin = () => clamp(.24 - Math.hypot(G.vx, G.vy) / 7500, .05, .22);
  const tToHit = () => (G.phase === 'fly' && G.vy < -20 ? (G.by - R) / -G.vy : 99);
  function bounceTap() {
    const t = tToHit(), win = hitWin();
    if (t <= .4 && G.vy < 0 && G.by < 700) {
      if (t <= win) { G.armed = true; sfx.tick(); } else { G.armed = false; G.vx *= .9; text(G.bx, G.by + 50, t > win ? 'Cedo!' : '', '#ff8a8c'); sfx.crash(); }
      return true;
    }
    if (G.flightT - (G.lastHit || -9) <= win && !G.hitDone) { G.hitDone = true; G.vy = Math.max(G.vy, 0) + Math.min(900, G.hitV * .55) + 250; G.vx *= 1.1; perfectFx(); return true; }
    return false;
  }
  function perfectFx() { sfx.perfect(); shake(.4); text(G.bx, G.by + 70, 'QUIQUE PERFEITO!', '#7CFFB0'); ring(G.bx, 8, 36); burst(G.bx, 8, '#7CFFB0', 14, 220); G.perfBounces = (G.perfBounces || 0) + 1; }
  function boost() {
    if (G.phase !== 'fly') return;
    if (bounceTap()) return;
    if (G.charges <= 0) return;
    G.charges--; const sp = Math.hypot(G.vx, G.vy), dx = sp > 60 ? G.vx / sp : .93, dy = sp > 60 ? G.vy / sp : .36, p = G.st.boost;
    G.vx += dx * p; G.vy += dy * p + p * .35; G.boostT = .5; sfx.boost(); shake(.3);
    for (let i = 0; i < 16; i++) part(G.bx - dx * 24, G.by - dy * 24, -dx * rnd(120, 340) + rnd(-50, 50), -dy * rnd(120, 340) + rnd(-50, 50), pickOf(['#FFB000', '#FAFA1B', '#fff', '#ff6b3d']), rnd(.25, .55), rnd(4, 9));
    for (let i = 0; i < 4; i++) puff(G.bx - dx * 30, G.by - dy * 30, rnd(10, 18), '#cfd3ee', .6);
  }
  function stepFly(dt) {
    const st = G.st;
    G.flightT += dt; G.vy -= GRAV * dt; const air = Math.max(0, 1 - st.drag * dt); G.vx *= air; G.vy *= 1 - st.drag * .5 * dt;
    G.bx += G.vx * dt; G.by += G.vy * dt; G.a += G.w * dt; G.boostT = Math.max(0, G.boostT - dt); G.sq = Math.max(0, G.sq - dt * 3);
    G.maxAlt = Math.max(G.maxAlt, G.by);
    if (!G.hiPop && save.bestAlt > 0 && (G.by - R) / M > save.bestAlt) { G.hiPop = true; text(G.bx + 40, G.by + 60, 'NOVO RECORDE DE ALTURA!', '#7CFFB0'); sfx.rec(); burst(G.bx, G.by, '#7CFFB0', 18, 200); }
    if (G.by <= R) {
      G.by = R;
      if (G.vy < -50) { const v = -G.vy; G.vy = v * st.e; G.vx *= .92; G.lastHit = G.flightT; G.hitV = v; G.hitDone = false; if (G.armed) { G.armed = false; G.hitDone = true; G.vy = G.vy * 1.4 + 250; G.vx *= 1.12; perfectFx(); } G.w = -G.vx / R * rnd(.6, 1.1); G.bounces++; G.sq = clamp(v / 1000, .1, .45); sfx.thump(v); burst(G.bx, 4, '#d5cfbc', Math.min(12, 3 + v / 140), 100); if (v > 300) { ring(G.bx, 6, 30); puff(G.bx, 10, clamp(v / 40, 8, 26), '#d5cfbc', .6); } if (v > 420) shake(clamp(v / 1400, .1, .6)); }
      else { G.vy = 0; const f = 80 * dt; G.vx = Math.abs(G.vx) <= f ? 0 : G.vx - Math.sign(G.vx) * f; G.w = -G.vx / R; if (Math.abs(G.vx) > 120 && Math.random() < .5) puff(G.bx - 10, 8, rnd(6, 11), '#d5cfbc', .5); }
    }
    if (G.vx < 0 && G.bx < 0) { G.bx = 0; G.vx = Math.abs(G.vx) * .3; }
    const mg = st.magnet;
    for (const o of G.objs) {
      if (o.gone) continue;
      if (o.t === 'coin') { const dx = G.bx - o.x, dy = G.by - o.y, d = Math.hypot(dx, dy); if (d < mg * 2.1 && d > 1) { const pull = clamp(1 - d / (mg * 2.1), 0, 1) * 520 * dt; o.x += dx / d * pull; o.y += dy / d * pull; }
        if (d < R + 8 + mg * .35) { o.gone = 1; G.coins += o.v; sfx.coin(); burst(o.x, o.y, '#FAFA1B', 4, 90); } }
      else if (o.t === 'tramp') { if (Math.abs(G.bx - o.x) < 46 && G.by < R + 18 && G.vy <= 0 && !(o.cd > G.flightT)) { G.vy = Math.max(-G.vy * 1.15, 950) * (1 + .05 * save.up.quica); G.vx *= 1.05; o.sq = 1; o.cd = G.flightT + .3; sfx.spring(); burst(o.x, 14, '#fff', 10, 140); ring(o.x, 14, 34); text(o.x, 90, 'BOING!', '#7CFFB0'); } }
      else if (o.t === 'turbo') { if (Math.abs(G.bx - o.x) < 48 && G.by < R + 30 && !(o.cd > G.flightT)) { o.cd = G.flightT + .5; G.vx += 520; G.vy = Math.max(G.vy, 220); sfx.turbo(); burst(o.x, 12, '#43E0FF', 16, 220); text(o.x, 70, 'TURBO!', '#43E0FF'); } }
      else if (o.t === 'balloon') { const dx = G.bx - o.x, dy = G.by - (o.y + Math.sin(G.t * 2 + o.ph) * 5); if (dx * dx + dy * dy < 34 * 34) { o.gone = 1; G.pops++; G.vy = Math.max(G.vy, 0) + 360; G.coins += 3; sfx.pop(); burst(o.x, o.y, o.col, 14, 170); ring(o.x, o.y, 28); text(o.x, o.y + 24, '+3', '#FAFA1B'); } }
      else if (o.t === 'box') { const top = 40 * o.h; if (Math.abs(G.bx - o.x) < 20 + R * .8 && G.by - R * .6 < top) { if (G.vy < -200 && G.by > top) { G.vy = -G.vy * .55; G.by = top + R * .6; sfx.thump(300); } else { o.gone = 1; G.vx *= st.slow; G.vy = Math.abs(G.vy) * .35 + 130; G.w *= -1; sfx.crash(); shake(.5); text(o.x, top + 20, '-' + Math.round((1 - st.slow) * 100) + '%', '#ff8a8c'); for (let i = 0; i < 16; i++) part(o.x + rnd(-14, 14), rnd(8, top), rnd(-180, 180), rnd(40, 260), pickOf(['#B2753C', '#8c5a2b', '#d19a5b']), rnd(.5, .9), rnd(4, 8)); } } }
      else if (o.t === 'cone') { if (Math.abs(G.bx - o.x) < 14 + R * .7 && G.by < 28 + R) { o.gone = 1; G.vx *= Math.min(.97, st.slow + .08); G.vy = Math.abs(G.vy) * .3 + 160; sfx.crash(); burst(o.x, 14, '#FF6A00', 8, 140); } }
    }
    G.trail.push({ x: G.bx, y: G.by, a: 1 }); if (G.trail.length > 34) G.trail.shift();
  }
  function finish() {
    G.phase = 'rest'; const dist = Math.floor(Math.max(0, G.bx) / M), alt = Math.max(0, Math.round((G.maxAlt - R) / M)), bonusDist = Math.floor(dist / 4), earn = G.coins + bonusDist + G.bonusPerfect, novo = dist > save.best, novoAlt = alt > save.bestAlt;
    save.money += earn; if (novo) save.best = dist; if (novoAlt) save.bestAlt = alt; persist(); G.res = { dist, alt, earn, novo, novoAlt, bonusDist };
    text(G.bx, G.by + 60, 'Parou!', '#fff'); setTimeout(showResult, 800);
  }
  function showResult() {
    if (G.phase !== 'rest' || G.resShown) return; G.resShown = true;
    const r = G.res;
    $('resDist').textContent = r.dist + ' m';
    $('resRec').innerHTML = (r.novo && r.dist > 0 ? '<span>🏆 <b>Novo recorde de distância!</b></span>' : `<span>Recorde: <b>${save.best} m</b></span>`) + (r.novoAlt && r.alt > 0 ? '<span>🚀 <b>Novo recorde de altura!</b></span>' : `<span>Altura máx.: <b>${save.bestAlt} m</b></span>`);
    $('resStats').innerHTML = `<span>🧱 <b>${G.coins}</b> tijolinhos</span><span>🎈 <b>${G.pops}</b> balões</span><span>🦘 <b>${G.bounces}</b> quicadas (${G.perfBounces || 0} perfeitas)</span><span>⛰ <b>${r.alt}</b> m de altura</span>`;
    $('resEarn').innerHTML = `<span>Você ganhou <b>${r.earn}</b> 🧱 (${G.coins} coletados + ${r.bonusDist} pela distância${G.bonusPerfect ? ' + ' + G.bonusPerfect + ' perfeito' : ''})</span>`;
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(`Lancei o Kankão a ${r.dist} metros de distância e ${r.alt} m de altura no Arremesso do Kankão, da Toca do Kankão! Consegue passar? ${location.origin}/jogo`);
    $('res').hidden = false; updateBar(); setTimeout(() => $('again').focus({ preventScroll: true }), 50);
  }

  // ---------- atualização ----------
  function update(dt) {
    G.t += dt;
    const c = G.cam, ph = G.phase;
    if (ph === 'aim1') G.ang = 58 + 31 * tri(G.t * .62);
    else if (ph === 'aim2') G.m = tri(G.t * .85 + .3);
    else if (ph === 'fly') {
      for (let i = 0; i < 2; i++) stepFly(dt / 2);
      G.speed = Math.hypot(G.vx, G.vy);
      if (G.by <= R + .5 && Math.abs(G.vx) < 22 && Math.abs(G.vy) < 30) { G.restT += dt; if (G.restT > .7) finish(); } else G.restT = 0;
      if (G.flightT > 90 && G.speed < 400) finish();
    }
    G.recoil = Math.max(0, G.recoil - dt * 4); G.shake = Math.max(0, G.shake - dt * 2.6);
    for (const o of G.objs) if (o.t === 'tramp') o.sq = Math.max(0, (o.sq || 0) - dt * 4);
    for (const f of G.fx) {
      f.life -= dt;
      if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 520 * dt; }
      else if (f.k === 'c') { f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 26; }
      else if (f.k === 't') f.y += 40 * dt;
    }
    G.fx = G.fx.filter(f => f.life > 0);
    for (const t of G.trail) t.a -= dt * 2; G.trail = G.trail.filter(t => t.a > 0);
    if (G.objs.length > 280 || (G.objs[0] && G.objs[0].x < c.x - 800)) G.objs = G.objs.filter(o => !o.gone && o.x > c.x - 700);
    let tz = clamp(1 - G.by / 5200, .42, 1); const falling = ph === 'fly' && G.vy < 0, zNeed = (VH - gp - 100) / Math.max(G.by, 1), seeGround = (ph === 'fly' || ph === 'rest') && G.by * .42 < VH - gp - 100;
    if (seeGround) tz = Math.min(tz, Math.max(zNeed, .42)); c.z += (tz - c.z) * Math.min(1, dt * (falling ? 6 : 3));
    const vw = VW / c.z, tx = ph === 'fly' || ph === 'rest' ? G.bx - vw * .28 : -vw * .22;
    c.x += (tx - c.x) * Math.min(1, dt * (ph === 'fly' ? 7 : 4)); if (ph === 'fly' && c.x < -vw * .22) c.x = -vw * .22;
    const look = ph === 'fly' ? clamp(G.vy * .3, -520, 260) : 0, ty = ph === 'fly' || ph === 'rest' ? (seeGround ? 0 : Math.max(0, G.by + look - VH * .5 / c.z)) : 0; c.y += (ty - c.y) * Math.min(1, dt * (falling ? 8 : 4)); if (c.y > G.by - 60 / c.z && ph === 'fly') c.y = Math.max(0, G.by - 60 / c.z);
    gen();
  }

  // ---------- cenário ----------
  const THEMES = [
    { sky: ['#2D2DFF', '#6F86FF', '#BFD0FF'], bld: '#5a63c9', cloud: .8, night: 0, kind: 'cidade' },
    { sky: ['#40208f', '#ff6f6a', '#ffd08a'], bld: '#8a4a7a', cloud: .6, night: .15, kind: 'sertao' },
    { sky: ['#1865d8', '#79c9ff', '#fff1b8'], bld: '#6b86c0', cloud: .85, night: 0, kind: 'obra' },
    { sky: ['#05052a', '#14145c', '#2f2f96'], bld: '#262672', cloud: .22, night: 1, kind: 'cidade' },
    { sky: ['#0f7a8a', '#7fd6c2', '#ffe9a8'], bld: '#3f8a7a', cloud: .7, night: 0, kind: 'sertao' },
  ];
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixa = (A, B, t) => A.map((v, i) => Math.round(v + (B[i] - v) * t));
  const rgb = (c, a) => a == null ? `rgb(${c.join(',')})` : `rgba(${c.join(',')},${a})`;
  const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), rnd(.7, 2.2), rnd(0, 6.28)]);
  const clouds = Array.from({ length: 52 }, () => ({ x: rnd(0, 3400), y: rnd(260, 2600), s: rnd(.8, 1.8), sp: rnd(3, 10) }));
  const skyline = Array.from({ length: 18 }, (_, i) => ({ x: i * 96 + rnd(0, 26), w: rnd(56, 88), h: rnd(80, 230), crane: Math.random() < .22, id: i }));
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function draw() {
    const g = ctx; g.setTransform(kk, 0, 0, kk, 0, 0);
    const c = G.cam, z = c.z, sx = (x) => (x - c.x) * z, sy = (y) => VH - gp - (y - c.y) * z;
    const dm = Math.max(0, G.bx) / M, f = dm / 300, idx = Math.floor(f), tt = clamp((f - idx - .75) / .25, 0, 1);
    const A = THEMES[idx % 5], B = THEMES[(idx + 1) % 5], alt = clamp((c.y + 200) / 3400, 0, 1), cl = A.cloud * (1 - tt) + B.cloud * tt;
    const night = Math.max(A.night * (1 - tt) + B.night * tt, alt * 1.2 > 1 ? 1 : alt * 1.2);
    const SP = hex('#04041c'), gy = sy(0);
    // céu
    const sky = g.createLinearGradient(0, 0, 0, VH), sk = [0, 1, 2].map(i => mixa(mixa(hex(A.sky[i]), hex(B.sky[i]), tt), SP, alt * (i === 2 ? .85 : 1)));
    sky.addColorStop(0, rgb(sk[0])); sky.addColorStop(.6, rgb(sk[1])); sky.addColorStop(1, rgb(sk[2])); g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    if (night > .1) { g.fillStyle = '#fff'; for (const [x, y, r, p] of stars) { g.globalAlpha = clamp(night, 0, 1) * (.45 + .55 * Math.sin(G.t * 2 + p)); g.fillRect(x * VW, y * VH * .9, r, r); } g.globalAlpha = 1; }
    // sol / lua
    const sxp = VW * .8, syp = 86 + alt * 40;
    if (night < .6) { const gl = g.createRadialGradient(sxp, syp, 6, sxp, syp, 120); gl.addColorStop(0, `rgba(255,244,190,${.85 * (1 - night)})`); gl.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = gl; g.fillRect(sxp - 130, syp - 130, 260, 260); g.fillStyle = `rgba(255,251,214,${1 - night})`; g.beginPath(); g.arc(sxp, syp, 26, 0, 7); g.fill(); }
    if (night > .3) { g.fillStyle = `rgba(255,250,225,${clamp(night, 0, 1)})`; g.beginPath(); g.arc(sxp, syp, 24, 0, 7); g.fill(); g.fillStyle = `rgba(200,200,215,${clamp(night, 0, 1) * .6})`; for (const [dx, dy, r] of [[-7, -5, 5], [6, 4, 4], [-3, 9, 3]]) { g.beginPath(); g.arc(sxp + dx, syp + dy, r, 0, 7); g.fill(); } }
    if (alt > .4) { g.save(); g.globalAlpha = clamp((alt - .4) * 2, 0, 1); const px = VW * .16, py = 130; const pg = g.createRadialGradient(px - 10, py - 10, 4, px, py, 44); pg.addColorStop(0, '#ffb86b'); pg.addColorStop(1, '#a0306a'); g.fillStyle = pg; g.beginPath(); g.arc(px, py, 40, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,230,180,.7)'; g.lineWidth = 5; g.beginPath(); g.ellipse(px, py, 70, 14, -.35, 0, 7); g.stroke(); g.restore(); }
    // serra distante
    const bld = mixa(hex(A.bld), hex(B.bld), tt), skyBot = sk[2];
    const baseFar = VH - gp + c.y * z * .12; g.fillStyle = rgb(mixa(bld, skyBot, .55)); g.beginPath(); g.moveTo(0, VH);
    for (let x = 0; x <= VW + 12; x += 12) { const w = x + c.x * .12; g.lineTo(x, baseFar - (46 + 34 * Math.sin(w * .011) + 22 * Math.sin(w * .029 + 1.3) + 10 * Math.sin(w * .07))); } g.lineTo(VW + 12, VH); g.fill();
    // nuvens em altitudes reais (você atravessa elas)
    if (cl > .05) { g.fillStyle = `rgba(255,255,255,${cl * (1 - alt * .9)})`; const span = 3400, fp = .55; for (const cd of clouds) { const wx = ((cd.x + G.t * cd.sp - c.x * fp) % span + span) % span - 200, X = wx * z, Y = VH - gp - (cd.y - c.y * fp) * z; if (X < -140 || X > VW + 140 || Y < -60 || Y > VH + 40) continue; const s = cd.s * z * 1.15; for (const [dx, dy, r] of [[-30, 4, 16], [-10, -6, 22], [16, -4, 24], [38, 4, 15], [4, 8, 18]]) { g.beginPath(); g.arc(X + dx * s, Y + dy * s, r * s, 0, 7); g.fill(); } } }
    // skyline em paralaxe
    const baseMid = VH - gp + c.y * z * .3, span = 18 * 96 + 40, midCol = rgb(mixa(bld, skyBot, .15)), win = night > .35;
    const kind = tt > .5 ? B.kind : A.kind;
    if (kind === 'sertao') {
      g.fillStyle = rgb(mixa(bld, skyBot, .3)); g.beginPath(); g.moveTo(0, VH); for (let x = 0; x <= VW + 12; x += 10) { const w = x + c.x * .2; g.lineTo(x, baseMid - 70 - 40 * Math.abs(Math.sin(w * .006)) - 18 * Math.sin(w * .02)); } g.lineTo(VW + 12, VH); g.fill();
      for (let i = Math.floor(c.x * .3 / 150) - 1; i < Math.floor((c.x * .3 + VW) / 150) + 2; i++) { const h = hash(i * 5.7), X = i * 150 - c.x * .3 + h * 60; if (h < .55) { g.fillStyle = h < .25 ? '#e8d7b0' : '#f2b27a'; g.fillRect(X, baseMid - 34, 46, 34); g.fillStyle = '#a8442c'; g.beginPath(); g.moveTo(X - 6, baseMid - 34); g.lineTo(X + 23, baseMid - 56); g.lineTo(X + 52, baseMid - 34); g.fill(); g.fillStyle = '#5b3a2a'; g.fillRect(X + 18, baseMid - 20, 10, 20); if (win) { g.fillStyle = 'rgba(255,230,120,.9)'; g.fillRect(X + 6, baseMid - 26, 8, 8); } } else { g.strokeStyle = '#2c6b3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(X, baseMid); g.lineTo(X, baseMid - 52); g.stroke(); g.fillStyle = '#2c6b3f'; for (let k = 0; k < 6; k++) { const a = -2.6 + k * .42; g.beginPath(); g.moveTo(X, baseMid - 52); g.quadraticCurveTo(X + Math.cos(a) * 20, baseMid - 52 + Math.sin(a) * 14 - 10, X + Math.cos(a) * 34, baseMid - 46 + Math.sin(a) * 10); g.lineWidth = 3; g.stroke(); } } }
    } else if (kind === 'obra') {
      for (let i = Math.floor(c.x * .3 / 130) - 1; i < Math.floor((c.x * .3 + VW) / 130) + 2; i++) { const h = hash(i * 3.1), X = i * 130 - c.x * .3, fl = 2 + Math.floor(h * 5), W = 84; g.fillStyle = 'rgba(190,190,205,.85)'; for (let k = 0; k < fl; k++) { g.fillRect(X, baseMid - (k + 1) * 34, W, 6); } g.fillStyle = 'rgba(150,150,170,.9)'; for (const dx of [0, W / 2, W - 5]) g.fillRect(X + dx, baseMid - fl * 34, 5, fl * 34); g.strokeStyle = '#d9a441'; g.lineWidth = 2; for (let k = 0; k < fl; k++) { g.beginPath(); g.moveTo(X - 6, baseMid - k * 34); g.lineTo(X + W + 6, baseMid - (k + 1) * 34); g.stroke(); } if (h > .45) { g.fillStyle = '#FAFA1B'; g.fillRect(X + W * .5 - 2, baseMid - fl * 34 - 70, 4, 70); g.fillRect(X - 18, baseMid - fl * 34 - 70, W + 50, 4); g.fillStyle = '#C70104'; g.fillRect(X + W + 22, baseMid - fl * 34 - 66, 10, 12); } }
    } else
    for (let rep = Math.floor((c.x * .3) / span) - 1; rep <= Math.floor((c.x * .3 + VW) / span) + 1; rep++) for (const b of skyline) {
      const x = b.x + rep * span - c.x * .3; if (x < -120 || x > VW + 40) continue;
      g.fillStyle = midCol; g.fillRect(x, baseMid - b.h, b.w, b.h + 2); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, baseMid - b.h, 4, b.h);
      for (let wy = baseMid - b.h + 12; wy < baseMid - 14; wy += 20) for (let wx = x + 9; wx < x + b.w - 12; wx += 16) { const on = hash(b.id * 31 + wx * .13 + wy * .07) > .45; g.fillStyle = win && on ? 'rgba(255,230,120,.95)' : 'rgba(0,0,40,.18)'; g.fillRect(wx, wy, 8, 11); }
      if (b.crane) { g.fillStyle = '#FAFA1B'; g.fillRect(x + b.w * .5 - 2, baseMid - b.h - 64, 4, 64); g.fillRect(x - 14, baseMid - b.h - 64, b.w + 46, 4); g.fillStyle = '#C70104'; g.fillRect(x + b.w + 26, baseMid - b.h - 60, 12, 10); }
    }
    // camada próxima: postes, cercas e mandacarus
    const baseNear = VH - gp + c.y * z * .7, fN = .7;
    for (let i = Math.floor(c.x * fN / 90) - 1; i < Math.floor((c.x * fN + VW / z) / 90) + 2; i++) {
      const h = hash(i), X = (i * 90 - c.x * fN) * z;
      if (h < .12) { g.fillStyle = '#1f7a4d'; rr(g, X - 4 * z, baseNear - 46 * z, 8 * z, 46 * z, 4 * z); g.fill(); rr(g, X - 16 * z, baseNear - 34 * z, 6 * z, 18 * z, 3 * z); g.fill(); g.fillRect(X - 16 * z, baseNear - 20 * z, 16 * z, 5 * z); rr(g, X + 10 * z, baseNear - 40 * z, 6 * z, 20 * z, 3 * z); g.fill(); g.fillRect(X + 4 * z, baseNear - 24 * z, 12 * z, 5 * z); }
      else if (h < .3) { g.fillStyle = '#2a2d5e'; g.fillRect(X - 2 * z, baseNear - 78 * z, 4 * z, 78 * z); g.fillRect(X - 2 * z, baseNear - 78 * z, 18 * z, 4 * z); if (night > .3) { const lg = g.createRadialGradient(X + 14 * z, baseNear - 72 * z, 2, X + 14 * z, baseNear - 72 * z, 46 * z); lg.addColorStop(0, 'rgba(255,230,140,.7)'); lg.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = lg; g.fillRect(X - 40 * z, baseNear - 120 * z, 100 * z, 100 * z); } g.fillStyle = '#FFE98A'; g.fillRect(X + 10 * z, baseNear - 76 * z, 8 * z, 4 * z); }
      else if (h < .48) { g.fillStyle = '#34377a'; g.fillRect(X, baseNear - 26 * z, 90 * z, 3 * z); g.fillRect(X + 4 * z, baseNear - 34 * z, 4 * z, 34 * z); g.fillRect(X + 84 * z, baseNear - 34 * z, 4 * z, 34 * z); }
    }
    // chão
    if (gy < VH + 4) {
      const gg = g.createLinearGradient(0, gy, 0, VH); gg.addColorStop(0, '#565a96'); gg.addColorStop(.25, '#3a3d7a'); gg.addColorStop(1, '#1b1c4f'); g.fillStyle = gg; g.fillRect(0, gy, VW, VH - gy + 2);
      g.save(); g.beginPath(); g.rect(0, gy, VW, 14 * z); g.clip(); g.fillStyle = '#FAFA1B'; g.fillRect(0, gy, VW, 14 * z); g.fillStyle = '#0E0F2B';
      const o = -((c.x * z) % (28 * z)); for (let x = o - 28 * z; x < VW + 28 * z; x += 28 * z) { g.beginPath(); g.moveTo(x, gy + 14 * z); g.lineTo(x + 14 * z, gy + 14 * z); g.lineTo(x + 28 * z, gy); g.lineTo(x + 14 * z, gy); g.fill(); }
      g.restore(); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, gy + 14 * z, VW, 3 * z);
      g.fillStyle = 'rgba(255,255,255,.22)'; const d0 = Math.floor(c.x / 120) - 1; for (let i = d0; i < d0 + VW / z / 120 + 3; i++) g.fillRect((i * 120 - c.x) * z, gy + 34 * z, 54 * z, 4 * z);
      g.fillStyle = 'rgba(0,0,30,.25)'; const p0 = Math.floor(c.x / 40) - 1; for (let i = p0; i < p0 + VW / z / 40 + 3; i++) { const h2 = hash(i * 3.3); if (h2 > .5) { g.beginPath(); g.ellipse((i * 40 - c.x) * z, gy + (22 + h2 * 24) * z, (3 + h2 * 4) * z, 1.8 * z, 0, 0, 7); g.fill(); } }
    }
    g.save(); const sh = G.shake * 6; if (sh) g.translate(rnd(-sh, sh), rnd(-sh, sh));
    // régua de altura
    if (c.y > 60 || G.by > 500) { g.font = '700 11px Montserrat,sans-serif'; g.textAlign = 'left'; for (let h = 800; h < 60000; h += 800) { const y = sy(h); if (y < 0) break; if (y > VH - gp) continue; g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.2; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText((h / M) + ' m', 8, y - 4); } }
    // recorde
    if (save.best > 0) { const x = sx(save.best * M); if (x > -20 && x < VW + 20) { g.strokeStyle = 'rgba(124,255,176,.85)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(x, gy); g.lineTo(x, gy - 170 * z); g.stroke(); g.setLineDash([]); g.fillStyle = '#7CFFB0'; g.font = '800 12px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('SEU RECORDE', x, gy - 176 * z); } }
    // objetos
    for (const o of G.objs) {
      if (o.gone) continue; const x = sx(o.x); if (x < -90 || x > VW + 90) continue;
      if (o.t === 'coin') { const y = sy(o.y), w = 13 * z * (.78 + .22 * Math.cos(G.t * 4 + o.a)), h = 8.5 * z; const bg = g.createLinearGradient(0, y - h, 0, y + h); bg.addColorStop(0, '#f0745a'); bg.addColorStop(1, '#b8402c'); g.fillStyle = bg; rr(g, x - w, y - h, w * 2, h * 2, 2 * z); g.fill(); g.strokeStyle = '#7d2a1c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - w + 2, y - h + 1.5, w * 2 - 4, 1.8 * z); g.fillStyle = 'rgba(0,0,0,.18)'; for (const dx of [-.34, .33]) g.fillRect(x + w * dx, y - h * .1, 1.6, h * 1.05); g.fillRect(x - w + 2, y - h * .1 + 0, w * 2 - 4, 1.4); }
      else if (o.t === 'tramp') { const sq = o.sq || 0, hh = (18 - sq * 9) * z, w = 94 * z; g.strokeStyle = '#9aa0c8'; g.lineWidth = 2.2 * z; for (let i = 0; i < 4; i++) { const xx = x - w * .36 + i * w * .24; g.beginPath(); g.moveTo(xx, gy); g.lineTo(xx + 4 * z, gy - hh * .5); g.lineTo(xx - 4 * z, gy - hh * .8); g.lineTo(xx, gy - hh); g.stroke(); } g.fillStyle = '#0E0F2B'; g.fillRect(x - w * .46, gy - 4 * z, w * .92, 4 * z); const tg = g.createLinearGradient(0, gy - hh - 8 * z, 0, gy - hh); tg.addColorStop(0, '#ff5963'); tg.addColorStop(1, '#C70104'); g.fillStyle = tg; rr(g, x - w / 2, gy - hh - 8 * z, w, 9 * z, 4.5 * z); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(x - w * .22, gy - hh - 8 * z, w * .44, 9 * z); }
      else if (o.t === 'turbo') { const w = 100 * z; g.fillStyle = '#12123a'; rr(g, x - w / 2, gy - 5 * z, w, 5 * z, 2 * z); g.fill(); const lg = g.createRadialGradient(x, gy, 4, x, gy, 60 * z); lg.addColorStop(0, 'rgba(67,224,255,.45)'); lg.addColorStop(1, 'rgba(67,224,255,0)'); g.fillStyle = lg; g.fillRect(x - 60 * z, gy - 50 * z, 120 * z, 50 * z); g.fillStyle = '#43E0FF'; for (let i = 0; i < 3; i++) { g.globalAlpha = .45 + .55 * ((Math.sin(G.t * 9 - i * 1.2) + 1) / 2); g.beginPath(); g.moveTo(x - 32 * z + i * 24 * z, gy - 3 * z); g.lineTo(x - 14 * z + i * 24 * z, gy - 15 * z); g.lineTo(x - 32 * z + i * 24 * z, gy - 27 * z); g.lineTo(x - 23 * z + i * 24 * z, gy - 15 * z); g.fill(); } g.globalAlpha = 1; }
      else if (o.t === 'balloon') { const y = sy(o.y + Math.sin(G.t * 2 + o.ph) * 5); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 26 * z); g.quadraticCurveTo(x + 7 * z, y + 42 * z, x, y + 58 * z); g.stroke(); const bg = g.createRadialGradient(x - 6 * z, y - 8 * z, 2, x, y, 26 * z); bg.addColorStop(0, '#fff'); bg.addColorStop(.18, o.col); bg.addColorStop(1, '#00000055'); g.fillStyle = o.col; g.beginPath(); g.ellipse(x, y, 17 * z, 22 * z, 0, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.ellipse(x, y, 17 * z, 22 * z, 0, 0, 7); g.fill(); g.fillStyle = o.col; g.beginPath(); g.moveTo(x - 4 * z, y + 29 * z); g.lineTo(x + 4 * z, y + 29 * z); g.lineTo(x, y + 21 * z); g.fill(); }
      else if (o.t === 'box') {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 6 * z, gy + 1, 28 * z, 3 * z, 0, 0, 7); g.fill();
        if (o.mixer) { const bx0 = x, by0 = gy - 40 * z; g.fillStyle = '#222'; g.beginPath(); g.arc(x - 16 * z, gy - 7 * z, 7 * z, 0, 7); g.arc(x + 16 * z, gy - 7 * z, 7 * z, 0, 7); g.fill(); g.strokeStyle = '#FAFA1B'; g.lineWidth = 4 * z; g.beginPath(); g.moveTo(x - 20 * z, gy - 10 * z); g.lineTo(x, gy - 38 * z); g.lineTo(x + 20 * z, gy - 10 * z); g.stroke(); g.save(); g.translate(bx0, by0 - 8 * z); g.rotate(-.35); const mg = g.createLinearGradient(-20 * z, 0, 20 * z, 0); mg.addColorStop(0, '#ff7a2a'); mg.addColorStop(1, '#c4400a'); g.fillStyle = mg; g.beginPath(); g.moveTo(-14 * z, 22 * z); g.lineTo(14 * z, 22 * z); g.lineTo(22 * z, -8 * z); g.lineTo(9 * z, -26 * z); g.lineTo(-9 * z, -26 * z); g.lineTo(-22 * z, -8 * z); g.closePath(); g.fill(); g.strokeStyle = '#0E0F2B'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-18 * z, -6 * z, 36 * z, 3 * z); g.restore(); g.fillStyle = '#0E0F2B'; g.font = `900 ${7 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('BETONEIRA', x, gy - 2 * z); }
        else for (let i = 0; i < o.h; i++) { const y = gy - (i + 1) * 40 * z, sgd = g.createLinearGradient(0, y, 0, y + 40 * z); sgd.addColorStop(0, '#e4e2da'); sgd.addColorStop(1, '#b9b6aa'); g.fillStyle = sgd; rr(g, x - 22 * z, y + 2 * z, 44 * z, 38 * z, 7 * z); g.fill(); g.strokeStyle = '#7b786c'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#2D2DFF'; g.fillRect(x - 22 * z + 1, y + 14 * z, 44 * z - 2, 12 * z); g.fillStyle = '#FAFA1B'; g.font = `900 ${8 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('CIMENTO', x, y + 23.5 * z); }
      }
      else if (o.t === 'cone') { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 3 * z, gy + 1, 15 * z, 2.5 * z, 0, 0, 7); g.fill(); g.fillStyle = '#FF6A00'; g.beginPath(); g.moveTo(x - 10 * z, gy); g.lineTo(x + 10 * z, gy); g.lineTo(x + 3.5 * z, gy - 30 * z); g.lineTo(x - 3.5 * z, gy - 30 * z); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 6.2 * z, gy - 11 * z); g.lineTo(x + 6.2 * z, gy - 11 * z); g.lineTo(x + 4.8 * z, gy - 18 * z); g.lineTo(x - 4.8 * z, gy - 18 * z); g.fill(); g.fillStyle = '#0E0F2B'; rr(g, x - 13 * z, gy - 4 * z, 26 * z, 4 * z, 1.5 * z); g.fill(); }
      else if (o.t === 'sign') { g.fillStyle = '#0E0F2B'; g.fillRect(x - 2.5 * z, gy - 74 * z, 5 * z, 74 * z); const sg = g.createLinearGradient(0, gy - 108 * z, 0, gy - 70 * z); sg.addColorStop(0, '#FFF66B'); sg.addColorStop(1, '#FAFA1B'); g.fillStyle = sg; rr(g, x - 42 * z, gy - 108 * z, 84 * z, 38 * z, 7 * z); g.fill(); g.strokeStyle = '#0E0F2B'; g.lineWidth = 2.5 * z; g.stroke(); g.fillStyle = '#0E0F2B'; g.font = `900 ${19 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText(o.label, x, gy - 82 * z); }
      else if (o.t === 'ad') { const w = 150 * z; g.fillStyle = '#0E0F2B'; g.fillRect(x - w * .38, gy - 70 * z, 5 * z, 70 * z); g.fillRect(x + w * .38 - 5 * z, gy - 70 * z, 5 * z, 70 * z); const ag = g.createLinearGradient(0, gy - 140 * z, 0, gy - 70 * z); ag.addColorStop(0, '#3b3bff'); ag.addColorStop(1, '#1717AD'); g.fillStyle = ag; rr(g, x - w / 2, gy - 140 * z, w, 70 * z, 8 * z); g.fill(); g.strokeStyle = '#FAFA1B'; g.lineWidth = 4 * z; g.stroke(); g.fillStyle = '#FAFA1B'; g.textAlign = 'center'; g.font = `900 ${(o.txt.length > 16 ? 12 : 18) * z}px Montserrat,sans-serif`; g.fillText(o.txt, x, gy - 98 * z); g.fillStyle = '#fff'; g.font = `700 ${9 * z}px Montserrat,sans-serif`; g.fillText('materiais de construção', x, gy - 80 * z); }
    }
    { const X = sx(-470), W = 330 * z, H = 150 * z; if (X + W > 0) { const sb = g.createLinearGradient(0, gy - H, 0, gy); sb.addColorStop(0, '#2D2DFF'); sb.addColorStop(1, '#1717AD'); g.fillStyle = sb; g.fillRect(X, gy - H, W, H); g.fillStyle = '#FAFA1B'; g.fillRect(X, gy - H, W, 14 * z); g.fillStyle = '#0E0F2B'; g.font = `900 ${24 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('TOCA DO KANKÃO', X + W / 2, gy - H + 44 * z); g.fillStyle = '#fff'; g.font = `700 ${11 * z}px Montserrat,sans-serif`; g.fillText('materiais de construção', X + W / 2, gy - H + 62 * z); g.fillStyle = '#C70104'; for (let i = 0; i < 6; i++) g.fillRect(X + i * W / 6, gy - H + 70 * z, W / 12, 12 * z); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) g.fillRect(X + W / 12 + i * W / 6, gy - H + 70 * z, W / 12, 12 * z); g.fillStyle = '#0B0B45'; g.fillRect(X + W * .08, gy - 52 * z, 76 * z, 52 * z); g.fillRect(X + W * .55, gy - 58 * z, 90 * z, 58 * z); g.fillStyle = 'rgba(124,200,255,.55)'; g.fillRect(X + W * .08 + 5, gy - 48 * z, 66 * z, 36 * z); g.fillRect(X + W * .55 + 5, gy - 54 * z, 80 * z, 42 * z); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { g.fillStyle = '#c0553c'; g.fillRect(X + W + 6 * z + i * 14 * z, gy - (k + 1) * 8 * z, 13 * z, 7 * z); } } }
    drawCannon(g, sx, sy, gy, z);
    // trilha
    if (G.trail.length > 2) { g.lineCap = 'round'; const hot = G.boostT > 0; for (let i = 1; i < G.trail.length; i++) { const a = G.trail[i - 1], b = G.trail[i], al = Math.max(0, b.a); g.strokeStyle = hot ? `rgba(255,170,60,${al * .5})` : `rgba(210,225,255,${al * .4})`; g.lineWidth = (6 + i * .6) * z; g.beginPath(); g.moveTo(sx(a.x), sy(a.y)); g.lineTo(sx(b.x), sy(b.y)); g.stroke(); g.strokeStyle = `rgba(255,255,255,${al * .75})`; g.lineWidth = (2 + i * .2) * z; g.beginPath(); g.moveTo(sx(a.x), sy(a.y)); g.lineTo(sx(b.x), sy(b.y)); g.stroke(); } }
    // Kankão
    const ang = G.ang * Math.PI / 180, px = sx(0), py = sy(52);
    if (G.phase === 'aim1' || G.phase === 'aim2') {
      if (G.phase === 'aim2') { const sp = G.st.vmax * (.38 + .62 * G.m), vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp * 1.12; g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 1; i <= 26; i++) { const t = i * .1, x = Math.cos(ang) * 66 + vx * t, y = 52 + Math.sin(ang) * 66 + vy * t - .5 * GRAV * t * t; if (y < 0) break; g.beginPath(); g.arc(sx(x), sy(y), (3.6 - i * .08) * z, 0, 7); g.fill(); } }
      drawBuddy(g, px + Math.cos(ang) * 46 * z, py - Math.sin(ang) * 46 * z, -ang + 1.5708, z * .9, 1, 1);
    } else {
      const sp = G.speed, st = clamp(sp / 1900, 0, .3), sqx = 1 + st - G.sq * .5, sqy = 1 - st * .6 + G.sq * .6, bsx = sx(G.bx), bsy = sy(G.by);
      const sA = clamp(1 - G.by / 700, .12, .5); g.fillStyle = `rgba(0,0,0,${sA * .6})`; g.beginPath(); g.ellipse(bsx + 6 * z, gy + 3 * z, 24 * z * clamp(1 - G.by / 2200, .35, 1), 5 * z, 0, 0, 7); g.fill();
      if (G.phase === 'fly' && sp > 750) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; const dxn = G.vx / sp, dyn = -G.vy / sp; for (let i = 0; i < 9; i++) { const rx = ((i * 197 + G.t * 900) % (VW + 100)) - 50, ry = ((i * 83 + 40) % (VH - gp - 40)) + 20, L = clamp(sp / 20, 20, 90); g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - dxn * L, ry - dyn * L); g.stroke(); } }
      if (G.boostT > 0) { const k2 = G.boostT / .5, ux = G.vx / Math.max(sp, 1), uy = G.vy / Math.max(sp, 1), fx = bsx - ux * 34 * z, fy = bsy + uy * 34 * z, fg = g.createRadialGradient(fx, fy, 2, fx, fy, 40 * z * k2 + 8); fg.addColorStop(0, 'rgba(255,255,200,.95)'); fg.addColorStop(.4, 'rgba(255,160,40,.8)'); fg.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, 40 * z * k2 + 8, 0, 7); g.fill(); }
      const th = tToHit();
      if (th <= .45 && G.by < 700) { const win = hitWin(), k = clamp(th / .45, 0, 1), rr0 = (16 + 70 * k) * z; g.save(); g.lineWidth = 4; g.strokeStyle = th <= win ? '#7CFFB0' : 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(bsx, gy + 3 * z, rr0, rr0 * .22, 0, 0, 7); g.stroke(); g.strokeStyle = 'rgba(124,255,176,.9)'; g.setLineDash([4, 4]); g.beginPath(); g.ellipse(bsx, gy + 3 * z, (16 + 70 * win / .45) * z, (16 + 70 * win / .45) * z * .22, 0, 0, 7); g.stroke(); g.restore(); }
      drawBuddy(g, bsx, bsy, -G.a, z, sqx, sqy, G.phase === 'rest');
    }
    // partículas
    for (const p of G.fx) {
      const a = Math.max(0, p.life / p.max);
      if (p.k === 'p') { g.globalAlpha = a; g.fillStyle = p.cor; g.fillRect(sx(p.x) - p.s * z / 2, sy(p.y) - p.s * z / 2, p.s * z, p.s * z); g.globalAlpha = 1; }
      else if (p.k === 'c') { g.globalAlpha = a * .6; g.fillStyle = p.cor; g.beginPath(); g.arc(sx(p.x), sy(p.y), p.r * z, 0, 7); g.fill(); g.globalAlpha = 1; }
      else if (p.k === 'r') { const t = 1 - a; g.globalAlpha = a * .8; g.strokeStyle = '#fff'; g.lineWidth = 3 * z * a + 1; g.beginPath(); g.ellipse(sx(p.x), sy(p.y), (p.r + t * 70) * z, (p.r + t * 70) * z * .5, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
      else { g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = p.cor; g.font = '900 18px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(11,11,69,.85)'; g.strokeText(p.txt, sx(p.x), sy(p.y)); g.fillText(p.txt, sx(p.x), sy(p.y)); g.globalAlpha = 1; }
    }
    g.restore();
    // vinheta
    const vg = g.createRadialGradient(VW / 2, VH / 2, VH * .45, VW / 2, VH / 2, Math.max(VW, VH) * .75); vg.addColorStop(0, 'rgba(0,0,30,0)'); vg.addColorStop(1, 'rgba(0,0,30,.32)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    hud(g);
  }
  function drawCannon(g, sx, sy, gy, z) {
    const px = sx(0), py = sy(52), ang = G.ang * Math.PI / 180, rec = G.recoil * 12;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(px + 4 * z, gy + 3 * z, 56 * z, 6 * z, 0, 0, 7); g.fill();
    for (const dx of [-24, 24]) { g.fillStyle = '#0E0F2B'; g.beginPath(); g.arc(px + dx * z, gy - 15 * z, 15 * z, 0, 7); g.fill(); g.fillStyle = '#C8C5B8'; g.beginPath(); g.arc(px + dx * z, gy - 15 * z, 8 * z, 0, 7); g.fill(); g.strokeStyle = '#0E0F2B'; g.lineWidth = 1.5 * z; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + (G.phase === 'fly' ? 0 : 0); g.beginPath(); g.moveTo(px + dx * z, gy - 15 * z); g.lineTo(px + dx * z + Math.cos(a) * 8 * z, gy - 15 * z + Math.sin(a) * 8 * z); g.stroke(); } }
    const bg = g.createLinearGradient(0, gy - 50 * z, 0, gy - 16 * z); bg.addColorStop(0, '#3b3bff'); bg.addColorStop(1, '#1717AD'); g.fillStyle = bg; rr(g, px - 42 * z, gy - 50 * z, 84 * z, 32 * z, 8 * z); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(px - 42 * z, gy - 36 * z, 84 * z, 7 * z); g.fillStyle = '#0E0F2B'; g.font = `900 ${7 * z}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('TOCA KANKÃO', px, gy - 31 * z);
    g.save(); g.translate(px, py); g.rotate(-ang); g.translate(-rec * z, 0);
    const bb = g.createLinearGradient(0, -18 * z, 0, 18 * z); bb.addColorStop(0, '#6d6dff'); bb.addColorStop(.45, '#2D2DFF'); bb.addColorStop(1, '#1717AD'); g.fillStyle = bb; rr(g, -14 * z, -18 * z, 84 * z, 36 * z, 9 * z); g.fill();
    g.fillStyle = '#FAFA1B'; g.fillRect(40 * z, -19 * z, 8 * z, 38 * z); g.fillRect(60 * z, -19 * z, 8 * z, 38 * z); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-6 * z, -13 * z, 44 * z, 4 * z);
    g.fillStyle = '#0B0B45'; g.beginPath(); g.ellipse(70 * z, 0, 5 * z, 18 * z, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#1717AD'; g.beginPath(); g.arc(px, py, 15 * z, 0, 7); g.fill(); g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(px, py, 6.5 * z, 0, 7); g.fill();
  }
  function drawBuddy(g, x, y, rot, z, sqx, sqy, dizzy) {
    const im = spr.complete && spr.naturalWidth ? spr : null, h = 84 * z, w = im ? h * im.naturalWidth / im.naturalHeight : 60 * z;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sqx, sqy);
    if (im) { g.shadowColor = 'rgba(255,255,255,.55)'; g.shadowBlur = 10 * z; g.drawImage(im, -w / 2, -h * .56, w, h); } else { g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(0, 0, 22 * z, 0, 7); g.fill(); }
    g.restore();
    if (dizzy) { g.font = `${18 * z}px sans-serif`; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = G.t * 4 + i * 2.1; g.fillText('⭐', x + Math.cos(a) * 28 * z, y - 46 * z + Math.sin(a) * 7 * z); } }
  }
  function pill(g, x, y, w, h, a) { g.fillStyle = `rgba(11,11,69,${a || .62})`; rr(g, x, y, w, h, h / 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.stroke(); }
  const sy0 = () => VH - gp + G.cam.y * G.cam.z;
  function hud(g) {
    const dm = Math.floor(Math.max(0, G.bx) / M), ph = G.phase;
    pill(g, 8, 8, 116, 32); const cg = g.createLinearGradient(18, 17, 34, 29); cg.addColorStop(0, '#FFF3A0'); cg.addColorStop(.5, '#FFC400'); cg.addColorStop(1, '#C98A00'); g.fillStyle = cg; rr(g, 18, 18, 17, 13, 3.5); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '800 16px Montserrat,sans-serif'; g.fillText(String(save.money + (ph === 'fly' ? G.coins : 0)), 44, 31);
    if (ph === 'fly' || ph === 'rest') {
      pill(g, 8, 46, 116, 24); g.fillStyle = '#FAFA1B'; g.font = '800 12px Montserrat,sans-serif'; g.fillText('+' + G.coins + ' nesta jogada', 18, 62);
      const oy = VW < 420 ? 66 : 0, alt = 'altura ' + Math.round(Math.max(0, G.by - R) / M) + ' m';
      g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(11,11,69,.85)'; g.font = '900 38px Montserrat,sans-serif'; g.strokeText(dm + ' m', VW / 2, 46 + oy); g.fillStyle = '#FAFA1B'; g.fillText(dm + ' m', VW / 2, 46 + oy);
      g.font = '800 13px Montserrat,sans-serif'; g.lineWidth = 4; g.strokeText(alt, VW / 2, 66 + oy); g.fillStyle = '#fff'; g.fillText(alt, VW / 2, 66 + oy);
    }
    if ((ph === 'fly') && sy0() > VH - 6 && G.vy !== 0) { const dg = Math.max(0, Math.round((G.by - R) / M)); g.textAlign = 'center'; g.font = '800 13px Montserrat,sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,11,69,.9)'; g.fillStyle = G.vy < 0 ? '#7CFFB0' : '#fff'; const t = '⬇ chão a ' + dg + ' m'; g.strokeText(t, VW / 2, VH - 52); g.fillText(t, VW / 2, VH - 52); }
    if (ph === 'fly') {
      const n = G.st.charges; for (let i = 0; i < n; i++) { g.globalAlpha = i < G.charges ? 1 : .25; g.font = '24px sans-serif'; g.textAlign = 'center'; g.fillText('🚀', VW - 26 - i * 32, VH - 22); } g.globalAlpha = 1;
      if (G.flightT < 6) { g.font = '800 15px Montserrat,sans-serif'; g.fillStyle = '#fff'; g.lineWidth = 5; g.strokeStyle = 'rgba(11,11,69,.85)'; g.strokeText('Toque no quique certo, ou use o foguete!', VW / 2, VH - 22); g.fillText('Toque no quique certo, ou use o foguete!', VW / 2, VH - 22); }
    }
    if (ph === 'aim1' || ph === 'aim2') {
      g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(11,11,69,.9)'; g.fillStyle = '#fff';
      const top = VW < 420 ? 190 : 112;
      g.font = '800 16px Montserrat,sans-serif'; const msg = ph === 'aim1' ? 'Toque para travar o ângulo' : 'Toque para lançar!'; g.strokeText(msg, VW / 2, top + 28); g.fillText(msg, VW / 2, top + 28);
      if (ph === 'aim1') { g.font = '900 26px Montserrat,sans-serif'; g.fillStyle = '#FAFA1B'; g.strokeText(Math.round(G.ang) + '°', VW / 2, top); g.fillText(Math.round(G.ang) + '°', VW / 2, top); }
      else {
        const bw = Math.min(320, VW - 60), bx = VW / 2 - bw / 2, by = top - 18;
        pill(g, bx - 6, by - 6, bw + 12, 30, .75);
        const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#ff4d52'); gr.addColorStop(.55, '#FAFA1B'); gr.addColorStop(1, '#7CFFB0'); g.fillStyle = gr; rr(g, bx, by, bw, 18, 9); g.fill();
        g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(bx + bw * .86, by, bw * .14, 18); g.fillStyle = '#0E0F2B'; g.font = '800 10px Montserrat,sans-serif'; g.fillText('PERFEITO', bx + bw * .93, by + 13);
        const mx = bx + bw * G.m; g.fillStyle = '#fff'; g.strokeStyle = '#0B0B45'; g.lineWidth = 3; g.beginPath(); g.moveTo(mx, by - 7); g.lineTo(mx + 8, by - 16); g.lineTo(mx - 8, by - 16); g.closePath(); g.stroke(); g.fill(); g.fillRect(mx - 2, by - 3, 4, 24);
      }
    }
  }

  // ---------- melhorias (sempre visíveis na frente) ----------
  const barEl = $('bar'), upsEl = $('ups');
  function buildBar() {
    upsEl.innerHTML = '';
    for (const u of UPG) {
      const el = document.createElement('div'); el.className = 'up'; el.dataset.id = u.id; el.title = u.full;
      el.innerHTML = `<span class="ic" aria-hidden="true">${u.ic}</span><b>${u.nome}</b><div class="pips"></div><button type="button" class="btn"></button>`;
      el.querySelector('button').onclick = () => buy(u.id); upsEl.append(el);
    }
  }
  function updateBar() {
    $('moneyN').textContent = save.money;
    for (const u of UPG) {
      const el = upsEl.querySelector(`[data-id="${u.id}"]`), l = save.up[u.id], max = l >= MAXL, c = cost(l), b = el.querySelector('button');
      el.querySelector('.pips').innerHTML = Array.from({ length: MAXL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
      b.textContent = max ? 'Máximo' : '🧱 ' + c; b.disabled = max || save.money < c; b.setAttribute('aria-label', `${u.full}. Nível ${l} de ${MAXL}. ${max ? 'Máximo' : 'Comprar por ' + c + ' tijolinhos'}`);
      el.classList.toggle('can', !max && save.money >= c);
    }
  }
  function buy(id) {
    const l = save.up[id], c = cost(l); if (l >= MAXL || save.money < c) return;
    save.money -= c; save.up[id]++; persist(); sfx.buy(); updateBar();
    if (G.phase === 'aim1' || G.phase === 'aim2') { G.st = stats(); G.charges = G.st.charges; }
  }
  buildBar(); updateBar();

  // ---------- loop ----------
  function frame(ts) {
    const dt = Math.min(.05, (ts - lastT) / 1000 || 0); lastT = ts;
    update(dt);
    const showBar = G.phase !== 'fly'; barEl.classList.toggle('hide', !showBar);
    const target = showBar ? barEl.offsetHeight * VH / Math.max(1, CH) + 14 : GP; gp += (target - gp) * Math.min(1, dt * 6);
    $('title').style.opacity = G.phase === 'aim1' || G.phase === 'aim2' ? 1 : 0;
    draw(); requestAnimationFrame(frame);
  }
  function fit() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); CH = r.height; cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); kk = cv.height / VH; VW = cv.width / kk; }
  new ResizeObserver(fit).observe(cv); fit();

  // ---------- entrada ----------
  function tap() {
    if (G.phase === 'aim1') { G.phase = 'aim2'; G.t = 0; sfx.lock(); }
    else if (G.phase === 'aim2') launch();
    else if (G.phase === 'fly') boost();
  }
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
  addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { if (G.phase === 'rest' && G.resShown) { if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; e.preventDefault(); begin(); } else if (document.activeElement === document.body || document.activeElement === cv) { e.preventDefault(); tap(); } }
  });
  function begin() { G = newRun(); $('res').hidden = true; updateBar(); sfx.tick(); }
  $('again').onclick = begin;
  function snd() { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); }
  $('snd').onclick = () => { muted = !muted; store.set('kankao-arremesso-mudo', muted ? '1' : '0'); snd(); }; snd();
  window.__arr = { get G() { return G; }, get save() { return save; }, get state() { return G.phase === 'rest' && G.resShown ? 'res' : 'play'; }, launch, tap, buy, updateBar };
  requestAnimationFrame(frame);
})();
