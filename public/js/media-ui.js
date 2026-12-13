// Biblioteca de mídia do painel: área de envio própria (sem seletor nativo à mostra), seletor de imagens em janela
// e gerenciador completo. Carregado só quando o vendedor usa imagens.
import { confirmDialog } from './confirm.js';
import { h, $, toast } from './dom.js';
import { icon } from './icons.js';

let ctx = null; // { api, safe, csrf: () => string }
export const init = (c) => { ctx = c; };
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif', 'image/tiff'];
const MAX = 8 * 1024 * 1024, WIRE_MAX = 4.2 * 1024 * 1024; // 4,5 MB é o limite de corpo da hospedagem
const kb = (n) => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

// reduz fotos grandes no navegador (lado maior 1800 px). Logos/banners (com transparência) só são reduzidos se necessário.
async function shrink(file, keepAlpha) {
  const need = file.size > (keepAlpha ? WIRE_MAX : 1.2 * 1024 * 1024);
  if (!need || !window.createImageBitmap || !/^image\/(jpeg|png|webp|bmp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const g = c.getContext('2d');
    if (!keepAlpha) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, keepAlpha ? 'image/webp' : 'image/jpeg', 0.88));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + (keepAlpha ? '.webp' : '.jpg'), { type: blob.type }) : file;
  } catch { return file; }
}
function xhrUpload(path, fd, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open('POST', '/api/admin' + path); x.setRequestHeader('X-CSRF-Token', ctx.csrf()); x.withCredentials = true;
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => { let d; try { d = JSON.parse(x.responseText); } catch { d = {}; } x.status >= 200 && x.status < 300 ? resolve(d) : reject(new Error(d.error || (x.status === 413 ? 'Arquivo grande demais para envio.' : 'Falha no envio.'))); };
    x.onerror = () => reject(new Error('Sem conexão. Tente novamente.')); x.send(fd);
  });
}

// Área de envio: arrastar e soltar, clicar/Enter, colar. O <input type=file> existe só como mecanismo interno (oculto).
export function dropzone({ accept = 'image/*', multiple = true, label = 'Arraste as imagens para cá ou clique para escolher', hint = 'JPG, PNG, WebP, GIF, AVIF ou HEIC · até 8 MB cada', onFiles, validate }) {
  const input = h('input', { type: 'file', accept, multiple, hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
  const take = (list) => { const files = [...list]; if (!files.length) return; onFiles(multiple ? files : files.slice(0, 1)); };
  input.addEventListener('change', () => { take(input.files); input.value = ''; });
  const zone = h('div', { class: 'dz', role: 'button', tabindex: '0', 'aria-label': label },
    h('span', { class: 'dz-ic' }, icon('up', 28)), h('b', null, label), h('small', null, hint), input);
  const open = () => input.click();
  zone.addEventListener('click', open);
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  for (const ev of ['dragenter', 'dragover']) zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('over'); });
  zone.addEventListener('drop', (e) => take(e.dataTransfer?.files || []));
  zone.addEventListener('paste', (e) => take([...(e.clipboardData?.files || [])]));
  void validate; return zone;
}

