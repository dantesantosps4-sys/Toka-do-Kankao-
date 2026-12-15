# Mascote v2 (Tripo) — rig e animações

Pipeline (Blender via `bpy` do venv de `tools/3d/setup.sh`; rodar dentro da pasta com o GLB de entrada `novo.glb`, que NÃO está no repositório: 65 MB, 1 M vértices, sem rig):

1. `dec.py` — decima 1,94 M → ~126 mil triângulos (UVs preservadas) e salva `dec.blend`.
2. `rig.py` — remove o disco de chão, cria 22 ossos de ave (root, hips, spine, chest, neck, head, asas com ombro/cotovelo/pulso, pernas com coxa/pé/dedos, cauda 2 ossos) e pesos por distância (componentes pequenos rígidos) → `rigged.blend`.
3. `anim.py preview PASTA [clipes]` / `anim.py export SAIDA.glb` — 11 clipes (idle, wave, flap, nodYes, shakeNo, lookAround, hop, walk, think, celebrate, bow), 30 fps. `fk.py` é a cinemática (eixos do armature, rotação em torno da cabeça do osso).
4. `gltf-transform optimize SAIDA.glb FINAL.glb --compress meshopt --texture-compress webp --texture-size 1024`.

Resultado: `export/mascote-v2-anim.glb` (1,4 MB, 11 animações). Testado no three.js (Chromium headless, SwiftShader): carrega sem erro e toca os 11 clipes (`export/browser*.jpg`).

Limitações conhecidas: pequenas fendas na camiseta perto do ombro quando a asa abaixa (malha original com peças soltas); pesos automáticos por distância, não pintados à mão; FPS em celular não medido; o site continua sem 3D.

## Correção estrutural das asas (rig3)

- Causa: cada pena é um componente separado da malha e os pesos eram rígidos por componente; penas coladas seguiam ossos diferentes e se descolavam.
- Correção (`rig3/rig3.py`): campo de pesos contínuo ao longo da asa (peito → ombro → cotovelo → secundárias → punho → grupos de primárias), osso `sec{L,R}` novo e suavização de pesos entre peças vizinhas na região do ombro. Geometria, UVs e texturas não foram alteradas.
- Auditoria (`rig3/wingaudit.py`, cm, pares de penas encostadas): asa livre, máximo 10,0 → 2,2; base/ombro, máximo 9,6 → 3,5 (28 pares acima de 3 cm na pose extrema "batida_alta"). Valores em `export/auditoria-asas-*.json`; imagens em `export/comparacao-asas-antes-depois.jpg`.
- Limitação: não há pálpebras nem olhos separados na malha; piscar/mexer os olhos não é possível sem alterar a geometria.

## Pose de descanso oficial + cabeça (rig4 / anim3)

- Nova pose padrão (`anim3.py`, `NL,NY,NE,NW=-72,14,18,-14`): asas recolhidas junto ao tronco, cotovelo flexionado e pontas para baixo, com volume entre as penas. Todo clipe parte dela (`base()`) e volta a ela; há um clipe `rest` (pose estática) usado como referência nos testes.
- Idle novo: respiração, microgestos de cabeça, cauda e peso do corpo; asas variam no máximo ~2°.
- Cabeça (`rig4.py`): o capacete rachava e o pescoço se fragmentava ao girar a cabeça (pesos difusos entre chest/neck/head por componente). Agora o campo é contínuo em z (peito → pescoço → cabeça) e a cabeça/capacete ficam rígidos no osso `head`. Teste de rotação em `export/cabeca-teste-rotacao.jpg`.
- Retorno ao repouso: `export/retorno-ao-repouso.json` (Blender) e teste no navegador (desvio de 0,6–0,7 cm após cada clipe; só a ação `idle` ativa ao final).
- Não implementado: piscar. A malha não tem pálpebras nem olhos separados; simular com escala de peças da cabeça deformaria o rosto.

## Integração cabeça–corpo e camada de qualidade (rig5 / anim4)

- Nuca: a malha original tem um buraco na nuca/gola traseira (a gola é feita de folhas soltas) que mostrava o interior preto. `rig5.py` fecha o buraco com uma luva elíptica cuja textura é amostrada da própria atlas (azul da camisa; pelo branco do pescoço via mapeamento planar). Comparação em `export/nuca-corrigida.jpg`. Não altera rosto, capacete, uniforme nem acessórios.
- Capacete: os componentes amarelos (detectados pela textura) ficam 100 % no osso `head`, o que eliminou as trincas visíveis ao girar a cabeça.
- Pescoço: campo de pesos contínuo peito → pescoço → cabeça (`rig4`/`rig5`).
- `anim4.py` envolve cada clipe com uma camada de qualidade: (1) 22 % da rotação da cabeça passa ao pescoço e 8 % ao peito (a cabeça deixa de "flutuar"); (2) overlap/follow-through: cauda, topete, leques, cotovelos e punhos seguem o corpo com atraso e a influência some no fim para fechar na pose de descanso.
- Auditorias: `neckaudit.py` (pares de peças vizinhas no pescoço/cabeça) e o modo `mesh` de `anim4.py` (por clipe, 16 quadros): penas da asa ≤ 2,9 cm e pescoço/cabeça ≤ 7,3 cm no pior quadro (wave/hop/celebrate), ver `export/auditoria-malha-por-clipe.json`.

