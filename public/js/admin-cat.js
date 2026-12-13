// Catálogos personalizados do painel: lista simples + uma única tela para criar/editar (nome → o que mostrar → gerar link).
// O catálogo é só uma versão filtrada da loja oficial: a seleção vira regras (categorias, subcategorias, produtos)
// e o servidor aplica o filtro na própria vitrine pública.
import { h, $, toast } from './dom.js';
import { icon } from './icons.js';
import { confirmDialog } from './confirm.js';

let X = null; // { api, safe, M, open, title }
export const init = (ctx) => { X = ctx; };

const linkOf = (c) => `${location.origin}/catalogo/${c.slug}`;
const waOf = (c) => `https://wa.me/?text=${encodeURIComponent(`Olá! Separei uma seleção de produtos para você: ${c.title}\n${linkOf(c)}`)}`;
const THEMES = [['azul', 'Azul'], ['amarelo', 'Amarelo'], ['vermelho', 'Vermelho'], ['marinho', 'Marinho']];
const fmtN = (n) => Number(n || 0).toLocaleString('pt-BR');
const plural = (n, a, b) => `${fmtN(n)} ${n === 1 ? a : b}`;
const dt = (s) => { try { return new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }); } catch { return ''; } };
const thumbOf = (img) => (img ? img.replace('/media/p/', '/media/t/') : null);

// ---------- janelas próprias (sem alert/confirm nativos) ----------
let layer = null;
export function closeLayer(v) { if (!layer) return; const { sc, m, resolve, onKey, back } = layer; layer = null; document.removeEventListener('keydown', onKey); m.classList.remove('in'); sc.classList.remove('in'); document.body.classList.remove('adm-lock'); setTimeout(() => { m.remove(); sc.remove(); back?.focus?.(); }, 180); resolve(v); }
export function dialog(content, { wide = false } = {}) {
  closeLayer(false);
  return new Promise((resolve) => {
    const back = document.activeElement;
    const sc = h('div', { class: 'scrim adm-scrim', onClick: () => closeLayer(false) });
    const m = h('div', { class: 'modal adm-modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' }, content);
    const onKey = (e) => { if (e.key === 'Escape') closeLayer(false); };
    layer = { sc, m, resolve, onKey, back }; document.addEventListener('keydown', onKey);
    document.body.append(sc, m); document.body.classList.add('adm-lock');
    requestAnimationFrame(() => { sc.classList.add('in'); m.classList.add('in'); (m.querySelector('[data-autofocus]') || m.querySelector('button,a,input'))?.focus(); });
  });
}
export const ask = ({ title, text, ok = 'Confirmar', cancel = 'Cancelar', danger = false, icon: ic }) => confirmDialog({ title, text, ok, cancel, tone: danger ? 'danger' : 'primary', icon: ic });
async function copyLink(c) { try { await navigator.clipboard.writeText(linkOf(c)); toast('Link copiado.', 'ok'); } catch { toast(linkOf(c)); } }
export function shareDialog(c) {
  return dialog([
    h('div', { class: 'dlg-ok' }, icon('check', 26)),
    h('h2', { class: 'dlg-t' }, c.enabled ? 'Link pronto' : 'Catálogo salvo (desativado)'),
    h('p', { class: 'dlg-p' }, c.enabled ? `${c.title}: copie e envie ao cliente.` : `${c.title} está desativado e só você consegue abrir. Reative na lista para o cliente acessar.`),
    h('div', { class: 'linkbox' }, h('span', null, linkOf(c)), h('button', { class: 'btn btn-sm btn-primary', onClick: () => copyLink(c) }, icon('copy', 15), 'Copiar')),
    h('div', { class: 'dlg-a wrap' }, c.enabled ? h('a', { class: 'btn btn-wa', target: '_blank', rel: 'noopener', href: waOf(c) }, icon('whats', 18), 'Enviar pelo WhatsApp') : null,
      h('a', { class: 'btn btn-ghost', target: '_blank', rel: 'noopener', href: linkOf(c) }, 'Abrir o catálogo'),
      h('button', { class: 'btn btn-ghost', 'data-autofocus': '', onClick: () => closeLayer(true) }, 'Fechar'))], { wide: true });
}

