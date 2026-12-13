// Catálogos personalizados do painel: lista de cards, assistente em 4 etapas (dados → produtos → ordem → prévia)
// e gerenciamento (publicar, duplicar, excluir, compartilhar). Usa a MESMA vitrine pública: a prévia é a própria
// página /catalogo/_previa em um iframe, alimentada pelo mesmo código que serve o catálogo publicado.
import { h, $, toast } from './dom.js';
import { icon } from './icons.js';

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
function closeLayer(v) { if (!layer) return; const { sc, m, resolve, onKey, back } = layer; layer = null; document.removeEventListener('keydown', onKey); m.classList.remove('in'); sc.classList.remove('in'); document.body.classList.remove('adm-lock'); setTimeout(() => { m.remove(); sc.remove(); back?.focus?.(); }, 180); resolve(v); }
function dialog(content, { wide = false } = {}) {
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
const ask = ({ title, text, ok = 'Confirmar', danger = false }) => dialog([
  h('h2', { class: 'dlg-t' }, title), h('p', { class: 'dlg-p' }, text),
  h('div', { class: 'dlg-a' }, h('button', { class: 'btn btn-ghost', onClick: () => closeLayer(false) }, 'Cancelar'),
    h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), 'data-autofocus': '', onClick: () => closeLayer(true) }, ok))]);
