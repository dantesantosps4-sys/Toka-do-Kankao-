# Toca do Kankão — Loja virtual

Loja virtual completa para a Toca do Kankão (Monsenhor Tabosa – CE): catálogo real, variações inteligentes, carrinho, pedido pelo WhatsApp, **catálogos personalizados por link** e painel do vendedor.

## Como rodar
```bash
npm install
npm run seed -- caminho/planilha.xlsx     # importa o catálogo (ou coloque em data/produtos.xlsx: importa sozinho na 1ª execução)
npm start                                  # http://localhost:3000   |  painel: /admin
npm test                                   # 16 testes automatizados
```
No primeiro start sem `ADMIN_PASSWORD`, o terminal mostra uma senha temporária (a troca é exigida no 1º login). Variáveis: `PORT`, `DATA_DIR` (banco + fotos; use um volume persistente), `ADMIN_USER`, `ADMIN_PASSWORD`, `SITE_URL` (URL pública, para SEO), `NODE_ENV=production` (cookie `Secure` + HSTS). Há `Dockerfile` (monte um volume em `/data`).

> A hospedagem precisa executar Node 22+ (o site antigo era HTML estático). Ex.: Render, Railway, Fly.io, VPS. Não funciona em hospedagem puramente estática, porque o painel, os catálogos por link e a importação precisam de servidor.

## Identidade visual (extraída da logo)
Azul royal `#2D2DFF` (cor principal), vermelho `#C70104` (telhado), amarelo `#FAFA1B` (traço/slogan), branco; fundo azul-noite `#0B0B45`. Tipografia: Montserrat (extra-bold itálico nos títulos, como o logotipo). Elementos gráficos: círculo da logo, telhado e traço amarelo no hero. Fontes e logo são servidos localmente.

## Arquitetura
```
server/index.mjs        Express: API pública, API admin (sessão + CSRF), SEO (meta/JSON-LD/sitemap/robots)
server/lib/db.mjs       SQLite (node:sqlite) — produtos, categorias, catálogos, usuários, sessões
server/lib/importer.mjs Importação XLSX/CSV com validação, simulação e relatório de erros; agrupamento em variações
server/lib/taxonomy.mjs Categorias + regras de classificação (descrição e NCM)
server/lib/attrs.mjs    Extração de atributos (volume, medida, cor, voltagem…) e chave de família
server/lib/store.mjs    Vitrine pública (SÓ produtos ativos) e resolução dos catálogos personalizados
public/                 Front-end sem build: ES modules (app.js, core.mjs, admin.js), CSS, fontes, logo
tests/                  Testes de lógica (carrinho/WhatsApp/busca/variações) e de API (auth, catálogos, import, imagens)
```
Decisão de tecnologia: o repositório era um único `index.html` estático. Mantive front-end em HTML/CSS/JS puro (sem framework nem build) e acrescentei um servidor Node mínimo (necessário para painel seguro, links de catálogo e importação).

## O que existe
- **Loja**: home com hero, categorias visuais, vitrines, busca instantânea (sem acento, por nome/marca/SKU/EAN, sinônimos), categorias/subcategorias, filtros (subcategoria, marca, preço, só com foto) e ordenação, página de produto, skeleton loading, estados vazios/erro, acessibilidade (skip link, foco, ARIA, `prefers-reduced-motion`), SEO (title/description/canonical/Open Graph/JSON-LD Product/sitemap).
- **Variações**: derivadas **somente do que está escrito na descrição** (nada inventado). SKUs com a mesma descrição, mudando só volume/cor/medida/diâmetro/voltagem/amperagem/granulação/peso/acabamento/marca, viram um produto com seletores (amostras de cor para tintas, chips para o resto, opções incompatíveis ficam desabilitadas). Cada variação é um SKU real com preço próprio. Pisos vendidos por m² com “(CX 2,25)” permitem comprar em caixas ou m².
- **Carrinho**: gaveta com imagem, nome, marca, opções, quantidade, preço, subtotal e total; editar opções, remover, limpar, continuar comprando; persiste no aparelho; revalida preços/disponibilidade contra a loja.
- **WhatsApp**: formulário validado (nome, telefone opcional, cidade, entrega/retirada, endereço se entrega, observações), prévia da mensagem, `wa.me` com número configurável no painel. Preço ausente ⇒ “a confirmar pelo vendedor”; total é “parcial” quando falta preço.
- **Catálogos personalizados**: o vendedor escolhe categorias, subcategorias e/ou produtos avulsos, vê a contagem ao vivo, gera `/c/<nome>-<código>` e envia pelo WhatsApp. O cliente navega só naquela seleção, com carrinho e checkout normais, sem conta. A seleção é resolvida **a cada acesso** contra os produtos ativos: desativou, sumiu. Dá para desativar/excluir o link.
- **Painel (`/admin`)**: login com senha forte (scrypt), sessão HttpOnly/SameSite=Strict, CSRF, limite de tentativas; dashboard; produtos (busca, filtros, edição, ativar/desativar em massa, mover categoria); importação XLSX/CSV com simulação e relatório; imagens (upload individual e em lote pelo SKU, otimização para WebP quadrado 900/360 px, lista de pendências em CSV); categorias/subcategorias/marcas; WhatsApp, dados da loja e exibição de preços.

## Publicação (Vercel + Supabase)
- Produção: https://toka-do-kankao.vercel.app (push em `main` publica). Banco: Postgres do Supabase (schema `toca`, papel próprio); local/testes usam PGlite.
- Variáveis (nunca no repositório): `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_USER`. O build roda `npm run build` (esbuild: JS/CSS minificados, com hash e divisão de código em `public/dist`).