// ---------- lista / gerenciamento ----------
const cover = (c) => h('div', { class: 'cc-cv th-' + (c.rules?.theme || 'azul') }, c.cover ? h('img', { src: `/media/t/${c.cover}`, alt: '', loading: 'lazy', width: 480, height: 220 }) : h('span', { class: 'cc-ic' }, icon('share', 30)));
export async function listView() {
  const list = await X.api('/catalogs');
  let f = 'all', q = '';
  const grid = h('div', { class: 'cg' }), count = h('span', { class: 'cg-n' });
  const act = (label, ic, fn, cls = '') => h('button', { class: 'ib ' + cls, 'aria-label': label, title: label, onClick: X.safe(fn) }, icon(ic, 17));
  const refresh = () => X.open('catalogos');
  const card = (c) => h('article', { class: 'ccard' + (c.enabled ? '' : ' draft') },
    h('div', { class: 'cc-top' }, cover(c), h('span', { class: 'pill st ' + (c.enabled ? 'ok' : 'off') }, c.enabled ? 'Ativo' : 'Desativado')),
    h('div', { class: 'cc-b' }, h('h3', null, c.title), h('p', { class: 'cc-m' }, plural(c.count, 'produto', 'produtos'), ' · ', typeOf(c.rules)),
      c.selected > c.count && !(c.rules?.categories?.length || c.rules?.subs?.length) ? h('p', { class: 'cc-w' }, icon('info', 14), `${c.selected - c.count} produto(s) saíram da loja e não aparecem.`) : null),
    h('div', { class: 'cc-a' },
      h('button', { class: 'btn btn-sm btn-primary', onClick: X.safe(() => editor(c.slug)) }, icon('edit', 15), 'Editar'),
      h('button', { class: 'btn btn-sm btn-ghost', onClick: X.safe(() => copyLink(c)) }, icon('copy', 15), 'Copiar link'),
      h('a', { class: 'btn btn-sm btn-ghost', href: `/catalogo/${c.slug}`, target: '_blank', rel: 'noopener' }, 'Abrir'),
      h('span', { class: 'ibs' },
        c.enabled ? h('a', { class: 'ib', href: waOf(c), target: '_blank', rel: 'noopener', 'aria-label': 'Enviar pelo WhatsApp', title: 'Enviar pelo WhatsApp' }, icon('whats', 17)) : null,
        act(c.enabled ? 'Desativar' : 'Reativar', c.enabled ? 'close' : 'check', async () => { if (c.enabled && !(await ask({ title: 'Desativar este catálogo?', text: `O link de “${c.title}” deixa de abrir para os clientes até você reativar. A seleção de produtos fica guardada e o endereço continua o mesmo.`, ok: 'Sim, desativar', cancel: 'Manter ativo', danger: true, icon: 'close' }))) return; await X.api('/catalogs/' + c.slug, { method: 'PATCH', body: { enabled: !c.enabled } }); toast(c.enabled ? 'Catálogo desativado: o link deixou de funcionar.' : 'Catálogo reativado: o mesmo link voltou a funcionar.', 'ok'); refresh(); }),
        act('Excluir', 'trash', async () => { if (await ask({ title: 'Excluir catálogo?', text: `“${c.title}” será apagado e o link deixa de funcionar. Os produtos continuam na loja.`, ok: 'Sim, excluir catálogo', cancel: 'Manter catálogo', danger: true })) { await X.api('/catalogs/' + c.slug, { method: 'DELETE' }); toast('Catálogo excluído.', 'ok'); refresh(); } }, 'bad'))));
  const paint = () => {
    const rows = list.filter(c => (f === 'all' || (f === 'pub') === c.enabled) && (!q || c.title.toLowerCase().includes(q)));
    count.textContent = plural(rows.length, 'catálogo', 'catálogos');
    grid.replaceChildren(...(rows.length ? rows.map(card) : [h('div', { class: 'empty' }, h('img', { src: '/img/mascote/poses/prancheta.webp', alt: '', width: 96, height: 149 }), h('h3', null, list.length ? 'Nenhum catálogo neste filtro' : 'Crie seu primeiro catálogo'), h('p', null, list.length ? 'Tente outra busca ou filtro.' : 'Reúna os produtos de um assunto — elétrica, banheiro, uma obra — e envie o link ao cliente.'), list.length ? null : h('button', { class: 'btn btn-primary', onClick: X.safe(() => editor(null)) }, icon('plus', 18), 'Criar catálogo'))]));
  };
  const seg = h('div', { class: 'seg2', role: 'group', 'aria-label': 'Filtrar por situação' }, ...[['all', 'Todos'], ['pub', 'Ativos'], ['draft', 'Desativados']].map(([k, t]) => h('button', { 'aria-pressed': k === f, onClick: (e) => { f = k; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); paint(); } }, t)));
  const search = h('label', { class: 'sbox' }, icon('search', 18), h('input', { type: 'search', placeholder: 'Buscar catálogo', 'aria-label': 'Buscar catálogo', onInput: (e) => { q = e.target.value.trim().toLowerCase(); paint(); } }));
  paint();
  return [h('div', { class: 'pg-h' }, h('div', null, h('h1', null, 'Catálogos personalizados'), h('p', { class: 'sub' }, 'Escolha o que mostrar, gere o link e envie ao cliente. A loja é a mesma, só com os itens selecionados.')), h('button', { class: 'btn btn-primary', onClick: X.safe(() => editor(null)) }, icon('plus', 18), 'Criar catálogo')),
    h('div', { class: 'tb' }, seg, search, count), grid];
}