## Diagnóstico e correção do bico/cabeça (rig6 / anim5)

Diagnóstico (renders em `export/diagnostico-*.jpg`, números abaixo):
- **Não havia osso de bico/mandíbula.** A boca aberta é geometria fixa do modelo; ela nunca fechava nem abria de forma articulada.
- **Componentes da região (ids da malha, `prof2.py`)**: bico superior = 153/175/177/178/179 (+ 129/180/192/196, peças do palato/lábio superior); mandíbula inferior = 154 e 181; língua + fundo da garganta = 78. Os olhos não são componentes separados.
- **Pesos**: a faixa do queixo/mandíbula (z 0,60–0,66) tinha peso de cabeça de só 0,10–0,63 (o resto ia para o pescoço) e ~600 vértices da testa/capacete recebiam 30–45 % de `crestA/crestB`. Com a crista girada 25–40° o capacete rasgava (`export/cristas-antes-depois.jpg`). Não consegui reproduzir deslocamento lateral do bico nas minhas renders (cabeça girada ±35°, inclinada, abaixada), então não afirmo que ele tenha sido corrigido; o que foi medido e corrigido está acima.

Correção (`rig6.py`, parte de `rigged5.blend`, gera `rigged6.blend`):
- Novo osso `beakLow` (filho de `head`, pivô na dobradiça (0, −0,105, 0,672), ponta (0, −0,20, 0,652)); pesos rígidos nas peças 154/181/78 com transição suave na dobradiça (peças do bico superior ficam 100 % na cabeça).
- Rosto rígido na cabeça (y < −0,085 e z > 0,575 → peso de cabeça 1, com transição no queixo); o vazamento das cristas fora das penas do topete foi removido (1132 vértices).
- Eixo: rotação em X da mandíbula; 0° = boca como modelada (sorriso aberto, identidade preservada), −45° fecha (testado no Blender e no three.js: `export/mandibula-blender.jpg`, `export/mandibula-threejs.jpg`), +20° abre mais. Os clipes usam −40° a +12°.
- `anim5.py` = `anim4.py` + camada `jaw()` por clipe (idle −4…−6,5°, think −34°, bow −24°, celebrate até +12° etc.), zero no início/fim dos clipes que não são em loop.
- Limitações: sem shape keys (Beak_Open/Smile/Blink/Squint não foram criados: a malha não tem pálpebras e a boca é uma cavidade modelada); com a mandíbula muito aberta (+20°) aparece um vão escuro natural atrás dela na garganta, por isso o limite de abertura nos clipes é +12°. A auditoria de malha (`auditoria-malha-por-clipe-v6.json`) conta a mandíbula articulando como "separação" (think 2,9→3,9 cm, lookAround 3,3→4,2 cm; hop 670→845 pares); demais clipes iguais ao anterior.
- Retorno ao repouso (`retorno-ao-repouso-v6.json`): idêntico ao anterior (idle/walk/think ficam em ciclo/pose mantida por desenho).

## Olhos, pálpebras e expressões (rig7/rig8, anim6, engine.js)

- A malha original não tinha pálpebras nem olhos separados. `rig7.py` cria: (1) ossos `eyeL/eyeR` (pivô no centro do globo; os vértices do domo frontal ficam ponderados nele, com queda suave até a borda: o olhar desloca íris/pupila de verdade); (2) calotas esféricas de pálpebra (raio 4,5 cm, textura amostrada da pele escura ao redor) nos ossos `lidL/lidR`, modeladas já na pose aberta (escondidas sob a sobrancelha). Fechar = girar a calota para baixo (até 112°; 55 % ≈ meia pálpebra).
- Centros dos olhos medidos na textura/malha: (±0,057, −0,118, 0,731). Testes: `export/olhos-palpebras-blender.jpg`.
- `crestfix.py` (rig8): o topete passa a ter campo de pesos contínuo ao longo do eixo (antes por componente), o que eliminou as frestas pretas entre penas no Idle (`export/topete-sem-rachaduras.jpg`). Resta uma linha fina na borda do capacete com o topete em ângulos exagerados.
- `engine.js` → classe `Face` (independente dos clipes; só escreve em eyeL/R e lidL/R, então não há conflito com o corpo): piscadas aleatórias (intervalos ~1,8–7 s, 18 % duplas, 20 % rápidas; também após grandes mudanças do olhar), sacadas de olhar (±9° horizontal, −5…+3° vertical, 30 % voltam ao centro), olhos que antecipam o giro da cabeça (velocidade angular medida pela linha entre os olhos), humor por clipe (pálpebra base: celebrate 0,30; think 0,22 + olhar para cima; shakeNo 0,24; reverência fecha os olhos na pausa), pálpebra desce ao olhar para baixo. Em `prefers-reduced-motion` o olhar para de se mover sozinho.
- Verificação numérica (`blinks.cjs` no escratchpad): 23 piscadas em 60 s, intervalos de 0,2 a 5,6 s. Visual: `export/piscada-sequencia-threejs.jpg`.
- Apresentação: luz de estúdio (ambiente RoomEnvironment suave + principal quente + preenchimento + recorte), sombra de contato barata (sem shadow map), materiais com rugosidade mínima 0,55 e metal ≤ 0,12, vistas de câmera fixas (Corpo, 3/4, Perfil, Rosto, Rosto 3/4) na página `/mascote-lab`; limite de 30 FPS em aparelhos com ≤ 4 núcleos; a página pausa ao ficar oculta; um único modelo/canvas.
- Idle ganhou microajuste de pés (equilíbrio). Não foram refeitas do zero as demais coreografias nesta rodada.
- Limitações: pálpebra é uma calota lisa (sem cílios nem textura de pele própria); sobrancelhas fazem parte da textura (sem articulação); sem shape keys; o canal da mandíbula continua nos clipes (anim5) e não é mexido pelo `Face`.

