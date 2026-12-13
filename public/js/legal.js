// Páginas institucionais e de conformidade (carregadas sob demanda).
// Regra de ouro: só publicamos como fato o que o dono da loja já informou (nome, endereço, horário,
// WhatsApp, Instagram — vindos das configurações). O resto aparece como "em confirmação".
import { h } from './dom.js';
import * as C from './core.mjs';
import { prefsPanel, consent } from './consent.js';

const VIGENCIA = '13/12/2026';
const AVISO = 'Este texto é um modelo de boa-fé e está em revisão. Isto não substitui um advogado: antes de depender dele, o responsável pela loja deve revisá-lo com assessoria jurídica.';
const pend = (t = 'em confirmação') => h('span', { class: 'pend' }, t);
const ul = (...li) => h('ul', null, li.map(x => h('li', null, x)));
const sec = (t, ...kids) => h('section', null, h('h2', null, t), kids);
const wrap = (title, lead, ...kids) => h('article', { class: 'legal-pg' }, h('h1', null, title), lead ? h('p', { class: 'lead' }, lead) : null, h('p', { class: 'vig' }, `Última atualização: ${VIGENCIA}`), kids, h('p', { class: 'disc', role: 'note' }, AVISO));

export const TITLES = { '/privacidade': 'Política de Privacidade', '/cookies': 'Política de Cookies', '/termos': 'Termos de Uso', '/trocas-e-devolucoes': 'Trocas e Devoluções', '/empresa': 'Dados da empresa', '/titular': 'Canal do titular de dados', '/conformidade': 'Checklist de conformidade' };

