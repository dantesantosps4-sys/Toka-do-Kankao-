// Carrinho, edição de opções e finalização pelo WhatsApp: carregado só quando o cliente abre o pedido.
import { confirmDialog } from './confirm.js';
import { h, $, toast } from './dom.js';
import { icon } from './icons.js';
import * as C from './core.mjs';
import { S, LS, catOf, thumb, saveCart, liveLines, loadLive, lineFrom } from './state.js';
import { stateBox, optionPicker, qtyControl } from './ui.js';
import { countTo, leave, haptic } from './motion.js';
import { allows } from './consent.js';
import { react3d } from './mascot3d.js';

let drawer = null, scrim = null, step = 'cart', opener = null, vvOff = null;
// teclado virtual: a gaveta acompanha a área visível e rola o campo focado para o centro
function trackKeyboard() {
  const vv = window.visualViewport; if (!vv || !drawer) return;
  const on = () => { if (!drawer) return; drawer.style.setProperty('--vvh', vv.height + 'px'); drawer.classList.toggle('kb', innerHeight - vv.height - vv.offsetTop > 120); };
  const fi = (e) => { if (e.target.matches?.('input,textarea')) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 280); };
  vv.addEventListener('resize', on); vv.addEventListener('scroll', on); drawer.addEventListener('focusin', fi); on();
  vvOff = () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on); vvOff = null; };
}
export function openCart() {
  if (drawer) return; opener = document.activeElement; step = 'cart'; document.querySelectorAll('.added-t').forEach((x) => x.remove());
  scrim = h('div', { class: 'scrim', onClick: closeCart }); drawer = h('aside', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Seu pedido' });
  drawer.classList.add('first'); setTimeout(() => drawer && drawer.classList.remove('first'), 900); document.body.append(scrim, drawer); document.body.style.overflow = 'hidden'; drawCart(); loadLive().then(() => { if (drawer && step === 'cart') drawCart(); });
  requestAnimationFrame(() => { scrim.classList.add('in'); drawer.classList.add('in'); }); document.addEventListener('keydown', escClose); trackKeyboard();
}
function closeCart() { if (!drawer) return; vvOff && vvOff(); ftrRO?.disconnect(); document.documentElement.style.removeProperty('--drawer-foot'); const d = drawer, s = scrim; d.classList.remove('in'); s.classList.remove('in'); document.body.style.overflow = ''; document.removeEventListener('keydown', escClose); drawer = scrim = null; setTimeout(() => { d.remove(); s.remove(); }, 320); opener?.focus?.(); }
const escClose = (e) => { if (e.key === 'Escape') { if ($('.modal')) closeModal(); else closeCart(); } };
let ftrRO = null;
function watchFooter() {
  ftrRO?.disconnect(); const f = drawer?.querySelector('footer'); if (!f || !window.ResizeObserver) return;
  ftrRO = new ResizeObserver(() => document.documentElement.style.setProperty('--drawer-foot', f.offsetHeight + 'px')); ftrRO.observe(f);
}
function drawCart() {
  if (!drawer) return; const lines = liveLines();
  if (!S.cart.length) { step = 'cart'; }
  drawer.replaceChildren(...(step === 'cart' ? cartStep(lines) : checkoutStep(lines)));
  drawer.querySelector('h2')?.setAttribute('tabindex', '-1'); watchFooter();
  const tb = drawer.querySelector('footer .sumrow b'), tt = C.cartTotals(lines.filter(l => !l.gone));
  if (tb && step === 'cart' && tt.priced) countTo(tb, tt.total, C.brl, 'cart-total');
}
function head(title, back) { return h('header', null, back ? h('button', { class: 'icon-btn', style: { color: 'var(--ink)' }, 'aria-label': 'Voltar', onClick: () => { step = 'cart'; drawCart(); } }, icon('back', 22)) : null, h('h2', { style: { flex: 1, marginLeft: back ? '6px' : 0 } }, title), h('button', { class: 'icon-btn', style: { color: 'var(--ink)' }, 'aria-label': 'Fechar', onClick: closeCart }, icon('close', 24))); }
function cartStep(lines) {
  const t = C.cartTotals(lines.filter(l => !l.gone));
  if (!lines.length) return [head('Seu pedido'), h('div', { class: 'body' }, stateBox('cart', 'Seu pedido está vazio', 'Escolha produtos e adicione aqui. No final, você envia tudo pelo WhatsApp.', h('button', { class: 'btn btn-primary', onClick: closeCart }, 'Continuar comprando')))];
  const items = lines.map((l) => {
    const idx = S.cart.findIndex(x => x.sku === l.sku), c = catOf(l.cat);
    return h('div', { class: 'line' + (l.gone ? ' gone' : '') }, l.img ? h('div', { class: 'ph' }, h('img', { src: thumb(l.img), alt: '', loading: 'lazy' })) : h('div', { class: 'ph empty', style: { '--c': c?.color } }, icon(c?.icon || 'box', 28)),
      h('div', null, h('div', { class: 'nm' }, l.name), h('div', { class: 'op' }, [l.brand, ...Object.entries(l.opts || {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(' · ')), h('div', { class: 'op' }, `Cód. ${l.sku}`), l.price != null && S.settings.showPrices ? h('div', { class: 'op un' }, `${C.brl(l.price)} por ${C.unitName(l.unit)}${C.isBox(l) ? ` · ${C.fmtArea(l.bx)} m² por caixa` : ''}`) : null,
        l.gone ? h('div', { class: 'warn' }, 'Produto indisponível — será ignorado no pedido') : null,
        h('div', { class: 'row' }, l.gone ? null : qtyControl(l.unit, l.qty, (n) => { S.cart[idx].qty = n; saveCart(); }, true),
          h('div', { style: { textAlign: 'right', fontWeight: 800 } }, !S.settings.showPrices ? null : C.lineTotal(l) != null ? C.brl(C.lineTotal(l)) : h('span', { style: { color: 'var(--ink-3)', fontSize: '12.5px' } }, C.CONSULT), C.isBox(l) ? h('small', { style: { display: 'block', color: 'var(--ink-3)', fontWeight: 600 } }, `${C.fmtArea(C.lineArea(l))} m² no total` + (l.price != null && S.settings.showPrices ? ` · ${C.brl(l.price)}/cx` : '')) : null)),
        h('div', { class: 'acts' }, l.multi ? h('button', { onClick: () => editLine(idx) }, icon('edit', 15), 'Editar opções') : null, h('button', { onClick: (e) => { haptic(12); leave(e.currentTarget.closest('.line'), () => { const [gone] = S.cart.splice(idx, 1); saveCart(); undoToast(gone, idx); }); } }, icon('trash', 15), 'Remover'))));
  });
  return [head(`Seu pedido (${lines.length})`), h('div', { class: 'body' }, ...items, h('button', { class: 'btn btn-danger-ghost btn-sm', style: { alignSelf: 'flex-start' }, onClick: async () => { if (await confirmDialog({ title: 'Limpar seu pedido?', text: 'Todos os produtos adicionados serão removidos do seu pedido. Essa ação não poderá ser desfeita.', ok: 'Sim, limpar pedido', cancel: 'Manter pedido', tone: 'danger', icon: 'trash' })) { S.cart = []; saveCart(); toast('Pedido limpo.', 'ok'); } } }, icon('trash', 16), 'Limpar pedido')),
    h('footer', null, !S.settings.showPrices ? null : h('div', { class: 'sumrow' }, h('span', null, t.partial ? 'Total parcial' : 'Total'), h('b', null, t.priced ? C.brl(t.total) : 'A consultar')), S.settings.showPrices && t.partial ? h('p', { class: 'note' }, icon('info', 16), `${t.pending} ${t.pending === 1 ? 'item tem' : 'itens têm'} preço a consultar pelo WhatsApp.`) : null,
      h('button', { class: 'btn btn-wa btn-block', disabled: !lines.some(l => !l.gone), onClick: () => { step = 'checkout'; drawCart(); } }, icon('whats', 20), 'Finalizar pelo WhatsApp'), h('button', { class: 'btn btn-ghost btn-block', onClick: closeCart }, 'Continuar comprando'))];
}
async function editLine(idx) {
  const old = S.cart[idx]; let it;
  try { const r = await fetch(`/api/produto/${encodeURIComponent(old.itemId)}`); if (!r.ok) throw 0; it = (await r.json()).item; } catch { toast('Não foi possível carregar as opções agora.', 'err'); return; }
  let sel = { ...(it.v.find(v => v.sku === old.sku)?.a || it.v[0].a) };
  const body = h('div'), done = h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '16px' }, onClick: () => { const v = C.matchVariant(it, sel); if (v) { const nl = lineFrom(it, v, old.qty); S.cart.splice(idx, 1); S.cart = C.addLine(S.cart, nl); saveCart(); } closeModal(); } }, 'Salvar alterações');
  const paint = () => body.replaceChildren(h('h2', { style: { fontSize: '19px', marginBottom: '14px' } }, it.n), optionPicker(it, sel, (n) => { sel = n; paint(); }), done);
  paint(); openModal(body);
}
function openModal(content) { const sc = h('div', { class: 'scrim in', style: { zIndex: 95 }, onClick: closeModal, id: 'mscrim' }), m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, content); document.body.append(sc, m); requestAnimationFrame(() => m.classList.add('in')); }
function closeModal() { $('.modal')?.remove(); $('#mscrim')?.remove(); }

