# Dicionário popular de pesquisa

Arquivo: `public/js/sinonimos.mjs` (usado pelo servidor e pelo navegador via `search()` em `core.mjs`).

**Regra de ouro:** sinônimo só *encontra* produto existente. Não cria produto, categoria, nome, preço nem unidade.
O cliente sempre vê o nome oficial; uma legenda discreta ("Mostrando abraçadeira de nylon para “enforca gato”") aparece como ajuda.

## Como adicionar um termo
Acrescente um objeto em `SINONIMOS`:

| campo | significado |
|---|---|
| `t` | termos populares (acento/hífen/maiúscula/plural são tratados pela busca) |
| `tec` | nome técnico (só para a legenda) |
| `req` | alternativas; cada uma é uma lista de palavras que o **nome** do produto deve conter |
| `not` | palavras que desqualificam (evita misturar categorias) |
| `cats` | categorias inteiras que casam (ex.: cerâmica → pisos-revestimentos) |
| `amb` + `options` | termo ambíguo: mostra o que existe e oferece refinamentos |
| `only` | esconde acertos soltos quando o sinônimo achou algo (ex.: "ferro 3/8") |
| `marca` | nome de marca: resultados da marca vêm primeiro |
| `reg` | `BR` (uso nacional comprovado) ou `a-validar`; futuro: `CE`, `Monsenhor Tabosa`, `Crateús`, `Sobral`, `Fortaleza` |
| `conf` | `alta` / `media` / `hipotese` |
| `status` | `confirmado-varejo`, `equivalencia-tecnica` ou `lista-do-dono` (falta validar no balcão) |
| `fonte` | justificativa / origem |

Não marque um termo como típico do Nordeste/Ceará sem evidência: use `reg: 'a-validar'` até confirmar com a equipe do balcão.

## Ordem de relevância
nome oficial (10+) > código/marca > sinônimo popular (9) > descrição (4) > aproximado/plural (3–7). Marcas (ex.: Makita) vêm antes do sinônimo (3).
Produtos inativos nunca entram (a vitrine só carrega produtos ativos).

## Evidências pesquisadas (jul/2026)
- "enforca gato" = abraçadeira de nylon / cinta plástica: varejo online lista o apelido na própria descrição (casasbahia.com.br, mercadolivre.com.br).
- Bitolas: ferro 3/8" = 10 mm, 5/16" = 8 mm, 1/4" = 6,3 mm (tabelas de bitola de vergalhão).
- "Teflon" junto de "veda rosca" em anúncios de fita de vedação.
- Demais termos vieram da lista do dono da loja e estão como `a-validar`. Não foi encontrada fonte sobre regionalismos específicos do Nordeste.
