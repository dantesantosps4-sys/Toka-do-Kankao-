import { h, $, clear, toast } from './dom.js';
import { icon } from './icons.js';
import { brl } from './core.mjs';

const A = { csrf: '', user: '', tab: 'painel', cats: [] };
const root = $('#root');
async function api(path, { method = 'GET', body, form } = {}) {
  const opt = { method, headers: { 'X-CSRF-Token': A.csrf }, credentials: 'same-origin' };
  if (form) opt.body = form; else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch('/api/admin' + path, opt);
  if (r.status === 401 && path !== '/login') { showLogin('Sua sessão expirou. Entre novamente.'); throw new Error('401'); }
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) { const e = new Error(data?.error || 'Erro'); e.data = data; throw e; }
  return data;
}
const safe = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { if (e.message !== '401') toast(e.message, 'err'); } };

// ---------- login ----------
function showLogin(msg) {
  root.replaceChildren(h('form', { class: 'login', onSubmit: safe(async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    const r = await api('/login', { method: 'POST', body: { username: d.u, password: d.p } }); A.csrf = r.csrf; A.user = r.user;
    r.mustChange ? forceChange() : start();
  }) }, h('img', { src: '/img/logo-192.png', alt: '' }), h('h1', null, 'Painel do vendedor'), msg ? h('p', { class: 'note', role: 'alert' }, icon('info', 16), msg) : null,
    h('div', { class: 'field' }, h('label', { for: 'u' }, 'Usuário'), h('input', { class: 'f', id: 'u', name: 'u', autocomplete: 'username', required: true })),
    h('div', { class: 'field' }, h('label', { for: 'p' }, 'Senha'), h('input', { class: 'f', id: 'p', name: 'p', type: 'password', autocomplete: 'current-password', required: true })),
    h('button', { class: 'btn btn-primary btn-block' }, 'Entrar')));
}
function forceChange() {
  root.replaceChildren(h('form', { class: 'login', onSubmit: safe(async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await api('/password', { method: 'POST', body: { current: d.c, next: d.n } }); toast('Senha alterada.', 'ok'); start(); }) },
    h('h1', null, 'Crie sua senha'), h('p', { class: 'note' }, icon('info', 16), 'Por segurança, troque a senha temporária. Use 10+ caracteres com letras e números.'),
    h('div', { class: 'field' }, h('label', null, 'Senha atual'), h('input', { class: 'f', name: 'c', type: 'password', required: true })),
    h('div', { class: 'field' }, h('label', null, 'Nova senha'), h('input', { class: 'f', name: 'n', type: 'password', minlength: 10, required: true, autocomplete: 'new-password' })), h('button', { class: 'btn btn-primary btn-block' }, 'Salvar senha')));
}

// reduz fotos grandes no navegador (lado maior 1800 px) para caber no limite de envio
async function shrink(file) {
  if (!file || file.size < 1.2 * 1024 * 1024 || !window.createImageBitmap) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}

