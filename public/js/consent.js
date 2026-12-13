// Consentimento de armazenamento/cookies (LGPD). Sem rastreadores: as categorias opcionais existem
// para que a escolha fique registrada e possa ser revista; hoje só "preferências" tem efeito real
// (lembrar os dados digitados no pedido neste aparelho). Nada vem pré-marcado.
import { h, $ } from './dom.js';

const KEY = 'kk_consent_v1', VERSION = 1;
export const CATS = [
  { id: 'necessarios', nome: 'Necessários', fixo: true, desc: 'Guardam o seu carrinho e esta própria escolha. Sem eles o site não funciona.' },
  { id: 'preferencias', nome: 'Preferências', desc: 'Lembram neste aparelho os dados digitados no pedido (nome, cidade, endereço, forma de pagamento) para você não digitar de novo.' },
  { id: 'analise', nome: 'Estatísticas', desc: 'Medem como o site é usado. Não utilizamos nenhuma ferramenta de estatística hoje.' },
  { id: 'marketing', nome: 'Marketing', desc: 'Anúncios e remarketing. Não utilizamos hoje.' },
];
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.v === VERSION ? v : null; } catch { return null; } };
export const consent = () => read();
export const allows = (cat) => cat === 'necessarios' || !!read()?.c?.[cat];
export function save(c) {
  const rec = { v: VERSION, t: new Date().toISOString(), c: { necessarios: true, preferencias: !!c.preferencias, analise: !!c.analise, marketing: !!c.marketing } };
  try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* modo privado */ }
  if (!rec.c.preferencias) { try { localStorage.removeItem('kk_form_v1'); } catch { /* */ } }
  document.dispatchEvent(new CustomEvent('kk-consent', { detail: rec }));
  closeBanner();
  return rec;
}
const closeBanner = () => { const b = $('#cookiebar'); if (b) { b.classList.remove('in'); setTimeout(() => b.remove(), 250); } };

// painel de escolhas (usado na página de cookies e no diálogo "Personalizar")
export function prefsPanel({ onSaved } = {}) {
  const cur = read()?.c || {}, boxes = {};
  const rows = CATS.map(c => {
    const id = 'ck-' + c.id, inp = h('input', { type: 'checkbox', id, checked: c.fixo || !!cur[c.id], disabled: c.fixo, 'aria-describedby': id + '-d' });
    boxes[c.id] = inp;
    return h('div', { class: 'ck-row' }, h('div', null, h('label', { for: id }, c.nome, c.fixo ? h('em', null, ' · sempre ativos') : null), h('p', { id: id + '-d' }, c.desc)), h('span', { class: 'sw' }, inp, h('i', { 'aria-hidden': 'true' })));
  });
  const get = () => Object.fromEntries(CATS.map(c => [c.id, boxes[c.id].checked]));
  return h('div', { class: 'ck-panel' }, rows,
    h('div', { class: 'ck-actions' },
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { const r = save(get()); onSaved?.(r); } }, 'Salvar minhas escolhas'),
      h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => { const r = save({}); onSaved?.(r); } }, 'Recusar opcionais')));
}

export function openPrefsDialog() {
  const prev = document.activeElement, close = () => { sc.remove(); dlg.remove(); prev?.focus?.(); };
  const sc = h('div', { class: 'scrim in', style: { zIndex: 120 }, onClick: close }),
    dlg = h('div', { class: 'modal ck-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ck-t', style: { zIndex: 121 } },
      h('h2', { id: 'ck-t' }, 'Preferências de cookies'),
      h('p', { class: 'ck-sub' }, 'Escolha o que pode ser guardado neste aparelho. Você muda de ideia quando quiser, pelo link “Preferências de cookies” no rodapé.'),
      prefsPanel({ onSaved: close }),
      h('button', { class: 'btn btn-ghost', type: 'button', style: { marginTop: '8px' }, onClick: close }, 'Fechar'));
  dlg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.body.append(sc, dlg); requestAnimationFrame(() => dlg.classList.add('in')); dlg.querySelector('input:not([disabled]), button')?.focus();
}

export function initConsent({ cookiesHref = '/cookies', go } = {}) {
  if (read() || $('#cookiebar')) return;
  const bar = h('section', { id: 'cookiebar', class: 'cookiebar', role: 'region', 'aria-label': 'Aviso de cookies' },
    h('div', { class: 'cb-txt' }, h('b', null, 'Privacidade em primeiro lugar'),
      h('p', null, 'Guardamos neste aparelho só o que o site precisa (seu carrinho). Não usamos rastreadores nem anúncios. Quer que lembremos seus dados no próximo pedido? ',
        h('a', { href: cookiesHref, onClick: (e) => { if (go) { e.preventDefault(); go(cookiesHref); } } }, 'Saiba mais'))),
    h('div', { class: 'cb-btns' },
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => save({ preferencias: true }) }, 'Aceitar'),
      h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => save({}) }, 'Recusar opcionais'),
      h('button', { class: 'btn btn-ghost', type: 'button', onClick: openPrefsDialog }, 'Personalizar')));
  document.body.append(bar); requestAnimationFrame(() => bar.classList.add('in'));
}
