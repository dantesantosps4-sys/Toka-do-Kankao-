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