// ---------- shell ----------
const TABS = [['painel', 'Painel', 'home'], ['catalogos', 'Catálogos', 'share'], ['produtos', 'Produtos', 'box'], ['importar', 'Importar', 'up'], ['auditoria', 'Auditoria', 'info'], ['imagens', 'Imagens', 'image'], ['categorias', 'Categorias e marcas', 'tile'], ['config', 'Configurações', 'gear']];
async function start() {
  A.cats = await api('/categories');
  const view = h('div', { class: 'content', id: 'view' });
  root.replaceChildren(h('div', { class: 'shell' }, h('nav', { class: 'side', 'aria-label': 'Painel' }, h('div', { class: 'logo' }, h('img', { src: '/img/logo-192.png', alt: '' }), h('b', null, 'Painel')),
    ...TABS.map(([k, t, i]) => h('button', { class: 'tab', dataset: { k }, onClick: () => open(k) }, icon(i, 19), t)), h('span', { class: 'sp' }),
    h('a', { class: 'tab', href: '/', target: '_blank', style: { color: '#cfd0ff', padding: '10px 14px', fontWeight: 700 } }, 'Ver a loja ↗'),
    h('button', { class: 'tab', onClick: safe(async () => { await api('/logout', { method: 'POST' }); showLogin(); }) }, icon('close', 19), `Sair (${A.user})`)), view));
  open(location.hash.slice(1) || 'painel');
}
function open(k) {
  if (!TABS.some(t => t[0] === k)) k = 'painel'; A.tab = k; location.hash = k;
  document.querySelectorAll('.tab[data-k]').forEach(b => b.toggleAttribute('aria-current', b.dataset.k === k) || (b.dataset.k === k ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  document.querySelectorAll('.tab[data-k]').forEach(b => b.dataset.k === k ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const v = $('#view'); v.replaceChildren(h('div', { class: 'sk', style: { height: '120px' } }));
  safe(async () => v.replaceChildren(...await VIEWS[k]()))();
  window.scrollTo(0, 0);
}
const title = (t, s) => [h('h1', null, t), s ? h('p', { class: 'sub' }, s) : null];
const catName = (slug) => A.cats.find(c => c.slug === slug)?.name || slug;

// ---------- painel ----------
async function painel() {
  const s = await api('/stats'), p = s.products;
  return [...title('Visão geral', 'Resumo da loja virtual'),
    h('div', { class: 'stats' }, stat(p.active, 'Produtos ativos na loja'), stat(p.total - p.active, 'Inativos (ocultos)'), stat(p.pending_img, 'Ativos sem foto', p.pending_img > 0), stat(s.catalogs.n, `Catálogos personalizados · ${s.catalogs.v} acessos`)),
    h('div', { class: 'panel' }, h('h2', null, 'Atalhos'), h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary', onClick: () => open('catalogos') }, icon('share', 18), 'Montar catálogo para um cliente'), h('button', { class: 'btn btn-ghost', onClick: () => open('importar') }, 'Importar planilha'), h('button', { class: 'btn btn-ghost', onClick: () => open('imagens') }, 'Imagens pendentes'))),
    h('div', { class: 'panel' }, h('h2', null, 'Última importação'), s.lastImport ? h('p', null, `${s.lastImport.ts} · ${s.lastImport.filename || ''} por ${s.lastImport.usr || '—'}`) : h('p', null, 'Nenhuma importação registrada ainda.')),
    p.no_price ? h('div', { class: 'panel' }, h('p', null, `${p.no_price} produtos ativos estão sem preço e aparecem como “sob consulta”.`)) : null];
}
const stat = (n, l, warn) => h('div', { class: 'stat' + (warn ? ' warn' : '') }, h('b', null, Number(n || 0).toLocaleString('pt-BR')), h('span', null, l));

// ---------- catálogos personalizados ----------
async function catalogos() {
  const [list, ci] = await Promise.all([api('/catalogs'), api('/catalog-items')]);
  const sel = { title: '', note: '', categories: new Set(), subs: new Set(), items: new Map() };
  const preview = h('b', null, '0'), btn = h('button', { class: 'btn btn-primary', disabled: true, onClick: safe(create) }, icon('link', 18), 'Gerar link do catálogo');
  let t; const refresh = () => { clearTimeout(t); t = setTimeout(safe(async () => { const r = await api('/catalogs/preview', { method: 'POST', body: body() }); preview.textContent = r.count.toLocaleString('pt-BR'); btn.disabled = !r.count || !sel.title.trim(); }), 150); };
  const body = () => ({ categories: [...sel.categories], subs: [...sel.subs], items: [...sel.items.keys()] });
  const chosen = h('div', { class: 'row', style: { marginTop: '8px' } });
  const paintChosen = () => chosen.replaceChildren(...[...sel.items].map(([id, n]) => h('span', { class: 'chipx' }, n, h('button', { 'aria-label': 'Remover', onClick: () => { sel.items.delete(id); paintChosen(); refresh(); } }, icon('close', 12)))));
  const subBox = h('div', { class: 'row', style: { marginTop: '10px' } });
  const paintSubs = () => subBox.replaceChildren(...ci.categories.filter(c => sel.categories.has(c.slug) === false).flatMap(() => []));
  const tiles = h('div', { class: 'tiles' }, ...ci.categories.map(c => {
    const cm = A.cats.find(x => x.slug === c.slug) || {};
    const b = h('button', { class: 'tile', 'aria-pressed': false, style: { '--c': cm.color }, onClick: () => { const on = !sel.categories.has(c.slug); on ? sel.categories.add(c.slug) : sel.categories.delete(c.slug); b.setAttribute('aria-pressed', on); refresh(); } }, h('span', { class: 'ic' }, icon(cm.icon || 'box', 20)), h('span', null, c.name, h('small', null, `${c.count} produtos`)));
    return b;
  }));
  const subSel = h('select', { class: 'f', 'aria-label': 'Subcategoria', onChange: (e) => { if (e.target.value) { sel.subs.add(e.target.value); paintSubChips(); refresh(); } e.target.value = ''; } }, h('option', { value: '' }, 'Adicionar uma subcategoria específica…'), ...ci.categories.flatMap(c => c.subs.map(s => h('option', { value: `${c.slug}::${s.name}` }, `${c.name} › ${s.name} (${s.count})`))));
  const subChips = h('div', { class: 'row', style: { marginTop: '8px' } });
  const paintSubChips = () => subChips.replaceChildren(...[...sel.subs].map(k => h('span', { class: 'chipx' }, k.split('::')[1], h('button', { 'aria-label': 'Remover', onClick: () => { sel.subs.delete(k); paintSubChips(); refresh(); } }, icon('close', 12)))));
  const found = h('div', { class: 'found', hidden: true });
  let st; const q = h('input', { class: 'f', type: 'search', placeholder: 'Buscar produto por nome, marca ou código…', onInput: (e) => { clearTimeout(st); st = setTimeout(safe(async () => { const v = e.target.value.trim(); if (v.length < 2) { found.hidden = true; return; } const r = await api('/catalog-items?q=' + encodeURIComponent(v)); found.hidden = false; found.replaceChildren(...(r.items.length ? r.items.map(i => h('div', null, h('span', null, i.n, h('small', null, `${catName(i.c)} · ${i.nv} ${i.nv === 1 ? 'opção' : 'opções'}`)), h('button', { class: 'btn btn-sm btn-ghost', onClick: () => { sel.items.set(i.id, i.n); paintChosen(); refresh(); } }, icon('plus', 15), 'Incluir'))) : [h('div', null, 'Nenhum produto ativo encontrado.')])); }), 250); } });
  async function create() {
    const r = await api('/catalogs', { method: 'POST', body: { ...body(), title: sel.title, note: sel.note } }); showLink(r); open('catalogos');
  }
  const builder = h('div', { class: 'panel' }, h('h2', null, 'Novo catálogo para o cliente'),
    h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', null, 'Nome do catálogo ', h('i', null, '*')), h('input', { class: 'f', placeholder: 'Ex.: Tintas para o Sr. João', maxlength: 100, onInput: (e) => { sel.title = e.target.value; refresh(); } })),
      h('div', { class: 'field' }, h('label', null, 'Mensagem para o cliente (opcional)'), h('input', { class: 'f', placeholder: 'Ex.: Separei as opções que conversamos.', maxlength: 400, onInput: (e) => { sel.note = e.target.value; } }))),
    h('h3', { style: { margin: '18px 0 8px', fontSize: '15px' } }, '1. Escolha categorias inteiras'), tiles,
    h('h3', { style: { margin: '18px 0 8px', fontSize: '15px' } }, '2. Ou subcategorias específicas'), subSel, subChips,
    h('h3', { style: { margin: '18px 0 8px', fontSize: '15px' } }, '3. E/ou produtos escolhidos a dedo'), q, found, chosen,
    h('div', { class: 'big-actions' }, h('span', { style: { alignSelf: 'center', fontWeight: 700 } }, 'Produtos no catálogo: ', preview), btn),
    h('p', { class: 'note', style: { marginTop: '8px' } }, icon('info', 16), 'O catálogo sempre mostra só produtos ativos no momento em que o cliente abre o link — se um produto for desativado, ele some automaticamente.'));
  const rows = list.map(c => {
    const link = `${location.origin}/c/${c.slug}`;
    return h('tr', null, h('td', null, h('b', null, c.title), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, new Date(c.createdAt + 'Z').toLocaleDateString('pt-BR'))), h('td', null, c.count), h('td', null, c.views), h('td', null, h('span', { class: 'pill ' + (c.enabled ? 'ok' : 'off') }, c.enabled ? 'Ativo' : 'Desativado')),
      h('td', null, h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-ghost', onClick: () => showLink(c) }, icon('share', 15), 'Link'), h('button', { class: 'btn btn-sm btn-ghost', onClick: safe(async () => { await api('/catalogs/' + c.slug, { method: 'PATCH', body: { enabled: !c.enabled } }); open('catalogos'); }) }, c.enabled ? 'Desativar' : 'Ativar'), h('button', { class: 'btn btn-sm btn-danger-ghost', onClick: safe(async () => { if (confirm(`Excluir o catálogo “${c.title}”? O link deixará de funcionar.`)) { await api('/catalogs/' + c.slug, { method: 'DELETE' }); open('catalogos'); } }) }, icon('trash', 15)))));
  });
  return [...title('Catálogos personalizados', 'Monte uma seleção em segundos e envie o link ao cliente pelo WhatsApp.'), builder,
    h('div', { class: 'panel' }, h('h2', null, 'Meus catálogos'), list.length ? h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Catálogo', 'Produtos agora', 'Acessos', 'Situação', ''].map(x => h('th', null, x)))), h('tbody', null, ...rows))) : h('p', null, 'Você ainda não criou nenhum catálogo.'))];
}
function showLink(c) {
  const link = `${location.origin}/c/${c.slug}`, msg = `Olá! Separei uma seleção de produtos para você: ${c.title}\n${link}`;
  const m = h('div', { class: 'modal wide', role: 'dialog', 'aria-modal': 'true' }, h('h2', { style: { fontSize: '20px', marginBottom: '6px' } }, 'Catálogo pronto!'), h('p', { class: 'sub' }, `${c.title} — ${c.count} produtos`),
    h('div', { class: 'linkbox' }, h('span', { style: { flex: 1 } }, link), h('button', { class: 'btn btn-sm btn-primary', onClick: async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado!', 'ok'); } catch { toast('Copie manualmente o link acima.', 'err'); } } }, icon('copy', 15), 'Copiar')),
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('a', { class: 'btn btn-wa', target: '_blank', rel: 'noopener', href: `https://wa.me/?text=${encodeURIComponent(msg)}` }, icon('whats', 18), 'Enviar pelo WhatsApp'), h('a', { class: 'btn btn-ghost', target: '_blank', rel: 'noopener', href: link }, 'Abrir catálogo'), h('button', { class: 'btn btn-ghost', onClick: () => { m.remove(); sc.remove(); } }, 'Fechar')));
  const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: () => { m.remove(); sc.remove(); } });
  document.body.append(sc, m); requestAnimationFrame(() => m.classList.add('in'));
}

// ---------- produtos ----------
async function produtos() {
  const f = { q: '', category: '', active: '', image: '', pending: '', unit: '', page: 1 }, picked = new Set();
  const out = h('div', { class: 'panel' }), bulk = h('div', { class: 'row', style: { marginBottom: '10px' } });
  const load = safe(async () => {
    const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), size: 40 });
    const r = await api('/products?' + qs); const pages = Math.max(1, Math.ceil(r.total / r.size));
    out.replaceChildren(h('p', { style: { marginBottom: '8px', fontWeight: 700 } }, `${r.total.toLocaleString('pt-BR')} produtos`), bulkBar(r.total),
      h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Foto'), h('th', null, 'Produto'), h('th', null, 'Categoria'), h('th', null, 'Preço'), h('th', null, 'Situação'), h('th', null, ''))),
        h('tbody', null, ...r.rows.map(p => h('tr', null,
          h('td', null, h('input', { type: 'checkbox', 'aria-label': 'Selecionar', checked: picked.has(p.sku), onChange: (e) => { e.target.checked ? picked.add(p.sku) : picked.delete(p.sku); bulkBar(); } })),
          h('td', null, p.image ? h('img', { class: 'thumb', src: `/media/t/${p.image}`, alt: '' }) : h('div', { class: 'thumb e' }, 'sem foto')),
          h('td', null, h('b', null, p.name), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, `SKU ${p.sku}${p.brand ? ' · ' + p.brand : ''}`)),
          h('td', null, catName(p.category), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, p.sub || '')),
          h('td', null, p.price != null ? `${brl(p.price)}/${p.unit}` : h('span', { class: 'pill off' }, 'sem preço'), p.sale?.unit === 'CX' && p.unit === 'M2' ? h('br') : null, p.sale?.unit === 'CX' && p.unit === 'M2' ? h('small', { style: { color: 'var(--ink-3)' } }, p.sale.price != null ? `venda: ${brl(p.sale.price)}/caixa` : 'preço da caixa pendente') : null, p.issues?.some(i => i.severity === 'block') ? h('br') : null, p.issues?.some(i => i.severity === 'block') ? h('span', { class: 'pill off' }, 'validar') : null),
          h('td', null, h('span', { class: 'pill ' + (p.active ? 'ok' : 'off') }, p.active ? 'Ativo' : 'Inativo')),
          h('td', null, h('button', { class: 'btn btn-sm btn-ghost', onClick: () => editProduct(p.sku, load) }, icon('edit', 15), 'Editar'))))))),
      h('div', { class: 'row sp', style: { marginTop: '12px' } }, h('button', { class: 'btn btn-sm btn-ghost', disabled: f.page <= 1, onClick: () => { f.page--; load(); } }, 'Anterior'), h('span', null, `Página ${f.page} de ${pages}`), h('button', { class: 'btn btn-sm btn-ghost', disabled: f.page >= pages, onClick: () => { f.page++; load(); } }, 'Próxima')));
  });
  function bulkBar() {
    bulk.replaceChildren(h('span', { style: { fontWeight: 700 } }, `${picked.size} selecionados`),
      ...[['activate', 'Ativar'], ['deactivate', 'Desativar']].map(([a, t]) => h('button', { class: 'btn btn-sm btn-ghost', disabled: !picked.size, onClick: safe(async () => { if (confirm(`${t} ${picked.size} produtos?`)) { await api('/products/bulk', { method: 'POST', body: { skus: [...picked], action: a } }); picked.clear(); toast('Atualizado.', 'ok'); load(); } }) }, t)),
      h('select', { class: 'f', style: { width: 'auto', minHeight: '38px' }, disabled: !picked.size, 'aria-label': 'Mover para categoria', onChange: safe(async (e) => { if (e.target.value && confirm(`Mover ${picked.size} produtos para “${catName(e.target.value)}”?`)) { await api('/products/bulk', { method: 'POST', body: { skus: [...picked], action: 'category', value: e.target.value } }); picked.clear(); toast('Movidos.', 'ok'); load(); } }) }, h('option', { value: '' }, 'Mover para…'), ...A.cats.map(c => h('option', { value: c.slug }, c.name))));
    return bulk;
  }
  const filt = h('div', { class: 'panel' }, h('div', { class: 'row' },
    h('input', { class: 'f', style: { flex: '2 1 220px', width: 'auto' }, type: 'search', placeholder: 'Nome, SKU, EAN ou marca', 'aria-label': 'Buscar', onInput: (e) => { clearTimeout(filt.t); filt.t = setTimeout(() => { f.q = e.target.value; f.page = 1; load(); }, 300); } }),
    h('select', { class: 'f', style: { flex: '1 1 160px', width: 'auto' }, 'aria-label': 'Categoria', onChange: (e) => { f.category = e.target.value; f.page = 1; load(); } }, h('option', { value: '' }, 'Todas as categorias'), ...A.cats.map(c => h('option', { value: c.slug }, c.name))),
    h('select', { class: 'f', style: { flex: '1 1 130px', width: 'auto' }, 'aria-label': 'Situação', onChange: (e) => { f.active = e.target.value; f.page = 1; load(); } }, h('option', { value: '' }, 'Ativos e inativos'), h('option', { value: '1' }, 'Somente ativos'), h('option', { value: '0' }, 'Somente inativos')),
    h('select', { class: 'f', style: { flex: '1 1 130px', width: 'auto' }, 'aria-label': 'Foto', onChange: (e) => { f.image = e.target.value; f.page = 1; load(); } }, h('option', { value: '' }, 'Com ou sem foto'), h('option', { value: 'none' }, 'Sem foto'), h('option', { value: 'has' }, 'Com foto')),
    h('select', { class: 'f', style: { flex: '1 1 170px', width: 'auto' }, 'aria-label': 'Pendências', onChange: (e) => { f.pending = e.target.value; f.page = 1; load(); } }, h('option', { value: '' }, 'Todas as situações'), h('option', { value: 'data' }, 'Aguardando complemento cadastral'), h('option', { value: 'floor' }, 'Piso: preço a validar'))),
    h('div', { class: 'row', style: { marginTop: '8px' } }, h('a', { class: 'btn btn-sm btn-ghost', href: '/api/admin/products/template.csv' }, 'Baixar planilha de marca/modelo (pendentes)')));
  load();
  return [...title('Produtos', 'Edite preço, categoria, situação, descrição e foto.'), filt, out];
}
async function editProduct(sku, done) {
  const p = await api('/products/' + encodeURIComponent(sku)).catch(e => { toast(e.message, 'err'); });
  if (!p) return;
  const set = {}; const f = (k, label, el) => h('div', { class: 'field' }, h('label', null, label), el);
  const inp = (k, o = {}) => h('input', { class: 'f', value: p[k] ?? '', onInput: (e) => { set[k] = e.target.value; }, ...o });
  const imgBox = h('div', { class: 'row' });
  const paintImg = () => imgBox.replaceChildren(p.image ? h('img', { class: 'thumb', style: { width: '90px', height: '90px' }, src: `/media/t/${p.image}`, alt: '' }) : h('div', { class: 'thumb e', style: { width: '90px', height: '90px' } }, 'sem foto'),
    h('div', null, h('input', { type: 'file', accept: 'image/*', id: 'imgf', hidden: true, onChange: safe(async (e) => { const fd = new FormData(); fd.append('image', await shrink(e.target.files[0])); if ($('#src')?.value) fd.append('source', $('#src').value); const r = await api(`/products/${encodeURIComponent(sku)}/image`, { method: 'POST', form: fd }); p.image = r.image; paintImg(); toast('Foto salva e otimizada.', 'ok'); }) }), h('button', { class: 'btn btn-sm btn-ghost', onClick: () => $('#imgf').click() }, icon('up', 15), p.image ? 'Trocar foto' : 'Enviar foto'),
      p.image ? h('button', { class: 'btn btn-sm btn-danger-ghost', onClick: safe(async () => { await api(`/products/${encodeURIComponent(sku)}/image`, { method: 'DELETE' }); p.image = null; paintImg(); }) }, 'Remover') : null));
  paintImg();
  const galBox = h('div', { class: 'row' });
  const paintGal = () => galBox.replaceChildren(...(p.gallery || []).map(g => h('div', { style: { position: 'relative' } }, h('img', { class: 'thumb', style: { width: '70px', height: '70px' }, src: `/media/t/${g}`, alt: '' }), h('button', { class: 'btn btn-sm btn-danger-ghost', 'aria-label': 'Remover foto', onClick: safe(async () => { const r = await api(`/products/${encodeURIComponent(sku)}/gallery/${encodeURIComponent(g)}`, { method: 'DELETE' }); p.gallery = r.gallery; paintGal(); }) }, icon('trash', 14)))),
    h('input', { type: 'file', accept: 'image/*', id: 'galf', hidden: true, onChange: safe(async (e) => { const fd = new FormData(); fd.append('image', await shrink(e.target.files[0])); const r = await api(`/products/${encodeURIComponent(sku)}/gallery`, { method: 'POST', form: fd }); p.gallery = r.gallery; paintGal(); toast('Foto adicionada à galeria.', 'ok'); }) }), h('button', { class: 'btn btn-sm btn-ghost', onClick: () => $('#galf').click() }, icon('up', 15), 'Adicionar foto'));
  paintGal();
  const m = h('div', { class: 'modal wide', role: 'dialog', 'aria-modal': 'true' }, h('h2', { style: { fontSize: '19px' } }, 'Editar produto'), h('p', { class: 'sub' }, `SKU ${p.sku}${p.barcode ? ' · ' + p.barcode : ''} — cadastro: ${p.name_src}`),
    h('div', { class: 'grid2' }, f('name', 'Nome na loja', inp('name')), f('brand', 'Marca', inp('brand')),
      f('category', 'Categoria', h('select', { class: 'f', onChange: (e) => { set.category = e.target.value; } }, ...A.cats.map(c => h('option', { value: c.slug, selected: c.slug === p.category }, c.name)))), f('sub', 'Subcategoria', inp('sub')),
      f('price', 'Preço (R$) — vazio = sob consulta', inp('price', { inputmode: 'decimal', value: p.price ?? '' })), f('unit', 'Unidade original do cadastro', inp('unit', { maxlength: 6 }))),
    h('div', { class: 'grid2' }, f('manufacturer', 'Fabricante', inp('manufacturer')), f('model', 'Modelo', inp('model')), f('ref', 'Referência', inp('ref')), f('mfr_code', 'Código do fabricante', inp('mfr_code'))),
    p.category === 'pisos-revestimentos' || p.unit === 'CX' ? h('div', { class: 'panel', style: { margin: '10px 0' } }, h('h3', null, 'Venda por caixa'), h('div', { class: 'grid2' }, f('box_m2', 'Rendimento (m² por caixa)', inp('box_m2', { inputmode: 'decimal', value: p.box_m2 ?? p.attrs?.caixa_m2 ?? '' })),
      f('price_basis', 'O preço cadastrado é…', h('select', { class: 'f', onChange: (e) => { set.price_basis = e.target.value || null; } }, h('option', { value: '' }, '— a validar (preço oculto na loja)'), h('option', { value: 'cx', selected: p.price_basis === 'cx' }, 'por CAIXA'), h('option', { value: 'm2', selected: p.price_basis === 'm2' }, 'por m² (a loja converte para caixa)')))), p.issues?.find(i => i.code === 'PISO_BASE_PRECO') ? h('p', { class: 'note' }, icon('info', 16), hintText(p)) : null) : null,
    f('description', 'Descrição (opcional)', h('textarea', { class: 'f', rows: 3, onInput: (e) => { set.description = e.target.value; } }, p.description || '')),
    h('div', { class: 'field' }, h('label', null, 'Foto do produto'), imgBox, h('input', { class: 'f', id: 'src', placeholder: 'Fonte da imagem (ex.: site oficial do fabricante, URL)', value: p.image_source || '', onInput: (e) => { set.image_source = e.target.value; }, style: { marginTop: '8px' } }), h('p', { class: 'note' }, icon('info', 16), 'Use fotos do fabricante/distribuidor do item exato. Mín. 300×300 px; a loja padroniza em fundo branco, quadrado.')),
    h('div', { class: 'field' }, h('label', null, 'Galeria (fotos extras)'), galBox),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: !!p.active, onChange: (e) => { set.active = e.target.checked; } }), 'Produto ativo (visível na loja)'), h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: !!p.featured, onChange: (e) => { set.featured = e.target.checked; } }), 'Destaque na página inicial')),
    h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { if (set.price !== undefined && set.price === '') set.price = null; await api('/products/' + encodeURIComponent(sku), { method: 'PATCH', body: set }); toast('Produto salvo.', 'ok'); close(); done(); }) }, 'Salvar'), h('button', { class: 'btn btn-ghost', onClick: () => { close(); done(); } }, 'Fechar')));
  const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: () => { close(); done(); } }); const close = () => { m.remove(); sc.remove(); };
  document.body.append(sc, m); requestAnimationFrame(() => m.classList.add('in'));
}

