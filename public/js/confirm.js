// Confirmações e perguntas da Toca do Kankão (substitui confirm()/prompt() nativos em toda a loja e no painel).
//   confirmDialog({ title, text, details?, ok, cancel, tone: 'danger'|'primary', icon, onConfirm? }) → Promise<boolean>
//   promptDialog({ title, text?, label, value?, ok, cancel, icon?, validate? })                     → Promise<string|null>
// Acessível: role=alertdialog/dialog, foco preso e devolvido a quem abriu, Esc cancela, clique fora = cancelar (sempre seguro),
// bloqueio de cliques duplos e estado de carregamento quando onConfirm é assíncrono.
import { h } from './dom.js';
import { icon } from './icons.js';

let current = null, uid = 0;
const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

function open(cfg) {
  if (current) return current.promise; // nunca empilha duas janelas
  const id = 'kkd' + (++uid), opener = document.activeElement, prompt = cfg.kind === 'prompt', danger = cfg.tone === 'danger';
  let busy = false, done, input = null;
  const promise = new Promise((r) => { done = r; });
  const errEl = h('p', { class: 'kk-dlg-err', role: 'alert', hidden: true });
  const okBtn = h('button', { type: 'button', class: 'btn kk-ok ' + (danger ? 'btn-danger' : 'btn-primary'), onClick: () => submit() }, h('span', { class: 'kk-spin', 'aria-hidden': 'true' }), h('span', { class: 'kk-lbl' }, cfg.ok || 'Confirmar'));
  const cancelBtn = h('button', { type: 'button', class: 'btn btn-ghost kk-cancel', onClick: () => close(prompt ? null : false) }, cfg.cancel || 'Cancelar');
  if (prompt) {
    input = h('input', { class: 'f kk-in', id: id + '-in', type: 'text', maxlength: cfg.maxlength || 80, value: cfg.value || '', autocomplete: 'off', enterkeyhint: 'done', onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } } });
  }
  const details = cfg.details?.length ? h('ul', { class: 'kk-dlg-list' }, ...cfg.details.slice(0, 8).map((d) => h('li', null, d)), cfg.details.length > 8 ? h('li', { class: 'more' }, `e mais ${cfg.details.length - 8}…`) : null) : null;
  const box = h('section', { class: 'kk-dlg' + (danger ? ' danger' : ''), role: danger && !prompt ? 'alertdialog' : 'dialog', 'aria-modal': 'true', 'aria-labelledby': id + '-t', 'aria-describedby': cfg.text ? id + '-d' : null },
    h('div', { class: 'kk-dlg-ic', 'aria-hidden': 'true' }, icon(cfg.icon || (danger ? 'trash' : 'info'), 28)),
    h('h2', { id: id + '-t' }, cfg.title),
    cfg.text ? h('p', { id: id + '-d' }, cfg.text) : null, details,
    prompt ? h('label', { class: 'kk-lbl2', for: id + '-in' }, cfg.label || 'Nome') : null, input, errEl,
    h('div', { class: 'kk-dlg-act' }, cancelBtn, okBtn));
  const scrim = h('div', { class: 'kk-dlg-scrim', onClick: () => { if (!busy) close(prompt ? null : false); } });
  const root = h('div', { class: 'kk-dlg-root' }, scrim, box);
  const vv = window.visualViewport;
  // teclado virtual: a janela acompanha a área realmente visível
  const fit = () => { if (!vv) return; root.style.top = vv.offsetTop + 'px'; root.style.height = vv.height + 'px'; root.style.bottom = 'auto'; };
  const onKey = (e) => {
    if (e.key === 'Escape') { if (!busy) { e.preventDefault(); e.stopPropagation(); close(prompt ? null : false); } return; }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  };
  const setBusy = (b) => { busy = b; root.classList.toggle('busy', b); okBtn.disabled = b; cancelBtn.disabled = b; if (input) input.disabled = b; okBtn.setAttribute('aria-busy', b); };
  async function submit() {
    if (busy) return; errEl.hidden = true;
    let val = true;
    if (prompt) { val = input.value.trim(); const bad = cfg.validate ? cfg.validate(val) : (val.length < 1 ? 'Preencha o nome.' : null); if (bad) { errEl.textContent = bad; errEl.hidden = false; input.focus(); return; } }
    if (cfg.onConfirm) { setBusy(true); try { await cfg.onConfirm(val); } catch (e) { setBusy(false); errEl.textContent = e?.message || 'Não foi possível concluir a ação.'; errEl.hidden = false; return; } }
    close(val);
  }
  function close(v) {
    if (!current) return; current = null;
    document.removeEventListener('keydown', onKey, true); vv && vv.removeEventListener('resize', fit); vv && vv.removeEventListener('scroll', fit);
    document.body.classList.remove('kk-lock'); root.classList.remove('in');
    setTimeout(() => root.remove(), 220);
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    done(v);
  }
  current = { promise };
  document.body.append(root); document.body.classList.add('kk-lock'); document.addEventListener('keydown', onKey, true); vv && vv.addEventListener('resize', fit); vv && vv.addEventListener('scroll', fit); fit();
  requestAnimationFrame(() => { root.classList.add('in'); (input || (danger ? cancelBtn : okBtn)).focus({ preventScroll: true }); if (input) input.select(); });
  return promise;
}
export const confirmDialog = (cfg) => open({ tone: 'primary', ...cfg, kind: 'confirm' });
export const promptDialog = (cfg) => open({ tone: 'primary', icon: 'edit', ...cfg, kind: 'prompt' });
