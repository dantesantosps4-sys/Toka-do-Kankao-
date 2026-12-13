import { h, $, clear, toast } from './dom.js';
import './select.js';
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
  }) }, h('img', { src: '/img/logo-192.png?v=2', alt: '' }), h('h1', null, 'Painel do vendedor'), msg ? h('p', { class: 'note', role: 'alert' }, icon('info', 16), msg) : null,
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

// biblioteca de mídia (módulo carregado sob demanda)
let _M = null;
const M = async () => { if (!_M) { _M = await import('./media-ui.js'); _M.init({ api, safe, csrf: () => A.csrf }); } return _M; };
const folderFor = (cat) => ({ tintas: 'tintas-e-cores', 'pisos-revestimentos': 'pisos-e-revestimentos', ferramentas: 'ferramentas' })[cat] || 'produtos';

// ---------- shell ----------
const TABS = [['painel', 'Painel', 'home'], ['catalogos', 'Catálogos', 'share'], ['produtos', 'Produtos', 'box'], ['importar', 'Importar', 'up'], ['auditoria', 'Auditoria', 'info'], ['midia', 'Mídia', 'image'], ['imagens', 'Fotos por SKU', 'up'], ['categorias', 'Categorias e marcas', 'tile'], ['config', 'Configurações', 'gear']];
async function start() {
  A.cats = await api('/categories');
  const view = h('div', { class: 'content', id: 'view' });
  root.replaceChildren(h('div', { class: 'shell' }, h('nav', { class: 'side', 'aria-label': 'Painel' }, h('div', { class: 'logo' }, h('img', { src: '/img/logo-192.png?v=2', alt: '' }), h('b', null, 'Painel')),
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
  const list = await api('/catalogs');
  const linkOf = (c) => `${location.origin}/catalogo/${c.slug}`;
  const copy = async (c) => { try { await navigator.clipboard.writeText(linkOf(c)); toast('Link copiado!', 'ok'); } catch { toast(linkOf(c)); } };
  const wa = (c) => `https://wa.me/?text=${encodeURIComponent(`Olá! Separei uma seleção de produtos para você: ${c.title}\n${linkOf(c)}`)}`;
  const rows = list.map(c => h('tr', null,
    h('td', null, h('b', null, c.title), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, `/catalogo/${c.slug}`)),
    h('td', null, `${c.count} de ${c.selected}`), h('td', null, c.views),
    h('td', null, h('span', { class: 'pill ' + (c.enabled ? 'ok' : 'off') }, c.enabled ? 'Publicado' : 'Rascunho')),
    h('td', null, h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm btn-ghost', onClick: safe(() => editor(c.slug)) }, icon('edit', 15), 'Editar'),
      h('a', { class: 'btn btn-sm btn-ghost', href: `/catalogo/${c.slug}`, target: '_blank', rel: 'noopener' }, 'Visualizar'),
      h('button', { class: 'btn btn-sm btn-ghost', onClick: () => copy(c) }, icon('copy', 15), 'Copiar link'),
      h('a', { class: 'btn btn-sm btn-wa', href: wa(c), target: '_blank', rel: 'noopener' }, icon('whats', 15), 'WhatsApp'),
      h('button', { class: 'btn btn-sm btn-ghost', onClick: safe(async () => { const r = await api(`/catalogs/${c.slug}/duplicate`, { method: 'POST', body: {} }); toast('Cópia criada como rascunho.', 'ok'); await editor(r.slug); }) }, 'Duplicar'),
      h('button', { class: 'btn btn-sm btn-ghost', onClick: safe(async () => { await api('/catalogs/' + c.slug, { method: 'PATCH', body: { enabled: !c.enabled } }); toast(c.enabled ? 'Catálogo despublicado.' : 'Catálogo publicado.', 'ok'); open('catalogos'); }) }, c.enabled ? 'Despublicar' : 'Publicar'),
      h('button', { class: 'btn btn-sm btn-danger-ghost', 'aria-label': `Excluir ${c.title}`, onClick: safe(async () => { if (confirm(`Excluir o catálogo “${c.title}”? O link deixará de funcionar.`)) { await api('/catalogs/' + c.slug, { method: 'DELETE' }); open('catalogos'); } }) }, icon('trash', 15))))));
  return [...title('Catálogos', 'Cada catálogo é a própria loja, mostrando só os produtos que você escolher. Cada um tem o seu link.'),
    h('div', { class: 'panel' }, h('div', { class: 'row sp' }, h('h2', null, 'Meus catálogos'), h('button', { class: 'btn btn-primary', onClick: safe(() => editor(null)) }, icon('plus', 18), 'Criar catálogo')),
      list.length ? h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Catálogo', 'Produtos (ativos de selecionados)', 'Acessos', 'Situação', ''].map(x => h('th', null, x)))), h('tbody', null, ...rows))) : h('p', null, 'Você ainda não criou nenhum catálogo. Clique em “Criar catálogo”.'),
      h('p', { class: 'note', style: { marginTop: '10px' } }, icon('info', 16), 'Produtos desativados somem sozinhos dos catálogos. Preços, unidades e variações vêm sempre do cadastro central.'))];
}
// editor: nome → categorias → produtos (um a um) → salvar/publicar → link
async function editor(slug) {
  const MU = await M(), v = $('#view');
  const cur = slug ? await api('/catalogs/' + slug) : { title: '', note: '', enabled: true, items: [], cover: null };
  const sel = new Map(cur.items.map(i => [i.id, i])), f = { category: '', sub: '', q: '', page: 1 };
  let cats = [], found = [], total = 0, loading = false;
  const name = h('input', { class: 'f', value: cur.title, maxlength: 100, placeholder: 'Ex.: Eletricidade', onInput: (e) => { cur.title = e.target.value; upd(); } });
  const note = h('input', { class: 'f', value: cur.note || '', maxlength: 400, placeholder: 'Ex.: Separei as opções que conversamos.', onInput: (e) => { cur.note = e.target.value; } });
  const counter = h('b', null), saveBtn = h('button', { class: 'btn btn-primary', onClick: safe(save) }, icon('check', 18), slug ? 'Salvar alterações' : 'Salvar catálogo');
  const catSel = h('select', { class: 'f', 'aria-label': 'Categoria', onChange: (e) => { f.category = e.target.value; f.sub = ''; f.page = 1; fillSubs(); search(true); } });
  const subSel = h('select', { class: 'f', 'aria-label': 'Subcategoria', onChange: (e) => { f.sub = e.target.value; f.page = 1; search(true); } });
  const q = h('input', { class: 'f', type: 'search', placeholder: 'Buscar por nome, marca ou código…', 'aria-label': 'Buscar produtos', onInput: (e) => { clearTimeout(q.t); q.t = setTimeout(() => { f.q = e.target.value.trim(); f.page = 1; search(true); }, 250); } });
  const listEl = h('div', { class: 'pick-list' }), moreEl = h('div', { class: 'row', style: { justifyContent: 'center', margin: '10px 0' } }), bulkEl = h('div', { class: 'row' });
  const pub = h('input', { type: 'checkbox', checked: cur.enabled, onChange: (e) => { cur.enabled = e.target.checked; } });
  function upd() { counter.textContent = `${sel.size.toLocaleString('pt-BR')} ${sel.size === 1 ? 'produto selecionado' : 'produtos selecionados'}`; saveBtn.disabled = !sel.size || !cur.title.trim(); }
  function fillSubs() { const c = cats.find(x => x.slug === f.category); subSel.replaceChildren(h('option', { value: '' }, 'Todas as subcategorias'), ...(c ? c.subs.map(s => h('option', { value: s.name }, `${s.name} (${s.count})`)) : [])); subSel.disabled = !c; }
  const row = (i) => { const id = 'pk-' + i.id; return h('label', { class: 'pk', for: id }, h('input', { type: 'checkbox', id, checked: sel.has(i.id), onChange: (e) => { e.target.checked ? sel.set(i.id, i) : sel.delete(i.id); upd(); paintChosen(); } }),
    i.img ? h('img', { class: 'thumb', src: i.img.replace('/media/p/', '/media/t/'), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('div', { class: 'thumb e' }, ''), h('span', null, h('b', null, i.n), h('small', null, `${catName(i.c)}${i.s ? ' · ' + i.s : ''} · ${i.nv === 1 ? 'SKU ' + (i.sku || '') : i.nv + ' opções'}`))); };
  async function search(reset) {
    if (loading) return; loading = true;
    try {
      const qs = new URLSearchParams({ page: f.page, size: 60 }); if (f.category) qs.set('category', f.category); if (f.sub) qs.set('sub', f.sub); if (f.q) qs.set('q', f.q);
      const r = await api('/catalog-items?' + qs); if (!cats.length) { cats = r.categories; catSel.replaceChildren(h('option', { value: '' }, 'Todas as categorias'), ...cats.map(c => h('option', { value: c.slug }, `${c.name} (${c.count})`))); fillSubs(); }
      total = r.total; found = reset ? r.items : found.concat(r.items);
      if (reset) listEl.replaceChildren(); listEl.append(...(reset ? found : r.items).map(row));
      if (!found.length) listEl.replaceChildren(h('p', { class: 'ml-empty' }, 'Nenhum produto ativo encontrado.'));
      moreEl.replaceChildren(found.length < total ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { f.page++; search(false); } }, `Carregar mais (${total - found.length})`) : null);
      bulkEl.replaceChildren(h('span', null, `${total.toLocaleString('pt-BR')} produtos neste filtro`),
        h('button', { class: 'btn btn-sm btn-ghost', onClick: safe(async () => { const qs2 = new URLSearchParams({ size: 1, ids: 1 }); if (f.category) qs2.set('category', f.category); if (f.sub) qs2.set('sub', f.sub); if (f.q) qs2.set('q', f.q); const all = await api('/catalog-items?' + qs2); if (all.total > 400 && !confirm(`Marcar os ${all.total} produtos deste filtro?`)) return; const full = await api('/catalog-items?' + qs2.toString().replace('size=1', 'size=200')); for (const i of full.items) sel.set(i.id, i); for (let p = 2; p * 200 - 200 < all.total; p++) { const more = await api('/catalog-items?' + qs2.toString().replace('size=1', 'size=200') + '&page=' + p); for (const i of more.items) sel.set(i.id, i); } upd(); paintChosen(); search(true); }) }, 'Marcar todos deste filtro'),
        h('button', { class: 'btn btn-sm btn-ghost', onClick: () => { for (const i of found) sel.delete(i.id); upd(); paintChosen(); listEl.replaceChildren(...found.map(row)); } }, 'Desmarcar os listados'));
    } finally { loading = false; }
  }
  const chosen = h('div', { class: 'row', style: { marginTop: '6px' } });
  function paintChosen() { const arr = [...sel.values()]; chosen.replaceChildren(...arr.slice(0, 40).map(i => h('span', { class: 'chipx' }, i.n, h('button', { 'aria-label': `Remover ${i.n}`, onClick: () => { sel.delete(i.id); upd(); paintChosen(); const cb = $('#pk-' + i.id); if (cb) cb.checked = false; } }, icon('close', 12)))), arr.length > 40 ? h('small', null, `+ ${arr.length - 40} outros`) : null); }
  async function save() {
    const body = { title: cur.title, note: cur.note || '', items: [...sel.keys()], categories: [], subs: [], enabled: cur.enabled };
    const r = slug ? await api('/catalogs/' + slug, { method: 'PATCH', body }) : await api('/catalogs', { method: 'POST', body });
    if (!slug && cur._cover) await api('/catalogs/' + r.slug, { method: 'PATCH', body: { cover: cur._cover } });
    toast(slug ? 'Catálogo atualizado.' : 'Catálogo criado.', 'ok'); showLink(r); open('catalogos');
  }
  v.replaceChildren(...title(slug ? 'Editar catálogo' : 'Criar catálogo', 'Escolha os produtos que o cliente vai ver. Só o que estiver marcado aparece.'),
    h('div', { class: 'panel' }, h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', null, 'Nome do catálogo ', h('i', null, '*')), name), h('div', { class: 'field' }, h('label', null, 'Mensagem para o cliente (opcional)'), note)),
      h('div', { class: 'field' }, h('label', null, 'Imagem de capa (opcional)'), MU.imageField({ value: cur.cover, folder: 'banners', label: 'Capa do catálogo', thumbSize: 72, onChange: async (fl) => { cur.cover = fl; if (slug) { await api('/catalogs/' + slug, { method: 'PATCH', body: { cover: fl } }); toast('Capa salva.', 'ok'); } else cur._cover = fl; } }))),
    h('div', { class: 'panel' }, h('h2', null, 'Produtos do catálogo'), h('div', { class: 'row' }, catSel, subSel, q), h('div', { style: { margin: '8px 0' } }, bulkEl), listEl, moreEl),
    h('div', { class: 'panel' }, h('h2', null, 'Selecionados'), chosen, h('p', { class: 'note', style: { marginTop: '8px' } }, icon('info', 16), 'Cada item inclui todas as variações ativas (cores, tamanhos…). Nada é adicionado automaticamente.')),
    h('div', { class: 'panel stickybar' }, h('div', { class: 'row sp' }, counter, h('label', { class: 'opt' }, pub, 'Publicar (visível por link)'), h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', onClick: () => open('catalogos') }, 'Cancelar'), saveBtn))));
  upd(); paintChosen(); await search(true);
}
function showLink(c) {
  const link = `${location.origin}/catalogo/${c.slug}`, msg = `Olá! Separei uma seleção de produtos para você: ${c.title}\n${link}`;
  const m = h('div', { class: 'modal wide', role: 'dialog', 'aria-modal': 'true' }, h('h2', { style: { fontSize: '20px', marginBottom: '6px' } }, c.enabled ? 'Catálogo publicado!' : 'Catálogo salvo como rascunho'), h('p', { class: 'sub' }, `${c.title} — ${c.count} produtos${c.enabled ? '' : ' · publique para o cliente conseguir abrir o link'}`),
    h('div', { class: 'linkbox' }, h('span', { style: { flex: 1 } }, link), h('button', { class: 'btn btn-sm btn-primary', onClick: async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado!', 'ok'); } catch { toast('Copie manualmente o link acima.', 'err'); } } }, icon('copy', 15), 'Copiar')),
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('a', { class: 'btn btn-wa', target: '_blank', rel: 'noopener', href: `https://wa.me/?text=${encodeURIComponent(msg)}` }, icon('whats', 18), 'Enviar pelo WhatsApp'), h('a', { class: 'btn btn-ghost', target: '_blank', rel: 'noopener', href: link }, 'Visualizar como o cliente'), h('button', { class: 'btn btn-ghost', onClick: () => { m.remove(); sc.remove(); } }, 'Fechar')));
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
  const MU = await M();
  const imgBox = MU.imageField({ value: p.image, folder: folderFor(p.category), label: 'Foto principal do produto', thumbSize: 90, onChange: async (f) => { const r = await api(`/products/${encodeURIComponent(sku)}/media`, { method: 'PUT', body: { image: f } }); p.image = r.image; toast(f ? 'Foto principal definida.' : 'Foto removida.', 'ok'); } });
  const galBox = MU.galleryField({ value: p.gallery || [], folder: folderFor(p.category), onChange: async (g) => { const r = await api(`/products/${encodeURIComponent(sku)}/media`, { method: 'PUT', body: { gallery: g } }); p.gallery = r.gallery; } });
    const m = h('div', { class: 'modal wide', role: 'dialog', 'aria-modal': 'true' }, h('h2', { style: { fontSize: '19px' } }, 'Editar produto'), h('p', { class: 'sub' }, `SKU ${p.sku}${p.barcode ? ' · ' + p.barcode : ''} — cadastro: ${p.name_src}`),
    h('div', { class: 'grid2' }, f('name', 'Nome na loja', inp('name')), f('brand', 'Marca', inp('brand')),
      f('category', 'Categoria', h('select', { class: 'f', onChange: (e) => { set.category = e.target.value; } }, ...A.cats.map(c => h('option', { value: c.slug, selected: c.slug === p.category }, c.name)))), f('sub', 'Subcategoria', inp('sub')),
      f('price', 'Preço (R$) — vazio = sob consulta', inp('price', { inputmode: 'decimal', value: p.price ?? '' })), f('unit', 'Unidade original do cadastro', inp('unit', { maxlength: 6 }))),
    h('div', { class: 'grid2' }, f('manufacturer', 'Fabricante', inp('manufacturer')), f('model', 'Modelo', inp('model')), f('ref', 'Referência', inp('ref')), f('mfr_code', 'Código do fabricante', inp('mfr_code'))),
    p.category === 'pisos-revestimentos' || p.unit === 'CX' ? h('div', { class: 'panel', style: { margin: '10px 0' } }, h('h3', null, 'Venda por caixa'), h('div', { class: 'grid2' }, f('box_m2', 'Rendimento (m² por caixa)', inp('box_m2', { inputmode: 'decimal', value: p.box_m2 ?? p.attrs?.caixa_m2 ?? '' })),
      f('price_basis', 'O preço cadastrado é…', h('select', { class: 'f', onChange: (e) => { set.price_basis = e.target.value || null; } }, h('option', { value: '' }, '— a validar (preço oculto na loja)'), h('option', { value: 'cx', selected: p.price_basis === 'cx' }, 'por CAIXA'), h('option', { value: 'm2', selected: p.price_basis === 'm2' }, 'por m² (a loja converte para caixa)')))), p.issues?.find(i => i.code === 'PISO_BASE_PRECO') ? h('p', { class: 'note' }, icon('info', 16), hintText(p)) : null) : null,
    f('description', 'Descrição (opcional)', h('textarea', { class: 'f', rows: 3, onInput: (e) => { set.description = e.target.value; } }, p.description || '')),
    h('div', { class: 'field' }, h('label', null, 'Foto do produto'), imgBox, h('input', { class: 'f', id: 'src', placeholder: 'Fonte da imagem (ex.: site oficial do fabricante, URL)', value: p.image_source || '', onInput: (e) => { set.image_source = e.target.value; }, style: { marginTop: '8px' } }), h('p', { class: 'note' }, icon('info', 16), 'Escolha da biblioteca ou envie uma nova. Use fotos do item exato (fabricante/distribuidor). Mín. 300×300 px; a loja padroniza em fundo branco, quadrado.')),
    h('div', { class: 'field' }, h('label', null, 'Galeria (fotos extras)'), galBox),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: !!p.active, onChange: (e) => { set.active = e.target.checked; } }), 'Produto ativo (visível na loja)'), h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: !!p.featured, onChange: (e) => { set.featured = e.target.checked; } }), 'Destaque na página inicial')),
    h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { if (set.price !== undefined && set.price === '') set.price = null; await api('/products/' + encodeURIComponent(sku), { method: 'PATCH', body: set }); toast('Produto salvo.', 'ok'); close(); done(); }) }, 'Salvar'), h('button', { class: 'btn btn-ghost', onClick: () => { close(); done(); } }, 'Fechar')));
  const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: () => { close(); done(); } }); const close = () => { m.remove(); sc.remove(); };
  document.body.append(sc, m); requestAnimationFrame(() => m.classList.add('in'));
}

