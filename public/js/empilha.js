// Empilha Tijolos — jogo da Toca do Kankão (canvas puro, sem dependências).
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 360, H = 560, BH = 26, GROUND = H - 70, BASE_W = 200, MIN_W = 14;
  const cv = $('cv'), ctx = cv.getContext('2d');
  let dpr = 1;
  function fit() { dpr = Math.min(2, window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
  addEventListener('resize', fit); fit();

  let best = +store.get('kankao-empilha-best') || 0, muted = store.get('kankao-empilha-mudo') === '1';
  let nome = store.get('kankao-empilha-nome') || '';
  let figs; try { figs = JSON.parse(store.get('kankao-empilha-figs') || '[]'); if (!Array.isArray(figs)) figs = []; } catch { figs = []; }

  // Figurinhas: liberadas por marcos de andares ou por ações (compartilhar, entrar no ranking)
  const STK = [
    { id: 'oi', n: 'Oi, Kankão', img: 'acenando-corpo', f: 3 },
    { id: 'joinha', n: 'Joinha', img: 'joinha', f: 6 },
    { id: 'tijolo', n: 'Tijolo na mão', img: 'poses/tijolo', f: 9 },
    { id: 'prancheta', n: 'Planejando', img: 'poses/prancheta', f: 12 },
    { id: 'furadeira', n: 'Furadeira', img: 'furadeira', f: 15 },
    { id: 'carrinho', n: 'Carrinho de mão', img: 'poses/carrinho-de-mao', f: 18 },
    { id: 'comemora', n: 'Comemorando', img: 'comemorando', f: 22 },
    { id: 'festa', n: 'Festa na obra', img: 'festa', f: 27 },
    { id: 'encosta', n: 'Hora do descanso', img: 'encostado-no-carrinho', f: 33 },
    { id: 'celular', n: 'Chamando a turma', img: 'poses/celular', acao: 'Desafie um amigo no WhatsApp' },
    { id: 'bracos', n: 'Craque do ranking', img: 'poses/bracos-cruzados', acao: 'Entre no ranking da semana' },
    { id: 'entrega', n: 'Entrega rápida', img: 'entrega', f: 40 }
  ];
  const stkUrl = (s) => `/img/mascote/${s.img}.webp`;
  const hasFig = (id) => figs.includes(id);
  function unlock(id, silent) {
    if (hasFig(id)) return false;
    figs.push(id); store.set('kankao-empilha-figs', JSON.stringify(figs));
    if (!silent) { const s = STK.find((x) => x.id === id); toast(stkUrl(s), `Figurinha nova: ${s.n}`); }
    return true;
  }

  // Áudio sintético
  let ac = null;
  function beep(f, d = .09, type = 'square', v = .06, f2) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
    } catch {}
  }
  const sndBtn = () => { $('snd').textContent = muted ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', muted ? 'Som desligado' : 'Som ligado'); };
  $('snd').onclick = () => { muted = !muted; store.set('kankao-empilha-mudo', muted ? '1' : '0'); sndBtn(); if (!muted) beep(660, .08); };
  sndBtn();

  // Estado
  let state = 'ready'; // ready | play | over
  let tower, mov, debris, parts, texts, floors, perfects, cam, camT, shake, t0, last, over, overT, speedK;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const COLS = [['#2D2DFF', '#1B1BB8'], ['#FAFA1B', '#C9C900'], ['#ff7a3d', '#c4531d'], ['#ffffff', '#c9cce8']];
  function reset() {
    tower = [{ x: (W - BASE_W) / 2, w: BASE_W, c: 0 }]; debris = []; parts = []; texts = []; floors = 0; perfects = 0; cam = 0; camT = 0; shake = 0; over = false; overT = 0;
    spawn();
  }
  function spawn() {
    const top = tower[tower.length - 1], dir = floors % 2 ? -1 : 1;
    mov = { w: top.w, x: dir > 0 ? -top.w : W, dir, c: (floors + 1) % COLS.length, y: 0 };
  }
  const speed = () => 120 + Math.min(floors, 40) * 6.5;

  function drop() {
    if (state !== 'play' || over) return;
    const top = tower[tower.length - 1];
    const dx = mov.x - top.x, ov = Math.min(mov.x + mov.w, top.x + top.w) - Math.max(mov.x, top.x);
    if (ov <= 2) { // errou de vez: o andar cai
      debris.push({ x: mov.x, y: levelY(floors + 1), w: mov.w, vy: 0, vx: mov.dir * 40, rot: 0, vr: mov.dir * 2, c: mov.c });
      beep(300, .5, 'sawtooth', .07, 70); shake = reduce ? 0 : 10; over = true; overT = 0; return;
    }
    let nx = Math.max(mov.x, top.x), nw = ov, perfect = Math.abs(dx) <= 5;
    if (perfect) { nx = top.x; nw = top.w; perfects++; }
    else {
      perfects = 0;
      const cutW = mov.w - ov, cutX = mov.x < top.x ? mov.x : top.x + top.w;
      debris.push({ x: cutX, y: levelY(floors + 1), w: cutW, vy: 0, vx: (mov.x < top.x ? -1 : 1) * 30, rot: 0, vr: (mov.x < top.x ? -1 : 1) * 1.5, c: mov.c });
    }
    if (perfects && perfects % 3 === 0 && nw < BASE_W) nw = Math.min(BASE_W, nw + 8), nx = Math.max(0, Math.min(W - nw, nx - 4));
    tower.push({ x: nx, w: nw, c: mov.c, pop: 1 }); floors++;
    if (perfect) {
      beep(520 + Math.min(perfects, 8) * 70, .12, 'triangle', .08);
      texts.push({ s: perfects > 1 ? `PERFEITO ×${perfects}` : 'PERFEITO!', x: W / 2, y: levelY(floors) - 10, t: 0 });
      if (!reduce) for (let i = 0; i < 14; i++) parts.push({ x: nx + rnd(0, nw), y: levelY(floors), vx: rnd(-90, 90), vy: rnd(-160, -40), t: 0, c: i % 2 ? '#FAFA1B' : '#fff' });
    } else beep(220 + floors * 4, .07, 'square', .06);
    for (const s of STK) if (s.f && floors >= s.f && !hasFig(s.id)) { unlock(s.id); beep(880, .25, 'triangle', .08, 1320); }
    if (nw < MIN_W) { over = true; overT = 0; beep(300, .4, 'sawtooth', .06, 90); mov = null; return; }
    spawn();
  }
  const levelY = (i) => GROUND - i * BH; // topo do andar i (i=0 é a base)

  function update(dt) {
    if (state === 'play' && !over && mov) {
      mov.x += mov.dir * speed() * dt;
      if (mov.x + mov.w > W) { mov.x = W - mov.w; mov.dir = -1; }
      if (mov.x < 0) { mov.x = 0; mov.dir = 1; }
    }
    // câmera: mantém o andar em jogo perto de 38% da altura
    camT = Math.max(0, levelY(floors + 1) * -1 + H * 0.4 + 0); // desloca para baixo quando a torre passa de H*.4
    camT = Math.max(0, (floors + 1) * BH - (GROUND - H * 0.4));
    cam += (camT - cam) * Math.min(1, dt * 6);
    for (const d of debris) { d.vy += 900 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.rot += d.vr * dt; }
    debris = debris.filter((d) => d.y < GROUND + cam + 200);
    for (const p of parts) { p.t += dt; p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    parts = parts.filter((p) => p.t < .7);
    for (const t of texts) t.t += dt; texts = texts.filter((t) => t.t < 1);
    for (const b of tower) if (b.pop) b.pop = Math.max(0, b.pop - dt * 6);
    shake = Math.max(0, shake - dt * 30);
    if (over) { overT += dt; if (overT > 0.9 && state === 'play') end(); }
  }

  // Desenho
  const lerp = (a, b, t) => a + (b - a) * t;
  function sky() {
    const k = Math.min(1, floors / 40);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${lerp(20, 4, k) | 0},${lerp(24, 6, k) | 0},${lerp(110, 40, k) | 0})`);
    g.addColorStop(1, `rgb(${lerp(70, 28, k) | 0},${lerp(80, 36, k) | 0},${lerp(230, 120, k) | 0})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (k > .15) { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 28; i++) { const x = (i * 97) % W, y = ((i * 53) % (H * .8)) + (cam * .08) % 20; ctx.fillRect(x, y % H, 1.5, 1.5); } }
  }
  function city() {
    const oy = cam * .55; ctx.fillStyle = '#10116a';
    for (let i = 0; i < 9; i++) { const bw = 36 + (i * 17) % 30, bh = 70 + (i * 41) % 90, x = i * 42 - 10; ctx.fillRect(x, GROUND + oy - bh, bw, bh + 80); }
    ctx.fillStyle = '#FAFA1B33';
    for (let i = 0; i < 9; i++) { const bh = 70 + (i * 41) % 90, x = i * 42 - 10; for (let j = 0; j < 4; j++) ctx.fillRect(x + 6 + (j % 2) * 14, GROUND + oy - bh + 10 + ((j / 2) | 0) * 18, 6, 8); }
    // nuvens
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 4; i++) { const x = (i * 130 + 30) % W, y = 60 + i * 110 + cam * .3 * (1 + i * .2); ctx.beginPath(); ctx.ellipse(x, y % (H + 60) - 30, 44, 12, 0, 0, 7); ctx.fill(); }
  }
  function block(x, y, w, ci, popK) {
    const [a, b] = COLS[ci], h = BH - 2, s = 1 + (popK || 0) * .06;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, 1 / s * .5 + .5 * s); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = a; ctx.fillRect(0, 0, w, h); ctx.fillStyle = b; ctx.fillRect(0, h - 5, w, 5); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, w, 2);
    ctx.fillStyle = ci === 1 || ci === 3 ? '#0B0B45' : '#FAFA1B';
    const n = Math.floor((w - 8) / 22); for (let i = 0; i < n; i++) ctx.fillRect(8 + i * 22 + ((w - 8) - n * 22) / 2, 5, 11, 9);
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    const sx = shake ? rnd(-shake, shake) * .5 : 0, sy = shake ? rnd(-shake, shake) * .5 : 0;
    ctx.save(); ctx.translate(sx, sy);
    sky(); city();
    ctx.save(); ctx.translate(0, cam);
    // chão e canteiro
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(-10, GROUND, W + 20, 300);
    ctx.fillStyle = '#FAFA1B'; for (let i = 0; i < 12; i++) ctx.fillRect(i * 34 - 8, GROUND + 3, 18, 4);
    // torre
    tower.forEach((b, i) => {
      if (i === 0) {
        ctx.fillStyle = '#0B0B45'; ctx.fillRect(b.x, GROUND - BH + 2, b.w, BH - 2); ctx.fillStyle = '#FAFA1B'; ctx.fillRect(b.x, GROUND - BH + 2, b.w, 3);
        ctx.fillStyle = '#FAFA1B'; ctx.font = '900 12px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TOCA DO KANKÃO', b.x + b.w / 2, GROUND - BH / 2 + 3);
      } else block(b.x, levelY(i), b.w, b.c, b.pop);
    });
    // bloco em jogo + cabo do guindaste
    if (mov && !over) {
      const y = levelY(floors + 1);
      ctx.strokeStyle = '#d9dcff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mov.x + mov.w / 2, -cam - 10); ctx.lineTo(mov.x + mov.w / 2, y); ctx.stroke();
      ctx.fillStyle = '#FAFA1B'; ctx.fillRect(mov.x + mov.w / 2 - 7, y - 6, 14, 6);
      block(mov.x, y, mov.w, mov.c);
    }
    for (const d of debris) { ctx.save(); ctx.translate(d.x + d.w / 2, d.y + BH / 2); ctx.rotate(d.rot); ctx.translate(-d.w / 2, -BH / 2); block(0, 0, d.w, d.c); ctx.restore(); }
    for (const p of parts) { ctx.globalAlpha = 1 - p.t / .7; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4); } ctx.globalAlpha = 1;
    for (const t of texts) { ctx.globalAlpha = 1 - t.t; ctx.fillStyle = '#FAFA1B'; ctx.font = '900 18px Montserrat,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = '#0B0B45'; ctx.lineWidth = 4; ctx.strokeText(t.s, t.x, t.y - t.t * 30); ctx.fillText(t.s, t.x, t.y - t.t * 30); } ctx.globalAlpha = 1;
    ctx.restore();
    // HUD
    if (state === 'play') {
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '900 54px Montserrat,system-ui,sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#0B0B45'; ctx.fillStyle = '#fff';
      ctx.strokeText(String(floors), W / 2, 62); ctx.fillText(String(floors), W / 2, 62);
      ctx.font = '700 12px Montserrat,system-ui,sans-serif'; ctx.fillStyle = '#dfe1ff'; ctx.fillText(floors === 1 ? 'andar' : 'andares', W / 2, 80);
      ctx.textAlign = 'left'; ctx.fillStyle = '#FAFA1B'; ctx.fillText(`Recorde ${Math.max(best, floors)}`, 12, 24);
    }
    ctx.restore();
  }

  function loop(ts) {
    const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
    update(dt); draw(); requestAnimationFrame(loop);
  }

  // Fluxo
  const ovs = ['ovStart', 'ovEnd', 'ovAlbum', 'ovShop'];
  function show(id) { for (const o of ovs) $(o).hidden = o !== id; $('tools').hidden = state !== 'play' && id == null; }
  function toast(img, tx) { $('toastImg').src = img; $('toastTx').textContent = tx; const t = $('toast'); t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }
  function start() { reset(); state = 'play'; show(null); $('tools').hidden = false; beep(440, .08, 'triangle'); }

  // Desafio via link ?d=N
  const dq = new URLSearchParams(location.search).get('d'); const chal = /^\d{1,3}$/.test(dq || '') && +dq >= 1 && +dq <= 300 ? +dq : 0;
  if (chal) { $('chal').hidden = false; $('chal').textContent = `Seu amigo fez ${chal} andares. Consegue passar?`; }
  $('recStart').textContent = best ? `Seu recorde: ${best} andares` : '';

  let sentFor = -1;
  const MSG = [[0, 'Quase! Tente de novo.'], [5, 'Boa fundação!'], [10, 'Já é um sobrado!'], [20, 'Prédio de respeito!'], [30, 'Mestre de obras!']];
  function end() {
    state = 'over'; $('tools').hidden = true;
    const novo = floors > best; if (novo) { best = floors; store.set('kankao-empilha-best', String(best)); }
    $('endN').textContent = `${floors} ${floors === 1 ? 'andar' : 'andares'}`;
    let m = MSG[0][1]; for (const [n, t] of MSG) if (floors >= n) m = t;
    if (chal) m = floors > chal ? `Você passou seu amigo (${chal})!` : floors === chal ? 'Empatou com seu amigo!' : `Seu amigo fez ${chal}. Tente de novo!`;
    $('endMsg').textContent = m;
    $('recEnd').textContent = novo && floors > 0 ? 'Novo recorde!' : `Recorde: ${best} andares`;
    $('endImg').src = floors >= 10 ? '/img/mascote/comemorando.webp' : '/img/mascote/poses/boas-vindas-bracos.webp';
    $('nome').value = nome; $('send').disabled = floors < 1; $('send').textContent = 'Entrar no ranking'; $('nameBox').hidden = floors < 1;
    sentFor = -1; loadRank();
    const txt = `Fiz ${floors} andares no Empilha Tijolos, o jogo da Toca do Kankão! Consegue passar? ${location.origin}/jogo?d=${Math.min(300, Math.max(1, floors))}`;
    const wa = $('wa'); wa.href = 'https://wa.me/?text=' + encodeURIComponent(txt); wa.hidden = floors < 1;
    wa.onclick = () => { if (unlock('celular')) setTimeout(() => toast(stkUrl(STK.find((s) => s.id === 'celular')), 'Figurinha nova: Chamando a turma'), 600); };
    $('shopBtn').hidden = floors < 1;
    show('ovEnd');
  }
  async function loadRank(me) {
    const ol = $('rank'); ol.textContent = '';
    try {
      const r = await fetch('/api/game/ranking'); const d = await r.json();
      if (!d.top.length) { const li = document.createElement('li'); li.textContent = 'Ainda ninguém. Seja o primeiro!'; ol.append(li); return; }
      d.top.forEach((x, i) => { const li = document.createElement('li'); if (me && x.nome === me) li.className = 'me'; const b = document.createElement('b'), s = document.createElement('span'), a = document.createElement('em'); b.textContent = i + 1; s.textContent = x.nome; a.textContent = x.andares; a.style.fontStyle = 'normal'; li.append(b, s, a); ol.append(li); });
    } catch { const li = document.createElement('li'); li.textContent = 'Ranking indisponível agora.'; ol.append(li); }
  }
  $('send').onclick = async () => {
    const n = $('nome').value.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (n.length < 2) { $('nome').focus(); $('priv').textContent = 'Digite um apelido de 2 a 14 letras.'; return; }
    if (sentFor === floors) return;
    $('send').disabled = true; $('send').textContent = 'Enviando...';
    try {
      const r = await fetch('/api/game/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: n, score: floors }) });
      const d = await r.json();
      if (!r.ok) { $('priv').textContent = d.error || 'Não foi possível enviar.'; $('send').disabled = false; $('send').textContent = 'Entrar no ranking'; return; }
      nome = n; store.set('kankao-empilha-nome', n); sentFor = floors; $('send').textContent = 'Enviado!';
      $('priv').textContent = 'Pronto! Seu apelido aparece no ranking da semana.';
      if (unlock('bracos')) toast(stkUrl(STK.find((s) => s.id === 'bracos')), 'Figurinha nova: Craque do ranking');
      loadRank(n);
    } catch { $('priv').textContent = 'Sem conexão. Tente de novo.'; $('send').disabled = false; $('send').textContent = 'Entrar no ranking'; }
  };

  function album(back) {
    const g = $('grid'); g.textContent = '';
    for (const s of STK) {
      const on = hasFig(s.id), d = document.createElement('div'); d.className = 'st' + (on ? '' : ' lock');
      const im = document.createElement('img'); im.src = stkUrl(s); im.alt = on ? s.n : 'Figurinha bloqueada'; im.loading = 'lazy';
      const t = document.createElement('span'); t.textContent = on ? s.n : (s.f ? `${s.f} andares` : s.acao);
      d.append(im, t); g.append(d);
    }
    $('albumCount').textContent = `${figs.filter((f) => STK.some((s) => s.id === f)).length} de ${STK.length} figurinhas`;
    $('albumClose').onclick = () => show(back); show('ovAlbum');
  }
  $('albumBtn').onclick = () => album('ovStart'); $('albumBtn2').onclick = () => album('ovEnd');
  $('shopBtn').onclick = () => {
    $('shopNome').textContent = nome || 'Jogador';
    $('shopN').textContent = floors;
    const hoje = new Date(); $('shopData').textContent = hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    $('shopImg').src = floors >= 10 ? '/img/mascote/comemorando.webp' : '/img/mascote/joinha.webp';
    show('ovShop');
  };
  $('shopClose').onclick = () => show('ovEnd');
  $('play').onclick = start; $('again').onclick = start;

  // Entrada
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); drop(); });
  addEventListener('keydown', (e) => { if (e.code === 'Space' && state === 'play') { e.preventDefault(); drop(); } });
  document.addEventListener('visibilitychange', () => { last = 0; });

  reset(); show('ovStart');
  window.__empilha = { get s() { return { state, floors, perfects, over, mov, tower }; }, drop, start, get figs() { return figs; }, put(x) { if (mov) mov.x = x; } };
  requestAnimationFrame(loop);
})();