## Marcha profissional, locomoção e novos clipes (anim7.py)

- `rig3/anim7.py` (lê `rigged8.blend`): perna resolvida por **IK de 2 ossos** (coxa/canela/dedo) com o pé de apoio plantado no chão e recuando à velocidade do chão; fases Contato, Queda, Passagem e Impulso (bob vertical, balanço lateral, inclinação do tronco, contra-giro da cabeça, asas/cauda compensando). Marchas: `walkSlow`, `walk`, `walkHappy`, `walkFast`, `run`; mais `walkStart` e `walkStop`. Salto, comemorar, reverência e bater asas também usam IK (pés plantados). Novos: `welcome`, `goodbye`.
- Modos: `export`, `feet` (erro do IK), `kcaudit` (auditor do keyframe-coach), `ret`, `audit`.
- Medido: erro do IK ≤ 0,2 cm; no navegador o pé de apoio desliza ≤ 0,4 cm; `keyframe-coach/audit.py` sem alertas de laço ou pé no chão nas marchas (partida/parada têm "deslize irregular" por desenho, pois a velocidade do chão muda).
- Motor (`engine.js`): `walkTo(marcha)`, `halt()` (para no próximo apoio), troca de marcha com mesma fase, expressões (`expression()`), olhos que seguem o ponteiro, chão de listras (`showGround`). Corrigido um quadro de pose errada quando um clipe terminava e o próximo começava dentro do update do mixer (troca agora é adiada).
- Limites: reimportação no Blender feita no GLB sem compressão (o `bpy` não decodifica meshopt); não testado em celular físico nem GPU real.

## Pernas: auditoria de rig e pesos (legfix.py, rigged9.blend)

- **Achado:** hierarquia e pivôs das pernas estavam certos (`root > hips > thigh > foot > toe`, eixo X local = X do armature, escala 1, sem constraints). O defeito era de **skin weights**: ~15 mil vértices do quadril/coxas/pernas tinham pesos misturados *por pedaço* (cada tufo de pena com sua própria mistura, vazamento da coxa direita para o lado esquerdo). Quando a coxa girava, tufos vizinhos se separavam e apareciam **rachaduras pretas nas coxas brancas** e garras que pareciam desencaixadas.
- **Correção (`rig3/legfix.py`):** pesos recalculados **por posição** ao longo da cadeia da perna (quadril, joelho, tornozelo, dedos), simétricos por lado, centro da barriga no quadril; só entram a pelagem branca e a perna (cinto e ferramentas ficam 100% no quadril, detectados pela cor da textura). `rigged8.blend` original mantido (`rigged8-backup-pernas.blend`).
- **Não resolvido:** pequenas rachaduras em pelos finos na camada de penas escuras atrás das pernas (cobertura da cauda) em alguns quadros; e a métrica de estiramento (`anim7.py -- stretch`) mostra mais arestas esticadas que antes, porque cada tufo agora se deforma de forma contínua em vez de rígido (visualmente sem rachaduras).

## Penas escuras atrás das pernas e mudança de direção

- `tailfix.py` (pesos contínuos por posição para tail1/tail2/tfL/tfR, 6.886 vértices) gerou `rigged10.blend` → `mascote.glb` (opt14). Verificação visual em close (frente e 3/4): camada escura atrás das pernas sem rachaduras evidentes; pequenos pontos residuais de textura permanecem. Não foi testado em celular/GPU real.
- `Mascot.turn(graus)` (engine.js): giro suave (máx. 2,2 rad/s), inclinação lateral ≤ 8° e cabeça/pescoço antecipando o giro; funciona parado ou andando. Teste no navegador: +90, −180, +180, −90 acumulam corretamente (0° ao final), passo máximo 4,2°/quadro, sem erros no console.