function hintText(p) { const bx = p.sale?.bx; if (!bx || p.price == null) return ''; const per = Math.round(p.price * 100) / 100; return `Preço cadastrado: ${brl(per)} (unidade ${p.unit}) · rendimento ${String(bx).replace('.', ',')} m²/caixa. Se for por caixa: ${brl(per)}/caixa (≈ ${brl(Math.round(per / bx * 100) / 100)}/m²). Se for por m²: ${brl(Math.round(Math.round(per * 100) * bx) / 100)}/caixa.`; }

// ---------- importar ----------
async function importar() {
  const MU = await M(); const res = h('div'); let file = null;
  const fname = h('p', { class: 'pill ok', hidden: true, style: { marginTop: '8px' } });
  const drop = MU.dropzone({ accept: '.xlsx,.csv', multiple: false, label: 'Arraste a planilha para cá ou clique para escolher', hint: '.xlsx ou .csv', onFiles: ([f]) => { if (!/\.(xlsx|csv)$/i.test(f.name)) { toast('Use um arquivo .xlsx ou .csv.', 'err'); return; } file = f; fname.hidden = false; fname.textContent = `Arquivo: ${f.name}`; res.replaceChildren(); } });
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
    h('div', { class: 'panel' }, drop, fname, h('label', { class: 'opt', style: { marginTop: '10px' } }, deact, 'Desativar produtos que não estão na planilha'),
      h('p', { class: 'note' }, icon('info', 16), 'Colunas reconhecidas: Código (SKU), Descrição, Unidade, Situação (Ativo/Inativo), Preço de venda, Código de barras, Referência — e opcionalmente Categoria, Subcategoria, Marca. Colunas fiscais e de custo são ignoradas e nunca vão para a loja.'),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn btn-primary', onClick: run(false) }, 'Validar planilha (simulação)'))), res];
}

// ---------- auditoria ----------
async function auditoria() {
  const [r, cl] = await Promise.all([api('/audit?limit=400'), api('/classification')]), body = h('div');
  const sel = new Set();
  const reclass = safe(async () => {
    const pre = await api('/reclassify', { method: 'POST', body: { dryRun: true } });
    if (!pre.changed) { toast('Todas as categorias já estão de acordo com as regras.', 'ok'); return; }
    const top = pre.moves.slice(0, 8).map(m => `${m.n} × ${m.move}`).join('\n');
    if (!confirm(`${pre.changed} de ${pre.total} produtos mudariam de categoria (nenhum é apagado; ajustes manuais são preservados):\n\n${top}\n\nAplicar?`)) return;
    const done = await api('/reclassify', { method: 'POST', body: { dryRun: false } });
    toast(`${done.changed} produtos reclassificados.`, 'ok'); open('auditoria');
  });
  const classPanel = h('div', { class: 'panel' }, h('h2', null, 'Classificação por categoria'),
    h('p', { class: 'note' }, icon('info', 16), 'Cada produto é classificado pela descrição e pelo NCM. Quando não há segurança, ele vai para “Revisão pendente” (fica fora da vitrine até você escolher a categoria correta no cadastro do produto; nada é apagado).'),
    h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Categoria', 'Produtos', 'Ativos', 'Na loja'].map(x => h('th', null, x)))),
      h('tbody', null, ...cl.categories.filter(c => c.n).map(c => h('tr', null, h('td', null, h('b', null, c.name)), h('td', null, String(c.n)), h('td', null, String(c.active)), h('td', null, c.visible ? 'sim' : 'não (revisão)')))))),
    cl.pending.length ? h('details', { style: { marginTop: '10px' } }, h('summary', null, `${cl.pending.length} produtos em revisão pendente`), h('ul', null, ...cl.pending.map(p => h('li', null, h('a', { href: '#', onClick: (e) => { e.preventDefault(); editProduct(p.sku, () => open('auditoria')); } }, p.name_src), ` · SKU ${p.sku}${p.ncm ? ' · NCM ' + p.ncm : ''}${p.active ? '' : ' · inativo'}`)))) : null,
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn btn-sm btn-primary', onClick: reclass }, 'Reaplicar regras de classificação'), h('a', { class: 'btn btn-sm btn-ghost', href: '/api/admin/classification.csv' }, 'Baixar classificação (CSV)')));
  const tag = (i) => h('span', { class: 'pill ' + (i.severity === 'block' ? 'off' : 'ok') }, i.severity === 'block' ? 'bloqueia o preço' : 'aviso');
  const rows = r.issues.map(i => h('tr', null,
    h('td', null, i.severity === 'block' && i.code === 'PISO_BASE_PRECO' ? h('input', { type: 'checkbox', 'aria-label': 'Selecionar', onChange: (e) => { e.target.checked ? sel.add(i.sku) : sel.delete(i.sku); count.textContent = `${sel.size} selecionados`; } }) : null),
    h('td', null, h('b', null, i.name), h('br'), h('small', { style: { color: 'var(--ink-3)' } }, `SKU ${i.sku} · ${i.unit} · ${i.price != null ? brl(i.price) : 'sem preço'}`)),
    h('td', null, tag(i), h('br'), h('small', null, i.msg), i.hint ? h('small', { style: { display: 'block', color: 'var(--blue-700)', fontWeight: 700 } }, `Se por caixa: ${brl(i.hint.perBox)}/caixa (≈ ${brl(i.hint.perM2IfBox)}/m²) · Se por m²: ${brl(i.hint.boxIfM2)}/caixa`) : null),
    h('td', null, h('button', { class: 'btn btn-sm btn-ghost', onClick: () => editProduct(i.sku, () => open('auditoria')) }, icon('edit', 15), 'Abrir'), i.severity !== 'block' && !i.reviewed ? h('button', { class: 'btn btn-sm btn-ghost', style: { marginLeft: '6px' }, onClick: safe(async () => { await api('/products/' + encodeURIComponent(i.sku), { method: 'PATCH', body: { review_ok: true } }); toast('Marcado como conferido.', 'ok'); open('auditoria'); }) }, 'Conferido') : null)));
  const count = h('span', { style: { fontWeight: 700 } }, '0 selecionados');
  const bulk = (basis, label) => h('button', { class: 'btn btn-sm btn-primary', onClick: safe(async () => { if (!sel.size) { toast('Selecione os pisos primeiro.', 'err'); return; } if (!confirm(`Confirmar que o preço de ${sel.size} produtos é ${label}?`)) return; await api('/products/bulk', { method: 'POST', body: { skus: [...sel], action: 'price_basis', value: basis } }); toast('Base de preço confirmada.', 'ok'); open('auditoria'); }) }, `Preço é ${label}`);
  body.append(classPanel, h('div', { class: 'panel' }, h('h2', null, 'Unidades de medida no cadastro (itens ativos)'), h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Unidade', 'Significado', 'Itens', 'Sem preço', 'Exemplo'].map(x => h('th', null, x)))), h('tbody', null, ...r.units.map(u => h('tr', null, h('td', null, h('b', null, u.unit)), h('td', null, u.label || h('span', { class: 'pill off' }, 'não confirmado')), h('td', null, u.n), h('td', null, u.noPrice), h('td', null, u.example)))))),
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
  const MU = await M();
  const fin = MU.uploadQueue({ keepAlpha: false, label: 'Arraste as fotos nomeadas com o SKU ou clique para escolher', hint: '000123.jpg = principal · 000123_2.jpg = galeria', send: (file, prog) => { const fd = new FormData(); fd.append('file', file, file.name); fd.append('source', src.value); return MU.xhrUpload('/media/by-sku', fd, prog); }, ok: () => toast('Foto associada ao produto.', 'ok') });
  return [...title('Fotos por SKU (envio em lote)', 'Cada foto é associada ao produto pelo SKU e guardada na biblioteca de mídia. Produtos sem foto aparecem com um ícone da categoria — nunca com foto de outro produto.'),
    h('div', { class: 'stats' }, stat(s.products.active - s.products.pending_img, 'Ativos com foto'), stat(s.products.pending_img, 'Ativos pendentes de imagem', true)),
    h('div', { class: 'panel' }, h('h2', null, '1. Baixe a lista de pendências'), h('p', null, 'Planilha com SKU, EAN, nome e marca dos produtos ativos sem foto — use para buscar no site do fabricante/distribuidor.'), h('a', { class: 'btn btn-ghost', style: { marginTop: '10px' }, href: '/api/admin/images/pending.csv' }, 'Baixar pendências (CSV)')),
    h('div', { class: 'panel' }, h('h2', null, '2. Envie fotos em lote'), h('p', { class: 'note' }, icon('info', 16), 'Nomeie cada arquivo com o SKU: 000123.jpg (foto principal), 000123_2.jpg, 000123_3.jpg (galeria) … Fundo branco, produto centralizado, mínimo 300×300 px, sem marca d’água. O sistema converte para WebP quadrado de 900 px.'), src, fin),
    h('div', { class: 'panel' }, h('h2', null, 'Pendências por categoria'), h('table', { class: 't' }, h('tbody', null, ...s.byCat.sort((a, b) => b.noimg - a.noimg).map(c => h('tr', null, h('td', null, catName(c.slug)), h('td', null, `${c.noimg} de ${c.n} sem foto`))))))];
}

// ---------- categorias e marcas ----------
async function categorias() {
  const brands = await api('/brands'), MU = await M();
  const imgF = (c) => MU.imageField({ value: c.image, folder: 'categorias', label: `Imagem da categoria ${c.name}`, thumbSize: 56, onChange: async (f) => { await api('/categories/' + c.slug, { method: 'PATCH', body: { image: f } }); c.image = f; toast('Imagem da categoria salva.', 'ok'); } });
  return [...title('Categorias e marcas'),
    ...A.cats.map(c => { const nm = h('input', { class: 'f', value: c.name }), cl = h('input', { type: 'color', value: c.color || '#2D2DFF', style: { width: '54px', height: '46px', border: 0, background: 'none' }, 'aria-label': 'Cor' }), vis = h('input', { type: 'checkbox', checked: !!c.visible });
      return h('div', { class: 'panel' }, h('div', { class: 'row' }, imgF(c), nm, cl, h('label', { class: 'opt' }, vis, 'Visível'), h('button', { class: 'btn btn-sm btn-primary', onClick: safe(async () => { await api('/categories/' + c.slug, { method: 'PATCH', body: { name: nm.value, color: cl.value, visible: vis.checked } }); A.cats = await api('/categories'); toast('Categoria salva.', 'ok'); }) }, 'Salvar')),
        h('p', { class: 'sub', style: { margin: '6px 0' } }, `${c.active} ativos de ${c.total} produtos`), c.subs.length ? h('div', { class: 'row' }, ...c.subs.map(s => h('button', { class: 'chip', title: 'Renomear subcategoria', onClick: safe(async () => { const to = prompt(`Renomear “${s.name}” para:`, s.name); if (to && to !== s.name) { const r = await api(`/categories/${c.slug}/rename-sub`, { method: 'POST', body: { from: s.name, to } }); toast(`${r.updated} produtos atualizados.`, 'ok'); open('categorias'); } }) }, `${s.name} · ${s.active}`))) : null); }),
    h('div', { class: 'panel' }, h('h2', null, 'Nova categoria'), h('div', { class: 'row' }, ...(() => { const n = h('input', { class: 'f', placeholder: 'Nome da categoria', style: { flex: 1, width: 'auto' } }); return [n, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/categories', { method: 'POST', body: { name: n.value } }); toast('Categoria criada.', 'ok'); open('categorias'); }) }, 'Criar')]; })())),
    h('div', { class: 'panel' }, h('h2', null, 'Marcas'), h('p', { class: 'sub' }, 'Marcas só são identificadas quando aparecem escritas na descrição do produto. Você pode corrigir o nome aqui ou em cada produto.'), brands.length ? h('div', { class: 'row' }, ...brands.map(b => h('button', { class: 'chip', onClick: safe(async () => { const to = prompt(`Renomear a marca “${b.name}” para:`, b.name); if (to && to !== b.name) { await api('/brands/rename', { method: 'POST', body: { from: b.name, to } }); open('categorias'); } }) }, `${b.name} · ${b.active}`))) : h('p', null, 'Nenhuma marca identificada.'))];
}

function bannersPanel(MU, bans) {
  const box = h('div');
  const paint = () => box.replaceChildren(...bans.map(b => h('div', { class: 'row banner-row' },
    MU.imageField({ value: b.image, folder: 'banners', label: 'Imagem do banner', thumbSize: 72, canClear: false, onChange: async (f) => { await api('/banners/' + b.id, { method: 'PATCH', body: { image: f } }); b.image = f; toast('Banner atualizado.', 'ok'); } }),
    h('input', { class: 'f', style: { flex: '1 1 180px', width: 'auto' }, value: b.title, 'aria-label': 'Título do banner', onChange: safe(async (e) => { await api('/banners/' + b.id, { method: 'PATCH', body: { title: e.target.value } }); toast('Salvo.', 'ok'); }) }),
    h('input', { class: 'f', style: { flex: '1 1 180px', width: 'auto' }, value: b.link || '', placeholder: 'Link (ex.: /categoria/tintas)', 'aria-label': 'Link do banner', onChange: safe(async (e) => { await api('/banners/' + b.id, { method: 'PATCH', body: { link: e.target.value } }); toast('Salvo.', 'ok'); }) }),
    h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: b.active, onChange: safe(async (e) => { await api('/banners/' + b.id, { method: 'PATCH', body: { active: e.target.checked } }); b.active = e.target.checked; }) }), 'Ativo'),
    h('button', { class: 'btn btn-sm btn-danger-ghost', 'aria-label': 'Excluir banner', onClick: safe(async () => { if (!confirm('Excluir este banner? A imagem continua na biblioteca.')) return; await api('/banners/' + b.id, { method: 'DELETE' }); bans.splice(bans.indexOf(b), 1); paint(); }) }, icon('trash', 15)))),
    h('button', { class: 'btn btn-primary btn-sm', onClick: () => MU.openPicker({ folder: 'banners', title: 'Imagem do novo banner', onSelect: safe(async (it) => { const r = await api('/banners', { method: 'POST', body: { title: it.name || 'Banner', image: it.file } }); bans.push({ id: r.id, title: it.name || 'Banner', image: it.file, link: '', active: true }); paint(); toast('Banner criado. Defina título e link.', 'ok'); }) }) }, icon('plus', 16), 'Adicionar banner'));
  paint();
  return h('div', { class: 'panel' }, h('h2', null, 'Banners da página inicial'), h('p', { class: 'sub' }, 'Aparecem na loja principal (proporção ideal 3:1, ex.: 1600×533). Os catálogos mostram a seleção dos produtos, sem estes banners promocionais.'), box);
}
// ---------- configurações ----------
async function config() {
  const s = await api('/settings'), d = {}, MU = await M(), bans = await api('/banners');
  const fld = (k, l, o = {}) => h('div', { class: 'field' }, h('label', null, l), h('input', { class: 'f', value: s[k] ?? '', onInput: (e) => { d[k] = e.target.value; }, ...o }));
  const pw = {};
  return [...title('Configurações'),
    h('div', { class: 'panel' }, h('h2', null, 'WhatsApp e dados da loja'), h('div', { class: 'grid2' }, fld('whatsapp', 'WhatsApp oficial (com DDD)', { inputmode: 'tel', placeholder: '(88) 99934-4679' }), fld('store_name', 'Nome da loja'), fld('tagline', 'Slogan'), fld('address', 'Endereço'), fld('hours', 'Horário de funcionamento'), fld('instagram', 'Instagram (sem @)'), fld('hero_title', 'Título da página inicial'), fld('hero_sub', 'Subtítulo da página inicial')),
      h('label', { class: 'opt', style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: s.show_prices !== '0', onChange: (e) => { d.show_prices = e.target.checked; } }), 'Exibir preços na loja (desmarque para tudo “sob consulta”)'),
      h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/settings', { method: 'PUT', body: d }); toast('Configurações salvas.', 'ok'); }) }, 'Salvar'))),
    h('div', { class: 'panel' }, h('h2', null, 'Identidade visual'), h('p', { class: 'sub' }, 'Escolha da biblioteca ou envie novas imagens. Sem escolha, vale a identidade original da loja.'),
      h('div', { class: 'grid2' }, ...[['logo_file', 'Logo da loja (cabeçalho e rodapé)'], ['favicon_file', 'Ícone do site (aba do navegador)'], ['og_file', 'Imagem de compartilhamento (WhatsApp/redes)']].map(([k, l]) => h('div', { class: 'field' }, h('label', null, l), MU.imageField({ value: s[k], folder: 'identidade-visual', label: l, thumbSize: 72, onChange: async (f) => { await api('/settings', { method: 'PUT', body: { [k]: f } }); toast('Identidade atualizada.', 'ok'); } }))))),
    bannersPanel(MU, bans),
    h('div', { class: 'panel' }, h('h2', null, 'Alterar senha'), h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', null, 'Senha atual'), h('input', { class: 'f', type: 'password', autocomplete: 'current-password', onInput: (e) => { pw.current = e.target.value; } })), h('div', { class: 'field' }, h('label', null, 'Nova senha (10+ caracteres, letras e números)'), h('input', { class: 'f', type: 'password', autocomplete: 'new-password', onInput: (e) => { pw.next = e.target.value; } }))),
      h('div', { class: 'big-actions' }, h('button', { class: 'btn btn-primary', onClick: safe(async () => { await api('/password', { method: 'POST', body: pw }); toast('Senha alterada.', 'ok'); }) }, 'Trocar senha')))];
}
async function midia() { const m = await M(); return [...title('Biblioteca de mídia', 'Todas as imagens da loja num só lugar: envie, organize em pastas, renomeie, reutilize e veja o que está sem uso.'), m.mediaManager()]; }
const VIEWS = { painel, catalogos, produtos, importar, auditoria, imagens, midia, categorias, config };

(async () => { try { const r = await api('/me'); A.csrf = r.csrf; A.user = r.user; r.mustChange ? forceChange() : start(); } catch { showLogin(); } })();