export function legalView(path, { S, link, stateBox, home }) {
  const s = S.settings, loja = s.store, canal = link('/titular', null, 'Canal do titular');
  const wa = h('a', { href: C.waUrl(s.whatsapp, 'Olá! Tenho uma dúvida sobre privacidade/meus dados.'), target: '_blank', rel: 'noopener' }, 'WhatsApp da loja');
  const back = h('p', { class: 'legal-back' }, link(home(), null, '← Voltar à loja'));
  let body;
  if (path === '/privacidade') body = wrap('Política de Privacidade', `Como a ${loja} trata os seus dados pessoais, em linguagem direta.`,
    sec('Quem é o responsável', h('p', null, `${loja} (loja de materiais de construção, ${s.address}). Razão social e CNPJ: `, pend(), ' — veja ', link('/empresa', null, 'Dados da empresa'), '.')),
    sec('Quais dados tratamos e de onde vêm', ul(
      'Dados que você digita no pedido: nome, cidade, endereço (só na entrega), forma de pagamento e observações. Eles ficam no seu aparelho e vão para a loja somente quando você toca em “Enviar pedido” e envia a mensagem pelo WhatsApp. O site não grava esse pedido em servidor próprio.',
      'Seu carrinho: guardado no seu aparelho (armazenamento local) para você não perder os itens.',
      'Dados técnicos de acesso: endereço IP, data e hora e tipo de navegador, registrados pelo provedor de hospedagem e, para segurança, pelo próprio site em eventos como tentativas de login na área administrativa e envios do canal do titular.',
      'Dados que você enviar no Canal do titular: tipo de pedido, nome, contato (WhatsApp ou e-mail) e mensagem.')),
    sec('Para que usamos e em qual base legal (LGPD, art. 7º)', ul(
      'Montar e enviar seu pedido ou orçamento: procedimentos preliminares a contrato, a pedido do titular.',
      'Manter registros de acesso e segurança: cumprimento de obrigação legal (Marco Civil da Internet) e legítimo interesse na proteção do site.',
      'Lembrar seus dados de pedido neste aparelho: consentimento, só se você aceitar (pode retirar a qualquer momento).',
      'Ofertas e novidades: somente com o seu consentimento (opt-in), separado do pedido, nunca pré-marcado, e que você pode revogar a qualquer momento. Hoje o site não possui lista de e-mail nem envio automático de ofertas.')),
    sec('Com quem compartilhamos', ul(
      'Vercel (hospedagem do site) e Supabase (banco de dados do catálogo e das solicitações do canal do titular). Esses provedores podem processar dados fora do Brasil; atuam como operadores.',
      'WhatsApp/Meta: ao tocar para enviar o pedido, a conversa passa a seguir os termos e a política do WhatsApp.',
      'Autoridades, quando houver ordem legal. Não vendemos nem alugamos dados pessoais.')),
    sec('Por quanto tempo guardamos', ul(
      'Registros de acesso e de segurança: 6 meses, prazo mínimo previsto no Marco Civil da Internet (art. 15), depois removidos.',
      'Solicitações do canal do titular: pelo tempo necessário para atendê-las e comprovar o atendimento.',
      'Carrinho e preferências: no seu aparelho, até você limpar os dados do navegador ou recusar os cookies opcionais.')),
    sec('Seus direitos (LGPD, art. 18)', p(`Você pode pedir confirmação de tratamento, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre compartilhamento e revogação de consentimento. Use o `), canal, h('span', null, ' ou fale pelo '), wa, h('span', null, '. Respondemos o mais rápido possível, dentro do prazo legal.')),
    sec('Segurança', p('Conexão protegida por HTTPS, cabeçalhos de segurança no navegador, acesso administrativo com senha protegida, bloqueio por tentativas e registro de eventos de segurança sem senhas nem conteúdo de mensagens. Nenhum sistema é 100% imune; se houver incidente relevante, avisaremos os afetados e a autoridade, conforme a lei.')),
    sec('Crianças e adolescentes', p('O site é voltado a compradores adultos. Não coletamos intencionalmente dados de menores.')),
    sec('Mudanças e contato', p('Quando esta política mudar, a data acima será atualizada. Encarregado (DPO)/e-mail de contato: '), pend(), p('. Enquanto isso, o canal é o WhatsApp da loja e o Canal do titular.')));
  else if (path === '/cookies') body = wrap('Política de Cookies', 'O que este site guarda no seu aparelho e como você controla.',
    sec('Resumo', p(`A ${loja} não usa cookies de publicidade, estatística de terceiros nem rastreadores. O site guarda apenas o necessário para funcionar e, se você aceitar, lembra seus dados de pedido.`)),
    sec('O que é guardado', h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Nome', 'Tipo', 'Para quê', 'Duração'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', null, [
        ['kk_cart_v2', 'Necessário (armazenamento local)', 'Guarda os itens do seu carrinho.', 'Até você limpar ou finalizar'],
        ['kk_consent_v1', 'Necessário (armazenamento local)', 'Lembra a sua escolha sobre cookies.', 'Até você limpar'],
        ['kk_form_v1', 'Preferências (só com aceite)', 'Lembra nome, cidade, endereço e pagamento do pedido neste aparelho.', 'Até você recusar ou limpar'],
        ['kk_sid', 'Necessário (cookie HTTP, só na área administrativa)', 'Mantém o login do funcionário. Não é criado para clientes.', 'Sessão, com expiração'],
      ].map(r => h('tr', null, r.map((c, i) => h(i ? 'td' : 'th', i ? null : { scope: 'row' }, c)))))))),
    sec('Terceiros', p('Não carregamos scripts, fontes ou imagens de terceiros: tudo vem do próprio site. O link do WhatsApp abre o aplicativo/site do WhatsApp, que tem a própria política.')),
    sec('Suas escolhas', p('Nada opcional vem marcado. Você pode mudar a qualquer momento:'), h('div', { class: 'ck-inline' }, prefsPanel({ onSaved: () => location.reload() })), (consent() ? h('p', { class: 'vig' }, `Escolha registrada em ${new Date(consent().t).toLocaleDateString('pt-BR')}.`) : h('p', { class: 'vig' }, 'Você ainda não escolheu.'))));
  else if (path === '/termos') body = wrap('Termos de Uso', `Regras simples para usar a loja virtual da ${loja}.`,
    sec('O que é este site', p(`Um catálogo e montador de pedidos da ${loja}. A compra é concluída no atendimento da loja, pelo WhatsApp: o site não processa pagamento.`)),
    sec('Pedido não é venda fechada', p('Ao enviar o pedido, você faz uma solicitação. A venda só se confirma quando a loja responder confirmando itens, preço, disponibilidade, forma de pagamento e prazo.')),
    sec('Preços, estoque e imagens', ul('Preços, unidades e rendimentos seguem o cadastro da loja e podem mudar sem aviso; vale o confirmado no atendimento.', 'Imagens são ilustrativas; cor e aparência podem variar de acordo com o lote e a tela.', 'Produtos vendidos por caixa ou m² indicam o rendimento informado pelo fabricante; compre uma pequena sobra para perdas, a conferir com o vendedor.')),
    sec('Seu uso', ul('Informe dados verdadeiros no pedido.', 'Não tente burlar a segurança, sobrecarregar ou copiar o site de forma automatizada.')),
    sec('Propriedade intelectual', p(`Nome, logo, mascote Kankão e textos da ${loja} pertencem ao responsável pela loja. Marcas e nomes de produtos citados pertencem aos seus fabricantes. Proibido reproduzir sem autorização.`)),
    sec('Responsabilidade', p('Fazemos o possível para manter informações corretas, mas o site é fornecido “como está”; erros de cadastro serão corrigidos assim que identificados e não obrigam a venda por preço evidentemente equivocado.')),
    sec('Lei aplicável', p('Legislação brasileira, incluindo o Código de Defesa do Consumidor e a LGPD. Foro: '), pend('a definir com assessoria jurídica'), p('.')));
  else if (path === '/trocas-e-devolucoes') body = wrap('Trocas e Devoluções', 'O que a lei garante e como pedir.',
    sec('Direito de arrependimento (CDC, art. 49)', p('Se o pedido for fechado à distância (por WhatsApp, telefone ou internet), você pode desistir em até 7 dias corridos a partir do recebimento do produto, com devolução dos valores pagos. O produto deve voltar em boas condições, na embalagem, sem uso.')),
    sec('Produto com defeito ou diferente do pedido', ul('Avise a loja o quanto antes pelo WhatsApp, com foto e o número do pedido ou nota.', 'Direito de reclamar de vício: 30 dias para produtos não duráveis e 90 dias para duráveis (CDC, art. 26), contados da entrega ou da descoberta do defeito oculto.', 'A garantia do fabricante é complementar à garantia legal.')),
    sec('Como pedir', p('Chame a loja pelo '), wa, p(` ou vá até ${s.address}. Horário: ${s.hours}.`)),
    sec('Regras específicas da loja', p('Itens cortados sob medida, tintas misturadas/tingidas, sobras de lote e prazo de entrega de trocas: '), pend('política da loja em confirmação'), p('. O que não estiver confirmado aqui será combinado no atendimento, sempre respeitando o Código de Defesa do Consumidor.')));
  else if (path === '/empresa') {
    const row = (k, v, ok = true) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, v ?? pend()));
    body = wrap('Dados da empresa', 'Quem opera esta loja virtual.',
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'kv' }, h('tbody', null,
        row('Nome fantasia', s.store), row('Razão social', null), row('CNPJ', null), row('Endereço da loja', s.address), row('Horário de atendimento', s.hours),
        row('WhatsApp', wa), row('Instagram', s.instagram ? h('a', { href: `https://instagram.com/${s.instagram}`, target: '_blank', rel: 'noopener' }, '@' + s.instagram) : null),
        row('E-mail de contato', null), row('Prazo de entrega', null), row('Estabelecimento que opera a loja virtual', null)))),
      p('Itens “em confirmação” só serão publicados depois que o responsável pela loja conferir a razão social, o CNPJ e o estabelecimento (matriz ou filial) corretos. Não exibimos dados que não foram confirmados.'),
      p('Para entrega: o prazo e o valor do frete são combinados no atendimento, conforme a região, e confirmados antes do fechamento do pedido.'));
  } else if (path === '/titular') return titularView({ S, link, home, wa });
  else if (path === '/conformidade') body = checklistView();
  else body = stateBox('notfound', 'Página não encontrada', 'O endereço pode estar errado.', link(home(), { class: 'btn btn-primary' }, 'Voltar ao início'));
  const nav = h('nav', { class: 'legal-nav', 'aria-label': 'Páginas legais' }, ['/privacidade', '/cookies', '/termos', '/trocas-e-devolucoes', '/empresa', '/titular'].map(p => link(p, p === path ? { 'aria-current': 'page' } : null, TITLES[p])));
  return h('div', { class: 'wrap legal-wrap' }, back, nav, body);
}
const p = (...k) => h('p', null, ...k);