function hintText(p) { const bx = p.sale?.bx; if (!bx || p.price == null) return ''; const per = Math.round(p.price * 100) / 100; return `Preço cadastrado: ${brl(per)} (unidade ${p.unit}) · rendimento ${String(bx).replace('.', ',')} m²/caixa. Se for por caixa: ${brl(per)}/caixa (≈ ${brl(Math.round(per / bx * 100) / 100)}/m²). Se for por m²: ${brl(Math.round(Math.round(per * 100) * bx) / 100)}/caixa.`; }

// ---------- importar ----------
async function importar() {
  const res = h('div'); let file = null;
  const fin = h('input', { type: 'file', accept: '.xlsx,.csv', hidden: true, onChange: (e) => { file = e.target.files[0]; drop.textContent = file ? `Arquivo: ${file.name}` : 'Escolher arquivo'; res.replaceChildren(); } });
  const drop = h('button', { class: 'drop btn-block', style: { width: '100%' }, onClick: () => fin.click() }, 'Escolher planilha (.xlsx ou .csv)');
  const deact = h('input', { type: 'checkbox' });
  const run = (commit) => safe(async () => {
    if (!file) { toast('Escolha um arquivo primeiro.', 'err'); return; }
    const fd = new FormData(); fd.append('file', file); fd.append('commit', commit ? '1' : '0'); fd.append('deactivateMissing', deact.checked ? '1' : '0');
    let r; try { r = await api('/import', { method: 'POST', form: fd }); } catch (e) { if (e.data?.errors) { showReport({ errors: e.data.errors, warnings: e.data.warnings || [], summary: null }); return; } throw e; }
    showReport(r); if (commit) { A.cats = await api('/categories'); toast('Importação concluída.', 'ok'); }
  });
  function showReport(r) {
    const s = r.summary;
    res.replaceChildren(h('div', { class: 'panel' }, h('h2', null, r.committed ? 'Importação concluída' : 'Simulação (nada foi gravado ainda)'),
      s ? h('div', { class: 'stats' }, stat(s.created, 'Novos'), stat(s.updated, 'Atualizados'), stat(s.unchanged, 'Sem mudança'), stat(s.deactivated, 'Desativados')) : null,
      s ? h('p', null, `${s.newActive} produtos novos entram ativos; ${s.activated} reativados.${s.missingFromFile ? ` ${s.missingFromFile} produtos não estavam na planilha.` : ''}`) : null,
      (r.errorCount ?? r.errors.length) ? h('div', { style: { marginTop: '12px' } }, h('h3', { style: { color: 'var(--red)' } }, `${r.errorCount ?? r.errors.length} erros (linhas ignoradas)`), h('ul', { class: 'err-list' }, ...r.errors.map(e => h('li', null, `Linha ${e.row}${e.sku ? ' · SKU ' + e.sku : ''}: ${e.msg}`)))) : h('p', { class: 'pill ok', style: { marginTop: '8px' } }, 'Nenhum erro encontrado'),
      (r.warningCount ?? r.warnings.length) ? h('details', { style: { marginTop: '12px' } }, h('summary', { style: { fontWeight: 800, cursor: 'pointer' } }, `${r.warningCount ?? r.warnings.length} avisos`), h('ul', { class: 'err-list' }, ...r.warnings.map(w => h('li', null, w)))) : null,
      !r.committed && s ? h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: run(true) }, 'Confirmar importação')) : null));
  }
  return [...title('Importar produtos', 'Envie a planilha exportada do sistema da loja (XLSX ou CSV). Primeiro simule, depois confirme.'),
    h('div', { class: 'panel' }, fin, drop, h('label', { class: 'opt', style: { marginTop: '10px' } }, deact, 'Desativar produtos que não estão na planilha'),
      h('p', { class: 'note' }, icon('info', 16), 'Colunas reconhecidas: Código (SKU), Descrição, Unidade, Situação (Ativo/Inativo), Preço de venda, Código de barras, Referência — e opcionalmente Categoria, Subcategoria, Marca. Colunas fiscais e de custo são ignoradas e nunca vão para a loja.'),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn btn-primary', onClick: run(false) }, 'Validar planilha (simulação)'))), res];
}

// ---------- auditoria ----------
async function auditoria() {
  const r = await api('/audit?limit=400'), body = h('div');
  const sel = new Set();
  const tag = (i) => h('span', { class: 'pill ' + (i.severity === 'block' ? 'off' : 'ok') }, i.severity === 'block' ? 'bloqueia o preço' : 'aviso');
  const rows = r.issues.map(i => h('tr', null,
    h('td', null, i.severity === 'block' && i.code === 'PISO_BASE_PRECO' ? h('input', { type: 'checkbox', 'aria-label': 'Selecionar', onChange: (e) => { e.target.checked ? sel.add(i.sku) : sel.delete(i.sku); count.textContent = `${sel.size} selecionados`; } }) : null),
    h('td', null, h('b', null, i.name), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, `SKU ${i.sku} · ${i.unit} · ${i.price != null ? brl(i.price) : 'sem preço'}`)),
    h('td', null, tag(i), h('br'), h('small', null, i.msg), i.hint ? h('small', { style: { display: 'block', color: 'var(--blue-700)', fontWeight: 700 } }, `Se por caixa: ${brl(i.hint.perBox)}/caixa (≈ ${brl(i.hint.perM2IfBox)}/m²) · Se por m²: ${brl(i.hint.boxIfM2)}/caixa`) : null),
    h('td', null, h('button', { class: 'btn btn-sm btn-ghost', onClick: () => editProduct(i.sku, () => open('auditoria')) }, icon('edit', 15), 'Abrir'), i.severity !== 'block' && !i.reviewed ? h('button', { class: 'btn btn-sm btn-ghost', style: { marginLeft: '6px' }, onClick: safe(async () => { await api('/products/' + encodeURIComponent(i.sku), { method: 'PATCH', body: { review_ok: true } }); toast('Marcado como conferido.', 'ok'); open('auditoria'); }) }, 'Conferido') : null)));
  const count = h('span', { style: { fontWeight: 700 } }, '0 selecionados');
  const bulk = (basis, label) => h('button', { class: 'btn btn-sm btn-primary', onClick: safe(async () => { if (!sel.size) { toast('Selecione os pisos primeiro.', 'err'); return; } if (!confirm(`Confirmar que o preço de ${sel.size} produtos é ${label}?`)) return; await api('/products/bulk', { method: 'POST', body: { skus: [...sel], action: 'price_basis', value: basis } }); toast('Base de preço confirmada.', 'ok'); open('auditoria'); }) }, `Preço é ${label}`);
  body.append(h('div', { class: 'panel' }, h('h2', null, 'Unidades de medida no cadastro (itens ativos)'), h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Unidade', 'Significado', 'Itens', 'Sem preço', 'Exemplo'].map(x => h('th', null, x)))), h('tbody', null, ...r.units.map(u => h('tr', null, h('td', null, h('b', null, u.unit)), h('td', null, u.label || h('span', { class: 'pill off' }, 'não confirmado')), h('td', null, u.n), h('td', null, u.noPrice), h('td', null, u.example)))))),
    h('a', { class: 'btn btn-sm btn-ghost', style: { marginTop: '10px' }, href: '/api/admin/audit.csv' }, 'Baixar auditoria completa (CSV)')),
    h('div', { class: 'panel' }, h('h2', null, `Pendências (${r.total})`), h('p', { class: 'note' }, icon('info', 16), 'Pisos cadastrados em m² com rendimento por caixa ficam com o preço oculto (“Consultar preço pelo WhatsApp”) até você confirmar se o valor cadastrado é por caixa ou por m². Nada é convertido sem a sua confirmação.'),
      h('div', { class: 'row', style: { margin: '10px 0' } }, count, bulk('cx', 'por CAIXA'), bulk('m2', 'por m² (converter para caixa)')),
      r.issues.length ? h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['', 'Produto', 'Pendência', ''].map(x => h('th', null, x)))), h('tbody', null, ...rows))) : h('p', { class: 'pill ok' }, 'Nenhuma pendência.'), r.total > r.issues.length ? h('p', null, `Mostrando ${r.issues.length} de ${r.total}. Baixe o CSV para a lista completa.`) : null));
  return [...title('Auditoria de unidades e preços', 'Confira as unidades vendidas, as conversões e o que ainda depende da sua confirmação.'), body];
}