## Catálogos personalizados
Cada catálogo é a **própria loja** em `/catalogo/<nome>`, filtrada pela seleção do vendedor (a mesma interface; só muda o escopo `?c=` nas consultas). Seleção explícita produto a produto, publicar/despublicar (rascunho visível só para o vendedor logado), duplicar (cópia independente), copiar link e compartilhar no WhatsApp. Produtos inativos somem na hora (respostas de catálogo nunca vão para cache).

## Biblioteca de mídia
Painel › Mídia: pastas, busca, miniaturas, renomear, mover, copiar endereço, excluir (com confirmação se estiver em uso), filtro "não utilizadas". Mesmo arquivo na mesma pasta é reaproveitado (hash). Não há seletor de arquivos nativo à mostra: o envio usa área própria (arrastar/soltar, colar, teclado) e o seletor em janela. Imagens viram WebP (miniatura 360 px); AVIF não é gerado (custo de CPU em função serverless). `/media/*` tem cache imutável.

## Desempenho
A vitrine não baixa mais o catálogo inteiro: `/api/home`, `/api/lista` (paginada, 24 por página), `/api/produto/:id`, `/api/sugestoes`, `POST /api/carrinho`. Dados públicos: `s-maxage=60` + `stale-while-revalidate`; admin, carrinho e catálogos: `no-store`. O primeiro conteúdo vem embutido no HTML. O carrinho é carregado sob demanda.

## Dados e privacidade
A planilha traz **custo de compra e dados fiscais**; eles são ignorados na importação e nunca são enviados ao navegador (há teste para isso). Não commite a planilha: `data/*.xlsx`, o banco e `data/media` estão no `.gitignore`.
Catálogo importado: 9.364 itens de venda (5.449 ativos / 3.915 inativos). 342 itens “CONSUMO” e 30 “IMOBILIZADO” são ignorados. Os 5.449 ativos formam ~3.500 produtos na vitrine após agrupar variações.

## Pendências / o que ainda precisa ser fornecido
1. **Fotos dos produtos — 0 de 5.449 ativos têm foto.** Não encontrei/associei nenhuma imagem: sem marca/modelo no cadastro e sem garantia de que a foto seja do item exato, não associo fotos “parecidas”. O processo está pronto (painel › Imagens: pendências em CSV, upload por SKU, fonte registrada); falta alguém com acesso aos sites/catálogos dos fabricantes ou as fotos da própria loja. Até lá, o card mostra o ícone da categoria + “Foto em breve”.
2. **Categorias e marcas são inferidas** (a planilha não tem esses campos): categoria/subcategoria por regras sobre a descrição e o NCM (~99% classificados; “Outros” ≈ 1%), marca só quando escrita na descrição (ex.: Cerbras, Mares, Jangada). Revisar no painel; uma coluna “Categoria/Subcategoria/Marca” na planilha prevalece.
3. **Tabela oficial de cores** dos fabricantes (Coral, Suvinil, Fortcolor…): não existe no repositório. As amostras de cor são ilustrativas (aviso na tela). Enviando as tabelas, troco por códigos/nomes oficiais.
4. **Descrições/especificações técnicas**: a planilha não tem; a página mostra só o que consta (medida, volume, EAN, SKU…). O campo “Descrição” pode ser preenchido no painel.
5. **Hospedagem** com Node 22+ e volume persistente, domínio e `SITE_URL`. Banco: SQLite local (simples); se preferir Supabase/Postgres, a camada `db.mjs` é o único ponto a trocar.
6. Ofertas: não há preço promocional nos dados; a seção só aparecerá quando houver “destaque” marcado.
7. CNPJ do rodapé do site antigo era “ilustrativo”; o institucional antigo foi preservado em `legacy-institucional.html`.

## Testes realizados
- `npm test`: 16/16 (carrinho, mensagem do WhatsApp, busca, variações, importação com erros, segredo de custo, só-ativos, CSRF, throttle de login, catálogo some ao desativar produto/link, imagem padronizada e recusada se pequena, associação por SKU, SEO/CSP).
- Navegador (Playwright, Pixel 7 e desktop): home → categoria → busca → produto → variações → carrinho → checkout com validação → abertura do WhatsApp com a mensagem; painel: login, geração de catálogo e abertura do link do cliente; catálogo desativado exibe aviso amigável. Sem erros de console.
- Não testado: envio real no WhatsApp (depende do app), desempenho em produção, hospedagem definitiva.

## Classificação e unidades (revisão de cadastro)

- **Categorias** são inferidas da descrição + NCM (`server/lib/taxonomy.mjs`), com regras por finalidade (ex.: luva de redução = hidráulico; luva de segurança = EPI; abraçadeira = ferragens). Itens sem identificação segura vão para **Revisão pendente** (fora da vitrine, nunca apagados). Ajustes manuais (`cat_manual`) são preservados. No painel: *Auditoria → Classificação por categoria* (reaplicar regras, baixar CSV).
- **Unidade `CX;2,30`** (`parseUnit`): vendido por **caixa**, rendimento de 2,30 m² por caixa; o preço é o da caixa. A unidade original da planilha fica em `unit_src` para conferência. O rendimento também é lido de `(CX 2,30)` na descrição, **somente** em Pisos e Revestimentos. Caixas são sempre inteiras.
- Pisos cadastrados em **M2** com rendimento continuam com o preço oculto até a loja confirmar se o valor é por caixa ou por m² (nada é convertido sem confirmação).