async function copyLink(c) { try { await navigator.clipboard.writeText(linkOf(c)); toast('Link copiado.', 'ok'); } catch { toast(linkOf(c)); } }
export function shareDialog(c) {
  dialog([
    h('div', { class: 'dlg-ok' }, icon('check', 26)),
    h('h2', { class: 'dlg-t' }, c.enabled ? 'Catálogo publicado' : 'Rascunho salvo'),
    h('p', { class: 'dlg-p' }, c.enabled ? `${c.title} já pode ser aberto pelo link.` : `${c.title} só aparece para você. Publique quando quiser enviar ao cliente.`),
    h('div', { class: 'linkbox' }, h('span', null, linkOf(c)), h('button', { class: 'btn btn-sm btn-primary', onClick: () => copyLink(c) }, icon('copy', 15), 'Copiar')),
    h('div', { class: 'dlg-a wrap' }, c.enabled ? h('a', { class: 'btn btn-wa', target: '_blank', rel: 'noopener', href: waOf(c) }, icon('whats', 18), 'Enviar pelo WhatsApp') : null,
      h('a', { class: 'btn btn-ghost', target: '_blank', rel: 'noopener', href: linkOf(c) }, 'Ver como o cliente'),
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
    h('div', { class: 'cc-top' }, cover(c), h('span', { class: 'pill st ' + (c.enabled ? 'ok' : 'off') }, c.enabled ? 'Publicado' : 'Rascunho')),
    h('div', { class: 'cc-b' }, h('h3', null, c.title), h('p', { class: 'cc-m' }, plural(c.count, 'produto', 'produtos'), ' · ', plural(c.views, 'acesso', 'acessos')),
      c.selected > c.count && !(c.rules?.categories?.length || c.rules?.subs?.length) ? h('p', { class: 'cc-w' }, icon('info', 14), `${c.selected - c.count} produto(s) saíram da loja e não aparecem.`) : null),
    h('div', { class: 'cc-a' },
      h('button', { class: 'btn btn-sm btn-primary', onClick: X.safe(() => editor(c.slug)) }, icon('edit', 15), 'Editar'),
      h('a', { class: 'btn btn-sm btn-ghost', href: c.enabled ? `/catalogo/${c.slug}` : `/catalogo/${c.slug}`, target: '_blank', rel: 'noopener' }, 'Abrir'),
      h('span', { class: 'ibs' },
        act('Copiar link', 'copy', () => copyLink(c)),
        c.enabled ? h('a', { class: 'ib', href: waOf(c), target: '_blank', rel: 'noopener', 'aria-label': 'Enviar pelo WhatsApp', title: 'Enviar pelo WhatsApp' }, icon('whats', 17)) : null,
        act('Duplicar', 'plus', async () => { const r = await X.api(`/catalogs/${c.slug}/duplicate`, { method: 'POST', body: {} }); toast('Cópia criada como rascunho.', 'ok'); await editor(r.slug); }),
        act(c.enabled ? 'Despublicar' : 'Publicar', c.enabled ? 'close' : 'check', async () => { await X.api('/catalogs/' + c.slug, { method: 'PATCH', body: { enabled: !c.enabled } }); toast(c.enabled ? 'Catálogo despublicado.' : 'Catálogo publicado.', 'ok'); refresh(); }),
        act('Excluir', 'trash', async () => { if (await ask({ title: 'Excluir catálogo?', text: `“${c.title}” será apagado e o link deixa de funcionar. Os produtos continuam na loja.`, ok: 'Excluir', danger: true })) { await X.api('/catalogs/' + c.slug, { method: 'DELETE' }); toast('Catálogo excluído.', 'ok'); refresh(); } }, 'bad'))));
  const paint = () => {
    const rows = list.filter(c => (f === 'all' || (f === 'pub') === c.enabled) && (!q || c.title.toLowerCase().includes(q)));
    count.textContent = plural(rows.length, 'catálogo', 'catálogos');
    grid.replaceChildren(...(rows.length ? rows.map(card) : [h('div', { class: 'empty' }, h('img', { src: '/img/k/guide.webp', alt: '', width: 120, height: 124 }), h('h3', null, list.length ? 'Nenhum catálogo neste filtro' : 'Crie seu primeiro catálogo'), h('p', null, list.length ? 'Tente outra busca ou filtro.' : 'Reúna os produtos de um assunto — elétrica, banheiro, uma obra — e envie o link ao cliente.'), list.length ? null : h('button', { class: 'btn btn-primary', onClick: X.safe(() => editor(null)) }, icon('plus', 18), 'Criar catálogo'))]));
  };
  const seg = h('div', { class: 'seg2', role: 'group', 'aria-label': 'Filtrar por situação' }, ...[['all', 'Todos'], ['pub', 'Publicados'], ['draft', 'Rascunhos']].map(([k, t]) => h('button', { 'aria-pressed': k === f, onClick: (e) => { f = k; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); paint(); } }, t)));
  const search = h('label', { class: 'sbox' }, icon('search', 18), h('input', { type: 'search', placeholder: 'Buscar catálogo', 'aria-label': 'Buscar catálogo', onInput: (e) => { q = e.target.value.trim().toLowerCase(); paint(); } }));
  paint();
  return [h('div', { class: 'pg-h' }, h('div', null, h('h1', null, 'Catálogos'), h('p', { class: 'sub' }, 'Cada catálogo é uma vitrine com os produtos que você escolher, com link próprio para enviar ao cliente.')), h('button', { class: 'btn btn-primary', onClick: X.safe(() => editor(null)) }, icon('plus', 18), 'Criar catálogo')),
    h('div', { class: 'tb' }, seg, search, count), grid];
}

// ---------- assistente ----------
const STEPS = [['Dados', 'Nome, descrição e capa'], ['Produtos', 'Escolha o que entra'], ['Ordem', 'Organize a exibição'], ['Prévia', 'Revise e publique']];
export async function editor(slug) {
  const MU = await X.M(), v = $('#view');
  const cur = slug ? await X.api('/catalogs/' + slug) : null;
  const LS = 'kk-catdraft:' + (slug || 'novo');
  const st = { step: 0, max: slug ? 3 : 0, title: cur?.title || '', note: cur?.note || '', cover: cur?.cover || null, theme: cur?.rules?.theme || 'azul', group: cur?.rules?.group === 'cat', enabled: cur ? cur.enabled : false, items: (cur?.items || []).map(i => ({ ...i })), dirty: false };
  let busy = false;
  if (!slug) { try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (d && (d.title || d.items?.length)) st._resume = d; } catch { /* sem rascunho local */ } }
  const touch = () => { st.dirty = true; if (!slug) { try { localStorage.setItem(LS, JSON.stringify({ title: st.title, note: st.note, cover: st.cover, theme: st.theme, group: st.group, items: st.items })); } catch { /* storage cheio */ } } };
  const ids = () => st.items.map(i => i.id), has = (id) => st.items.some(i => i.id === id);
  const stage = h('div', { class: 'wz-stage' }), nav = h('nav', { class: 'wz-steps', 'aria-label': 'Etapas do catálogo' }), foot = h('div', { class: 'wz-foot' });
  const valid = (n) => (n === 0 ? st.title.trim().length >= 2 : n === 1 ? st.items.length > 0 : true);
  const go = (n) => { if (n > st.step && !valid(st.step)) return; st.step = n; st.max = Math.max(st.max, n); drawAll(); window.scrollTo({ top: 0 }); };
  const body = () => ({ title: st.title.trim(), note: st.note.trim(), cover: st.cover, items: ids(), categories: [], subs: [], order: 'manual', group: st.group ? 'cat' : undefined, theme: st.theme });

  function drawNav() {
    nav.replaceChildren(...STEPS.map(([t, s], i) => h('button', { class: 'wz-s' + (i === st.step ? ' on' : '') + (i < st.step ? ' done' : ''), 'aria-current': i === st.step ? 'step' : null, disabled: i > st.max || (i > st.step && !valid(st.step)), onClick: () => go(i) },
      h('span', { class: 'n' }, i < st.step ? icon('check', 14) : String(i + 1)), h('span', { class: 't' }, h('b', null, t), h('small', null, s)))));
    nav.style.setProperty('--p', (st.step / (STEPS.length - 1)) * 100 + '%');
  }
  function drawFoot() {
    const last = st.step === STEPS.length - 1;
    const hint = st.step === 0 && !valid(0) ? 'Dê um nome ao catálogo para continuar.' : st.step === 1 && !valid(1) ? 'Adicione ao menos um produto.' : '';
    foot.replaceChildren(h('button', { class: 'btn btn-ghost', onClick: X.safe(async () => { if (st.dirty && !(await ask({ title: 'Sair sem salvar?', text: slug ? 'As alterações desta edição serão perdidas.' : 'O rascunho fica guardado neste aparelho e você pode continuar depois.', ok: 'Sair' }))) return; X.open('catalogos'); }) }, 'Sair'),
      h('span', { class: 'hint', role: 'status' }, hint),
      st.step > 0 ? h('button', { class: 'btn btn-ghost', onClick: () => go(st.step - 1) }, icon('back', 18), 'Voltar') : null,
      last ? null : h('button', { class: 'btn btn-primary', disabled: !valid(st.step), onClick: () => go(st.step + 1) }, 'Continuar', icon('chev', 18)));
  }
  const drawAll = () => { drawNav(); drawFoot(); const fn = [s1, s2, s3, s4][st.step]; stage.replaceChildren(fn()); stage.classList.remove('swap'); void stage.offsetWidth; stage.classList.add('swap'); };

  // ----- etapa 1: dados
  function s1() {
    const prev = h('div', { class: 'cv-prev th-' + st.theme }), paintPrev = () => { prev.className = 'cv-prev th-' + st.theme + (st.cover ? ' img' : ''); prev.style.backgroundImage = st.cover ? `linear-gradient(90deg,rgba(11,11,72,.82),rgba(11,11,72,.25)),url(/media/p/${st.cover})` : ''; prev.replaceChildren(h('b', null, st.title || 'Nome do catálogo'), h('span', null, st.note || 'A mensagem para o cliente aparece aqui.')); };
    const name = h('input', { class: 'f', value: st.title, maxlength: 100, placeholder: 'Ex.: Material elétrico', 'aria-required': 'true', onInput: (e) => { st.title = e.target.value; touch(); paintPrev(); drawFoot(); } });
    const note = h('textarea', { class: 'f', rows: 3, maxlength: 400, placeholder: 'Ex.: Separei as opções que conversamos. Qualquer dúvida, é só chamar.', onInput: (e) => { st.note = e.target.value; touch(); paintPrev(); } }, st.note);
    const themes = h('div', { class: 'themes', role: 'radiogroup', 'aria-label': 'Cor da capa' }, ...THEMES.map(([k, t]) => h('button', { type: 'button', class: 'th-o th-' + k, role: 'radio', 'aria-checked': k === st.theme, onClick: (e) => { st.theme = k; touch(); themes.querySelectorAll('.th-o').forEach(b => b.setAttribute('aria-checked', b === e.currentTarget)); paintPrev(); } }, h('i'), t)));
    paintPrev();
    const resume = st._resume ? h('div', { class: 'banner' }, icon('info', 18), h('span', null, 'Você tem um rascunho deste catálogo guardado neste aparelho.'), h('button', { class: 'btn btn-sm btn-primary', onClick: () => { const d = st._resume; Object.assign(st, { title: d.title || '', note: d.note || '', cover: d.cover || null, theme: d.theme || 'azul', group: !!d.group, items: d.items || [] }); st._resume = null; st.max = 3; drawAll(); } }, 'Continuar rascunho'), h('button', { class: 'btn btn-sm btn-ghost', onClick: () => { localStorage.removeItem(LS); st._resume = null; drawAll(); } }, 'Descartar')) : null;
    return h('div', { class: 'wz-grid' }, h('div', { class: 'panel' }, resume, h('div', { class: 'field' }, h('label', null, 'Nome do catálogo ', h('i', null, '*')), name), h('div', { class: 'field' }, h('label', null, 'Descrição (opcional)'), note, h('small', { class: 'help' }, 'Aparece no topo do catálogo, para o cliente.')),
      h('div', { class: 'field' }, h('label', null, 'Imagem de capa (opcional)'), MU.imageField({ value: st.cover, folder: 'banners', label: 'Capa do catálogo', thumbSize: 72, onChange: async (fl) => { st.cover = fl; touch(); paintPrev(); } })),
      h('div', { class: 'field' }, h('label', null, 'Cor da capa'), themes, h('small', { class: 'help' }, 'Vale quando o catálogo não tem imagem de capa. Sempre dentro da identidade da loja.'))),
      h('div', { class: 'panel stick' }, h('h2', null, 'Como vai ficar o topo'), prev));
  }

  // ----- etapa 2: produtos (seletor próprio)
  function s2() {
    const f = { category: '', brand: '', q: '', page: 1 }; let cats = [], found = [], total = 0, loading = false, brands = [];
    const list = h('div', { class: 'pk-list', role: 'list' }), more = h('div', { class: 'pk-more' }), pills = h('div', { class: 'pills', role: 'group', 'aria-label': 'Categoria' });
    const sideTitle = h('h2'), chosen = h('div', { class: 'sel-list' }), brandSel = h('select', { class: 'f', 'aria-label': 'Marca', onChange: (e) => { f.brand = e.target.value; reload(); } });
    const bulk = h('div', { class: 'pk-bulk' });
    const side = h('aside', { class: 'panel sel-panel' }, sideTitle, chosen);
    const paintChosen = () => {
      sideTitle.textContent = `Selecionados (${fmtN(st.items.length)})`;
      chosen.replaceChildren(...(st.items.length ? st.items.slice().reverse().slice(0, 80).map(i => h('div', { class: 'sel-i' }, thumb(i), h('span', null, i.n), h('button', { 'aria-label': `Remover ${i.n}`, onClick: () => toggle(i, false) }, icon('close', 14)))) : [h('p', { class: 'muted' }, 'Nada selecionado ainda. Toque nos produtos para adicionar.')]), st.items.length > 80 ? h('small', { class: 'muted' }, `+ ${st.items.length - 80} (veja todos na etapa Ordem)`) : null);
      drawFoot(); sumEl.textContent = st.items.length ? `${plural(st.items.length, 'produto selecionado', 'produtos selecionados')}` : 'Nenhum produto selecionado';
    };
    const sumEl = h('span', { class: 'sumline' });
    const thumb = (i) => (i.img ? h('img', { class: 'thumb', src: thumbOf(i.img), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('span', { class: 'thumb e' }, icon('box', 18)));
    const rows = new Map();
    function toggle(i, on) {
      if (on && !has(i.id)) { st.items.push({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.nv, img: i.img, sku: i.sku }); }
      else if (!on) st.items = st.items.filter(x => x.id !== i.id);
      touch(); const r = rows.get(i.id); if (r) { r.classList.toggle('on', on); r.setAttribute('aria-pressed', on); r.querySelector('.ck').replaceChildren(on ? icon('check', 16) : icon('plus', 16)); r.querySelector('.st').textContent = on ? 'Adicionado' : ''; }
      paintChosen();
    }
    const row = (i) => { const on = has(i.id), r = h('button', { type: 'button', class: 'pk2' + (on ? ' on' : ''), role: 'listitem', 'aria-pressed': on, onClick: () => toggle(i, !has(i.id)) },
      thumb(i), h('span', { class: 'tx' }, h('b', null, i.n), h('small', null, `${catName(i.c)}${i.b ? ' · ' + i.b : ''} · ${i.nv === 1 ? 'Cód. ' + (i.sku || '') : i.nv + ' opções'}`)), h('span', { class: 'st' }, on ? 'Adicionado' : ''), h('span', { class: 'ck' }, icon(on ? 'check' : 'plus', 16))); rows.set(i.id, r); return r; };
    const catName = (s) => cats.find(c => c.slug === s)?.name || X.A.cats.find(c => c.slug === s)?.name || s;
    async function load(reset) {
      if (loading) return; loading = true; list.setAttribute('aria-busy', 'true');
      try {
        const qs = new URLSearchParams({ page: f.page, size: 40 }); if (f.category) qs.set('category', f.category); if (f.brand) qs.set('brand', f.brand); if (f.q) qs.set('q', f.q);
        const r = await X.api('/catalog-items?' + qs);
        if (!cats.length) { cats = r.categories; pills.replaceChildren(...[{ slug: '', name: 'Todas', count: cats.reduce((a, c) => a + c.count, 0) }, ...cats].map(c => h('button', { type: 'button', class: 'pill-b', 'aria-pressed': c.slug === f.category, onClick: (e) => { f.category = c.slug; f.brand = ''; pills.querySelectorAll('.pill-b').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); reload(); } }, c.name, h('small', null, fmtN(c.count))))); }
        if (reset) { brands = r.brands || []; brandSel.replaceChildren(h('option', { value: '' }, 'Todas as marcas'), ...brands.map(b => h('option', { value: b.name, selected: b.name === f.brand }, `${b.name} (${b.count})`))); brandSel.disabled = !brands.length; brandSel.dispatchEvent(new Event('xs-refresh')); }
        total = r.total; found = reset ? r.items : found.concat(r.items); if (reset) { rows.clear(); list.replaceChildren(); }
        list.append(...r.items.map(row));
        if (!found.length) list.replaceChildren(h('div', { class: 'empty sm' }, h('p', null, 'Nenhum produto encontrado com esses filtros.')));
        more.replaceChildren(found.length < total ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { f.page++; load(false); } }, `Carregar mais (${fmtN(total - found.length)})`) : null);
        bulk.replaceChildren(h('span', null, `${plural(total, 'produto', 'produtos')}${f.category ? ' em ' + catName(f.category) : ''}`),
          h('button', { class: 'btn btn-sm btn-ghost', disabled: !total, onClick: X.safe(async () => { const q2 = new URLSearchParams({ size: 1, ids: 1 }); if (f.category) q2.set('category', f.category); if (f.brand) q2.set('brand', f.brand); if (f.q) q2.set('q', f.q); const all = await X.api('/catalog-items?' + q2); if (all.total > 150 && !(await ask({ title: `Adicionar ${fmtN(all.total)} produtos?`, text: 'Todos os produtos deste filtro entram no catálogo. Você pode remover depois.', ok: 'Adicionar todos' }))) return; const sz = new URLSearchParams(q2); sz.set('size', 200); sz.delete('ids'); for (let p = 1; (p - 1) * 200 < all.total; p++) { sz.set('page', p); const part = await X.api('/catalog-items?' + sz); for (const i of part.items) if (!has(i.id)) st.items.push({ id: i.id, n: i.n, c: i.c, s: i.s, b: i.b, nv: i.nv, img: i.img, sku: i.sku }); } touch(); rows.forEach((r) => { r.classList.add('on'); r.setAttribute('aria-pressed', 'true'); r.querySelector('.ck').replaceChildren(icon('check', 16)); r.querySelector('.st').textContent = 'Adicionado'; }); paintChosen(); toast(`${fmtN(all.total)} produtos no filtro foram adicionados.`, 'ok'); }) }, 'Adicionar todos do filtro'),
          h('button', { class: 'btn btn-sm btn-ghost', disabled: !found.length, onClick: () => { const set = new Set(found.map(i => i.id)); st.items = st.items.filter(i => !set.has(i.id)); touch(); rows.forEach((r) => { r.classList.remove('on'); r.setAttribute('aria-pressed', 'false'); r.querySelector('.ck').replaceChildren(icon('plus', 16)); r.querySelector('.st').textContent = ''; }); paintChosen(); } }, 'Remover os listados'));
      } finally { loading = false; list.removeAttribute('aria-busy'); }
    }
    const reload = () => { f.page = 1; load(true); };
    const q = h('input', { type: 'search', placeholder: 'Buscar por nome, marca ou código', 'aria-label': 'Buscar produtos', onInput: (e) => { clearTimeout(q.t); q.t = setTimeout(() => { f.q = e.target.value.trim(); reload(); }, 250); } });
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && found.length < total && !loading) { f.page++; load(false); } }, { rootMargin: '500px' }); io.observe(more);
    paintChosen(); load(true);
    return h('div', { class: 'pk-grid' }, h('div', { class: 'pk-main' },
      h('div', { class: 'panel pk-tools' }, h('label', { class: 'sbox' }, icon('search', 18), q), h('div', { class: 'pk-brand' }, brandSel), pills),
      h('div', { class: 'panel pk-panel' }, bulk, list, more)),
      h('div', { class: 'pk-side' }, side, sumEl));
  }

  // ----- etapa 3: ordem e seções
  function s3() {
    const ol = h('ol', { class: 'ord' }); let dragId = null;
    const move = (i, to) => { to = Math.max(0, Math.min(st.items.length - 1, to)); if (to === i) return; const [x] = st.items.splice(i, 1); st.items.splice(to, 0, x); touch(); paint(i, to); };
    const paint = (focusFrom, focusTo) => {
      ol.replaceChildren(...st.items.map((it, i) => h('li', { class: 'ord-i', draggable: 'true', dataset: { id: it.id },
        onDragstart: (e) => { dragId = it.id; e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('drag'); }, onDragend: (e) => { e.currentTarget.classList.remove('drag'); dragId = null; ol.querySelectorAll('.over').forEach(x => x.classList.remove('over')); },
        onDragover: (e) => { if (dragId == null) return; e.preventDefault(); ol.querySelectorAll('.over').forEach(x => x.classList.remove('over')); e.currentTarget.classList.add('over'); },
        onDrop: (e) => { e.preventDefault(); const from = st.items.findIndex(x => x.id === dragId); if (from >= 0) move(from, i); } },
        h('span', { class: 'n' }, String(i + 1)), h('span', { class: 'grip', 'aria-hidden': 'true' }, icon('menu', 18)),
        it.img ? h('img', { class: 'thumb', src: thumbOf(it.img), alt: '', width: 44, height: 44, loading: 'lazy' }) : h('span', { class: 'thumb e' }, icon('box', 18)),
        h('span', { class: 'tx' }, h('b', null, it.n), h('small', null, `${X.A.cats.find(c => c.slug === it.c)?.name || it.c}${it.b ? ' · ' + it.b : ''}`)),
        h('span', { class: 'ctl' },
          h('button', { class: 'ib', 'aria-label': `Subir ${it.n}`, title: 'Subir', disabled: i === 0, onClick: () => move(i, i - 1) }, icon('chevd', 16, 'up')),
          h('button', { class: 'ib', 'aria-label': `Descer ${it.n}`, title: 'Descer', disabled: i === st.items.length - 1, onClick: () => move(i, i + 1) }, icon('chevd', 16)),
          h('button', { class: 'ib', 'aria-label': `Mover ${it.n} para o topo`, title: 'Para o topo', disabled: i === 0, onClick: () => move(i, 0) }, icon('up', 16)),
          h('button', { class: 'ib bad', 'aria-label': `Remover ${it.n}`, title: 'Remover', onClick: () => { st.items.splice(i, 1); touch(); if (!st.items.length) { go(1); return; } paint(); } }, icon('close', 16))))));
      if (focusTo != null) ol.children[focusTo]?.querySelector('.ib:not([disabled])')?.focus?.();
    };
    const grp = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': st.group, onClick: () => { st.group = !st.group; grp.setAttribute('aria-checked', st.group); if (st.group) groupNow(); touch(); paint(); } }, h('i'), h('span', null, 'Agrupar por categoria'));
    const groupNow = () => { const first = new Map(); st.items.forEach(i => { if (!first.has(i.c)) first.set(i.c, first.size); }); st.items = st.items.map((x, i) => [x, i]).sort((a, b) => first.get(a[0].c) - first.get(b[0].c) || a[1] - b[1]).map(x => x[0]); };
    paint();
    return h('div', { class: 'panel' }, h('div', { class: 'ord-t' }, h('div', null, h('h2', null, `Ordem de exibição (${fmtN(st.items.length)})`), h('p', { class: 'sub' }, 'Arraste, ou use as setas. O cliente vê os produtos exatamente nesta ordem.')),
      h('div', { class: 'row' }, grp, h('button', { class: 'btn btn-sm btn-ghost', onClick: () => { st.items.sort((a, b) => a.n.localeCompare(b.n, 'pt-BR', { numeric: true })); if (st.group) groupNow(); touch(); paint(); } }, 'Ordenar A–Z'))), ol);
  }

  // ----- etapa 4: prévia real + publicação
  function s4() {
    let device = 'phone'; const frameBox = h('div', { class: 'pv-box' }), info = h('div', { class: 'panel pv-info' }); let fr = null, ro = null;
    const sizes = { phone: [390, 'Celular'], tablet: [820, 'Tablet'], desk: [1280, 'Computador'] };
    const fit = () => { if (!fr) return; const [w] = sizes[device], avail = frameBox.clientWidth - 2, k = Math.min(1, avail / w), H = device === 'phone' ? 760 : device === 'tablet' ? 900 : 760; fr.style.width = w + 'px'; fr.style.height = H + 'px'; fr.style.transform = `scale(${k})`; frameBox.style.height = Math.round(H * k) + 'px'; frameBox.classList.toggle('phone', device === 'phone'); };
    const loadFrame = X.safe(async () => {
      frameBox.classList.add('loading'); await X.api('/catalogs/preview-draft', { method: 'PUT', body: { ...body(), title: st.title.trim() || 'Novo catálogo' } });
      fr = h('iframe', { class: 'pv-fr', title: 'Prévia do catálogo como o cliente verá', src: `/catalogo/_previa?t=${Date.now()}`, onLoad: () => frameBox.classList.remove('loading') }); frameBox.replaceChildren(fr, h('div', { class: 'pv-load' }, h('i', { class: 'spin' }), 'Carregando a prévia…')); fit();
    });
    const dev = h('div', { class: 'seg2', role: 'group', 'aria-label': 'Tamanho da tela' }, ...Object.entries(sizes).map(([k, [, t]]) => h('button', { 'aria-pressed': k === device, onClick: (e) => { device = k; dev.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); fit(); } }, t)));
    ro = new ResizeObserver(fit); ro.observe(frameBox);
    const status = h('div', { class: 'seg2 big', role: 'radiogroup', 'aria-label': 'Situação' }, ...[[false, 'Rascunho', 'Só você vê'], [true, 'Publicado', 'Quem tem o link vê']].map(([k, t, s]) => h('button', { role: 'radio', 'aria-checked': k === st.enabled, onClick: (e) => { st.enabled = k; st.dirty = true; status.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b === e.currentTarget)); saveBtn.replaceChildren(icon('check', 18), label()); } }, h('b', null, t), h('small', null, s))));
    const label = () => (st.enabled ? (cur?.enabled ? 'Salvar alterações' : 'Publicar catálogo') : (cur?.enabled ? 'Despublicar e salvar' : 'Salvar rascunho'));
    const saveBtn = h('button', { class: 'btn btn-primary btn-block', onClick: X.safe(async () => {
      if (busy) return; busy = true; saveBtn.classList.add('busy'); saveBtn.disabled = true;
      try {
        const b = { ...body(), enabled: st.enabled };
        const r = cur ? await X.api('/catalogs/' + cur.slug, { method: 'PATCH', body: b }) : await X.api('/catalogs', { method: 'POST', body: b });
        if (!slug) localStorage.removeItem(LS); st.dirty = false; ro.disconnect(); X.open('catalogos'); shareDialog(r);
      } finally { busy = false; saveBtn.classList.remove('busy'); saveBtn.disabled = false; }
    }) }, icon('check', 18), label());
    info.append(h('h2', null, 'Resumo'), h('div', { class: 'sm-cv' }, cover({ cover: st.cover, rules: { theme: st.theme } })), h('h3', { class: 'sm-t' }, st.title.trim()), h('p', { class: 'muted' }, `${plural(st.items.length, 'produto', 'produtos')}${st.group ? ' · agrupados por categoria' : ''}`),
      h('div', { class: 'field' }, h('label', null, 'Situação'), status), saveBtn, h('button', { class: 'btn btn-ghost btn-block', onClick: () => loadFrame() }, 'Atualizar prévia'));
    loadFrame();
    return h('div', { class: 'pv-grid' }, h('div', { class: 'pv-main' }, h('div', { class: 'row sp pv-bar' }, h('b', null, 'Assim o cliente vai ver'), dev), frameBox), info);
  }

  v.replaceChildren(h('div', { class: 'pg-h' }, h('div', null, h('h1', null, slug ? 'Editar catálogo' : 'Criar catálogo'), h('p', { class: 'sub' }, 'Quatro passos rápidos. Você pode voltar em qualquer etapa sem perder nada.'))), nav, stage, foot);
  drawAll();
}
