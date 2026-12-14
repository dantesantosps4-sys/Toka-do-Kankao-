# App instalável (PWA) e PWABuilder

O site já é um PWA instalável. O que está pronto:

| Item | Onde |
| --- | --- |
| Manifesto (nome, cores, ícones, atalhos, capturas de tela) | `public/manifest.webmanifest` |
| Ícones 192/512 (qualquer) e 192/512 (maskable), ícone iOS 180 | `public/img/pwa/` — gerados por `node scripts/pwa-icons.mjs` a partir de `public/img/logo.png` |
| Service worker (cache de apoio + página offline) | `public/sw.js`, `public/offline.html` |
| Registro do SW e botão "Instalar o app" (rodapé) | `public/js/app.js` |
| Cabeçalhos do SW/manifesto na Vercel | `vercel.json` |
| Capturas de tela do manifesto | `public/img/pwa/ss-*.jpg` |

## Como o cache funciona
- `/dist/*` e `/fonts/*`: cache primeiro (arquivos com hash no nome).
- `/img/*` e `/media/*`: devolve o cache e atualiza em segundo plano.
- Páginas e `/api/(home|lista|produto|sugestoes|carrinho)`: rede primeiro (5 s / 4 s), cache como reserva.
- Sem rede e sem cache: abre `offline.html`.
- Nunca passa pelo SW: `/admin`, `/api/admin`, pré-visualização de catálogo e qualquer requisição que não seja GET.
- Para forçar a troca de cache em uma versão futura, aumente `V` em `public/sw.js` (ex.: `kk-v2`).

## Gerar o app no PWABuilder (https://www.pwabuilder.com)
1. Informe `https://toka-do-kankao.vercel.app` (ou o domínio definitivo). O relatório deve mostrar manifesto, service worker e ícones válidos.
2. **Android (pacote para a Play Store):** escolha "Android" → "Generate". Use um *package ID* seu (ex.: `br.com.tocadokankao.loja`). O PWABuilder gera a chave de assinatura e mostra o **SHA-256 fingerprint**.
3. Crie o arquivo `public/.well-known/assetlinks.json` com o conteúdo que o PWABuilder fornecer (package ID + fingerprint). Sem ele o app Android abre com a barra do navegador. O arquivo só pode ser criado depois da etapa 2: não há fingerprint real no repositório.
4. **Windows / iOS:** o PWABuilder também gera esses pacotes; no iOS é preciso conta Apple Developer e Xcode.
5. Guarde a chave de assinatura (`.keystore`) fora do repositório: sem ela não dá para atualizar o app na loja.

## Verificação local
`npm test` valida manifesto, ícones, capturas, cabeçalhos do SW e a página offline. O comportamento do SW (registro, cache e página offline sem rede) foi testado em Chromium com Playwright.
