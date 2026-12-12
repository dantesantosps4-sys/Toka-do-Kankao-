// Extração conservadora de atributos a partir da descrição dos produtos.
// Nada é inventado: só são reconhecidos padrões que já estão escritos na descrição
// (volume, medida, voltagem, cor, marca...). A "chave de família" substitui cada atributo
// reconhecido por um marcador; produtos com a mesma chave viram variações de um único produto.
import { normalize } from './taxonomy.mjs';

// Marcas reconhecidas SOMENTE quando aparecem escritas na descrição do produto.
export const BRANDS = ['CERBRAS','TECNOGRES','MARES','JANGADA','MAKITA','BOSCH','TIGRE','AMANCO','VONDER','TRAMONTINA','IRWIN','STARRETT','ELGIN','SIKA','QUARTZOLIT','FORTLEV','STANLEY','TEKBOND','DUREPOXI','LORENZETTI','DECA','DOCOL','BRASILIT','EUCATEX','PHILIPS LED','OSRAM','AVANT','FOXLUX','TASCHIBRA','BLUMENAU','KRONA','DEXTER','SOPRANO','SILVER','BLACK+DECKER','DEWALT','NOVE54','EBERLE','SCHNEIDER','ILUMI','PIALUX','PIAL','LUMIPLAST','WEG','MULTILIT','SANTA LUZIA','PERTECH','ALBA','GRANDEZA','TELCABOS','CORFIO','SIL','SOPLAST','ASTRA','MONTANA','SAVEIRO','KAMINO','ROCHA','VEDAFIX','VEDACIT','CASEX','VIAPOL','WURTH','CHIARATTO','ATLAS','TRAMONTINA','SERPA','PAPAIZ','STAM','LUPA','CORTAG','MERCOSUL'];
// Remove marcas ambíguas que viram nomes de produto/linha nesta loja
const BRAND_SET = new Set(['CERBRAS','TECNOGRES','MARES','JANGADA','MAKITA','BOSCH','TIGRE','AMANCO','VONDER','TRAMONTINA','IRWIN','STARRETT','ELGIN','SIKA','QUARTZOLIT','FORTLEV','STANLEY','TEKBOND','DUREPOXI','LORENZETTI','DECA','DOCOL','BRASILIT','EUCATEX','OSRAM','FOXLUX','TASCHIBRA','KRONA','DEXTER','DEWALT','ASTRA','VIAPOL','VEDACIT','WURTH','PAPAIZ','STAM','WEG','CORFIO','PIALUX','LUMIPLAST','ROCHA']);

const COLOR_WORDS = new Set('BRANCO BRANCA PRETO PRETA CINZA AZUL VERDE AMARELO AMARELA VERMELHO VERMELHA LARANJA ROSA MARROM BEGE CREME MARFIM AREIA PALHA PEROLA PESSEGO LILAS VIOLETA ROXO ROXA OCRE TERRACOTA TELHA CHOCOLATE PRATA DOURADO DOURADA GRAFITE MOGNO IMBUIA CANELA CAMURCA CONCRETO FERRUGEM ABOBORA CEREJA VINHO GRENA TABACO CARAMELO'.split(' '));
const COLOR_MODS = new Set('CLARO ESCURO GELO NEVE CANARIO LIMAO CELESTE ROYAL MEDIO PROFUNDO PINK SUAVE ACAI METALICO FOSCO CARDEAL FOLHA PRIMAVERA CARIBE COLONIAL MARAJO FRANCA DEL REY BANDEIRA SOL OURO FLUOR TRANSPARENTE'.split(' '));
export const FINISH_RE = /\b(FOSCO|BRILHANTE|ACETINADO|SEMI ?BRILHO|POLIDO|CROMADO|CROMADA|NIQUELADO|OXIDADO|ESCOVADO|ENCERADO|GALVANIZADO|GALVANIZADA|ZINCADO|ZINCADA|ANODIZADO)\b/;

const NUM = '\\d+(?:[.,]\\d+)?';
const mk = (slot) => `§${slot}§`;