function titularView({ S, link, home, wa }) {
  const s = S.settings;
  const sel = h('select', { id: 't-tipo', name: 'tipo', required: true },
    h('option', { value: '' }, 'Escolha…'),
    ...[['acesso', 'Acessar meus dados'], ['correcao', 'Corrigir dados'], ['exclusao', 'Excluir meus dados'], ['revogacao', 'Revogar consentimento / parar ofertas'], ['informacao', 'Saber com quem compartilham meus dados'], ['outro', 'Outro assunto de privacidade']].map(([v, t]) => h('option', { value: v }, t)));
  const nome = h('input', { id: 't-nome', name: 'nome', autocomplete: 'name', required: true, maxlength: 120 }),
    contato = h('input', { id: 't-contato', name: 'contato', autocomplete: 'off', required: true, maxlength: 160, placeholder: 'WhatsApp com DDD ou e-mail' }),
    msg = h('textarea', { id: 't-msg', name: 'mensagem', rows: 5, maxlength: 2000, placeholder: 'Conte o que você precisa. Não envie senhas nem documentos aqui.' }),
    trap = h('input', { name: 'site', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }),
    err = h('p', { class: 'form-err', role: 'alert' }), btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Enviar solicitação'), out = h('div', { class: 'form-ok', role: 'status', hidden: true });
  const f = (id, label, el, req) => h('div', { class: 'field' }, h('label', { for: id }, label, req ? h('i', null, ' *') : null), el);
  const form = h('form', { class: 'titular-form', novalidate: true, onSubmit: async (e) => {
    e.preventDefault(); err.textContent = '';
    if (!sel.value || nome.value.trim().length < 2 || contato.value.trim().length < 5) { err.textContent = 'Preencha o tipo de pedido, seu nome e um contato (WhatsApp ou e-mail).'; return; }
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const r = await fetch('/api/titular', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: sel.value, nome: nome.value, contato: contato.value, mensagem: msg.value, site: trap.value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Não foi possível enviar agora.');
      form.hidden = true; out.hidden = false;
      out.replaceChildren(h('h2', null, 'Solicitação recebida'), h('p', null, d.protocolo ? `Protocolo nº ${d.protocolo}. ` : '', 'Vamos responder pelo contato que você informou, dentro do prazo legal.'),
        h('p', null, 'Quer agilizar? Avise a loja também pelo WhatsApp:'),
        h('a', { class: 'btn btn-primary', href: C.waUrl(s.whatsapp, `Olá! Fiz uma solicitação de privacidade pelo site${d.protocolo ? ` (protocolo ${d.protocolo})` : ''}.`), target: '_blank', rel: 'noopener' }, 'Avisar pelo WhatsApp'));
      out.focus?.();
    } catch (x) { err.textContent = x.message || 'Não foi possível enviar agora.'; btn.disabled = false; btn.textContent = 'Enviar solicitação'; }
  } },
  f('t-tipo', 'O que você precisa', sel, true), f('t-nome', 'Seu nome', nome, true), f('t-contato', 'Contato para resposta', contato, true), f('t-msg', 'Mensagem (opcional)', msg),
  h('div', { class: 'hp', 'aria-hidden': 'true' }, h('label', null, 'Não preencha', trap)), err, btn);
  out.tabIndex = -1;
  const nav = h('nav', { class: 'legal-nav', 'aria-label': 'Páginas legais' }, ['/privacidade', '/cookies', '/termos', '/trocas-e-devolucoes', '/empresa', '/titular'].map(p => link(p, p === '/titular' ? { 'aria-current': 'page' } : null, TITLES[p])));
  return h('div', { class: 'wrap legal-wrap' }, h('p', { class: 'legal-back' }, link(home(), null, '← Voltar à loja')), nav,
    h('article', { class: 'legal-pg' }, h('h1', null, 'Canal do titular de dados'),
      p('Use este formulário para exercer seus direitos previstos na LGPD (art. 18): acesso, correção, exclusão, revogação de consentimento e informações sobre compartilhamento.'),
      p('Também atendemos pelo ', wa, '. E-mail do encarregado (DPO): ', pend(), '.'),
      h('p', { class: 'vig' }, 'Seus dados neste formulário são usados só para atender o pedido e ficam guardados enquanto necessário para comprovar o atendimento.'),
      form, out, h('p', { class: 'disc', role: 'note' }, AVISO)));
}

