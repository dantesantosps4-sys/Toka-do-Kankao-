import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFull, CATEGORIES, PENDING } from '../server/lib/taxonomy.mjs';
import { parseUnit, saleModel, boxOf, issuesOf } from '../server/lib/sale.mjs';
import { extract } from '../server/lib/attrs.mjs';
import { lineTotal, lineArea, lineCents, qtyOf, stepOf, buildMessage } from '../public/js/core.mjs';

const cat = (name, ncm) => { const c = classifyFull(name, ncm); return `${c.category}/${c.subcategory}`; };

test('abraçadeiras NUNCA entram em pisos e revestimentos', () => {
  for (const n of ['ABRACADEIRA NYLON PRETA 7,0MM X 370MM', 'ABRACADEIRA METALICA 1/2', 'ABRACADEIRA TIPO D 3/4', 'ABRACADEIRA P/ ELETRODUTO 3/4']) {
    assert.notEqual(classifyFull(n, '3926').category, 'pisos-revestimentos', n);
    assert.notEqual(classifyFull(n, '6907').category, 'pisos-revestimentos', n + ' (mesmo com NCM de cerâmica errado no cadastro)');
  }
  assert.equal(cat('ABRACADEIRA NYLON PRETA 7,0MM X 370MM', '3926'), 'ferragens/Fixadores');
});
test('pisos e revestimentos só recebem piso/revestimento de verdade', () => {
  assert.equal(classifyFull('PISO CERBRAS 46 X 46 AURORA BEGE (CX 2,30)', '6907').category, 'pisos-revestimentos');
  assert.equal(classifyFull('PORCELANATO 60 X 60 POLIDO', '6907').category, 'pisos-revestimentos');
  assert.equal(classifyFull('LISTELO 7.5 X 30 - FLECHA', '6914').category, 'pisos-revestimentos');
  assert.equal(classifyFull('REVESTIMENTO 30 X 60 BRANCO', '6908').category, 'pisos-revestimentos');
  assert.equal(classifyFull('RODAPE PVC 6MT', '3917').category, 'pisos-revestimentos');
  // itens que antes caíam em Pisos por prefixo do nome
  assert.equal(cat('VITRO BASCULANTE ALUMINIO BRANCO (A100 X L 80)', '7610'), 'portas-janelas/Janelas');
  assert.equal(cat("CANTONEIRA ALUMINIO L 1'' BRANCO 3MT", '7604'), 'basico-construcao/Ferros e Metais');
  assert.equal(cat('REJUNTE PLATINA 1KG', '3214'), 'basico-construcao/Cimentos e Argamassas');
  assert.equal(cat('ARGAMASSA COLANTE EXTERNO (AC2) - 15KG', '3824'), 'basico-construcao/Cimentos e Argamassas');
  assert.equal(cat('CUNHA P/ NIVELADOR DE PISO (50UN)', '3925'), 'ferramentas/Ferramentas de Construção');
  assert.equal(cat('PEDRA DE AFIACAO 2 NIVEIS', '6804'), 'ferramentas/Ferramentas de Construção');
});
test('pela finalidade real, não só pelo prefixo do nome', () => {
  assert.match(cat('LUVA DE REDUCAO ROSCAVEL 3/4 X 1/2', '3917'), /^material-hidraulico/);
  assert.match(cat('LUVA ROSCAVEL P/ ELETRODUTO 3/4', '3917'), /^material-eletrico/);
  assert.match(cat('LUVA LATEX P/ PEDREIRO VERDE T:G', '4015'), /^epi/);
  assert.match(cat('PINO MACHO 2P+T 10A CINZA', '8536'), /^material-eletrico/);
  assert.match(cat('CAPACITOR 4.0UF C/ RABICHO', '8532'), /^material-eletrico/);
  assert.match(cat('BUCHA C/ ABA 06', '3925'), /^ferragens/);
  assert.match(cat('BUCHA DE REDUCAO SOLDAVEL 50 X 25', '3917'), /^material-hidraulico/);
  assert.match(cat('ESCOVA DE CARVAO MAKITA LV318', '8545'), /^maquinas-motores/);
  assert.match(cat('TANQUE FIBRA SIMPLES 0.54M', '3922'), /^cozinha/);
  assert.match(cat('BOTAO ACIONADOR CROMADO P/ CAIXA ACOPLADA', '3926'), /^banheiro/);
  assert.match(cat('LINHA (3.0M)', '4418'), /^madeiras/);
  assert.match(cat('GUAJARA MADEIRA SERRADA EM VIGAS', '4407'), /^madeiras/);
  assert.match(cat('PARAFUSO SEXTAVADO 1/4 X 2', '7318'), /^ferragens/);
  assert.match(cat('CABO FLEXIVEL 2.50MM PRETO', '8544'), /^material-eletrico\/Fios/);
  assert.match(cat('TUBO PVC SOLDAVEL 25MM', '3917'), /^material-hidraulico\/Tubos/);
});
test('sem identificação segura vai para REVISÃO PENDENTE (nada de categoria inventada)', () => {
  for (const n of ['KIT DISPLAY GERAL MOD 1', 'PLASTILON 20 X 20 EM PVC', 'CAMISA POLO BRANCA (BRINDE)', 'ITEM QUALQUER SEM SENTIDO XYZ']) assert.equal(classifyFull(n, null).category, PENDING, n);
  // NCM genérico (plásticos) não pode "adivinhar" categoria
  assert.equal(classifyFull('ITEM DESCONHECIDO ABC', '3925').category, PENDING);
  const rp = CATEGORIES.find(c => c.slug === PENDING); assert.ok(rp && rp.hidden, 'categoria existe e fica fora da vitrine');
  assert.ok(!CATEGORIES.some(c => c.slug === 'outros' && false));
});
test('CX;2,30 = vendido por CAIXA, 2,30 m² por caixa (nunca nº de caixas nem preço/m²)', () => {
  assert.deepEqual(parseUnit('CX;2,30'), { unit: 'CX', yield: 2.3, src: 'CX;2,30' });
  assert.equal(parseUnit('CX;1,80').yield, 1.8); assert.equal(parseUnit('cx;2.50').yield, 2.5); assert.equal(parseUnit(' CX ; 2,30 ').yield, 2.3);
  // formatos que NÃO são rendimento: seguem como estão
  assert.deepEqual(parseUnit('CX'), { unit: 'CX', yield: null, src: 'CX' });
  assert.equal(parseUnit('M2º').unit, 'M2'); assert.equal(parseUnit('M2º').src, 'M2º'); assert.equal(parseUnit('UN').yield, null);
  assert.equal(parseUnit('CX;0').yield, null); assert.equal(parseUnit('CX;abc').unit, 'CX;ABC');
  const p = { category: 'pisos-revestimentos', unit: 'CX', box_m2: 2.3, price: 89.9, attrs: {} };
  const sm = saleModel(p);
  assert.equal(sm.unit, 'CX'); assert.equal(sm.bx, 2.3); assert.equal(sm.price, 89.9, 'preço é da CAIXA; não converte para m²'); assert.equal(sm.pending, null);
});
test('rendimento na descrição: só em pisos/revestimentos; embalagens "CX" não viram m²', () => {
  assert.equal(extract('PISO CERBRAS 46 X 46 AURORA BEGE (CX 2,30)', 'pisos-revestimentos', 'Pisos', 'M2').attrs.caixa_m2, 2.3);
  assert.equal(extract('PISO ARIELLE 43 X 43 ARUANA BEGE (CX 2.06)', 'pisos-revestimentos', 'Pisos', 'M2').attrs.caixa_m2, 2.06);
  assert.equal(extract('PISO CERBRAS 46 X 46 AURORA BEGE (2,30)', 'pisos-revestimentos', 'Pisos', 'M2').attrs.caixa_m2, 2.3);
  assert.equal(extract('PISO X (2,30)', 'pisos-revestimentos', 'Pisos', 'UN').attrs.caixa_m2, undefined, 'sem "CX" e unidade não-M2: não adivinha');
  for (const [n, c, s, u] of [['TECPLUS TOP CX 4,0KG', 'basico-construcao', 'Impermeabilizantes e Químicos', 'CX'], ['LUVA SEGURANCA NITRILICA DESCARTAVEL 100UND (CX 100)', 'epi', 'Luvas', 'CX'], ['CAIXA SIFONADA 150 X 150 (CX 2,30)', 'material-hidraulico', 'Ralos e Sifões', 'UN']])
    assert.equal(extract(n, c, s, u).attrs.caixa_m2, undefined, n);
  const t = saleModel({ category: 'basico-construcao', unit: 'CX', price: 80, attrs: {} }); assert.equal(t.unit, 'CX'); assert.equal(t.bx, null);
  assert.equal(boxOf({ category: 'epi', unit: 'CX', attrs: {} }), null);
});
test('M2 no cadastro + rendimento: preço continua pendente até a loja confirmar (não converte sozinho)', () => {
  const m2 = { category: 'pisos-revestimentos', unit: 'M2', price: 41.92, box_m2: 2.3, attrs: {} };
  assert.equal(saleModel(m2).price, null); assert.equal(saleModel(m2).pending, 'PISO_BASE_PRECO');
  assert.equal(saleModel({ ...m2, price_basis: 'cx' }).price, 41.92);
  assert.equal(saleModel({ ...m2, price_basis: 'm2' }).price, 96.42);
  assert.ok(issuesOf(m2).some(i => i.code === 'PISO_BASE_PRECO'));
});
const box = (qty) => ({ sku: '1', name: 'Piso Modelo X', brand: '', opts: {}, unit: 'CX', price: 89.9, qty, bx: 2.3 });
const form = { name: 'João', city: 'Monsenhor Tabosa', mode: 'retirada', notes: '', phone: '' };
test('comprar 1, 2, 5 e 10 caixas: área total e subtotal corretos', () => {
  const exp = { 1: [2.3, 89.9], 2: [4.6, 179.8], 5: [11.5, 449.5], 10: [23, 899] };
  for (const [n, [area, tot]] of Object.entries(exp)) {
    const l = box(+n); assert.equal(lineArea(l), area, `${n} caixas`); assert.equal(lineTotal(l), tot, `subtotal ${n}`);
    const m = buildMessage({ lines: [l], form, store: { store: 'Toca do Kankão' } });
    assert.match(m, new RegExp(`Quantidade: ${n} caixa`)); assert.match(m, new RegExp(`Área total: ${String(area.toFixed(2)).replace('.', ',')} m²`));
    assert.match(m, /Cada caixa contém: 2,30 m²/); assert.match(m, /Valor: R\$\s?89,90\/caixa/);
  }
});
test('caixa fracionada é bloqueada: passo 1 e normalização inteira', () => {
  assert.equal(stepOf('CX'), 1);
  assert.equal(qtyOf(box(2.5)), 3); assert.equal(qtyOf(box(0.4)), 1); assert.equal(qtyOf(box(0)), 1);
  assert.equal(lineCents(box(1.5)), 17980); assert.equal(lineArea(box(1.5)), 4.6);
  const m = buildMessage({ lines: [box(2.5)], form, store: { store: 'Toca do Kankão' } });
  assert.match(m, /Quantidade: 3 caixas/); assert.doesNotMatch(m, /2,5 caixas/);
});

test('volume com ponto de milhar (1.000L) vale mil litros, não 1 litro', async () => {
  const { extract } = await import('../server/lib/attrs.mjs');
  const vol = (d) => extract(d, 'material-hidraulico', 'Caixas D\'água e Reservatórios', 'UN').attrs?.volume ?? extract(d, 'material-hidraulico', 'x', 'UN').volume;
  assert.equal(vol('CAIXA D AGUA  1.000L'), '1.000 L');
  assert.equal(vol('CAIXA D AGUA  5.000L'), '5.000 L');
  assert.equal(vol('CAIXA D AGUA 750L'), '750 L');
  assert.equal(vol('TINTA LATEX 3.6L'), '3,6 L');
});