// "1.000" / "5.000" (ponto de milhar, padrão BR) = mil; "3.6" / "0.9" continuam decimais
const thousands = (s) => (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
const fmtQty = (s) => { const t = fmtNum(thousands(s)); return /^\d{4,}$/.test(t) ? t.replace(/\B(?=(\d{3})+$)/g, '.') : t; };
function fmtNum(s) { return s.replace('.', ',').replace(/,0+$/, '').replace(/(,\d*?)0+$/, '$1'); }

export function extract(descRaw, category, sub, unit) {
  let d = ' ' + normalize(descRaw).replace(/\s+/g, ' ') + ' ';
  const a = {};
  const take = (slot, re, fmt) => {
    d = d.replace(re, (...m) => { if (a[slot] != null) return m[0]; a[slot] = fmt(m); return ` ${mk(slot)} `; });
  };
  // caixa de piso (não é eixo de variação, só informação de venda)
  // Rendimento por caixa escrito na descrição: "(CX 2,30)". Só vale para PISOS/REVESTIMENTOS (nunca para embalagens
  // como "TECPLUS CX 4,0KG" ou "CAIXA SIFONADA"). Sem "CX", só aceita "(2,30)" quando a unidade cadastrada é M2.
  if (category === 'pisos-revestimentos') {
    d = d.replace(/\(\s*(CX\.?\s*)?(\d+(?:[.,]\d+)?)\s*\)/, (m, cx, n) => {
      const v = parseFloat(n.replace(',', '.'));
      if ((!cx && unit !== 'M2') || !(v >= 0.1 && v <= 30)) return m;
      a.caixa_m2 = v; return ' ';
    });
  }
  // marca (somente se escrita)
  const bre = new RegExp(`(^|[\\s(\\-])(${[...BRAND_SET].join('|')})(?=$|[\\s)\\-])`);
  d = d.replace(bre, (m, pre, b) => { a.marca = b; return `${pre} ${mk('marca')} `; });
  // tintas: TIPO VOLUME [LINHA] COR...
  if (category === 'tintas' && sub !== 'Rolos, Pincéis e Acessórios') {
    const m = d.match(new RegExp(`^(.*?)\\s(${NUM})\\s*(L|LT|LTS|ML)\\b\\s*(.*)$`));
    if (m && !/§/.test(m[1])) {
      const [, pre, n, u, rest] = m;
      a.volume = u === 'ML' ? `${fmtQty(n)} ml` : `${fmtQty(n)} L`;
      const toks = rest.trim().split(' ').filter(Boolean);
      let i = 0; const linha = [];
      while (i < toks.length && !COLOR_WORDS.has(toks[i]) && !FINISH_RE.test(toks[i])) { linha.push(toks[i]); i++; if (linha.length >= 2) break; }
      // se o primeiro token já é uma cor, não há linha
      let cor = toks.slice(i).join(' ');
      if (i === 0 || !cor) { /* sem linha identificável */ }
      if (linha.length && !cor) { // só linha, sem cor (ex.: "FORTMAX")
        a.linha = linha.join(' ');
      } else {
        if (linha.length) a.linha = linha.join(' ');
        if (cor) a.cor = cor;
      }
      d = ` ${pre.trim()} ${a.linha || ''} ${mk('volume')} ${a.cor ? mk('cor') : ''} `;
      return finish(d, a);
    }
  }
  take('gramatura', new RegExp(`\\bGR\\.?\\s*(\\d{2,4})\\b`), m => m[1]);
  take('volume', new RegExp(`(?<![\\d.,])(${NUM})\\s*(L|LT|LTS|LITROS?|ML)\\b\\.?`), m => /^M/.test(m[2]) ? `${fmtQty(m[1])} ml` : `${fmtQty(m[1])} L`);
  take('peso', new RegExp(`(?<![\\d.,])(${NUM})\\s*(KG|G)\\b\\.?`), m => `${fmtQty(m[1])} ${m[2].toLowerCase()}`);
  take('voltagem', /\b(110|127|220|380)\s*V\b|\bBIVOLT\b/, m => m[1] ? `${m[1]} V` : 'Bivolt');
  take('corrente', new RegExp(`(?<![\\d.,/-])(${NUM})\\s*A\\b`), m => `${fmtNum(m[1])} A`);
  take('dimensao', new RegExp(`(?<![\\d.,])(${NUM}(?:\\s*X\\s*${NUM}){1,2})\\s*(MM|CM|MTS?|M)?(?![A-Z0-9])`), m => `${m[1].replace(/\s*X\s*/g, ' x ').replace(/\./g, ',')}${m[2] ? ' ' + (m[2].startsWith('M') && m[2] !== 'MM' && m[2] !== 'CM' ? 'm' : m[2].toLowerCase()) : ''}`);
  take('medida', new RegExp(`(?<![\\d.,/-])(${NUM})\\s*(MM|CM|MTS?|M)\\b\\.?`), m => `${fmtNum(m[1])} ${m[2] === 'MM' ? 'mm' : m[2] === 'CM' ? 'cm' : 'm'}`);
  take('medida', /\bDN\s?(\d+)\b/, m => `DN${m[1]}`);
  take('polegada', /(?<![\d.,])(\d+(?:-\d+\/\d+|\/\d+)?)\s*(?:''|"|”)|(?<![\d.,])(\d+-\d+\/\d+|\d+\/\d+)(?![\d/])/, m => `${m[1] || m[2]}"`);
  // acabamento
  d = d.replace(FINISH_RE, (m) => { if (a.acabamento) return m; a.acabamento = m.replace(/SEMI ?BRILHO/, 'Semibrilho'); return ` ${mk('acabamento')} `; });
  // cor: palavra de cor + modificadores subsequentes
  d = d.replace(/(?:\s)((?:[A-Z]+\s)*)/g, (m) => m); // no-op (mantém espaçamento)
  const toks = d.trim().split(' ');
  const out = []; let i = 0;
  while (i < toks.length) {
    if (!a.cor && COLOR_WORDS.has(toks[i])) {
      let j = i + 1; const parts = [toks[i]];
      while (j < toks.length && COLOR_MODS.has(toks[j])) { parts.push(toks[j]); j++; }
      a.cor = parts.join(' '); out.push(mk('cor')); i = j; continue;
    }
    out.push(toks[i]); i++;
  }
  d = ' ' + out.join(' ') + ' ';
  return finish(d, a);
}

function finish(d, a) {
  d = d.replace(/\s+/g, ' ').replace(/\(\s*\)/g, '').replace(/\s*[-–]\s*(?=§|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const slots = [...new Set([...d.matchAll(/§(\w+)§/g)].map(m => m[1]))];
  return { attrs: a, key: d, slots };
}

export const AXIS_LABEL = { marca: 'Marca', linha: 'Linha', volume: 'Volume da embalagem', cor: 'Cor', dimensao: 'Dimensões', medida: 'Medida', polegada: 'Diâmetro (pol.)', voltagem: 'Voltagem', corrente: 'Amperagem', gramatura: 'Granulação', peso: 'Peso', acabamento: 'Acabamento' };
export function axisLabel(slot, category, sub) {
  if (slot === 'medida') { if (/Fios e Cabos/.test(sub)) return 'Bitola'; if (category === 'material-hidraulico') return 'Diâmetro'; }
  return AXIS_LABEL[slot] || slot;
}

const SMALL = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'com', 'sem', 'para', 'a', 'o', 'ou', 'no', 'na']);
export function pretty(s) {
  let t = ' ' + normalize(s) + ' ';
  t = t.replace(/\bP\/\s*/g, 'para ').replace(/\bC\/\s*/g, 'com ').replace(/\bS\/\s*/g, 'sem ').replace(/''/g, '"').replace(/\bMM(?=[ )]|$)/g, 'mm')
       .replace(/\bPVC\b/g, 'PVC').replace(/\bLED\b/g, 'LED').replace(/\(CX(\.?)\s/g, '(CX ').replace(/\s+/g, ' ').trim();
  return t.split(' ').map((w, i) => {
    const l = w.toLowerCase();
    if (w === '(CX') return w;
    if (/^(PVC|LED|ABS|EPI|DN\d+|[A-Z]{2,4}-?\d+|\d.*|[A-Z]\d+)$/i.test(w) && /[0-9]|^(PVC|LED|ABS|EPI)$/i.test(w) && !/^\d+[a-z]?$/i.test(w)) return /^(PVC|LED|ABS|EPI)$/i.test(w) ? w.toUpperCase() : w;
    if (i > 0 && SMALL.has(l)) return l;
    return l.charAt(0).toUpperCase() + l.slice(1);
  }).join(' ').replace(/ mm\b/g, ' mm');
}

export function renderKey(key) { // chave -> nome de família legível
  return accent(pretty(key.replace(/§\w+§/g, ' ').replace(/\s+/g, ' ').replace(/\s[-+]\s*$/, ''))).trim();
}

// Restaura acentos nas palavras mais comuns (a planilha da loja vem sem acentos).
const ACC = { AGUA:'Água', ALUMINIO:'Alumínio', VALVULA:'Válvula', DOBRADICA:'Dobradiça', LAMPADA:'Lâmpada', UNIAO:'União', REDUCAO:'Redução', ABRACADEIRA:'Abraçadeira', ELETRICO:'Elétrico', ELETRICA:'Elétrica', ELETRODUTO:'Eletroduto', HIGIENICA:'Higiênica', SANITARIO:'Sanitário', SANITARIA:'Sanitária', PLASTICO:'Plástico', PLASTICA:'Plástica', METALICO:'Metálico', MAQUINA:'Máquina', SEGURANCA:'Segurança', OLEO:'Óleo', ESPATULA:'Espátula', PROTECAO:'Proteção', PRESSAO:'Pressão', FLEXIVEL:'Flexível', SOLDAVEL:'Soldável', ROSCAVEL:'Roscável', INSTALACAO:'Instalação', LATAO:'Latão', AÇO:'Aço', ACO:'Aço', PEROLA:'Pérola', CAFE:'Café', LILAS:'Lilás', PESSEGO:'Pêssego', ACAI:'Açaí', TERRACOTA:'Terracota', CANARIO:'Canário', LIMAO:'Limão', MARAJO:'Marajó', SINTETICA:'Sintética', SINTETICO:'Sintético', ACRILICA:'Acrílica', ACRILICO:'Acrílico', LATEX:'Látex', VERNIZ:'Verniz', EXTERNA:'Externa', EXTERNO:'Externo', INOXIDAVEL:'Inoxidável', DIAMANTADO:'Diamantado', DIAMANTADA:'Diamantada', MULTIUSO:'Multiuso', MADEIRA:'Madeira', PREGO:'Prego', CORRENTE:'Corrente', BASCULANTE:'Basculante', GRAFITE:'Grafite', CERAMICA:'Cerâmica', PORCELANATO:'Porcelanato', ESMALTE:'Esmalte', LOUCA:'Louça', LOUCAS:'Louças', FECHADURA:'Fechadura', TORNEIRA:'Torneira', ENGATE:'Engate', IRRIGACAO:'Irrigação', SUCCAO:'Sucção', RETENCAO:'Retenção', DERIVACAO:'Derivação', DISTRIBUICAO:'Distribuição', PASSAGEM:'Passagem', CONSTRUCAO:'Construção', FIXACAO:'Fixação', VEDACAO:'Vedação', DESCARGA:'Descarga', ESPAGUETE:'Espaguete', BOIA:'Bóia', FERRAMENTA:'Ferramenta', MARMORE:'Mármore', PEDRA:'Pedra', CARVAO:'Carvão', AUTOMATICO:'Automático', AUTOMOTIVA:'Automotiva', MAGNETICO:'Magnético', TRIFASICO:'Trifásico', MONOFASICO:'Monofásico', BIFASICO:'Bifásico', TELESCOPICA:'Telescópica', HIDRAULICO:'Hidráulico', HIDRAULICA:'Hidráulica', PNEUMATICA:'Pneumática', PNEU:'Pneu', PORTATIL:'Portátil', DECORATIVA:'Decorativa', ARTICULADA:'Articulada', GIRATORIO:'Giratório', RETANGULAR:'Retangular', CROMADO:'Cromado', CROMADA:'Cromada', NUMERICO:'Numérico', ALGARISMO:'Algarismo', LUMINARIA:'Luminária', SERRALHEIRO:'Serralheiro', PEQUENA:'Pequena', MEDIO:'Médio', MEDIA:'Média', DUPLICACAO:'Duplicação', IMPERMEABILIZANTE:'Impermeabilizante', PRECISAO:'Precisão', ESFERICO:'Esférico', ESFERA:'Esfera', SIMPLES:'Simples', CAMARA:'Câmara', BORRACHA:'Borracha', VIDRO:'Vidro', ARMARIO:'Armário', TUBO:'Tubo', ULTRA:'Ultra', BANHEIRO:'Banheiro', COTOVELO:'Cotovelo', BUCHA:'Bucha', TÉ:'Tê', TEE:'Tê', NIPEL:'Nípel', JUNCAO:'Junção', LAVATORIO:'Lavatório', ESGOTO:'Esgoto', PLUVIAL:'Pluvial', MOVEL:'Móvel', FIXO:'Fixo', FILTRO:'Filtro', LIQUIDO:'Líquido', PO:'Pó', MASSA:'Massa', GAS:'Gás', CORRIDA:'Corrida', ACABAMENTO:'Acabamento', CINZA:'Cinza', PRETO:'Preto', BRANCO:'Branco', BRANCA:'Branca', DUPLO:'Duplo', ESCOVA:'Escova', CABECOTE:'Cabeçote', REVESTIMENTO:'Revestimento', PREMIUM:'Premium', LAMINA:'Lâmina', MICRAS:'Mícras', CONEXAO:'Conexão', CONEXOES:'Conexões', PINTURA:'Pintura', TECNICA:'Técnica', ESTRUTURAL:'Estrutural', ECONOMICO:'Econômico', TELA:'Tela', GRADE:'Grade', SIFAO:'Sifão', ARANDELA:'Arandela', ASSENTO:'Assento', VASO:'Vaso', CHAVE:'Chave', ESPELHO:'Espelho', MECANISMO:'Mecanismo', UNIVERSAL:'Universal', COLONIAL:'Colonial', MOGNO:'Mogno', ESTUFA:'Estufa', IMBUIA:'Imbuía', CANELA:'Canela', ABOBORA:'Abóbora', FERRUGEM:'Ferrugem', GALVANIZADO:'Galvanizado', GALVANIZADA:'Galvanizada', ZINCADO:'Zincado', ZINCADA:'Zincada', LISO:'Liso', LISA:'Lisa', COBRE:'Cobre', NATURAL:'Natural', TRANSPARENTE:'Transparente', INCOLOR:'Incolor', FOSCO:'Fosco', BRILHANTE:'Brilhante', ACETINADO:'Acetinado', POLIDO:'Polido', MARFIM:'Marfim', BEGE:'Bege', AREIA:'Areia', PALHA:'Palha' };
export function accent(text) {
  return text.split(' ').map(w => { const k = w.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); const hit = ACC[k]; return hit && w.toLowerCase() === k.toLowerCase() ? hit : w; }).join(' ');
}
export function isCleanFamilyName(name) {
  return !/(^|\s)X(\s|$)/i.test(name) && !/\(\s*\)/.test(name) && !/\d-\d?\/\s*$|\d-\d?\/(\s|$)/.test(name) && !/\s[-+(]\s*$/.test(name) && name.length >= 3;
}