// checklist de conformidade: status honesto de cada item (também em docs/conformidade.md)
export const ITENS = [
  ['1', 'Política de Privacidade', 'Implementado', '/privacidade, com dados, bases legais, retenção, direitos', 'Revisão jurídica; e-mail do encarregado (DPO)', 'Dono + advogado'],
  ['2', 'Aviso e preferências de cookies', 'Implementado', 'Banner (aceitar/recusar/personalizar), nada pré-marcado, “Preferências de cookies” no rodapé; kk_form_v1 só com aceite', 'Nenhum rastreador existe; se algum for adicionado, ligar ao consentimento', 'Dev'],
  ['3', 'Termos de Uso', 'Implementado', '/termos', 'Foro e revisão jurídica', 'Dono + advogado'],
  ['4', 'LGPD: bases legais e opt-in', 'Parcial', 'Bases legais listadas; sem lista de ofertas hoje; consentimento revogável', 'Se criar lista de ofertas: opt-in separado e botão de descadastro', 'Dono'],
  ['5', 'Canal do titular', 'Implementado', '/titular grava a solicitação (tabela privacy_requests), com anti-robô e limite por IP; aviso opcional por WhatsApp', 'E-mail oficial para receber/avisar; rotina de resposta no prazo', 'Dono'],
  ['6', 'Dados da empresa', 'Pendente de confirmação', '/empresa mostra apenas nome fantasia, endereço, horário, WhatsApp e Instagram (informados pela loja)', 'Razão social, CNPJ, estabelecimento, e-mail e prazo de entrega a confirmar', 'Dono'],
  ['7', 'Troca e devolução (CDC)', 'Parcial', '/trocas-e-devolucoes com arrependimento (art. 49) e vícios (art. 18/26)', 'Política própria (corte sob medida, tintas tingidas) a definir', 'Dono + advogado'],
  ['8', 'SSL/TLS e cabeçalhos', 'Implementado', 'HTTPS na Vercel; HSTS 1 ano; CSP restritiva, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP', 'HSTS preload não ativado (decisão futura)', 'Dev'],
  ['9', 'Imagens e fontes livres', 'Parcial', 'Fonte Montserrat (licença OFL, uso livre); inventário em docs/conformidade.md', 'Comprovar autoria do logo/mascote e a origem das fotos de produtos', 'Dono'],
  ['10', 'Registros de acesso (Marco Civil)', 'Parcial', 'Tabela security_log (login, falhas, solicitações do titular), sem senhas/tokens; retenção de 6 meses; logs de acesso HTTP na Vercel', 'Definir com o advogado se a retenção da hospedagem atende o art. 15', 'Dev + advogado'],
];
function checklistView() {
  const cls = (s) => s.startsWith('Impl') ? 'ok' : s.startsWith('Parc') ? 'mid' : 'no';
  return h('article', { class: 'legal-pg wide' }, h('h1', null, 'Checklist de conformidade'),
    h('p', { class: 'lead' }, 'Status real de cada item: o que está pronto, o que depende do dono ou de um advogado.'),
    h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, ['#', 'Item', 'Status', 'Implementação / evidência', 'Pendência', 'Responsável'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', null, ITENS.map(r => h('tr', null, h('td', null, r[0]), h('th', { scope: 'row' }, r[1]), h('td', null, h('span', { class: 'st ' + cls(r[2]) }, r[2])), h('td', null, r[3]), h('td', null, r[4]), h('td', null, r[5])))))),
    h('p', { class: 'disc', role: 'note' }, AVISO));
}
