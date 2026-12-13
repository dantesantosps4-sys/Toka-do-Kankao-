# Design system e sistema de interação — Toca do Kankão

Fonte única dos tokens: bloco `:root` “REBRANDING” no fim de `public/css/app.css` (cores extraídas por amostragem da logo oficial).

## Tokens
| Grupo | Tokens |
|---|---|
| Marca | `--brand-primary #1818B4`, `-dark #0F0F86`, `-light #3A4CE0`, `--brand-navy #0B0B48`, `--brand-accent #FFE30F` (+`-dark`), `--brand-secondary #C8101A` |
| Superfície/texto | `--surface`, `--surface-alt`, `--text`, `--text-muted`, `--border`, `--on-accent` |
| Estado | `--success`, `--warning`, `--danger`, `--focus` |
| Escala antiga | `--blue*`, `--yellow*`, `--red`, `--ink*` apontam para os tokens acima |
| Espaço/raio/sombra | `--s1…s8`, `--r-xs…lg`, `--sh-1/2` |

Regras: botão principal = amarelo + texto escuro; secundário = azul (contorno); verde só para WhatsApp e confirmações; contraste AA conferido por cálculo nos pares principais.

## Movimento (padrões)
- Duração: toque 120–180 ms · seleção 300–420 ms · painéis 250–300 ms · Splash ≈ 600 ms.
- Easing: `cubic-bezier(.22,1,.36,1)` (saída suave); mola `cubic-bezier(.34,1.56,.64,1)` só em seleção/check.
- Só `transform`/`opacity` (exceto realces curtos de fundo em preço). `prefers-reduced-motion` desliga Splash, rolagem animada, shake e realces; a ação continua funcionando.
- Código: `public/js/motion.js` (`splash`, `cartPulse`, `countTo`, `fly`, `wob`, revelação por scroll), `public/js/ui.js` (`optionPicker`, `qtyControl`, `ripple`).

## Matriz de estados dos elementos clicáveis
| Elemento | Pressionado | Selecionado | Desabilitado | Carregando | Sucesso | Erro |
|---|---|---|---|---|---|---|
| Botão principal/secundário | escala .97 | — | opacidade + sem sombra | `busy` (spinner no envio) | verde total + check | toast/campo |
| Adicionar ao pedido | compressão + Splash | — | — | — | verde, “Adicionado”, painel, contador, pulso | — |
| Opção (marca/diâmetro/cor) | escala .94 + onda | preenchimento azul + anel amarelo + check | hachurado/riscado, explica ao tocar | — | — | shake + aviso com ajuste |
| Quantidade ± | escala + onda | — | − no mínimo (opaco, “empurra”) | — | número rola | — |
| Filtros | — | etiqueta removível + selo | — | lista com opacidade | — | estado vazio |
| Carrinho: remover | — | — | — | saída animada | “Desfazer” 5 s | — |
| Cookies/Titular | escala | alternador com anel | — | “Enviando…” | protocolo | mensagem de erro |

## Auditoria (achados e correções desta rodada)
- Seleção de opções reconstruía o DOM a cada clique (sem animação) → seletor persistente com transições.
- Opção indisponível era `disabled` (sem explicação) → agora explica e oferece o ajuste; nunca seleciona combinação inválida.
- Preço/subtotal trocavam sem aviso → contagem animada + realce; total fixo sincronizado.
- Remoção no carrinho era definitiva → desfazer.
- Filtros ativos invisíveis → etiquetas + selo.
- Confirmação de adição empilhava → painel único atualizado no lugar; sai ao rolar.

## Não feito / pendente (honesto)
- Pesquisa de referências externas (Awwwards etc.) não foi executada nesta sessão; as decisões seguem princípios gerais (movimento com propósito, foto protagonista).
- Reescrita completa da landing e do painel administrativo: não refeitos; só receberam os tokens.
- Sem teste em aparelho Android real; testes foram em Chromium emulando celular, tablet e desktop.