// Fila de envio com pré-visualização, barra de progresso, validação de formato/tamanho e confirmação.
// send(file, onProgress) => Promise<resultado>; ok(resultado) é chamado a cada sucesso.
export function uploader({ folder, keepAlpha, send, ok, accept, multiple = true, label, hint }) {
  const list = h('ul', { class: 'upl', 'aria-live': 'polite' });
  async function run(files) {
    for (const f0 of files) {
      const li = h('li', null), bar = h('i'), st = h('small', null, 'Aguardando…'), url = URL.createObjectURL(f0);
      li.append(h('img', { src: url, alt: '', width: 44, height: 44, onLoad: () => URL.revokeObjectURL(url) }), h('div', { class: 'ui' }, h('b', null, f0.name), st, h('div', { class: 'bar' }, bar)));
      list.prepend(li);
      const fail = (m) => { li.classList.add('bad'); st.textContent = m; bar.style.width = '100%'; };
      if (accept && accept !== 'image/*') { /* documentos (planilhas): validação feita por quem chama */ }
      else if (!OK_TYPES.includes(f0.type) && !/\.(jpe?g|png|webp|gif|avif|heic|heif|tiff?)$/i.test(f0.name)) { fail('Formato não aceito. Use JPG, PNG, WebP, GIF, AVIF ou HEIC.'); continue; }
      if (f0.size > MAX * 1.5 && f0.type !== 'image/jpeg') { fail(`Arquivo muito grande (${kb(f0.size)}). Máximo: 8 MB.`); continue; }
      try {
        st.textContent = 'Preparando…'; const f = accept && accept !== 'image/*' ? f0 : await shrink(f0, keepAlpha);
        if (f.size > MAX) { fail(`Arquivo muito grande (${kb(f.size)}). Máximo: 8 MB.`); continue; }
        if (f.size > WIRE_MAX) { fail(`Imagem pesada demais para enviar (${kb(f.size)}). Reduza a resolução e tente de novo.`); continue; }
        st.textContent = 'Enviando…'; const r = await send(f, (p) => { bar.style.width = Math.round(p * 100) + '%'; st.textContent = `Enviando… ${Math.round(p * 100)}%`; });
        bar.style.width = '100%'; li.classList.add('done'); st.textContent = r?.duplicate ? '✓ Já existia na biblioteca — reaproveitada' : '✓ Enviada com sucesso'; ok?.(r);
      } catch (e) { fail(e.message); }
    }
  }
  return h('div', null, dropzone({ accept, multiple, label, hint, onFiles: run }), list);
}