// ---------- imagens ----------
async function imagens() {
  const s = await api('/stats'), res = h('div');
  const src = h('input', { class: 'f', placeholder: 'Fonte das imagens (ex.: site oficial do fabricante)' });
  const fin = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onChange: safe(async (e) => {
    // um arquivo por requisição (limite de 4,5 MB por envio na hospedagem) e redução no navegador antes de enviar
    const files = [...e.target.files], errs = []; let ok = 0;
    for (let i = 0; i < files.length; i++) {
      res.replaceChildren(h('p', null, `Enviando ${i + 1} de ${files.length}…`));
      try { const fd = new FormData(); fd.append('images', await shrink(files[i]), files[i].name); fd.append('source', src.value); const r = await api('/images/bulk', { method: 'POST', form: fd }); ok += r.ok; errs.push(...r.errors); } catch (x) { errs.push({ file: files[i].name, msg: x.message }); }
    }
    res.replaceChildren(h('p', { class: 'pill ok' }, `${ok} imagens associadas`), errs.length ? h('ul', { class: 'err-list' }, ...errs.map(x => h('li', null, `${x.file}: ${x.msg}`))) : null); toast('Envio concluído.', ok ? 'ok' : 'err'); e.target.value = '';
  }) });
  return [...title('Imagens dos produtos', 'Cada foto é associada ao produto pelo SKU. Produtos sem foto aparecem com um ícone da categoria — nunca com foto de outro produto.'),
    h('div', { class: 'stats' }, stat(s.products.active - s.products.pending_img, 'Ativos com foto'), stat(s.products.pending_img, 'Ativos pendentes de imagem', true)),
    h('div', { class: 'panel' }, h('h2', null, '1. Baixe a lista de pendências'), h('p', null, 'Planilha com SKU, EAN, nome e marca dos produtos ativos sem foto — use para buscar no site do fabricante/distribuidor.'), h('a', { class: 'btn btn-ghost', style: { marginTop: '10px' }, href: '/api/admin/images/pending.csv' }, 'Baixar pendências (CSV)')),
    h('div', { class: 'panel' }, h('h2', null, '2. Envie fotos em lote'), h('p', { class: 'note' }, icon('info', 16), 'Nomeie cada arquivo com o SKU: 000123.jpg (foto principal), 000123_2.jpg, 000123_3.jpg (galeria) … Fundo branco, produto centralizado, mínimo 300×300 px, sem marca d’água. O sistema converte para WebP quadrado de 900 px.'), src, fin, h('button', { class: 'btn btn-primary', style: { marginTop: '10px' }, onClick: () => fin.click() }, icon('up', 18), 'Escolher imagens'), res),
    h('div', { class: 'panel' }, h('h2', null, 'Pendências por categoria'), h('table', { class: 't' }, h('tbody', null, ...s.byCat.sort((a, b) => b.noimg - a.noimg).map(c => h('tr', null, h('td', null, catName(c.slug)), h('td', null, `${c.noimg} de ${c.n} sem foto`))))))];
}

