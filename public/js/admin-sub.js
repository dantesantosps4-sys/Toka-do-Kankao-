// Subcategorias: gerenciadas SOMENTE aqui no painel. A loja pública não ganha nenhuma tela nova; as subcategorias
// servem para organizar o cadastro e para escolher itens nos catálogos personalizados.
import { h, toast } from './dom.js';
import { icon } from './icons.js';
import { dialog, ask, closeLayer } from './admin-cat.js';

let X = null;
export const init = (ctx) => { X = ctx; };
const fmtN = (n) => Number(n || 0).toLocaleString('pt-BR');
const plural = (n, a, b) => `${fmtN(n)} ${n === 1 ? a : b}`;
const thumbOf = (img) => (img ? img.replace('/media/p/', '/media/t/') : null);
const post = (path, body) => X.api('/subcategories' + path, { method: 'POST', body });

export async function view() {
  const [cats, ] = await Promise.all([X.api('/categories')]);
  let rows = await X.api('/subcategories'), cat = '', q = '';
  const host = h('div', { class: 'sb-list' });
  const reload = async () => { rows = await X.api('/subcategories'); paint(); };
  const run = (fn) => X.safe(async () => { await fn(); await reload(); });

  // ----- criar / renomear -----
  const nameDialog = ({ title, text, value = '', category, ok }) => new Promise((resolve) => {
    const sel = category === undefined ? h('select', { class: 'f', 'aria-label': 'Categoria' }, ...cats.map(c => h('option', { value: c.slug, selected: c.slug === cat }, c.name))) : null;
    const inp = h('input', { class: 'f', maxlength: 80, value, placeholder: 'Ex.: Ferramentas elétricas', 'aria-label': 'Nome da subcategoria', 'data-autofocus': '' });
    const go = () => { const n = inp.value.trim(); if (n.length < 2) { inp.focus(); return; } resolve({ name: n, category: sel ? sel.value : category }); closeLayer(true); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    dialog([h('h2', { class: 'dlg-t' }, title), text ? h('p', { class: 'dlg-p' }, text) : null, sel ? h('label', { class: 'lbl' }, 'Categoria') : null, sel, h('label', { class: 'lbl' }, 'Nome'), inp,
      h('div', { class: 'dlg-a' }, h('button', { class: 'btn btn-ghost', onClick: () => closeLayer(false) }, 'Cancelar'), h('button', { class: 'btn btn-primary', onClick: go }, ok))]).then((v) => { if (!v) resolve(null); });
  });
  const create = run(async () => { const r = await nameDialog({ title: 'Nova subcategoria', ok: 'Criar' }); if (!r) return; await post('', r); toast('Subcategoria criada.', 'ok'); });
  const rename = (s) => run(async () => { const r = await nameDialog({ title: 'Renomear subcategoria', text: `Os produtos desta subcategoria continuam nela.`, value: s.name, category: s.category, ok: 'Salvar' }); if (!r || r.name === s.name) return; await X.api('/subcategories/item', { method: 'PUT', body: { category: s.category, name: s.name, newName: r.name } }); toast('Nome atualizado.', 'ok'); });
  const toggle = (s) => run(async () => { await X.api('/subcategories/item', { method: 'PUT', body: { category: s.category, name: s.name, active: !s.active } }); toast(s.active ? 'Desativada: some da seleção dos catálogos.' : 'Ativada.', 'ok'); });
  const del = (s) => run(async () => { if (!(await ask({ title: 'Excluir subcategoria?', text: `“${s.name}” está vazia e será apagada.`, ok: 'Sim, excluir', cancel: 'Manter', danger: true }))) return; await post('/delete', { category: s.category, name: s.name }); toast('Subcategoria excluída.', 'ok'); });
  const move = (s, dir) => run(async () => { const sib = rows.filter(r => r.category === s.category), i = sib.findIndex(r => r.name === s.name), j = i + dir; if (j < 0 || j >= sib.length) return; const names = sib.map(r => r.name); [names[i], names[j]] = [names[j], names[i]]; await X.api('/subcategories/order', { method: 'PUT', body: { category: s.category, names } }); });

  // ----- produtos da subcategoria -----
  const products = (s) => {
    let mode = 'in', qq = '', page = 1, found = [], tot = 0, loading = false;
    const sel = new Set(), list = h('div', { class: 'pk-list', role: 'list' }), more = h('div', { class: 'pk-more' }), foot = h('div', { class: 'dlg-a' });
    const tabs = h('div', { class: 'seg2', role: 'group' });
    const thumb = (i) => (i.img ? h('img', { class: 'thumb', src: thumbOf(i.img), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('span', { class: 'thumb e' }, icon('box', 18)));
    const paintFoot = () => {
      foot.replaceChildren(h('button', { class: 'btn btn-ghost', onClick: () => closeLayer(true) }, 'Fechar'),
        h('button', { class: 'btn btn-primary', disabled: !sel.size, onClick: X.safe(async () => { await post('/assign', { category: s.category, name: s.name, ids: [...sel], remove: mode === 'in' }); toast(mode === 'in' ? 'Produtos retirados da subcategoria.' : 'Produtos adicionados.', 'ok'); sel.clear(); load(true); }) }, mode === 'in' ? `Retirar ${sel.size || ''}`.trim() : `Adicionar ${sel.size || ''}`.trim()));
    };
    async function load(reset) {
      if (loading) return; loading = true; if (reset) { page = 1; found = []; list.replaceChildren(); }
      try {
        const qs = new URLSearchParams({ category: s.category, page, size: 40 }); if (qq) qs.set('q', qq); if (mode === 'in') qs.set('sub', s.name);
        const r = await X.api('/catalog-items?' + qs); tot = r.total;
        const items = mode === 'add' ? r.items.filter(i => i.s !== s.name) : r.items; found = found.concat(items);
        list.append(...items.map(i => { const on = sel.has(i.id); const b = h('button', { type: 'button', class: 'pk2' + (on ? ' on' : ''), role: 'listitem', 'aria-pressed': on, onClick: () => { sel.has(i.id) ? sel.delete(i.id) : sel.add(i.id); b.classList.toggle('on', sel.has(i.id)); b.setAttribute('aria-pressed', sel.has(i.id)); b.querySelector('.ck').replaceChildren(icon(sel.has(i.id) ? 'check' : 'plus', 16)); paintFoot(); } },
          thumb(i), h('span', { class: 'tx' }, h('b', null, i.n), h('small', null, i.s ? `Hoje em: ${i.s}` : 'Sem subcategoria')), h('span', { class: 'ck' }, icon(on ? 'check' : 'plus', 16))); return b; }));
        if (!found.length) list.replaceChildren(h('div', { class: 'empty sm' }, h('p', null, mode === 'in' ? 'Nenhum produto nesta subcategoria ainda. Use “Adicionar produtos”.' : 'Nenhum produto encontrado.')));
        more.replaceChildren(page * 40 < tot ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { page++; load(false); } }, 'Carregar mais') : null);
      } finally { loading = false; }
    }
    const drawTabs = () => tabs.replaceChildren(...[['in', `Na subcategoria`], ['add', 'Adicionar produtos']].map(([k, t]) => h('button', { 'aria-pressed': k === mode, onClick: () => { mode = k; sel.clear(); drawTabs(); paintFoot(); load(true); } }, t)));
    const search = h('label', { class: 'sbox' }, icon('search', 18), h('input', { type: 'search', placeholder: 'Buscar nesta categoria', 'aria-label': 'Buscar produtos', onInput: (e) => { clearTimeout(search.t); search.t = setTimeout(() => { qq = e.target.value.trim(); load(true); }, 250); } }));
    drawTabs(); paintFoot(); load(true);
    dialog([h('h2', { class: 'dlg-t' }, s.name), h('p', { class: 'dlg-p' }, `${s.categoryName}. Marque os produtos e confirme.`), tabs, search, h('div', { class: 'pk-dlg' }, list, more), foot], { wide: true }).then(reload);
  };

  // ----- tela -----
  const paint = () => {
    const f = rows.filter(r => (!cat || r.category === cat) && (!q || (r.name + ' ' + r.categoryName).toLowerCase().includes(q)));
    const by = new Map(); f.forEach(r => { if (!by.has(r.category)) by.set(r.category, []); by.get(r.category).push(r); });
    host.replaceChildren(...(by.size ? [...by].map(([slug, list]) => {
      const all = rows.filter(r => r.category === slug);
      return h('section', { class: 'panel sb-cat' }, h('div', { class: 'row sp' }, h('h2', null, list[0].categoryName), h('span', { class: 'muted small' }, plural(all.length, 'subcategoria', 'subcategorias'))),
        h('ul', { class: 'sb-rows' }, ...list.map((s) => { const i = all.findIndex(r => r.name === s.name);
          return h('li', { class: 'sb-r' + (s.active ? '' : ' off') },
            h('div', { class: 'sb-n' }, h('b', null, s.name), h('small', null, `${plural(s.cards, 'produto na loja', 'produtos na loja')}${s.total !== s.cards ? ` · ${plural(s.total, 'item cadastrado', 'itens cadastrados')}` : ''}${s.active ? '' : ' · desativada'}`)),
            h('div', { class: 'sb-a' },
              h('button', { class: 'btn btn-sm btn-primary', onClick: () => products(s) }, 'Produtos'),
              h('span', { class: 'ibs' },
                h('button', { class: 'ib', 'aria-label': 'Subir', title: 'Subir', disabled: i === 0, onClick: move(s, -1) }, icon('up', 16)),
                h('button', { class: 'ib', 'aria-label': 'Descer', title: 'Descer', disabled: i === all.length - 1, onClick: move(s, 1) }, icon('chevd', 16)),
                h('button', { class: 'ib', 'aria-label': 'Renomear', title: 'Renomear', onClick: rename(s) }, icon('edit', 16)),
                h('button', { class: 'ib', 'aria-label': s.active ? 'Desativar' : 'Ativar', title: s.active ? 'Desativar' : 'Ativar', onClick: toggle(s) }, icon(s.active ? 'close' : 'check', 16)),
                s.total === 0 ? h('button', { class: 'ib bad', 'aria-label': 'Excluir', title: 'Excluir', onClick: del(s) }, icon('trash', 16)) : null))); })));
    }) : [h('div', { class: 'empty' }, h('h3', null, rows.length ? 'Nenhuma subcategoria encontrada' : 'Ainda não há subcategorias'), h('p', null, 'Crie a primeira e depois associe produtos a ela.'))]));
  };
  const catSel = h('select', { class: 'f', 'aria-label': 'Filtrar por categoria', style: { width: 'auto', flex: '1 1 200px' }, onChange: (e) => { cat = e.target.value; paint(); } }, h('option', { value: '' }, 'Todas as categorias'), ...cats.map(c => h('option', { value: c.slug }, c.name)));
  const search = h('label', { class: 'sbox' }, icon('search', 18), h('input', { type: 'search', placeholder: 'Buscar subcategoria', 'aria-label': 'Buscar subcategoria', onInput: (e) => { q = e.target.value.trim().toLowerCase(); paint(); } }));
  paint();
  return [h('div', { class: 'pg-h' }, h('div', null, h('h1', null, 'Subcategorias'), h('p', { class: 'sub' }, 'Organize os produtos por dentro de cada categoria. Elas aparecem só aqui no painel e na escolha dos catálogos personalizados; a loja pública não muda.')),
    h('button', { class: 'btn btn-primary', onClick: create }, icon('plus', 16), 'Nova subcategoria')), h('div', { class: 'tb' }, search, catSel), host];
}