// ---- biblioteca (grade) ----
function useLabel(u) { return u; }
function folderOptions(folders, value, onChange, all) {
  return h('select', { class: 'f', 'aria-label': 'Pasta', onChange: (e) => onChange(e.target.value) }, all ? h('option', { value: '' }, 'Todas as pastas') : null, ...folders.map(f => h('option', { value: f.slug, selected: f.slug === value }, f.name)));
}
function library({ pick, multiple, startFolder, onChange }) {
  const st = { q: '', folder: startFolder || '', unused: false, page: 1, items: [], total: 0, folders: [], unusedTotal: 0, sel: new Map(), cur: null, upFolder: startFolder || 'produtos' };
  const root = h('div', { class: 'ml' }), side = h('nav', { class: 'ml-f', 'aria-label': 'Pastas' }), grid = h('div', { class: 'mg', role: 'list' }), info = h('aside', { class: 'ml-i', 'aria-live': 'polite' }), more = h('div', { class: 'row', style: { justifyContent: 'center', margin: '12px 0' } }), count = h('span', { class: 'ml-n' });
  const upBox = h('div', { class: 'ml-up', hidden: true });
  async function load(reset = true) {
    if (reset) { st.page = 1; st.items = []; }
    const qs = new URLSearchParams({ page: st.page, size: 48 }); if (st.q) qs.set('q', st.q); if (st.folder) qs.set('folder', st.folder); if (st.unused) qs.set('unused', '1');
    const r = await ctx.api('/media?' + qs); st.total = r.total; st.folders = r.folders; st.unusedTotal = r.unusedTotal; st.items = reset ? r.items : st.items.concat(r.items);
    draw();
  }
  const reload = ctx.safe(() => load(true));
  function paintSide() {
    const total = st.folders.reduce((a, f) => a + f.n, 0), btn = (slug, name, n) => h('button', { class: 'ml-fb', 'aria-current': st.folder === slug ? 'true' : null, onClick: () => { st.folder = slug; st.upFolder = slug || st.upFolder; reload(); } }, name, h('small', null, n));
    side.replaceChildren(btn('', 'Todas', total), ...st.folders.map(f => btn(f.slug, f.name, f.n)));
  }
  function draw() {
    paintSide();
    count.textContent = `${st.total.toLocaleString('pt-BR')} ${st.total === 1 ? 'arquivo' : 'arquivos'}`;
    grid.replaceChildren(...st.items.map(it => {
      const on = st.sel.has(it.id);
      return h('div', { role: 'listitem', class: 'mi' + (on ? ' on' : '') + (st.cur === it.id ? ' cur' : '') },
        h('button', { class: 'mi-b', 'aria-pressed': on, 'aria-label': `${it.name}${on ? ' (selecionada)' : ''}`, onClick: () => choose(it), onDblclick: () => { if (pick && !multiple) { st.sel.clear(); st.sel.set(it.id, it); onChange?.(st, 'confirm'); } } },
          h('img', { src: it.thumb, alt: '', width: 140, height: 140, loading: 'lazy', decoding: 'async' }), h('span', { class: 'ck' }, icon('check', 14))),
        h('span', { class: 'mn', title: it.name }, it.name), it.uses && !it.uses.length ? h('span', { class: 'un' }, 'sem uso') : null);
    }));
    if (!st.items.length) grid.append(h('p', { class: 'ml-empty' }, st.q || st.unused ? 'Nenhum arquivo encontrado com estes filtros.' : 'Esta pasta ainda está vazia. Use “Enviar imagens” para adicionar.'));
    more.replaceChildren(st.items.length < st.total ? h('button', { class: 'btn btn-ghost btn-sm', onClick: ctx.safe(async () => { st.page++; await load(false); }) }, `Carregar mais (${st.total - st.items.length})`) : null);
    paintInfo(); onChange?.(st, 'sel');
  }
  function choose(it) {
    st.cur = it.id;
    if (pick) { if (multiple) { st.sel.has(it.id) ? st.sel.delete(it.id) : st.sel.set(it.id, it); } else { st.sel.clear(); st.sel.set(it.id, it); } }
    else { st.sel.has(it.id) ? st.sel.delete(it.id) : st.sel.set(it.id, it); }
    draw();
  }
  function paintInfo() {
    const it = st.items.find(x => x.id === st.cur);
    if (!it) { info.replaceChildren(h('p', { class: 'ml-hint' }, pick ? 'Toque numa imagem para ver os detalhes e selecionar.' : 'Selecione uma imagem para ver os detalhes, renomear, mover ou excluir. Marque várias para excluir em lote.')); return; }
    const nm = h('input', { class: 'f', value: it.name, maxlength: 120, 'aria-label': 'Nome do arquivo' });
    const parts = [h('img', { class: 'pv', src: it.url, alt: it.name, width: 300, height: 300 }),
      h('dl', { class: 'ml-d' }, h('dt', null, 'Dimensões'), h('dd', null, `${it.w} × ${it.h} px`), h('dt', null, 'Tamanho'), h('dd', null, kb(it.bytes)), h('dt', null, 'Enviado em'), h('dd', null, new Date(it.createdAt).toLocaleDateString('pt-BR')), h('dt', null, 'Original'), h('dd', null, it.orig || '—'),
        h('dt', null, 'Em uso'), h('dd', null, it.uses?.length ? h('ul', null, ...it.uses.map(u => h('li', null, useLabel(u)))) : h('span', { class: 'pill off' }, 'Não utilizada')))];
    if (!pick) parts.push(h('div', { class: 'field' }, h('label', null, 'Nome'), nm), h('div', { class: 'field' }, h('label', null, 'Pasta'), folderOptions(st.folders, it.folder, ctx.safe(async (v) => { await ctx.api('/media/' + it.id, { method: 'PATCH', body: { folder: v } }); toast('Arquivo movido.', 'ok'); await load(true); }))),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-primary', onClick: ctx.safe(async () => { await ctx.api('/media/' + it.id, { method: 'PATCH', body: { name: nm.value } }); toast('Nome salvo.', 'ok'); await load(true); }) }, 'Salvar nome'),
        h('button', { class: 'btn btn-sm btn-ghost', onClick: async () => { const full = location.origin + it.url; try { await navigator.clipboard.writeText(full); toast('Endereço da imagem copiado.', 'ok'); } catch { toast(full); } } }, icon('copy', 15), 'Copiar endereço'),
        h('button', { class: 'btn btn-sm btn-danger-ghost', onClick: () => removeFiles([it]) }, icon('trash', 15), 'Excluir')));
    info.replaceChildren(...parts);
  }
  async function removeFiles(files) {
    const ids = files.map(f => f.id), inUse = files.filter(f => f.uses?.length);
    const msg = inUse.length ? `${inUse.length} dos ${files.length} arquivo(s) estão em uso (produtos, banners, categorias…). Excluir remove a imagem desses lugares.` : `Excluir ${files.length} arquivo(s) da biblioteca? Esta ação não pode ser desfeita.`;
    if (!(await confirmDialog({ title: inUse.length ? 'Excluir arquivos em uso?' : (files.length === 1 ? 'Excluir este arquivo?' : `Excluir ${files.length} arquivos?`), text: msg, ok: 'Sim, excluir', cancel: 'Manter arquivos', tone: 'danger', icon: 'trash' }))) return;
    await ctx.safe(async () => { await ctx.api('/media/delete', { method: 'POST', body: { ids, force: true } }); st.sel.clear(); st.cur = null; toast('Arquivo(s) excluído(s).', 'ok'); await load(true); })();
  }
  const up = uploader({ keepAlpha: false, label: 'Arraste as imagens para cá ou clique para escolher', send: (file, prog) => { const fd = new FormData(); fd.append('file', file); fd.append('folder', st.upFolder); fd.append('name', file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')); return xhrUpload('/media', fd, prog); },
    ok: (r) => { if (r?.item) { r.item.uses = []; if (pick) st.sel.set(r.item.id, r.item); st.cur = r.item.id; } reload(); } });
  upBox.append(h('div', { class: 'row', style: { marginBottom: '8px' } }, h('label', { for: 'upfolder', style: { fontWeight: 700 } }, 'Enviar para a pasta:'), (() => { const s = h('select', { class: 'f', id: 'upfolder', style: { width: 'auto' }, onChange: (e) => { st.upFolder = e.target.value; } }); const fill = () => s.replaceChildren(...st.folders.map(f => h('option', { value: f.slug, selected: f.slug === st.upFolder }, f.name))); fill(); st._fill = fill; return s; })()), up);
  const tools = h('div', { class: 'ml-t' },
    h('input', { class: 'f', type: 'search', placeholder: 'Buscar pelo nome…', 'aria-label': 'Buscar arquivos', onInput: (e) => { clearTimeout(st.t); st.t = setTimeout(() => { st.q = e.target.value.trim(); reload(); }, 250); } }),
    h('label', { class: 'opt' }, h('input', { type: 'checkbox', onChange: (e) => { st.unused = e.target.checked; reload(); } }), 'Só as não utilizadas'),
    h('button', { class: 'btn btn-sm btn-primary', 'aria-expanded': 'false', onClick: (e) => { upBox.hidden = !upBox.hidden; e.currentTarget.setAttribute('aria-expanded', String(!upBox.hidden)); st._fill?.(); } }, icon('up', 16), 'Enviar imagens'), count);
  root.append(tools, upBox, h('div', { class: 'ml-body' }, side, h('div', { class: 'ml-g' }, grid, more), info));
  const origDraw = draw; void origDraw;
  return { el: root, st, load: reload, removeSelected: () => removeFiles([...st.sel.values()]) };
}

// ---- janela do seletor ----
export function openPicker({ multiple = false, folder = '', title = 'Escolher imagem', confirmLabel, onSelect }) {
  const prevFocus = document.activeElement;
  const lib = library({ pick: true, multiple, startFolder: folder, onChange: (st, why) => { btn.disabled = !st.sel.size; btn.textContent = confirmLabel || (multiple ? `Usar ${st.sel.size || ''} imagem${st.sel.size === 1 ? '' : 'ns'}`.replace('  ', ' ') : 'Usar esta imagem'); if (why === 'confirm') done(); } });
  const btn = h('button', { class: 'btn btn-primary', disabled: true, onClick: () => done() }, 'Usar esta imagem');
  const close = () => { m.remove(); sc.remove(); document.removeEventListener('keydown', esc); document.body.style.overflow = ''; prevFocus?.focus?.(); };
  const done = () => { const items = [...lib.st.sel.values()]; if (!items.length) return; close(); onSelect(multiple ? items : items[0]); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const m = h('div', { class: 'modal wide picker', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'row sp' }, h('h2', { style: { fontSize: '20px' } }, title), h('button', { class: 'icon-btn', style: { color: 'var(--ink)' }, 'aria-label': 'Fechar', onClick: close }, icon('close', 22))), lib.el,
    h('div', { class: 'big-actions' }, btn, h('button', { class: 'btn btn-ghost', onClick: close }, 'Cancelar')));
  const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: close });
  document.body.append(sc, m); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', esc); requestAnimationFrame(() => m.classList.add('in'));
  lib.load(); m.querySelector('input[type=search]')?.focus();
}