// ---------- criar / editar: uma única tela ----------
const typeOf = (r = {}) => { const t = []; if (r.categories?.length) t.push('Categorias'); if (r.subs?.length) t.push('Subcategorias'); if (r.items?.length) t.push('Produtos'); return t.length ? t.join(' + ') : '—'; };
export async function editor(slug) {
  const v = $('#view');
  const cur = slug ? await X.api('/catalogs/' + slug) : null;
  const tree = await X.api('/catalog-tree');
  const picked = new Map((cur?.items || []).filter(i => (cur.rules?.items || []).includes(i.id)).map(i => [i.id, { id: i.id, n: i.n, c: i.c, img: i.img, sku: i.sku }]));
  const st = { title: cur?.title || '', cats: new Set(cur?.rules?.categories || []), subs: new Set(cur?.rules?.subs || []), items: picked, open: new Set(), total: cur ? cur.count : 0 };
  let busy = false, dirty = false;
  const total = () => st.cats.size + st.subs.size + st.items.size;
  const catName = (s) => tree.find(c => c.slug === s)?.name || s;
  // ----- resumo (contagem real vinda do servidor, com o mesmo filtro da vitrine) -----
  const sumTxt = h('b', { class: 'sm-n' }), sumDet = h('span', { class: 'sm-d' }), hint = h('span', { class: 'hint' });
  const go = h('button', { class: 'btn btn-primary', onClick: () => save() }, slug ? 'Salvar alterações' : 'Gerar link');
  const clear = h('button', { class: 'btn btn-ghost', onClick: () => { st.cats.clear(); st.subs.clear(); st.items.clear(); touch(); drawTree(); drawChosen(); markRows(); } }, 'Limpar seleção');
  let cnt = 0;
  const recount = async () => {
    const n = ++cnt; if (!total()) { st.total = 0; paintSum(); return; }
    try { const r = await X.api('/catalogs/preview', { method: 'POST', body: body() }); if (n === cnt) { st.total = r.count; paintSum(); } } catch { /* mantém o último valor */ }
  };
  const detail = () => [st.cats.size && plural(st.cats.size, 'categoria', 'categorias'), st.subs.size && plural(st.subs.size, 'subcategoria', 'subcategorias'), st.items.size && plural(st.items.size, 'produto avulso', 'produtos avulsos')].filter(Boolean).join(' · ');
  const paintSum = () => {
    sumTxt.textContent = total() ? plural(st.total, 'produto será mostrado', 'produtos serão mostrados') : 'Nada selecionado';
    sumDet.textContent = detail(); clear.disabled = !total(); go.disabled = busy || st.title.trim().length < 2 || !total() || st.total < 1;
    hint.textContent = st.title.trim().length < 2 ? 'Dê um nome ao catálogo.' : !total() ? 'Marque categorias, subcategorias ou produtos.' : '';
  };
  let rt = 0; const touch = () => { dirty = true; paintSum(); clearTimeout(rt); rt = setTimeout(recount, 250); };
  const body = () => ({ title: st.title.trim(), categories: [...st.cats], subs: [...st.subs], items: [...st.items.keys()] });
  async function save() {
    if (busy) return; busy = true; paintSum(); go.textContent = 'Salvando…';
    try {
      const r = slug ? await X.api('/catalogs/' + slug, { method: 'PATCH', body: body() }) : await X.api('/catalogs', { method: 'POST', body: { ...body(), enabled: true } });
      dirty = false; toast(slug ? 'Alterações salvas. O link continua o mesmo.' : 'Link gerado.', 'ok');
      shareDialog(r).then(() => X.open('catalogos'));
    } catch (e) { toast(e.message || 'Não foi possível salvar.', 'bad'); } finally { busy = false; go.textContent = slug ? 'Salvar alterações' : 'Gerar link'; paintSum(); }
  }
  // ----- categorias e subcategorias -----
  const treeEl = h('div', { class: 'ctree' });
  const check = (on) => h('span', { class: 'ckb' + (on ? ' on' : ''), 'aria-hidden': 'true' }, on ? icon('check', 14) : null);
  const subKey = (c, n) => c + '::' + n;
  function drawTree() {
    treeEl.replaceChildren(...tree.map((c) => {
      const all = st.cats.has(c.slug), nSub = c.subs.filter(x => st.subs.has(subKey(c.slug, x.name))).length, open = st.open.has(c.slug);
      return h('div', { class: 'ct' + (all || nSub ? ' on' : '') },
        h('div', { class: 'ct-h' },
          h('button', { type: 'button', class: 'ct-main', role: 'checkbox', 'aria-checked': all, onClick: () => { all ? st.cats.delete(c.slug) : st.cats.add(c.slug); touch(); drawTree(); } },
            check(all), h('span', { class: 'ct-t' }, h('b', null, c.name), h('small', null, all ? 'Categoria inteira' : nSub ? `${plural(nSub, 'subcategoria', 'subcategorias')}` : plural(c.count, 'produto', 'produtos')))),
          c.subs.length ? h('button', { type: 'button', class: 'ct-x', 'aria-expanded': open, 'aria-label': `Subcategorias de ${c.name}`, onClick: () => { open ? st.open.delete(c.slug) : st.open.add(c.slug); drawTree(); } }, icon('chev', 16)) : null),
        open ? h('div', { class: 'ct-s' }, ...c.subs.map((x) => { const on = all || st.subs.has(subKey(c.slug, x.name));
          return h('button', { type: 'button', class: 'sc' + (on ? ' on' : '') + (all ? ' lock' : ''), 'aria-pressed': on, disabled: all, title: all ? 'Já incluída pela categoria inteira' : '', onClick: () => { const k = subKey(c.slug, x.name); st.subs.has(k) ? st.subs.delete(k) : st.subs.add(k); touch(); drawTree(); } }, check(on), h('span', null, x.name), h('small', null, fmtN(x.count))); })) : null);
    }));
  }
  // ----- produtos avulsos -----
  const f = { category: '', sub: '', q: '', page: 1 }; let found = [], tot = 0, loading = false;
  const list = h('div', { class: 'pk-list', role: 'list' }), more = h('div', { class: 'pk-more' }), bulk = h('div', { class: 'pk-bulk' }), chosen = h('div', { class: 'sel-list' }), chosenH = h('h3', { class: 'ch-h' });
  const rows = new Map();
  const thumb = (i) => (i.img ? h('img', { class: 'thumb', src: thumbOf(i.img), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('span', { class: 'thumb e' }, icon('box', 18)));
  const markRows = () => rows.forEach((r, id) => { const on = st.items.has(id); r.classList.toggle('on', on); r.setAttribute('aria-pressed', on); r.querySelector('.ck').replaceChildren(icon(on ? 'check' : 'plus', 16)); });
  function drawChosen() {
    const arr = [...st.items.values()].reverse();
    chosenH.textContent = `Produtos escolhidos (${fmtN(arr.length)})`; chosen.hidden = chosenH.hidden = !arr.length;
    chosen.replaceChildren(...arr.slice(0, 60).map(i => h('div', { class: 'sel-i' }, thumb(i), h('span', null, i.n), h('button', { type: 'button', 'aria-label': `Remover ${i.n}`, onClick: () => { st.items.delete(i.id); touch(); drawChosen(); markRows(); } }, icon('close', 14)))), arr.length > 60 ? h('p', { class: 'muted' }, `e mais ${fmtN(arr.length - 60)}…`) : null);
  }
  const row = (i) => { const on = st.items.has(i.id), r = h('button', { type: 'button', class: 'pk2' + (on ? ' on' : ''), role: 'listitem', 'aria-pressed': on, onClick: () => { st.items.has(i.id) ? st.items.delete(i.id) : st.items.set(i.id, { id: i.id, n: i.n, c: i.c, img: i.img, sku: i.sku }); touch(); drawChosen(); markRows(); } },
    thumb(i), h('span', { class: 'tx' }, h('b', null, i.n), h('small', null, `${catName(i.c)}${i.s ? ' › ' + i.s : ''}${i.b ? ' · ' + i.b : ''}`)), h('span', { class: 'ck' }, icon(on ? 'check' : 'plus', 16))); rows.set(i.id, r); return r; };
  const qs = (extra = {}) => { const q = new URLSearchParams({ page: f.page, size: 40, ...extra }); if (f.category) q.set('category', f.category); if (f.sub) q.set('sub', f.sub); if (f.q) q.set('q', f.q); return q; };
  async function load(reset) {
    if (loading) return; loading = true; list.setAttribute('aria-busy', 'true');
    try {
      const r = await X.api('/catalog-items?' + qs());
      tot = r.total; found = reset ? r.items : found.concat(r.items); if (reset) { rows.clear(); list.replaceChildren(); }
      list.append(...r.items.map(row));
      if (!found.length) list.replaceChildren(h('div', { class: 'empty sm' }, h('p', null, 'Nenhum produto encontrado com esses filtros.')));
      more.replaceChildren(found.length < tot ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { f.page++; load(false); } }, `Carregar mais (${fmtN(tot - found.length)})`) : null);
      bulk.replaceChildren(h('span', null, plural(tot, 'produto', 'produtos')),
        h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !tot, onClick: X.safe(async () => { const all = await X.api('/catalog-items?' + qs({ size: 1, ids: 1 })); if (all.total > 3000) { toast('São produtos demais para marcar um a um. Use a categoria inteira.', 'bad'); return; } const meta = new Map((await X.api('/catalog-items?' + qs({ size: 200, page: 1 }))).items.map(i => [i.id, i])); (all.ids || []).forEach(id => { if (!st.items.has(id)) { const m = meta.get(id); st.items.set(id, { id, n: m?.n || id, c: m?.c || f.category, img: m?.img, sku: m?.sku }); } }); touch(); drawChosen(); markRows(); }) }, 'Selecionar todos'),
        h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !found.length, onClick: () => { found.forEach(i => st.items.delete(i.id)); touch(); drawChosen(); markRows(); } }, 'Desmarcar os listados'));
    } finally { loading = false; list.removeAttribute('aria-busy'); }
  }
  const reload = () => { f.page = 1; load(true); };
  const subSel = h('select', { class: 'f', 'aria-label': 'Subcategoria', onChange: (e) => { f.sub = e.target.value; reload(); } });
  const catSel = h('select', { class: 'f', 'aria-label': 'Categoria', onChange: (e) => { f.category = e.target.value; f.sub = ''; fillSub(); reload(); } }, h('option', { value: '' }, 'Todas as categorias'), ...tree.map(c => h('option', { value: c.slug }, c.name)));
  const fillSub = () => { const subs = tree.find(c => c.slug === f.category)?.subs || []; subSel.replaceChildren(h('option', { value: '' }, subs.length ? 'Todas as subcategorias' : 'Escolha uma categoria'), ...subs.map(x => h('option', { value: x.name }, `${x.name} (${x.count})`))); subSel.disabled = !subs.length; subSel.dispatchEvent(new Event('xs-refresh')); };
  const q = h('input', { type: 'search', placeholder: 'Buscar por nome, marca ou código', 'aria-label': 'Buscar produtos', onInput: (e) => { clearTimeout(q.t); q.t = setTimeout(() => { f.q = e.target.value.trim(); reload(); }, 250); } });
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && found.length < tot && !loading) { f.page++; load(false); } }, { rootMargin: '500px' }); io.observe(more);
  const nameIn = h('input', { class: 'f', maxlength: 100, value: st.title, placeholder: 'Ex.: Ferramentas, Material elétrico, Ofertas da semana', 'aria-label': 'Nome do catálogo', 'data-autofocus': '', onInput: (e) => { st.title = e.target.value; dirty = true; paintSum(); } });
  fillSub(); drawTree(); drawChosen(); paintSum(); load(true); if (total()) recount();
  const back = () => X.open('catalogos');
  v.replaceChildren(h('div', { class: 'pg-h' }, h('div', null, h('button', { class: 'lnk bk', onClick: X.safe(async () => { if (!dirty || await ask({ title: 'Descartar as alterações?', text: 'O que você mudou nesta tela ainda não foi salvo e será perdido.', ok: 'Sim, descartar', cancel: 'Continuar editando', danger: true, icon: 'edit' })) back(); }) }, icon('back', 16), 'Catálogos personalizados'),
      h('h1', null, slug ? 'Editar catálogo' : 'Criar catálogo'), h('p', { class: 'sub' }, 'Escolha o que mostrar e gere o link. A loja continua igual: o cliente só vê os itens selecionados.'))),
    h('section', { class: 'panel' }, h('label', { class: 'lbl', for: 'cat-nome' }, 'Nome do catálogo'), (nameIn.id = 'cat-nome', nameIn),
      slug ? h('div', { class: 'linkbox' }, h('span', null, linkOf(cur)), h('button', { class: 'btn btn-sm btn-ghost', onClick: () => copyLink(cur) }, icon('copy', 15), 'Copiar')) : null),
    h('section', { class: 'panel' }, h('h2', null, '1. Categorias e subcategorias'), h('p', { class: 'sub' }, 'Toque na categoria para mostrar tudo dela. Abra a seta para escolher só algumas subcategorias.'), treeEl),
    h('section', { class: 'panel' }, h('h2', null, '2. Produtos avulsos'), h('p', { class: 'sub' }, 'Opcional. Escolha produtos específicos, de qualquer categoria.'),
      h('div', { class: 'pk-tools2' }, h('label', { class: 'sbox' }, icon('search', 18), q), catSel, subSel), bulk, list, more, chosenH, chosen),
    h('div', { class: 'wz-foot sum' }, h('div', { class: 'sm' }, sumTxt, sumDet, hint), h('div', { class: 'sm-a' }, clear, go)));
  if (!slug) nameIn.focus({ preventScroll: true });
}
