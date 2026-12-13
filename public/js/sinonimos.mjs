// Dicionário popular de pesquisa da Toca do Kankão.
// REGRA: sinônimos só ajudam a ENCONTRAR produtos que já existem. Nunca criam produto, categoria,
// nome, preço ou unidade. O catálogo continua mostrando sempre o nome oficial cadastrado.
//
// Campos de cada entrada:
//   t       termos populares (com ou sem acento/hífen; plural é tratado pela busca)
//   tec     nome técnico, usado só na legenda discreta de ajuda ("mostrando … para …")
//   req     alternativas de correspondência: cada alternativa é uma lista de palavras que o NOME do
//           produto precisa conter (todas). Basta uma alternativa bater.
//   not     palavras que desqualificam o produto (evita misturar categorias)
//   amb     true = termo ambíguo: mostra o que existe + sugestões de refinamento (options), sem escolher por conta própria
//   options sugestões de pesquisa mais específicas para termos ambíguos
//   marca   true = é nome de marca; a busca por marca vem primeiro e o sinônimo só complementa
//   reg     abrangência conhecida: 'BR' (uso nacional em varejo) | 'a-validar' (precisa de confirmação no balcão)
//           Futuro: 'CE', 'Monsenhor Tabosa', 'Crateús', 'Sobral', 'Fortaleza'… (nunca afirmar "Nordeste" sem evidência)
//   conf    confiança: 'alta' | 'media' | 'hipotese'
//   fonte   justificativa / origem
//   status  'confirmado-varejo' (visto em anúncios/lojas) | 'equivalencia-tecnica' | 'lista-do-dono' (veio da loja, falta validar no balcão)
//   cat     categoria do catálogo onde faz mais sentido (informativo; ajuda a desempatar contexto)

const L = 'lista inicial informada pelo dono da loja (validar no balcão)';
const V = 'anúncios de varejo online listam o apelido como sinônimo do produto';
const T = 'equivalência técnica comum entre nome popular e nome comercial';