// ---- aba "Mídia" (gerenciador) ----
export function mediaManager() {
  let bar;
  const lib = library({ pick: false, onChange: (st) => { bar.replaceChildren(h('span', { style: { fontWeight: 700 } }, `${st.sel.size} marcada${st.sel.size === 1 ? '' : 's'}`), h('button', { class: 'btn btn-sm btn-danger-ghost', disabled: !st.sel.size, onClick: () => lib.removeSelected() }, icon('trash', 15), 'Excluir marcadas')); } });
  bar = h('div', { class: 'row', style: { marginBottom: '8px' } });
  lib.load();
  return h('div', { class: 'panel' }, bar, lib.el);
}

// botão + miniatura "escolher da biblioteca" para um campo de imagem única (produto, categoria, banner, logo…)
export function imageField({ value, folder, label = 'Imagem', onChange, thumbSize = 90, canClear = true }) {
  let cur = value || null; const box = h('div', { class: 'row' });
  const paint = () => box.replaceChildren(cur ? h('img', { class: 'thumb', style: { width: thumbSize + 'px', height: thumbSize + 'px', objectFit: 'contain' }, src: `/media/t/${cur}`, alt: '' }) : h('div', { class: 'thumb e', style: { width: thumbSize + 'px', height: thumbSize + 'px' } }, 'sem imagem'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openPicker({ folder, title: label, onSelect: ctx.safe(async (it) => { cur = it.file; paint(); await onChange(cur); }) }) }, icon('image', 15), cur ? 'Trocar imagem' : 'Escolher imagem'),
      cur && canClear ? h('button', { type: 'button', class: 'btn btn-sm btn-danger-ghost', onClick: ctx.safe(async () => { cur = null; paint(); await onChange(null); }) }, 'Remover') : null));
  paint(); return box;
}
export function galleryField({ value = [], folder, onChange }) {
  let cur = [...value]; const box = h('div', { class: 'row' });
  const save = ctx.safe(async () => { await onChange(cur); paint(); });
  const paint = () => box.replaceChildren(...cur.map((g, i) => h('div', { class: 'gi' }, h('img', { class: 'thumb', style: { width: '70px', height: '70px' }, src: `/media/t/${g}`, alt: `Foto ${i + 1} da galeria` }), h('button', { type: 'button', class: 'btn btn-sm btn-danger-ghost', 'aria-label': 'Remover foto da galeria', onClick: () => { cur.splice(i, 1); save(); } }, icon('trash', 14)))),
    cur.length < 8 ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onClick: () => openPicker({ multiple: true, folder, title: 'Fotos da galeria', onSelect: (items) => { for (const it of items) if (!cur.includes(it.file) && cur.length < 8) cur.push(it.file); save(); } }) }, icon('plus', 15), 'Adicionar fotos') : null);
  paint(); return box;
}
export { uploader as uploadQueue, xhrUpload };
