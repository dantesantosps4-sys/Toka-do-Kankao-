# motion-studio

Ambiente Remotion para motion design da Toca do Kankão. 18 composições de galeria (1280×720, 30 fps).

```bash
npm install
node scripts/make-audio.mjs && node scripts/beats.mjs   # trilha/SFX sintetizados + detecção de batidas
npm run studio                                           # prévia interativa
node scripts/render-all.mjs [prefixo]                    # renderiza mp4 em out/ e extrai frames para conferir
```

`render-all.mjs` usa o Chromium headless do Playwright (`BROWSER` sobrescreve o caminho). Biblioteca em `src/lib` (tipografia, formas/morph, partículas, parallax, gráficos, diagrama, celular, logo); exemplos em `src/gallery`.