export const SINONIMOS = [
  // ---- elétrica
  { t: ['enforca gato', 'enforca-gato', 'enforcagato'], tec: 'abraçadeira de nylon', req: [['abracadeira', 'nylon']], reg: 'BR', conf: 'alta', status: 'confirmado-varejo', fonte: V + ' (ex.: casasbahia.com.br, “Também conhecida no mercado como: enforca gato”)', cat: 'material-eletrico' },
  { t: ['cinta plastica', 'abracadeira plastica', 'fita de nylon'], tec: 'abraçadeira de nylon', req: [['abracadeira', 'nylon']], reg: 'BR', conf: 'alta', status: 'confirmado-varejo', fonte: V, cat: 'material-eletrico' },
  { t: ['lacre de nylon'], tec: 'abraçadeira de nylon', req: [['abracadeira', 'nylon']], reg: 'a-validar', conf: 'hipotese', status: 'lista-do-dono', fonte: L },
  { t: ['mangueira corrugada', 'conduite corrugado'], tec: 'eletroduto corrugado', req: [['eletroduto', 'corrugado'], ['mangueira', 'corrugada']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-eletrico' },
  { t: ['conduite', 'conduíte'], tec: 'eletroduto', req: [['eletroduto']], not: ['condulete'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-eletrico' },
  { t: ['caixinha de luz', 'caixa de luz', 'caixinha eletrica'], tec: 'caixa elétrica (4x2 / embutir)', req: [['caixa', 'versatil'], ['caixa', 'embutir'], ['caixa', 'octogonal'], ['caixa', 'luz']], not: ['medidor'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-eletrico' },
  { t: ['chave de luz', 'chave de luz'], tec: 'interruptor', req: [['interruptor']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-eletrico' },
  { t: ['soquete de lampada', 'bocal de lampada', 'soquete de luz'], tec: 'porta-lâmpada', req: [['porta', 'lampada'], ['soquete', 'lampada'], ['bocal', 'lampada'], ['receptaculo']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-eletrico' },
  { t: ['tomada de tres pinos', 'tomada 3 pinos'], tec: 'tomada 2P+T', req: [['tomada', '2p'], ['tomada', '10a'], ['tomada', '20a']], reg: 'BR', conf: 'media', status: 'equivalencia-tecnica', fonte: T, cat: 'material-eletrico' },

  { t: ['soquete'], tec: 'porta-lâmpada ou soquete de ferramenta', req: [['soquete', 'pino'], ['soquete', 'rabicho'], ['soquete', 'louca'], ['soquete', 'lampada']], amb: true, options: ['soquete de lampada', 'jogo de soquetes'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo: lâmpada x ferramenta' },
  { t: ['bocal'], tec: 'porta-lâmpada ou bocal de calha', req: [['bocal']], amb: true, options: ['bocal de lampada', 'bocal calha'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo' },

  // ---- hidráulica
  { t: ['teflon', 'fita de cano', 'fita teflon'], tec: 'fita veda-rosca', req: [['veda', 'rosca']], reg: 'BR', conf: 'alta', status: 'confirmado-varejo', fonte: 'anúncios usam “Teflon” junto de “Veda Rosca” (ex.: Tigre Teflon veda rosca)', cat: 'material-hidraulico' },
  { t: ['cano marrom'], tec: 'tubo soldável PVC', req: [['cano', 'soldavel'], ['tubo', 'soldavel'], ['joelho', 'soldavel'], ['luva', 'soldavel']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; marrom é a cor comercial do PVC soldável', cat: 'material-hidraulico' },
  { t: ['cano branco', 'cano de esgoto', 'tubo de esgoto'], tec: 'tubo PVC para esgoto', req: [['cano', 'esgoto'], ['tubo', 'esgoto']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },
  { t: ['cola de cano', 'cola pvc', 'cola para cano'], tec: 'adesivo para PVC', req: [['cola', 'cano'], ['adesivo', 'pvc'], ['cola', 'pvc']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },
  { t: ['vaso', 'vaso sanitario', 'privada', 'patente'], tec: 'bacia sanitária', req: [['bacia', 'sanitaria']], not: ['anel', 'parafuso', 'espude', 'bolsa'], reg: 'a-validar', conf: 'alta', status: 'lista-do-dono', fonte: L, cat: 'banheiro' },
  { t: ['tampa do vaso', 'tampa de vaso', 'tampa da privada'], tec: 'assento sanitário', req: [['assento', 'sanitario']], reg: 'a-validar', conf: 'alta', status: 'lista-do-dono', fonte: L, cat: 'banheiro' },
  { t: ['caixa dagua', "caixa d'agua", 'caixa d agua'], tec: 'reservatório de água', req: [['reservatorio'], ['caixa', 'agua']], not: ['bolsa', 'boia'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },
  { t: ['boia'], tec: 'torneira de boia', req: [['boia', 'caixa'], ['boia']], amb: true, options: ['boia para caixa dagua', 'boia eletrica'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo: existe também boia elétrica', cat: 'material-hidraulico' },
  { t: ['registro do chuveiro', 'registro de chuveiro'], tec: 'registro de pressão', req: [['registro', 'pressao']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },
  { t: ['registro geral'], tec: 'registro de gaveta', req: [['registro', 'gaveta']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },
  { t: ['ralo de banheiro'], tec: 'ralo / caixa sifonada', req: [['ralo'], ['caixa', 'sifonada']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'banheiro' },
  { t: ['curva de cano', 'curva'], tec: 'conexão curva', req: [['curva']], amb: true, options: ['curva soldavel', 'curva esgoto', 'curva eletroduto'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo: hidráulica, esgoto e elétrica' },
  { t: ['t de cano', 'te de cano'], tec: 'conexão Tê', req: [['te', 'soldavel'], ['te', 'esgoto']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'material-hidraulico' },

  // ---- pisos e revestimentos
  { t: ['ceramica', 'piso ceramico', 'ceramica de piso'], tec: 'piso cerâmico', req: [['ceramica']], cats: ['pisos-revestimentos'], not: ['kit', 'telha'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; só itens da categoria Pisos e Revestimentos', cat: 'pisos-revestimentos' },
  { t: ['massa de assentar piso', 'massa de assentar', 'cimento cola'], tec: 'argamassa colante', req: [['argamassa']], not: ['aditivo'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'pisos-revestimentos' },
  { t: ['cruzeta', 'cruzetas'], tec: 'espaçador para piso', req: [['espacador']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'pisos-revestimentos' },
  { t: ['piso de parede'], tec: 'revestimento cerâmico', req: [['revestimento']], reg: 'a-validar', conf: 'hipotese', status: 'lista-do-dono', fonte: L, cat: 'pisos-revestimentos' },

  // ---- ferragens e fixação
  { t: ['buchinha', 'buchinhas'], tec: 'bucha de fixação', req: [['bucha']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L },
  { t: ['arame de amarrar'], tec: 'arame recozido', req: [['arame', 'recozido']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L },
  { t: ['ferro de construcao'], tec: 'vergalhão', req: [['ferro', 'construcao'], ['vergalhao']], not: ['corta', 'espeto'], only: true, reg: 'BR', conf: 'alta', status: 'equivalencia-tecnica', fonte: T },
  { t: ['ferro 3/8', 'ferro 38', 'ferro de 3/8'], tec: 'vergalhão de 10 mm', req: [['ferro', 'construcao', '10.00mm'], ['vergalhao', '10']], only: true, reg: 'BR', conf: 'alta', status: 'equivalencia-tecnica', fonte: 'tabela de bitolas: 3/8" ≈ 10 mm (vocepergunta.com e fornecedores)' },
  { t: ['ferro 5/16', 'ferro de 5/16'], tec: 'vergalhão de 8 mm', req: [['ferro', 'construcao', '8.00mm'], ['vergalhao', '8']], only: true, reg: 'BR', conf: 'alta', status: 'equivalencia-tecnica', fonte: 'tabela de bitolas: 5/16" ≈ 8 mm' },
  { t: ['ferro 1/4', 'ferro de 1/4'], tec: 'vergalhão de 6,3 mm', req: [['ferro', 'construcao', '6.30mm'], ['vergalhao', '6']], only: true, reg: 'BR', conf: 'alta', status: 'equivalencia-tecnica', fonte: 'tabela de bitolas: 1/4" ≈ 6,3 mm' },
  { t: ['ferro'], tec: 'vergalhão, ferramenta ou outro item', req: [['ferro', 'construcao'], ['vergalhao']], amb: true, options: ['vergalhao', 'ferro de solda', 'ferro de passar'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo' },

  // ---- pintura
  { t: ['massa corrida'], tec: 'massa corrida PVA', req: [['massa', 'corrida']], reg: 'BR', conf: 'alta', status: 'equivalencia-tecnica', fonte: T, cat: 'tintas' },
  { t: ['rolo de pintar', 'rolo de pintura'], tec: 'rolo para pintura', req: [['rolo', 'pintura'], ['rolo', 'la'], ['rolo', 'espuma'], ['rolo', 'textura']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'tintas' },
  { t: ['trincha', 'pincel'], tec: 'pincel / trincha para pintura', req: [['trincha'], ['pincel']], not: ['cola'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'tintas' },
  { t: ['lixa de parede'], tec: 'lixa para massa ou parede', req: [['lixa', 'massa'], ['lixa', 'parede']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'tintas' },
  { t: ['tinta de parede', 'tinta para parede'], tec: 'tinta para parede', req: [['tinta', 'parede'], ['tinta', 'latex'], ['tinta', 'acrilica']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'tintas' },

  // ---- telhado e construção
  { t: ['brasilit', 'eternit'], tec: 'telha de fibrocimento', req: [['telha', 'fibrocimento']], marca: true, reg: 'a-validar', conf: 'hipotese', status: 'lista-do-dono', fonte: L + '; marca usada como nome genérico — resultados por marca vêm primeiro', cat: 'construcao' },
  { t: ['bloco de cimento'], tec: 'bloco de concreto', req: [['bloco', 'concreto']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L },
  { t: ['tijolo baiano', 'tijolo furado'], tec: 'bloco cerâmico de vedação', req: [['bloco', 'ceramico'], ['tijolo', 'ceramico'], ['tijolo', 'furado']], not: ['bucha'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L },
  { t: ['caibro'], tec: 'madeira para estrutura do telhado', req: [['caibro']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L },
  { t: ['pedra'], tec: 'pedra ou brita', req: [['brita'], ['pedra']], amb: true, options: ['brita', 'pedra'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L + '; ambíguo' },

  // ---- ferramentas
  { t: ['makita'], tec: 'marca Makita (no balcão costuma indicar serra mármore)', req: [['serra', 'marmore']], marca: true, amb: true, options: ['serra marmore', 'furadeira', 'parafusadeira'], reg: 'a-validar', conf: 'hipotese', status: 'lista-do-dono', fonte: L + '; marca ≠ produto: resultados da marca primeiro' , cat: 'ferramentas' },
  { t: ['chave de boca'], tec: 'chave fixa, combinada ou estrela', req: [['chave', 'fixa'], ['chave', 'boca'], ['chave', 'combinada'], ['chave', 'estrela']], amb: true, options: ['chave combinada', 'chave estrela', 'chave ajustavel'], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'ferramentas' },
  { t: ['pe de cabra'], tec: 'alavanca tipo pé de cabra', req: [['pe', 'cabra'], ['alavanca']], reg: 'a-validar', conf: 'media', status: 'lista-do-dono', fonte: L, cat: 'ferramentas' },
];
