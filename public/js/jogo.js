// Arremesso do Kankão — subida vertical da Toca do Kankão. Canvas 2D puro, sem dependências nem rede.
// O Kankão só vai PRA CIMA: sobe, cai, e você toca no quique certo para ele subir de novo, mais alto.
(() => {
  'use strict';
  const VH = 500, GP = 56, GRAV = 480, R = 22, M = 16; // altura lógica, folga do chão, gravidade, raio, px por metro
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const rnd = (a, b) => a + Math.random() * (b - a), pickOf = (a) => a[(Math.random() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const tri = (u) => { const x = ((u % 2) + 2) % 2; return x < 1 ? x : 2 - x; };
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- progresso salvo ----------
  const KEYS = ['forca', 'quica', 'foguete', 'aero', 'capacete', 'ima'];
  let save = { money: 0, best: 0, bestAlt: 0, throws: 0, up: {}, album: [] };
  try { const s = JSON.parse(store.get('kankao-arremesso') || '{}'); if (s && typeof s === 'object') save = { ...save, ...s }; } catch {}
  save.up = Object.fromEntries(KEYS.map(k => [k, clamp(+(save.up && save.up[k]) || 0, 0, 12)]));
  for (const k of ['money', 'best', 'bestAlt', 'throws']) save[k] = Math.max(0, +save[k] || 0);
  if (!Array.isArray(save.album)) save.album = [];
  const persist = () => store.set('kankao-arremesso', JSON.stringify(save));
  let muted = store.get('kankao-arremesso-mudo') === '1';
  const UPG = [
    { id: 'forca', ic: '💥', nome: 'Força', full: 'Canhão de cimento: lança mais alto' },
    { id: 'quica', ic: '🦘', nome: 'Mola', full: 'Mola nos pés: quica mais alto no chão' },
    { id: 'foguete', ic: '🚀', nome: 'Foguete', full: 'Foguete na mochila: mais impulsos, mais fortes' },
    { id: 'aero', ic: '🪶', nome: 'Penas', full: 'Penas aerodinâmicas: menos resistência do ar' },
    { id: 'capacete', ic: '⛑️', nome: 'Capacete', full: 'Capacete reforçado: obstáculos freiam menos' },
    { id: 'ima', ic: '🧲', nome: 'Ímã', full: 'Ímã: puxa tijolinhos e materiais de mais longe' },
  ];
  const MAXL = 12, cost = (l) => Math.round(14 * Math.pow(1.5, l));
  const stats = () => { const u = save.up; return { vmax: 1250 * (1 + .12 * u.forca), e: Math.min(.85, .5 + .03 * u.quica), drag: .03 * (1 - .05 * u.aero), charges: 1 + Math.floor(u.foguete / 2), boost: 330 + 40 * u.foguete, slow: Math.min(.94, .70 + .02 * u.capacete), magnet: 26 + 11 * u.ima }; };

  // ---------- coleção de materiais (achados no céu) ----------
  const ITEMS = [
    { id: 'tijolo', ic: '🧱', n: 'Tijolo', a: 0 }, { id: 'cimento', ic: '🛍️', n: 'Saco de cimento', a: 10 }, { id: 'pincel', ic: '🖌️', n: 'Pincel', a: 20 },
    { id: 'tinta', ic: '🪣', n: 'Balde de tinta', a: 40 }, { id: 'telha', ic: '🏠', n: 'Telha', a: 60 }, { id: 'cano', ic: '🚰', n: 'Cano e torneira', a: 90 },
    { id: 'fio', ic: '🔌', n: 'Fio elétrico', a: 130 }, { id: 'martelo', ic: '🔨', n: 'Martelo', a: 180 }, { id: 'pa', ic: '⛏️', n: 'Picareta', a: 230 },
    { id: 'trena', ic: '📏', n: 'Trena', a: 290 }, { id: 'serrote', ic: '🪚', n: 'Serrote', a: 360 }, { id: 'capacete', ic: '🪖', n: 'Capacete', a: 440 },
    { id: 'luva', ic: '🧤', n: 'Luvas', a: 520 }, { id: 'lampada', ic: '💡', n: 'Lâmpada', a: 620 }, { id: 'chave', ic: '🔧', n: 'Chave inglesa', a: 740 },
    { id: 'escada', ic: '🪜', n: 'Escada', a: 900 },
  ];

  const spr = new Image(); spr.src = '/img/mascote/comemorando.webp';

  // ---------- estado ----------
  let VW = 800, CH = 400, kk = 1, G = null, lastT = 0, gp = 150;
  function newRun() {
    const st = stats();
    return { phase: 'aim', t: 0, m: 0, perfect: false, bx: VW / 2, tx: VW / 2, by: 0, vy: 0, a: 0, w: 0, sq: 0, charges: st.charges, st,
      objs: [], genY: 520, fx: [], trail: [], coins: 0, pops: 0, bounces: 0, perfBounces: 0, maxAlt: 0, restT: 0, boostT: 0, shake: 0, recoil: 0,
      cam: { y: 0 }, flightT: 0, bonusPerfect: 0, hiPop: false, speed: 0, found: [], armed: false, lastHit: -9, hitV: 0, hitDone: true, deco: [] };
  }
  G = newRun();
  const altM = (y) => Math.max(0, (y - R) / M);

  // ---------- geração do céu (tudo lá em cima) ----------
  const BCOL = ['#E53946', '#FAFA1B', '#2D8CFF', '#12A05C', '#FF8A00', '#B14BFF'];
  const lo = () => 40, hi = () => Math.max(120, VW - 40);
  function pickItem(alt) {
    const ok = ITEMS.filter(i => i.a <= alt + 30), w = ok.map(i => (save.album.includes(i.id) || G.found.includes(i.id)) ? 1 : 4), tot = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot; for (let i = 0; i < ok.length; i++) { r -= w[i]; if (r <= 0) return ok[i]; } return ok[0];
  }
  function gen() {
    const horizon = G.cam.y + VH + 1100;
    while (G.genY < horizon) {
      const y = G.genY, alt = y / M, r = Math.random(), x = rnd(lo(), hi());
      let step = rnd(150, 260);
      if (r < .17) { const it = pickItem(alt); G.objs.push({ t: 'item', it, x, y, a: rnd(0, 6) }); }
      else if (r < .45) { const n = 5, dir = Math.random() < .5 ? 1 : -1, sp = Math.min(34, (hi() - lo()) / 6); for (let i = 0; i < n; i++) G.objs.push({ t: 'coin', x: clamp(x + dir * i * sp * .6 - dir * sp * 1.2, lo(), hi()), y: y + i * 38, a: rnd(0, 6) }); step = 280; }
      else if (r < .6) { if (alt < 450) G.objs.push({ t: 'balloon', x, y, col: pickOf(BCOL), ph: rnd(0, 6) }); else G.objs.push({ t: 'orb', x, y, ph: rnd(0, 6) }); }
      else if (r < .66 && alt > 20) { G.objs.push({ t: 'rocket', x, y, ph: rnd(0, 6) }); }
      else if (r < .76 && alt > 500) { G.objs.push({ t: 'ufo', x, y, dir: Math.random() < .5 ? 1 : -1, sp: rnd(26, 60), ph: rnd(0, 6), txt: pickOf(['TOCA DO KANKÃO', 'MATERIAIS DE CONSTRUÇÃO', 'TOCA DO KANKÃO']) }); step = 320; }
      else if (r < .86 && alt > 12 && alt < 260) { G.objs.push({ t: 'bird', x, y, dir: Math.random() < .5 ? 1 : -1, sp: rnd(40, 90), ph: rnd(0, 6) }); }
      else if (r < .9 && alt > 700) { G.objs.push({ t: 'rock', x, y, dir: Math.random() < .5 ? 1 : -1, sp: rnd(18, 40), ph: rnd(0, 6), s: rnd(.8, 1.3) }); }
      // propaganda passando (decoração, sem colisão)
      const dr = Math.random();
      if (dr < .2 && alt > 50 && alt < 320) G.deco.push({ k: 'plane', y: y + rnd(-60, 60), x: rnd(0, VW), dir: Math.random() < .5 ? 1 : -1, sp: rnd(50, 90), txt: pickOf(['TOCA DO KANKÃO', 'MATERIAL DE CONSTRUÇÃO', 'MONSENHOR TABOSA – CE']) });
      else if (dr < .3 && alt > 150 && alt < 480) G.deco.push({ k: 'blimp', y: y + rnd(-60, 60), x: rnd(0, VW), dir: Math.random() < .5 ? 1 : -1, sp: rnd(14, 26), txt: 'TOCA DO KANKÃO' });
      else if (dr < .42 && alt > 380) G.deco.push({ k: 'sat', y: y + rnd(-60, 60), x: rnd(0, VW), dir: Math.random() < .5 ? 1 : -1, sp: rnd(12, 30), txt: pickOf(['TOCA DO KANKÃO', 'MATERIAIS']) });
      G.genY = y + step;
    }
    G.deco = G.deco.filter(d => d.y > G.cam.y - 800);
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
    tick() { tone(880, .06, 'square', .04); },
    boom() { tone(160, .4, 'sawtooth', .12, 40); tone(90, .45, 'square', .08, 30); },
    coin() { tone(1100, .07, 'square', .04); tone(1650, .1, 'square', .04, 0, .05); },
    thump(v) { tone(120, .12, 'sine', clamp(v / 900, .04, .13), 50); },
    boost() { tone(300, .3, 'sawtooth', .07, 900); }, pop() { tone(500, .1, 'triangle', .07, 1100); },
    crash() { tone(110, .2, 'sawtooth', .08, 50); }, buy() { tone(523, .08, 'square', .05); tone(784, .1, 'square', .05, 0, .08); tone(1047, .14, 'square', .05, 0, .16); },
    perfect() { [784, 988, 1319].forEach((f, i) => tone(f, .12, 'triangle', .07, 0, i * .07)); },
    rec() { [659, 784, 988, 1319].forEach((f, i) => tone(f, .14, 'triangle', .07, 0, i * .08)); },
    found() { [880, 1175, 1568].forEach((f, i) => tone(f, .1, 'triangle', .06, 0, i * .06)); },
  };

  // ---------- efeitos ----------
  const part = (x, y, vx, vy, cor, life, s) => { if (G.fx.length < 360) G.fx.push({ k: 'p', x, y, vx, vy, cor, life, max: life, s: s || 4 }); };
  const burst = (x, y, cor, n, v) => { if (reduce) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * (v || 160); part(x, y, Math.cos(a) * s, Math.sin(a) * s, cor, rnd(.3, .6)); } };
  const puff = (x, y, r, cor, life) => { if (G.fx.length < 360) G.fx.push({ k: 'c', x, y, r, cor: cor || '#e9ecff', life: life || .7, max: life || .7, vx: rnd(-30, 30), vy: rnd(10, 60) }); };
  const ring = (x, y, r) => G.fx.push({ k: 'r', x, y, r, life: .35, max: .35 });
  const text = (x, y, txt, cor) => G.fx.push({ k: 't', x, y, txt, cor, life: 1.1, max: 1.1 });
  const shake = (v) => { if (!reduce) G.shake = Math.max(G.shake, v); };

  // ---------- física (só vertical) ----------
  const hitWin = () => clamp(.27 - Math.abs(G.vy) / 9000, .07, .22);
  const tToHit = () => (G.phase === 'fly' && G.vy < -20 ? (G.by - R) / -G.vy : 99);
  function launch() {
    const st = G.st, perfect = G.m >= .86;
    G.perfect = perfect; G.bonusPerfect = perfect ? 10 : 0;
    G.bx = VW / 2; G.tx = G.bx; G.by = 52 + 70; G.vy = st.vmax * (.38 + .62 * G.m) * (perfect ? 1.07 : 1) * 1.12; G.w = rnd(-2, 2);
    G.phase = 'fly'; G.recoil = 1; sfx.boom(); shake(.9);
    for (let i = 0; i < 20; i++) part(G.bx + rnd(-20, 20), G.by, rnd(-120, 120), rnd(60, 320), pickOf(['#fff', '#cfd3ee', '#FAFA1B', '#ff9d3d']), rnd(.4, .8), rnd(4, 9));
    for (let i = 0; i < 7; i++) puff(G.bx + rnd(-16, 16), G.by - 20 + rnd(-10, 10), rnd(14, 26), '#dfe3f5', rnd(.6, 1));
    ring(G.bx, G.by, 40);
    if (perfect) { text(G.bx, G.by + 70, 'LANÇAMENTO PERFEITO!', '#7CFFB0'); sfx.perfect(); }
    save.throws++; persist();
  }
  function perfectFx() { sfx.perfect(); shake(.4); text(G.bx, G.by + 70, 'QUIQUE PERFEITO!', '#7CFFB0'); ring(G.bx, 8, 36); burst(G.bx, 8, '#7CFFB0', 14, 220); G.perfBounces++; }
  function bounceTap() {
    const t = tToHit(), win = hitWin();
    if (t <= .4 && G.vy < 0 && G.by < 760) {
      if (t <= win) { G.armed = true; sfx.tick(); } else { G.armed = false; G.vy *= .9; text(G.bx, G.by + 50, 'Cedo!', '#ff8a8c'); sfx.crash(); }
      return true;
    }
    if (G.flightT - G.lastHit <= win && !G.hitDone) { G.hitDone = true; G.vy = Math.max(G.vy, 0) + Math.min(1000, G.hitV * .6) + 260; perfectFx(); return true; }
    return false;
  }
  function boost() {
    if (G.phase !== 'fly') return;
    if (bounceTap()) return;
    if (G.charges <= 0) return;
    G.charges--; G.vy = Math.max(G.vy, 0) + G.st.boost * 1.15; G.boostT = .5; sfx.boost(); shake(.3);
    for (let i = 0; i < 16; i++) part(G.bx + rnd(-8, 8), G.by - 24, rnd(-70, 70), -rnd(120, 340), pickOf(['#FFB000', '#FAFA1B', '#fff', '#ff6b3d']), rnd(.25, .55), rnd(4, 9));
    for (let i = 0; i < 4; i++) puff(G.bx, G.by - 30, rnd(10, 18), '#cfd3ee', .6);
  }
  function stepFly(dt) {
    const st = G.st;
    G.flightT += dt; G.vy -= GRAV * dt; G.vy *= 1 - st.drag * dt;
    G.by += G.vy * dt; G.a += (G.w - G.a * 2) * dt; G.boostT = Math.max(0, G.boostT - dt); G.sq = Math.max(0, G.sq - dt * 3);
    G.bx += (G.tx - G.bx) * Math.min(1, dt * 7); G.bx = clamp(G.bx, 28, VW - 28);
    G.maxAlt = Math.max(G.maxAlt, G.by);
    if (!G.hiPop && save.bestAlt > 0 && altM(G.by) > save.bestAlt) { G.hiPop = true; text(G.bx, G.by + 60, 'NOVO RECORDE DE ALTURA!', '#7CFFB0'); sfx.rec(); burst(G.bx, G.by, '#7CFFB0', 18, 200); }
    if (G.by <= R) {
      G.by = R;
      if (G.vy < -50) {
        const v = -G.vy; G.vy = v * st.e; G.lastHit = G.flightT; G.hitV = v; G.hitDone = false; G.bounces++; G.sq = clamp(v / 1000, .1, .45); sfx.thump(v);
        if (G.armed) { G.armed = false; G.hitDone = true; G.vy = Math.max(G.vy, v * .98) + 180; perfectFx(); }
        burst(G.bx, 4, '#d5cfbc', Math.min(12, 3 + v / 140), 100); if (v > 300) { ring(G.bx, 6, 30); puff(G.bx, 10, clamp(v / 40, 8, 26), '#d5cfbc', .6); } if (v > 420) shake(clamp(v / 1400, .1, .6));
      } else { G.vy = 0; }
    }
    const mg = st.magnet;
    for (const o of G.objs) {
      if (o.gone) continue;
      if (o.dir) { o.x += o.dir * o.sp * dt; if (o.x < lo() - 40) o.dir = 1; else if (o.x > hi() + 40) o.dir = -1; }
      const dx = G.bx - o.x, dy = G.by - o.y, d2 = dx * dx + dy * dy;
      if (o.t === 'coin' || o.t === 'item') {
        const d = Math.sqrt(d2); if (d < mg * 2.1 && d > 1) { const pull = clamp(1 - d / (mg * 2.1), 0, 1) * 520 * dt; o.x += dx / d * pull; o.y += dy / d * pull; }
        if (d < R + 10 + mg * .35) {
          o.gone = 1;
          if (o.t === 'coin') { G.coins += 1; sfx.coin(); burst(o.x, o.y, '#f0745a', 4, 90); }
          else { const it = o.it, nova = !save.album.includes(it.id); G.coins += 5; if (!G.found.includes(it.id)) G.found.push(it.id); if (nova) { save.album.push(it.id); persist(); text(o.x, o.y + 40, 'NOVO: ' + it.ic + ' ' + it.n + '!', '#7CFFB0'); sfx.found(); } else { text(o.x, o.y + 28, it.ic + ' +5', '#FAFA1B'); sfx.coin(); } burst(o.x, o.y, '#FAFA1B', 10, 150); }
        }
      } else if (o.t === 'balloon') { if (Math.hypot(dx, G.by - (o.y + Math.sin(G.t * 2 + o.ph) * 5)) < 34) { o.gone = 1; G.pops++; G.vy = Math.max(G.vy, 0) + 380; G.coins += 3; sfx.pop(); burst(o.x, o.y, o.col, 14, 170); ring(o.x, o.y, 28); text(o.x, o.y + 24, '+3', '#FAFA1B'); } }
      else if (o.t === 'orb') { if (d2 < 36 * 36) { o.gone = 1; G.pops++; G.vy = Math.max(G.vy, 0) + 520; G.coins += 3; sfx.pop(); burst(o.x, o.y, '#43E0FF', 16, 200); ring(o.x, o.y, 30); text(o.x, o.y + 24, 'IMPULSO!', '#43E0FF'); } }
      else if (o.t === 'rocket') { if (d2 < 36 * 36) { o.gone = 1; G.charges = Math.min(G.st.charges + 2, G.charges + 1); sfx.boost(); burst(o.x, o.y, '#FFB000', 14, 180); text(o.x, o.y + 28, '+1 🚀', '#FFB000'); } }
      else if (o.t === 'ufo') { if (Math.abs(dx) < 46 && Math.abs(dy) < 34) { o.gone = 1; G.pops++; G.vy = Math.max(G.vy, 0) + 760; G.coins += 6; sfx.spring && 0; sfx.perfect(); burst(o.x, o.y, '#7CFFB0', 20, 220); ring(o.x, o.y, 40); text(o.x, o.y + 40, 'ALIEN COMPROU NA TOCA! +6', '#7CFFB0'); } }
      else if (o.t === 'bird') { if (Math.abs(dx) < 24 && Math.abs(dy) < 20) { o.gone = 1; G.vy *= Math.min(.97, st.slow + .1); sfx.crash(); burst(o.x, o.y, '#fff', 10, 140); text(o.x, o.y + 24, 'Pombo!', '#ff8a8c'); } }
      else if (o.t === 'rock') { if (d2 < (28 * o.s + R) * (28 * o.s + R) * .6) { o.gone = 1; G.vy *= st.slow; shake(.5); sfx.crash(); burst(o.x, o.y, '#9a8f86', 14, 180); text(o.x, o.y + 28, '-' + Math.round((1 - st.slow) * 100) + '%', '#ff8a8c'); } }
    }
    G.trail.push({ x: G.bx, y: G.by, a: 1 }); if (G.trail.length > 30) G.trail.shift();
  }
  function finish() {
    G.phase = 'rest'; const alt = Math.max(0, Math.round(altM(G.maxAlt))), earn = G.coins + Math.floor(alt / 5) + G.bonusPerfect + G.perfBounces * 3, novoAlt = alt > save.bestAlt;
    save.money += earn; if (novoAlt) save.bestAlt = alt; save.best = save.bestAlt; persist(); G.res = { alt, earn, novoAlt };
    text(G.bx, G.by + 60, 'Parou!', '#fff'); setTimeout(showResult, 800);
  }
  function showResult() {
    if (G.phase !== 'rest' || G.resShown) return; G.resShown = true;
    const r = G.res;
    $('resDist').textContent = r.alt + ' m';
    $('resRec').innerHTML = r.novoAlt && r.alt > 0 ? '<span>🏆 <b>Novo recorde de altura!</b></span>' : `<span>Recorde: <b>${save.bestAlt} m</b> de altura</span>`;
    $('resStats').innerHTML = `<span>🧱 <b>${G.coins}</b> tijolinhos</span><span>🎈 <b>${G.pops}</b> impulsos</span><span>🦘 <b>${G.bounces}</b> quicadas (${G.perfBounces} perfeitas)</span>`;
    const alb = ITEMS.map(i => save.album.includes(i.id) ? `<span title="${i.n}" style="font-size:20px">${i.ic}</span>` : '<span style="opacity:.35;font-size:20px">❔</span>').join('');
    $('resEarn').innerHTML = `<span>Você ganhou <b>${r.earn}</b> 🧱</span><span>Coleção de materiais: <b>${save.album.length}/${ITEMS.length}</b> ${alb}</span>`;
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(`Subi o Kankão a ${r.alt} metros de altura no Arremesso do Kankão, da Toca do Kankão! Consegue passar? ${location.origin}/jogo`);
    $('res').hidden = false; updateBar(); setTimeout(() => $('again').focus({ preventScroll: true }), 50);
  }

  // ---------- atualização ----------
  function update(dt) {
    G.t += dt;
    const c = G.cam, ph = G.phase;
    if (ph === 'aim') G.m = tri(G.t * .85 + .3);
    else if (ph === 'fly') {
      for (let i = 0; i < 2; i++) stepFly(dt / 2);
      G.speed = Math.abs(G.vy);
      if (G.by <= R + .5 && Math.abs(G.vy) < 30) { G.restT += dt; if (G.restT > .7) finish(); } else G.restT = 0;
      if (G.flightT > 240) finish();
    }
    G.recoil = Math.max(0, G.recoil - dt * 4); G.shake = Math.max(0, G.shake - dt * 2.6);
    for (const f of G.fx) {
      f.life -= dt;
      if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 520 * dt; } else if (f.k === 'c') { f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 26; } else if (f.k === 't') f.y += 40 * dt;
    }
    G.fx = G.fx.filter(f => f.life > 0);
    for (const t of G.trail) t.a -= dt * 2; G.trail = G.trail.filter(t => t.a > 0);
    for (const d of G.deco) { d.x += d.dir * d.sp * dt; const w = VW + 300; if (d.x > w - 150) d.x = -150; if (d.x < -150) d.x = w - 150; }
    if (G.objs.length > 220 || (G.objs[0] && G.objs[0].y < c.y - 900)) G.objs = G.objs.filter(o => !o.gone && o.y > c.y - 800);
    const falling = ph === 'fly' && G.vy < 0, look = ph === 'fly' ? clamp(G.vy * .3, -520, 300) : 0;
    const ty = ph === 'fly' || ph === 'rest' ? Math.max(0, G.by + look - VH * .5) : 0;
    c.y += (ty - c.y) * Math.min(1, dt * (falling ? 8 : 5)); if (ph === 'fly' && c.y > G.by - 80) c.y = Math.max(0, G.by - 80);
    gen();
  }

  // ---------- cenário por altitude ----------
  const SKY = [
    [0, ['#2D2DFF', '#6F86FF', '#BFD0FF']], [120, ['#1865d8', '#79c9ff', '#fff1b8']], [260, ['#40208f', '#ff6f6a', '#ffd08a']],
    [450, ['#14145c', '#2a2a8a', '#5b4bb5']], [700, ['#05052a', '#0a0a3c', '#17175f']], [1300, ['#0a0220', '#2a0a46', '#4a1257']],
  ];
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixa = (A, B, t) => A.map((v, i) => Math.round(v + (B[i] - v) * t));
  const rgb = (c, a) => a == null ? `rgb(${c.join(',')})` : `rgba(${c.join(',')},${a})`;
  function skyAt(alt) { let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++; const [a0, c0] = SKY[i], [a1, c1] = SKY[i + 1], t = clamp((alt - a0) / (a1 - a0), 0, 1); return [0, 1, 2].map(k => mixa(hex(c0[k]), hex(c1[k]), t)); }
  const stars = Array.from({ length: 110 }, () => [Math.random(), Math.random(), rnd(.7, 2.3), rnd(0, 6.28)]);
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const BODIES = [
    { a: 560, x: .78, r: 46, k: 'lua' }, { a: 850, x: .22, r: 54, k: 'anel' }, { a: 1200, x: .7, r: 70, k: 'marte' }, { a: 1650, x: .3, r: 90, k: 'kankao' },
  ];
  const BLD = [
    { x: .0, w: .24, h: 1250, col: '#6f77d8' }, { x: .27, w: .36, h: 1900, toka: 1 }, { x: .67, w: .3, h: 1100, depot: 1 },
  ];
  const FAR = [[.02, .12, 700, '#8b95e8'], [.16, .14, 1050, '#7f89e0'], [.34, .1, 760, '#98a1ec'], [.5, .15, 1250, '#7a84dc'], [.68, .12, 880, '#8f98ea'], [.83, .15, 1000, '#7f89e0']];

  function windows(g, x, top, w, h, f, lit) { const gx = 14 * f; for (let wy = top + 14 * f; wy < top + h - 20 * f; wy += 22 * f) for (let wx = x + 8 * f; wx < x + w - 14 * f; wx += gx + 4 * f) { const on = hash(wx * .13 + wy * .07) > .55; g.fillStyle = lit && on ? 'rgba(255,230,120,.9)' : 'rgba(0,0,50,.2)'; g.fillRect(wx, wy, 8 * f, 11 * f); } }
  function drawBuildings(g, c, gy0, alt) {
    const lit = alt > 70;
    for (const [fx, fw, fh, col] of FAR) { const f = .45, base = gy0 + c.y * f, x = fx * VW, w = fw * VW, top = base - fh; if (top > VH) continue; g.fillStyle = col; g.fillRect(x, top, w, fh); windows(g, x, top, w, fh, .8, lit); }
    for (const b of BLD) {
      const f = .8, base = gy0 + c.y * f, x = b.x * VW, w = b.w * VW, top = base - b.h; if (top > VH) continue;
      if (b.toka) {
        const bg = g.createLinearGradient(x, 0, x + w, 0); bg.addColorStop(0, '#2D2DFF'); bg.addColorStop(1, '#1717AD'); g.fillStyle = bg; g.fillRect(x, top, w, b.h);
        g.fillStyle = '#FAFA1B'; for (let y = base - 130; y > top + 30; y -= 190) g.fillRect(x, y, w, 12);
        g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = base - 200; y > top + 40; y -= 190) for (let k = 0; k < 4; k++) g.fillRect(x + 10 + k * (w - 20) / 4, y - 70, (w - 20) / 4 - 8, 60);
        // letreiro vertical gigante
        const sx = x + w * .5; g.save(); g.translate(sx, base - b.h * .55); g.rotate(-Math.PI / 2); g.fillStyle = '#FAFA1B'; g.font = `900 ${Math.min(46, w * .26)}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('TOCA DO KANKÃO', 0, 0); g.restore();
        g.fillStyle = '#FAFA1B'; rr(g, x - 6, top - 46, w + 12, 46, 8); g.fill(); g.fillStyle = '#0E0F2B'; g.textAlign = 'center'; g.font = `900 ${Math.min(22, w * .1)}px Montserrat,sans-serif`; g.fillText('TOCA DO KANKÃO', x + w / 2, top - 22); g.font = `700 ${Math.min(11, w * .05)}px Montserrat,sans-serif`; g.fillText('materiais de construção', x + w / 2, top - 8);
        g.fillStyle = '#FAFA1B'; g.fillRect(x + w / 2 - 2, top - 90, 4, 44); g.fillRect(x + w / 2 - 22, top - 90, 44, 4);
        g.fillStyle = '#0B0B45'; g.fillRect(x + w * .35, base - 70, w * .3, 70); g.fillStyle = '#C70104'; g.fillRect(x + w * .3, base - 84, w * .4, 14);
      } else if (b.depot) {
        g.fillStyle = '#d98a2b'; g.fillRect(x, top, w, b.h); g.fillStyle = '#0E0F2B'; g.font = `900 ${Math.min(18, w * .12)}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('DEPÓSITO', x + w / 2, top + 36); windows(g, x, top + 50, w, b.h - 50, 1, lit);
        g.fillStyle = '#FAFA1B'; for (let k = 0; k < 4; k++) g.fillRect(x + 6 + k * (w / 4), base - 50, w / 4 - 12, 50);
      } else { g.fillStyle = b.col; g.fillRect(x, top, w, b.h); windows(g, x, top, w, b.h, 1, lit); g.fillStyle = '#FAFA1B'; g.fillRect(x + w * .5 - 2, top - 70, 4, 70); g.fillRect(x - 10, top - 70, w * .8, 4); g.fillStyle = '#C70104'; g.fillRect(x + w * .8 - 6, top - 66, 10, 12); }
    }
  }
  function body(g, b, X, Y, a) {
    g.save(); g.globalAlpha = a; const r = b.r;
    if (b.k === 'lua') { g.fillStyle = '#e9e6d8'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(150,150,140,.5)'; for (const [dx, dy, rr2] of [[-.3, -.2, .18], [.25, .1, .22], [-.1, .4, .12], [.4, -.35, .1]]) { g.beginPath(); g.arc(X + dx * r, Y + dy * r, rr2 * r, 0, 7); g.fill(); } }
    else if (b.k === 'anel') { const pg = g.createRadialGradient(X - r * .3, Y - r * .3, 4, X, Y, r); pg.addColorStop(0, '#ffcf8a'); pg.addColorStop(1, '#9c3a6a'); g.fillStyle = pg; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,225,170,.8)'; g.lineWidth = 7; g.beginPath(); g.ellipse(X, Y, r * 1.7, r * .35, -.3, 0, 7); g.stroke(); }
    else if (b.k === 'marte') { const pg = g.createRadialGradient(X - r * .3, Y - r * .3, 4, X, Y, r); pg.addColorStop(0, '#ff9a6a'); pg.addColorStop(1, '#8a2a14'); g.fillStyle = pg; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(80,20,10,.3)'; g.beginPath(); g.arc(X + r * .2, Y + r * .1, r * .25, 0, 7); g.fill(); }
    else { const pg = g.createRadialGradient(X - r * .3, Y - r * .3, 4, X, Y, r); pg.addColorStop(0, '#6f86ff'); pg.addColorStop(1, '#1717AD'); g.fillStyle = pg; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.strokeStyle = '#FAFA1B'; g.lineWidth = 8; g.beginPath(); g.ellipse(X, Y, r * 1.6, r * .3, -.25, 0, 7); g.stroke(); g.fillStyle = '#FAFA1B'; g.font = `900 ${r * .42}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText('TK', X, Y + r * .15); g.font = `800 ${r * .15}px Montserrat,sans-serif`; g.fillText('PLANETA KANKÃO', X, Y + r * .42); }
    g.restore();
  }
  function cloud(g, X, Y, s) { for (const [dx, dy, r] of [[-30, 4, 16], [-10, -6, 22], [16, -4, 24], [38, 4, 15], [4, 8, 18]]) { g.beginPath(); g.arc(X + dx * s, Y + dy * s, r * s, 0, 7); g.fill(); } }

  function draw() {
    const g = ctx; g.setTransform(kk, 0, 0, kk, 0, 0);
    const c = G.cam, sy = (y) => VH - gp - (y - c.y), gy = sy(0), alt = (c.y + VH / 2) / M, space = clamp((alt - 380) / 330, 0, 1);
    const sk = skyAt(alt), sg = g.createLinearGradient(0, 0, 0, VH); sg.addColorStop(0, rgb(sk[0])); sg.addColorStop(.6, rgb(sk[1])); sg.addColorStop(1, rgb(sk[2])); g.fillStyle = sg; g.fillRect(0, 0, VW, VH);
    if (space > 0) { g.fillStyle = '#fff'; for (const [x, y, r, p] of stars) { g.globalAlpha = space * (.45 + .55 * Math.sin(G.t * 2 + p)); g.fillRect(x * VW, ((y * VH * 1.3 + c.y * .05) % VH), r, r); } g.globalAlpha = 1; }
    if (alt > 900) { for (const [x, y, col] of [[.2, .3, '120,60,200'], [.75, .65, '40,120,220'], [.5, .15, '220,60,140']]) { const X = x * VW, Y = ((y * VH + c.y * .08) % (VH * 1.2)), ng = g.createRadialGradient(X, Y, 10, X, Y, 190); ng.addColorStop(0, `rgba(${col},${.22 * clamp((alt - 900) / 300, 0, 1)})`); ng.addColorStop(1, `rgba(${col},0)`); g.fillStyle = ng; g.fillRect(X - 190, Y - 190, 380, 380); } }
    if (alt < 330) { const sxp = VW * .8, syp = 80 - c.y * .03, a = 1 - space; if (syp > -40) { const gl = g.createRadialGradient(sxp, syp, 6, sxp, syp, 120); gl.addColorStop(0, `rgba(255,244,190,${.85 * a})`); gl.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = gl; g.fillRect(sxp - 130, syp - 130, 260, 260); g.fillStyle = `rgba(255,251,214,${a})`; g.beginPath(); g.arc(sxp, syp, 26, 0, 7); g.fill(); } }
    for (const b of BODIES) { const Y = VH - gp - (b.a * M - c.y) * .35; if (Y > -150 && Y < VH + 150) body(g, b, b.x * VW, Y, clamp(space * 1.4, 0, 1)); }
    // nuvens passando (em altitudes reais)
    if (alt < 560) { g.fillStyle = `rgba(255,255,255,${(.8 * (1 - clamp((alt - 300) / 260, 0, 1)) * (1 - 0)).toFixed(3)})`; const lo0 = Math.floor((c.y - 200) / 190), hi0 = Math.floor((c.y + VH + 200) / 190); for (let i = Math.max(lo0, 12); i <= hi0; i++) { for (let k = 0; k < 2; k++) { const h = hash(i * 7 + k * 31), X = ((h * VW * 1.6 + G.t * (6 + h * 9) * (k ? 1 : -1)) % (VW + 200) + VW + 200) % (VW + 200) - 100, Y = sy(i * 190 + h * 120); cloud(g, X, Y, 1.1 + h); } } }
    // prédios temáticos Toca do Kankão (pés no chão)
    if (c.y < 2400) drawBuildings(g, c, VH - gp, (c.y + VH / 2) / M);
    // chão
    if (gy < VH + 4) {
      const gg = g.createLinearGradient(0, gy, 0, VH); gg.addColorStop(0, '#565a96'); gg.addColorStop(.25, '#3a3d7a'); gg.addColorStop(1, '#1b1c4f'); g.fillStyle = gg; g.fillRect(0, gy, VW, VH - gy + 2);
      g.save(); g.beginPath(); g.rect(0, gy, VW, 14); g.clip(); g.fillStyle = '#FAFA1B'; g.fillRect(0, gy, VW, 14); g.fillStyle = '#0E0F2B'; for (let x = -28; x < VW + 28; x += 28) { g.beginPath(); g.moveTo(x, gy + 14); g.lineTo(x + 14, gy + 14); g.lineTo(x + 28, gy); g.lineTo(x + 14, gy); g.fill(); } g.restore();
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, gy + 14, VW, 3); g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < VW / 120 + 1; i++) g.fillRect(i * 120, gy + 34, 54, 4);
    }
    g.save(); const sh = G.shake * 6; if (sh) g.translate(rnd(-sh, sh), rnd(-sh, sh));
    // propaganda passando
    for (const d of G.deco) { const Y = sy(d.y); if (Y < -90 || Y > VH + 90) continue; drawDeco(g, d, d.x - 150, Y); }
    // régua de altura
    g.font = '700 11px Montserrat,sans-serif'; g.textAlign = 'left'; for (let h = 50; h < 5000; h += 50) { const y = sy(h * M); if (y < -10) continue; if (y > VH - gp) break; g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(h + ' m', 8, y - 4); }
    if (save.bestAlt > 0) { const y = sy(save.bestAlt * M + R); if (y > -10 && y < VH) { g.strokeStyle = 'rgba(124,255,176,.9)'; g.setLineDash([8, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); g.setLineDash([]); g.fillStyle = '#7CFFB0'; g.font = '800 12px Montserrat,sans-serif'; g.textAlign = 'right'; g.fillText('SEU RECORDE ' + save.bestAlt + ' m', VW - 8, y - 5); } }
    for (const o of G.objs) { if (o.gone) continue; const Y = sy(o.y); if (Y < -80 || Y > VH + 80) continue; drawObj(g, o, o.x, Y); }
    drawCannon(g, gy);
    if (G.trail.length > 2) { g.lineCap = 'round'; const hot = G.boostT > 0; for (let i = 1; i < G.trail.length; i++) { const a = G.trail[i - 1], b = G.trail[i], al = Math.max(0, b.a); g.strokeStyle = hot ? `rgba(255,170,60,${al * .5})` : `rgba(210,225,255,${al * .4})`; g.lineWidth = 6 + i * .6; g.beginPath(); g.moveTo(a.x, sy(a.y)); g.lineTo(b.x, sy(b.y)); g.stroke(); g.strokeStyle = `rgba(255,255,255,${al * .75})`; g.lineWidth = 2 + i * .2; g.beginPath(); g.moveTo(a.x, sy(a.y)); g.lineTo(b.x, sy(b.y)); g.stroke(); } }
    if (G.phase === 'aim') {
      const peak = (G.st.vmax * (.38 + .62 * G.m) * 1.12) ** 2 / (2 * GRAV); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 1; i <= 30; i++) { const yy = 122 + peak * i / 30 * (i / 30 < 1 ? 1 : 1); const Y = sy(yy); if (Y < -10) break; g.beginPath(); g.arc(VW / 2, Y, Math.max(1.2, 3.6 - i * .08), 0, 7); g.fill(); }
      const apx = sy(122 + peak); if (apx > 70) { g.font = '800 12px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(11,11,69,.9)'; g.fillStyle = '#7CFFB0'; const tt = '≈ ' + Math.round(peak / M) + ' m'; g.strokeText(tt, VW / 2 + 40, apx); g.fillText(tt, VW / 2 + 40, apx); }
      drawBuddy(g, VW / 2, sy(52 + 52), 0, .9, 1, 1);
    } else {
      const sp = G.speed, st = clamp(sp / 1900, 0, .3), sqx = 1 - st * .6 + G.sq * .6, sqy = 1 + st - G.sq * .5, bsx = G.bx, bsy = sy(G.by);
      const sA = clamp(1 - G.by / 900, .1, .5); if (gy < VH + 20) { g.fillStyle = `rgba(0,0,0,${sA * .6})`; g.beginPath(); g.ellipse(bsx + 4, gy + 3, 24 * clamp(1 - G.by / 2200, .35, 1), 5, 0, 0, 7); g.fill(); }
      if (G.phase === 'fly' && sp > 750) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; const dir = G.vy > 0 ? 1 : -1; for (let i = 0; i < 9; i++) { const rx = (i * 61 + 20) % VW, ry = ((i * 97 + G.t * 900 * dir) % VH + VH) % VH, L = clamp(sp / 18, 20, 90); g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx, ry + dir * L * .8); g.stroke(); } }
      if (G.boostT > 0) { const k2 = G.boostT / .5, fx = bsx, fy = bsy + 36, fg = g.createRadialGradient(fx, fy, 2, fx, fy, 40 * k2 + 8); fg.addColorStop(0, 'rgba(255,255,200,.95)'); fg.addColorStop(.4, 'rgba(255,160,40,.8)'); fg.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, 40 * k2 + 8, 0, 7); g.fill(); }
      const th = tToHit();
      if (th <= .45 && G.by < 760 && gy < VH + 10) { const win = hitWin(), k = clamp(th / .45, 0, 1), rr0 = 16 + 70 * k; g.save(); g.lineWidth = 4; g.strokeStyle = th <= win ? '#7CFFB0' : 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(bsx, gy + 3, rr0, rr0 * .22, 0, 0, 7); g.stroke(); const rw = 16 + 70 * win / .45; g.strokeStyle = 'rgba(124,255,176,.9)'; g.setLineDash([4, 4]); g.beginPath(); g.ellipse(bsx, gy + 3, rw, rw * .22, 0, 0, 7); g.stroke(); g.restore(); }
      drawBuddy(g, bsx, bsy, G.a * .3, 1, sqx, sqy, G.phase === 'rest');
    }
    for (const p of G.fx) {
      const a = Math.max(0, p.life / p.max), X = p.x, Y = sy(p.y);
      if (p.k === 'p') { g.globalAlpha = a; g.fillStyle = p.cor; g.fillRect(X - p.s / 2, Y - p.s / 2, p.s, p.s); g.globalAlpha = 1; }
      else if (p.k === 'c') { g.globalAlpha = a * .6; g.fillStyle = p.cor; g.beginPath(); g.arc(X, Y, p.r, 0, 7); g.fill(); g.globalAlpha = 1; }
      else if (p.k === 'r') { const t = 1 - a; g.globalAlpha = a * .8; g.strokeStyle = '#fff'; g.lineWidth = 3 * a + 1; g.beginPath(); g.ellipse(X, Y, p.r + t * 70, (p.r + t * 70) * .5, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
      else { g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = p.cor; g.font = '900 17px Montserrat,sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(11,11,69,.9)'; const tx = clamp(X, 90, VW - 90); g.strokeText(p.txt, tx, Y); g.fillText(p.txt, tx, Y); g.globalAlpha = 1; }
    }
    g.restore();
    const vg = g.createRadialGradient(VW / 2, VH / 2, VH * .45, VW / 2, VH / 2, Math.max(VW, VH) * .75); vg.addColorStop(0, 'rgba(0,0,30,0)'); vg.addColorStop(1, 'rgba(0,0,30,.3)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    hud(g);
  }
  function drawObj(g, o, x, y) {
    if (o.t === 'coin') { const w = 13 * (.78 + .22 * Math.cos(G.t * 4 + o.a)), h = 8.5; const bg = g.createLinearGradient(0, y - h, 0, y + h); bg.addColorStop(0, '#f0745a'); bg.addColorStop(1, '#b8402c'); g.fillStyle = bg; rr(g, x - w, y - h, w * 2, h * 2, 2); g.fill(); g.strokeStyle = '#7d2a1c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - w + 2, y - h + 1.5, w * 2 - 4, 1.8); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - w * .34, y - h * .1, 1.6, h * 1.05); g.fillRect(x + w * .33, y - h * .1, 1.6, h * 1.05); }
    else if (o.t === 'item') { const bob = Math.sin(G.t * 3 + o.a) * 4, new_ = !save.album.includes(o.it.id), gl = g.createRadialGradient(x, y + bob, 4, x, y + bob, 34); gl.addColorStop(0, new_ ? 'rgba(124,255,176,.75)' : 'rgba(255,240,150,.55)'); gl.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = gl; g.fillRect(x - 36, y + bob - 36, 72, 72); g.font = '30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.it.ic, x, y + bob); g.textBaseline = 'alphabetic'; if (new_) { g.fillStyle = '#7CFFB0'; g.font = '900 10px Montserrat,sans-serif'; g.fillText('NOVO', x, y + bob - 26); } }
    else if (o.t === 'balloon') { const yy = y + Math.sin(G.t * 2 + o.ph) * 5; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, yy + 26); g.quadraticCurveTo(x + 7, yy + 42, x, yy + 58); g.stroke(); const bg = g.createRadialGradient(x - 6, yy - 8, 2, x, yy, 26); bg.addColorStop(0, '#fff'); bg.addColorStop(.18, o.col); bg.addColorStop(1, '#00000055'); g.fillStyle = o.col; g.beginPath(); g.ellipse(x, yy, 17, 22, 0, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.ellipse(x, yy, 17, 22, 0, 0, 7); g.fill(); g.fillStyle = o.col; g.beginPath(); g.moveTo(x - 4, yy + 29); g.lineTo(x + 4, yy + 29); g.lineTo(x, yy + 21); g.fill(); }
    else if (o.t === 'orb') { const p = 1 + Math.sin(G.t * 5 + o.ph) * .12, gl = g.createRadialGradient(x, y, 2, x, y, 34 * p); gl.addColorStop(0, 'rgba(255,255,255,.95)'); gl.addColorStop(.35, 'rgba(67,224,255,.8)'); gl.addColorStop(1, 'rgba(67,224,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 34 * p, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 16px sans-serif'; g.textAlign = 'center'; g.fillText('⬆', x, y + 6); }
    else if (o.t === 'rocket') { const bob = Math.sin(G.t * 3 + o.ph) * 4; g.font = '30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚀', x, y + bob); g.textBaseline = 'alphabetic'; }
    else if (o.t === 'ufo') { const yy = y + Math.sin(G.t * 2 + o.ph) * 6; g.strokeStyle = 'rgba(124,255,176,.35)'; g.lineWidth = 1; const bw = 120, bx = x - o.dir * 70 - bw / 2; g.fillStyle = '#FAFA1B'; rr(g, bx, yy - 8, bw, 18, 4); g.fill(); g.fillStyle = '#0E0F2B'; g.font = `900 ${o.txt.length > 16 ? 7 : 9}px Montserrat,sans-serif`; g.textAlign = 'center'; g.fillText(o.txt, bx + bw / 2, yy + 4); g.beginPath(); g.moveTo(x - o.dir * 14, yy); g.lineTo(bx + (o.dir > 0 ? bw : 0), yy); g.stroke(); const sg = g.createLinearGradient(0, yy - 10, 0, yy + 14); sg.addColorStop(0, '#e4e8ff'); sg.addColorStop(1, '#7a82b8'); g.fillStyle = sg; g.beginPath(); g.ellipse(x, yy + 4, 38, 11, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(124,255,176,.8)'; g.beginPath(); g.arc(x, yy - 2, 16, Math.PI, 0); g.fill(); g.fillStyle = '#2a8a4a'; g.beginPath(); g.arc(x, yy - 5, 6, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(x - 2, yy - 6, 1.2, 0, 7); g.arc(x + 2, yy - 6, 1.2, 0, 7); g.fill(); for (let k = -2; k <= 2; k++) { g.fillStyle = `hsl(${(G.t * 200 + k * 60) % 360},90%,65%)`; g.beginPath(); g.arc(x + k * 13, yy + 8, 2.2, 0, 7); g.fill(); } }
    else if (o.t === 'bird') { const yy = y + Math.sin(G.t * 6 + o.ph) * 3, fl = Math.sin(G.t * 14 + o.ph) * 8; g.strokeStyle = '#e9e9f2'; g.fillStyle = '#e9e9f2'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 16, yy - fl); g.quadraticCurveTo(x - 6, yy - 6, x, yy); g.quadraticCurveTo(x + 6, yy - 6, x + 16, yy - fl); g.stroke(); g.beginPath(); g.ellipse(x, yy + 2, 8, 6, 0, 0, 7); g.fill(); g.fillStyle = '#FAFA1B'; g.beginPath(); g.moveTo(x + o.dir * 8, yy); g.lineTo(x + o.dir * 15, yy + 2); g.lineTo(x + o.dir * 8, yy + 4); g.fill(); }
    else if (o.t === 'rock') { g.save(); g.translate(x, y); g.rotate(G.t * .6 + o.ph); g.fillStyle = '#8c8279'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, r = (22 + (i % 3) * 5) * o.s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(5 * o.s, 4 * o.s, 7 * o.s, 0, 7); g.fill(); g.restore(); }
  }
  function drawDeco(g, d, x, y) {
    g.save(); g.globalAlpha = .95;
    if (d.k === 'plane') { const f = d.dir; g.translate(x + 150, y); g.scale(f, 1); g.fillStyle = '#e8ecff'; g.beginPath(); g.ellipse(0, 0, 28, 7, 0, 0, 7); g.fill(); g.fillStyle = '#b9c2ee'; g.beginPath(); g.moveTo(-4, 0); g.lineTo(-18, -12); g.lineTo(-10, 0); g.fill(); g.beginPath(); g.moveTo(-26, -2); g.lineTo(-32, -12); g.lineTo(-22, -2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-28, 2); g.lineTo(-52, 2); g.stroke(); g.fillStyle = '#FAFA1B'; rr(g, -150, -2, 96, 20, 4); g.fill(); g.scale(f, 1); g.fillStyle = '#0E0F2B'; g.font = '900 9px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText(f > 0 ? d.txt : d.txt, f > 0 ? -102 : 102 + 0, f > 0 ? 11 : 11); }
    else if (d.k === 'blimp') { g.translate(x + 150, y); const f = d.dir; const bg = g.createLinearGradient(0, -22, 0, 22); bg.addColorStop(0, '#6f86ff'); bg.addColorStop(1, '#1717AD'); g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, 62, 20, 0, 0, 7); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(-40, -3, 80, 7); g.fillStyle = '#0E0F2B'; g.font = '900 9px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText(d.txt, 0, 12); g.fillStyle = '#1717AD'; g.beginPath(); g.moveTo(f * -58, 0); g.lineTo(f * -76, -14); g.lineTo(f * -76, 14); g.fill(); g.fillStyle = '#0B0B45'; rr(g, -10, 20, 20, 7, 3); g.fill(); }
    else { g.translate(x + 150, y); g.fillStyle = '#9aa3d8'; g.fillRect(-12, -9, 24, 18); g.fillStyle = '#2a4aff'; g.fillRect(-48, -7, 32, 14); g.fillRect(16, -7, 32, 14); g.strokeStyle = '#FAFA1B'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-48 + i * 11, -7); g.lineTo(-48 + i * 11, 7); g.moveTo(16 + i * 11, -7); g.lineTo(16 + i * 11, 7); g.stroke(); } g.fillStyle = '#FAFA1B'; rr(g, -34, 12, 68, 13, 3); g.fill(); g.fillStyle = '#0E0F2B'; g.font = '900 7.5px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText(d.txt, 0, 22); }
    g.restore();
  }
  function drawCannon(g, gy) {
    const px = VW / 2, py = gy - 52, rec = G.recoil * 12;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(px + 4, gy + 3, 56, 6, 0, 0, 7); g.fill();
    for (const dx of [-24, 24]) { g.fillStyle = '#0E0F2B'; g.beginPath(); g.arc(px + dx, gy - 15, 15, 0, 7); g.fill(); g.fillStyle = '#C8C5B8'; g.beginPath(); g.arc(px + dx, gy - 15, 8, 0, 7); g.fill(); g.strokeStyle = '#0E0F2B'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(px + dx, gy - 15); g.lineTo(px + dx + Math.cos(a) * 8, gy - 15 + Math.sin(a) * 8); g.stroke(); } }
    const bg = g.createLinearGradient(0, gy - 50, 0, gy - 16); bg.addColorStop(0, '#3b3bff'); bg.addColorStop(1, '#1717AD'); g.fillStyle = bg; rr(g, px - 42, gy - 50, 84, 32, 8); g.fill(); g.fillStyle = '#FAFA1B'; g.fillRect(px - 42, gy - 36, 84, 7); g.fillStyle = '#0E0F2B'; g.font = '900 7px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText('TOCA KANKÃO', px, gy - 31);
    g.save(); g.translate(px, py); g.rotate(-Math.PI / 2); g.translate(-rec, 0);
    const bb = g.createLinearGradient(0, -18, 0, 18); bb.addColorStop(0, '#6d6dff'); bb.addColorStop(.45, '#2D2DFF'); bb.addColorStop(1, '#1717AD'); g.fillStyle = bb; rr(g, -14, -18, 84, 36, 9); g.fill();
    g.fillStyle = '#FAFA1B'; g.fillRect(40, -19, 8, 38); g.fillRect(60, -19, 8, 38); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-6, -13, 44, 4); g.fillStyle = '#0B0B45'; g.beginPath(); g.ellipse(70, 0, 5, 18, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#1717AD'; g.beginPath(); g.arc(px, py, 15, 0, 7); g.fill(); g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(px, py, 6.5, 0, 7); g.fill();
  }
  function drawBuddy(g, x, y, rot, z, sqx, sqy, dizzy) {
    const im = spr.complete && spr.naturalWidth ? spr : null, h = 84 * z, w = im ? h * im.naturalWidth / im.naturalHeight : 60 * z;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sqx, sqy);
    if (im) { g.shadowColor = 'rgba(255,255,255,.55)'; g.shadowBlur = 10 * z; g.drawImage(im, -w / 2, -h * .56, w, h); } else { g.fillStyle = '#FAFA1B'; g.beginPath(); g.arc(0, 0, 22 * z, 0, 7); g.fill(); }
    g.restore();
    if (dizzy) { g.font = `${18 * z}px sans-serif`; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = G.t * 4 + i * 2.1; g.fillText('⭐', x + Math.cos(a) * 28 * z, y - 46 * z + Math.sin(a) * 7 * z); } }
  }
  function pill(g, x, y, w, h, a) { g.fillStyle = `rgba(11,11,69,${a || .62})`; rr(g, x, y, w, h, h / 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.stroke(); }
  function hud(g) {
    const ph = G.phase, altNow = Math.round(altM(G.by));
    pill(g, 8, 8, 116, 32); const cg = g.createLinearGradient(0, 17, 0, 29); cg.addColorStop(0, '#f0745a'); cg.addColorStop(1, '#b8402c'); g.fillStyle = cg; rr(g, 18, 18, 17, 12, 2.5); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '800 16px Montserrat,sans-serif'; g.fillText(String(save.money + (ph === 'fly' ? G.coins : 0)), 44, 31);
    g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(11,11,69,.9)';
    if (ph === 'fly' || ph === 'rest') {
      pill(g, 8, 46, 116, 24); g.textAlign = 'left'; g.fillStyle = '#FAFA1B'; g.font = '800 12px Montserrat,sans-serif'; g.fillText('+' + G.coins + ' nesta subida', 18, 62);
      g.textAlign = 'center'; const oy = VW < 420 ? 66 : 0; g.lineWidth = 6; g.font = '900 38px Montserrat,sans-serif'; g.strokeText(altNow + ' m', VW / 2, 46 + oy); g.fillStyle = '#FAFA1B'; g.fillText(altNow + ' m', VW / 2, 46 + oy);
      g.font = '800 12px Montserrat,sans-serif'; g.lineWidth = 4; const z2 = altNow < 80 ? 'Cidade' : altNow < 200 ? 'Céu azul' : altNow < 350 ? 'Pôr do sol' : altNow < 600 ? 'Estratosfera' : altNow < 1000 ? 'Espaço' : 'Planeta Kankão'; g.strokeText(z2, VW / 2, 64 + oy); g.fillStyle = '#fff'; g.fillText(z2, VW / 2, 64 + oy);
    }
    if (ph === 'fly' && VH - gp + G.cam.y > VH + 4) { const dg = Math.max(0, Math.round((G.by - R) / M)); g.font = '800 13px Montserrat,sans-serif'; g.lineWidth = 4; g.fillStyle = G.vy < 0 ? '#7CFFB0' : '#fff'; const t = '⬇ chão a ' + dg + ' m'; g.strokeText(t, VW / 2, VH - 50); g.fillText(t, VW / 2, VH - 50); }
    if (ph === 'fly') {
      const n = G.st.charges + 2; for (let i = 0; i < G.st.charges; i++) { g.globalAlpha = i < G.charges ? 1 : .25; g.font = '24px sans-serif'; g.textAlign = 'center'; g.fillText('🚀', VW - 26 - i * 32, VH - 22); } g.globalAlpha = 1; void n;
      if (G.flightT < 7) { g.font = '800 14px Montserrat,sans-serif'; g.fillStyle = '#fff'; g.lineWidth = 5; g.textAlign = 'center'; const t = VW < 420 ? 'Arraste · toque no quique certo' : 'Arraste para os lados · toque no quique certo!'; g.strokeText(t, VW / 2, VH - 22); g.fillText(t, VW / 2, VH - 22); }
    }
    if (ph === 'aim') {
      g.textAlign = 'center'; g.lineWidth = 5; g.fillStyle = '#fff'; const top = VW < 420 ? 190 : 112;
      g.font = '800 16px Montserrat,sans-serif'; const msg = 'Toque para lançar pra CIMA!'; g.strokeText(msg, VW / 2, top + 28); g.fillText(msg, VW / 2, top + 28);
      const bw = Math.min(320, VW - 60), bx = VW / 2 - bw / 2, by = top - 18;
      pill(g, bx - 6, by - 6, bw + 12, 30, .75);
      const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#ff4d52'); gr.addColorStop(.55, '#FAFA1B'); gr.addColorStop(1, '#7CFFB0'); g.fillStyle = gr; rr(g, bx, by, bw, 18, 9); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(bx + bw * .86, by, bw * .14, 18); g.fillStyle = '#0E0F2B'; g.font = '800 10px Montserrat,sans-serif'; g.fillText('PERFEITO', bx + bw * .93, by + 13);
      const mx = bx + bw * G.m; g.fillStyle = '#fff'; g.strokeStyle = '#0B0B45'; g.lineWidth = 3; g.beginPath(); g.moveTo(mx, by - 7); g.lineTo(mx + 8, by - 16); g.lineTo(mx - 8, by - 16); g.closePath(); g.stroke(); g.fill(); g.fillRect(mx - 2, by - 3, 4, 24);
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
    if (G.phase === 'aim') { G.st = stats(); G.charges = G.st.charges; }
  }
  buildBar(); updateBar();

  // ---------- loop ----------
  function frame(ts) {
    const dt = Math.min(.05, (ts - lastT) / 1000 || 0); lastT = ts;
    update(dt);
    const showBar = G.phase !== 'fly'; barEl.classList.toggle('hide', !showBar);
    const target = showBar ? barEl.offsetHeight * VH / Math.max(1, CH) + 14 : GP; gp += (target - gp) * Math.min(1, dt * 6);
    $('title').style.opacity = G.phase === 'aim' && save.throws === 0 ? 1 : 0;
    draw(); requestAnimationFrame(frame);
  }
  function fit() { const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); CH = r.height; cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); kk = cv.height / VH; VW = cv.width / kk; if (G && G.phase !== 'fly') { G.bx = VW / 2; G.tx = G.bx; } }
  new ResizeObserver(fit).observe(cv); fit();

  // ---------- entrada: toque = ação; arrastar = mover pros lados ----------
  let drag = null;
  const lx = (e) => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * VW; };
  function tap() {
    if (G.phase === 'aim') { launch(); }
    else if (G.phase === 'fly') boost();
  }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
    drag = { x0: lx(e), t0: performance.now(), moved: false, acted: false };
    if (G.phase === 'aim') { tap(); drag.acted = true; return; }
    if (G.phase === 'fly' && (tToHit() <= .4 || (G.flightT - G.lastHit <= hitWin() && !G.hitDone))) { boost(); drag.acted = true; }
  });
  cv.addEventListener('pointermove', (e) => { if (!drag || G.phase !== 'fly') return; const x = lx(e); if (Math.abs(x - drag.x0) > 6) drag.moved = true; if (drag.moved) G.tx = clamp(x, 28, VW - 28); });
  const up = () => { if (drag && !drag.acted && !drag.moved && G.phase === 'fly') boost(); drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; });
  const keys = {};
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a') { keys.l = 1; } else if (e.key === 'ArrowRight' || e.key === 'd') { keys.r = 1; }
    if (e.key === ' ' || e.key === 'Enter') { if (G.phase === 'rest' && G.resShown) { if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; e.preventDefault(); begin(); } else if (document.activeElement === document.body || document.activeElement === cv) { e.preventDefault(); if (!e.repeat) tap(); } }
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = 0; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = 0; });
  setInterval(() => { if (G.phase === 'fly' && (keys.l || keys.r)) G.tx = clamp(G.tx + (keys.r ? 1 : -1) * 14, 28, VW - 28); }, 16);
  function begin() { G = newRun(); G.bx = VW / 2; G.tx = G.bx; $('res').hidden = true; updateBar(); sfx.tick(); }
  $('again').onclick = begin;
  function snd() { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); }
  $('snd').onclick = () => { muted = !muted; store.set('kankao-arremesso-mudo', muted ? '1' : '0'); snd(); }; snd();
  window.__arr = { get G() { return G; }, get save() { return save; }, get state() { return G.phase === 'rest' && G.resShown ? 'res' : 'play'; }, launch, tap, buy, updateBar };
  requestAnimationFrame(frame);
})();