function checkoutStep(lines) {
  const f = S.form, live = lines.filter(l => !l.gone), errs = {};
  const set = (k, v) => { f[k] = v; if (allows('preferencias')) LS.set('kk_form_v1', f); };
  const fieldEl = (k, label, input, required) => h('div', { class: 'field', id: 'f-' + k }, h('label', { for: 'i-' + k }, label, required ? h('i', null, ' *') : null), input, h('span', { class: 'em', role: 'alert' }));
  const inp = (k, props = {}) => h('input', { id: 'i-' + k, value: f[k] || '', onInput: (e) => set(k, e.target.value), ...props });
  const addr0 = fieldEl('address', 'Endereço de entrega', inp('address', { placeholder: 'Rua, número, bairro e ponto de referência', autocomplete: 'street-address' }), true);
  const addr = h('div', { class: 'addrwrap' }, h('div', null, addr0));
  const toggleAddr = () => { const on = f.mode === 'entrega'; addr.classList.toggle('open', on); addr.inert = !on; addr.setAttribute('aria-hidden', String(!on)); };
  const mkMsg = () => C.buildMessage({ lines: live, form: { ...f, name: f.name || '…', city: f.city || '…', address: f.address || '…' }, store: S.settings, catalog: S.ctx?.title });
  const pv = h('pre'); const upd = () => { pv.textContent = mkMsg(); };
  const radios = ['retirada', 'entrega'].map(v => h('label', null, h('input', { type: 'radio', name: 'mode', value: v, checked: (f.mode || 'retirada') === v, onChange: () => { set('mode', v); toggleAddr(); upd(); } }), v === 'retirada' ? 'Retirar na loja' : 'Receber em casa'));
  const payRadios = [['avista', S.settings.showPrices ? 'À vista — 20% de desconto' : 'À vista'], ['prazo', 'A prazo']].map(([v, t]) => h('label', null, h('input', { type: 'radio', name: 'pay', value: v, checked: f.pay === v, onChange: () => { set('pay', v); upd(); paintTotal(); } }), t));
  const form = h('form', { id: 'ckform', novalidate: true, onSubmit: (e) => { e.preventDefault(); submit(); }, onInput: upd, style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
    fieldEl('name', 'Seu nome', inp('name', { autocomplete: 'name', placeholder: 'Como podemos te chamar?' }), true),
    fieldEl('phone', 'Telefone / WhatsApp (opcional)', inp('phone', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '(88) 9 9999-9999' })),
    fieldEl('city', 'Cidade', inp('city', { autocomplete: 'address-level2', placeholder: 'Ex.: Monsenhor Tabosa' }), true),
    h('div', { class: 'field', id: 'f-mode' }, h('label', null, 'Como você quer receber?', h('i', null, ' *')), h('div', { class: 'seg' }, ...radios), h('span', { class: 'em', role: 'alert' })), addr,
    h('div', { class: 'field', id: 'f-pay' }, h('label', null, 'Forma de pagamento', h('i', null, ' *')), h('div', { class: 'seg' }, ...payRadios), h('span', { class: 'em', role: 'alert' })),
    fieldEl('notes', 'Observações (opcional)', h('textarea', { id: 'i-notes', placeholder: 'Ex.: horário, dúvidas sobre cor ou disponibilidade…', onInput: (e) => set('notes', e.target.value) }, f.notes || '')),
    h('details', { class: 'pv' }, h('summary', null, 'Ver a mensagem que será enviada'), pv));
  toggleAddr(); upd();
  const chk = (k) => { const box = $('#f-' + k); if (!box) return; const e = C.validateCheckout({ ...f, mode: f.mode || 'retirada' }); box.classList.toggle('err', !!e[k]); box.classList.toggle('ok', !e[k] && !!(f[k] || '').trim()); const em = $('.em', box); if (em) em.textContent = e[k] || ''; };
  form.addEventListener('focusout', (e) => { const k = e.target.id?.replace('i-', ''); if (['name', 'city', 'phone', 'address'].includes(k)) chk(k); });
  form.addEventListener('input', (e) => { const k = e.target.id?.replace('i-', ''), b = $('#f-' + k); if (b?.classList.contains('err')) chk(k); });
  let sending = false;
  function submit() {
    if (sending) return;
    if (!f.mode) f.mode = 'retirada'; const e = C.validateCheckout(f);
    for (const k of ['name', 'phone', 'city', 'pay', 'mode', 'address']) { const box = $('#f-' + k); if (!box) continue; box.classList.toggle('err', !!e[k]); const em = $('.em', box); if (em) em.textContent = e[k] || ''; }
    const first = Object.keys(e)[0]; if (first) { $('#i-' + first)?.focus(); toast('Confira os campos destacados.', 'err'); return; }
    const msg = C.buildMessage({ lines: live, form: f, store: S.settings, catalog: S.ctx?.title });
    sending = true; const sb = $('#sendbtn'); sb?.classList.add('busy'); sb && (sb.disabled = true);
    setTimeout(() => { sending = false; sb?.classList.remove('busy'); sb && (sb.disabled = false); }, 2500);
    window.open(C.waUrl(S.settings.whatsapp, msg), '_blank', 'noopener'); react3d('order', { force: true });
    toast('Abrindo o WhatsApp… é só enviar a mensagem.', 'ok', { mk: 'poses/joinha-cintura' });
    if (msg.length > 3000) toast('Pedido longo: se o WhatsApp não preencher tudo, use “Copiar mensagem”.');
  }
  const t = C.cartTotals(live), tot = h('div', { class: 'sumbox' }), fbar = h('div', { class: 'ckamt' });
  function paintTotal() {
    if (!S.settings.showPrices) { const n = live.length; fbar.replaceChildren(h('small', null, 'Seu pedido'), h('b', null, `${n} ${n === 1 ? 'item' : 'itens'}`)); tot.replaceChildren(); return; }
    const pt = C.payTotals(t.total, f.pay), lb = t.partial ? 'Total parcial' : 'Total';
    fbar.replaceChildren(h('small', null, f.pay === 'avista' && t.priced ? lb + ' à vista' : lb), h('b', null, t.priced ? C.brl(f.pay === 'avista' ? pt.total : t.total) : 'A consultar'));
    tot.replaceChildren(...(t.priced && f.pay === 'avista' ? [
      h('div', { class: 'sumrow' }, h('span', null, 'Subtotal'), h('span', null, C.brl(pt.subtotal))),
      h('div', { class: 'sumrow' }, h('span', null, 'Desconto à vista (20%)'), h('span', { style: { color: 'var(--green-700, #1a7f37)', fontWeight: 700 } }, '-' + C.brl(pt.discount))),
      h('div', { class: 'sumrow' }, h('span', null, lb + ' à vista'), h('b', null, C.brl(pt.total)))] : [h('div', { class: 'sumrow' }, h('span', null, lb), h('b', null, t.priced ? C.brl(t.total) : 'A consultar'))]));
  }
  paintTotal();
  const copy = h('button', { type: 'button', class: 'btn btn-ghost btn-block btn-sm', onClick: async () => { try { await navigator.clipboard.writeText(mkMsg()); toast('Mensagem copiada.', 'ok'); } catch { toast('Não foi possível copiar.', 'err'); } } }, icon('copy', 16), 'Copiar mensagem');
  return [head('Finalizar pelo WhatsApp', true), h('div', { class: 'body' }, h('div', { class: 'k-note' }, h('p', { class: 'note' }, icon('info', 16), 'Seus dados ficam só neste aparelho e vão apenas na mensagem do WhatsApp.'), h('img', { src: '/img/mascote/poses/prancheta.webp', alt: '', width: 64, height: 99 })), form, h('div', { class: 'resumo' }, h('h3', null, 'Resumo do pedido'), tot, copy)),
    h('footer', { class: 'ckbar' }, fbar, h('button', { class: 'btn btn-wa', id: 'sendbtn', type: 'submit', form: 'ckform' }, icon('whats', 20), h('span', null, 'Enviar pedido'), h('i', { class: 'spin', 'aria-hidden': 'true' })))];
}
S.hooks.cart = () => { if (drawer) drawCart(); };
export { drawCart };

// remoção com desfazer: o item volta na mesma posição (ou soma, se o cliente já o adicionou de novo)
let undoT = 0;
function undoToast(line, idx) {
  const box = document.getElementById('toasts'); if (!box || !line) return;
  box.querySelectorAll('.undo-t').forEach((x) => x.remove());
  const t = h('div', { class: 'toast undo-t', role: 'status' }, h('span', { class: 'tx' }, h('b', null, 'Produto removido do pedido'), h('em', null, line.name)),
    h('button', { type: 'button', class: 'see', onClick: () => { clearTimeout(undoT); t.remove(); const i = S.cart.findIndex((l) => l.sku === line.sku); if (i >= 0) S.cart = C.addLine(S.cart, line); else S.cart.splice(Math.min(idx, S.cart.length), 0, line); saveCart(); toast('Item de volta ao pedido.', 'ok'); } }, 'Desfazer'));
  box.append(t); requestAnimationFrame(() => t.classList.add('in'));
  clearTimeout(undoT); undoT = setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 250); }, 5000);
}