// ---------- categorias e marcas ----------
async function categorias() {
  const brands = await api('/brands');
  return [...title('Categorias e marcas'),
    ...A.cats.map(c => { const nm = h('input', { class: 'f', value: c.name }), cl = h('input', { type: 'color', value: c.color || '#2D2DFF', style: { width: '54px', height: '46px', border: 0, background: 'none' }, 'aria-label': 'Cor' }), vis = h('input', { type: 'checkbox', checked: !!c.visible });
      return h('div', { class: 'panel' }, h('div', { class: 'row' }, nm, cl, h('label', { class: 'opt' }, vis, 'Visível'), h('button', { class: 'btn btn-sm btn-primary', onClick: safe(async () => { await api('/categories/' + c.slug, { method: 'PATCH', body: { name: nm.value, color: cl.value, visible: vis.checked } }); A.cats = await api('/categories'); toast('Categoria salva.', 'ok'); }) }, 'Salvar')),
        h('p', { class: 'sub', style: { margin: '6px 0' } }, `${c.active} ativos de ${c.total} produtos`), c.subs.length ? h('div', { class: 'row' }, ...c.subs.map(s => h('button', { class: 'chip', title: 'Renomear subcategoria', onClick: safe(async () => { const to = prompt(`Renomear “${s.name}” para:`, s.name); if (to && to !== s.name) { const r = await api(`/categories/${c.slug}/rename-sub`, { method: 'POST', body: { from: s.name, to } }); toast(`${r.updated} produtos atualizados.`, 'ok'); open('categorias'); } }) }, `${s.name} · ${s.active}`))) : null); }),
    h('div', { class: 'panel' }, h('h2', null, 'Nova categoria'), h('div', { class: 'row' }, ...(() => { const n = h('input', { class: 'f', placeholder: 'Nome da categoria', style: { flex: 1, width: 'auto' } }); return [n, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/categories', { method: 'POST', body: { name: n.value } }); toast('Categoria criada.', 'ok'); open('categorias'); }) }, 'Criar')]; })())),
    h('div', { class: 'panel' }, h('h2', null, 'Marcas'), h('p', { class: 'sub' }, 'Marcas só são identificadas quando aparecem escritas na descrição do produto. Você pode corrigir o nome aqui ou em cada produto.'), brands.length ? h('div', { class: 'row' }, ...brands.map(b => h('button', { class: 'chip', onClick: safe(async () => { const to = prompt(`Renomear a marca “${b.name}” para:`, b.name); if (to && to !== b.name) { await api('/brands/rename', { method: 'POST', body: { from: b.name, to } }); open('categorias'); } }) }, `${b.name} · ${b.active}`))) : h('p', null, 'Nenhuma marca identificada.'))];
}

// ---------- configurações ----------
async function config() {
  const s = await api('/settings'), d = {};
  const fld = (k, l, o = {}) => h('div', { class: 'field' }, h('label', null, l), h('input', { class: 'f', value: s[k] ?? '', onInput: (e) => { d[k] = e.target.value; }, ...o }));
  const pw = {};
  return [...title('Configurações'),
    h('div', { class: 'panel' }, h('h2', null, 'WhatsApp e dados da loja'), h('div', { class: 'grid2' }, fld('whatsapp', 'WhatsApp oficial (com DDD)', { inputmode: 'tel', placeholder: '(88) 99934-4679' }), fld('store_name', 'Nome da loja'), fld('tagline', 'Slogan'), fld('address', 'Endereço'), fld('hours', 'Horário de funcionamento'), fld('instagram', 'Instagram (sem @)'), fld('hero_title', 'Título da página inicial'), fld('hero_sub', 'Subtítulo da página inicial')),
      h('label', { class: 'opt', style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: s.show_prices !== '0', onChange: (e) => { d.show_prices = e.target.checked; } }), 'Exibir preços na loja (desmarque para tudo “sob consulta”)'),
      h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/settings', { method: 'PUT', body: d }); toast('Configurações salvas.', 'ok'); }) }, 'Salvar'))),
    h('div', { class: 'panel' }, h('h2', null, 'Alterar senha'), h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', null, 'Senha atual'), h('input', { class: 'f', type: 'password', autocomplete: 'current-password', onInput: (e) => { pw.current = e.target.value; } })), h('div', { class: 'field' }, h('label', null, 'Nova senha (10+ caracteres, letras e números)'), h('input', { class: 'f', type: 'password', autocomplete: 'new-password', onInput: (e) => { pw.next = e.target.value; } }))),
      h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/password', { method: 'POST', body: pw }); toast('Senha alterada.', 'ok'); }) }, 'Trocar senha')))];
}
const VIEWS = { painel, catalogos, produtos, importar, auditoria, imagens, categorias, config };

(async () => { try { const r = await api('/me'); A.csrf = r.csrf; A.user = r.user; r.mustChange ? forceChange() : start(); } catch { showLogin(); } })();
