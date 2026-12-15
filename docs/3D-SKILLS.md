# Ambiente 3D de desenvolvimento (skills + Blender + glTF)

Tudo isto é **ferramenta de desenvolvimento**: fica fora do site (o site em produção continua sem 3D). Nada dos repositórios de terceiros foi copiado para este repositório; `bash tools/3d/setup.sh` reproduz a instalação (idempotente, não sobrescreve skills existentes).

## Os cinco repositórios

| # | Repositório | Commit baixado | Licença | Uso comercial |
|---|---|---|---|---|
| 1 | czlonkowski/blender-web-3d-skill | 858762f (2026-09-23) | MIT | Permitido |
| 2 | RobLe3/cc-blender-skill | a2634b5 (2026-10-12) | MIT | Permitido |
| 3 | fletcherholt/3dmodel-skill | 857c241 (2026-06-16) | **Nenhuma (sem arquivo LICENSE)** | Não declarado: só uso local; não redistribuir nem copiar para o repositório |
| 4 | nirholas/three-ws-3d-skills | fec2ed4 (2026-12-10) | Apache-2.0 | Permitido (a skill depende do serviço hospedado three.ws, com termos próprios) |
| 5 | majidmanzarpour/blender-game-skills | f5a1a73 (2026-12-03) | MIT | Permitido |

Clones rasos (`--depth 1`) em `~/3d-skills/<repo>` (fora do projeto). Skills instaladas em `~/.claude/skills/` (escopo do usuário).

## Estado de cada etapa

| Item | Download | Instalação | Configuração | Teste funcional |
|---|---|---|---|---|
| 1 blender-web-3d | feito | feita (`cp -r`, como no README) | — | skill reconhecida pelo Claude; **template do viewer (Vite) não executado** |
| 2 cc-blender-skill (30 skills) | feito | feita (30 pastas, `cp -r`) | — | skills reconhecidas pelo Claude; **fluxos via Blender MCP não testados** (sem Blender com interface) |
| 3 3dmodel | feito | feita | — | skill reconhecida; fluxos Fusion 360/AI-gen não testados (exigem Fusion/contas) |
| 4 three-ws-3d-skills (6) | feito | feita (`npx skills add`, comando oficial) | — | `rig-a-model` carregada pelo Claude; **serviço three.ws não chamado** (exige conta/chave) |
| 5 blender-game-skills | feito | feita (`npx skills add --skill blender-image-to-3d`) | — | skill reconhecida; fluxo completo não executado |

Dependências (fora do projeto): 

| Ferramenta | Versão | Onde | Teste funcional |
|---|---|---|---|
| Blender como módulo Python (`bpy`) | 5.3.1 | `~/3d-skills/.venv` (Python 3.13) | **OK**: importa GLB, edita pose, renderiza (Cycles CPU), exporta GLB com animação |
| opencv-python-headless, numpy, scipy, Pillow, trimesh, pygltflib | 5.1.0 / 2.5.5 / 1.18.1 / 13.0.0 / 5.2.5 / 1.16.5 | mesmo venv | importam sem erro |
| @gltf-transform/cli, core, extensions, functions | 4.5.1 | `~/3d-skills/3d-tools` (`tools/3d/package.json`) | **OK**: `inspect` e `optimize` (meshopt + webp) |
| three | 0.186.1 (uma só cópia, `overrides`) | idem | importa |
| @react-three/fiber / drei, react | 9.8.2 / 10.7.9 / 19.3.1 | idem | **importam; nenhuma cena R3F foi renderizada** |
| vite, meshoptimizer | 8.4.3 / 1.3.0 | idem | instalados, não executados |

O site da loja **não** depende de nenhuma delas (a dependência `three` foi removida do projeto).

## Ajustes e limitações encontrados

- **Cycles funciona; EEVEE/Workbench não** neste container (falta `libEGL`/GPU). Prévias usam Cycles CPU.
- **Blender MCP (oficial ou ahujasid) não está ativo**: exige o aplicativo Blender com o add-on e um processo MCP; só o `bpy` headless foi configurado. As skills `text-to-blender`/`cc-blender-skill` falam com Blender por MCP, então só funcionam depois dessa etapa manual; o modo headless da skill `blender-web-3d` e os scripts em `tools/3d/` funcionam já.
- `drei` puxava uma segunda cópia de `three` (0.170); resolvido com `overrides` para uma só (0.186.1).
- **`rig-a-model`/`create-3d-avatar` (three.ws) montam esqueleto humanoide e enviam o modelo a um serviço externo. Não servem para o cancão** (pássaro) e não devem ser usados com o GLB do mascote.
- `3dmodel-skill` não tem licença: mantenha só instalada localmente.

## Mascote (GLB antigo, recuperado do histórico do git)

Inspeção com `bpy` + `gltf-transform` (arquivo `public/models/mascote.glb` do commit 7b005d1, já removido do site):

- 1 armature `MascoteRig` com **16 ossos**, sem ações: `root > hips > spine > chest > (neck > head) | shoulderL > elbowL | shoulderR > elbowR`; `hips > thighL > footL`, `thighR > footR`, `tail1 > tail2`. É um rig de ave (asas = ombro/cotovelo; cauda em 2 ossos), não humanoide.
- 1 malha de 29.822 vértices com 16 grupos de vértices, 1 material PBR (cor, normal, metal/rugosidade), 900 KB de GPU; gerado por gltfpack (KHR_mesh_quantization).
- **Prévia renderizada** (frente/lado/costas) e um **clipe de teste "flap" exportado** (`tools/3d/mascot_preview.py`): o pipeline importar → posar → renderizar → exportar GLB com animação → otimizar (2,17 MB → 517 KB) funciona. O clipe é só uma **prova do pipeline**, não uma animação final: o eixo das asas não foi refinado.

Uso: `~/3d-skills/.venv/bin/python tools/3d/mascot_preview.py entrada.glb saida [flap|headturn]`.

## Como acionar cada skill

Por linguagem natural (as skills são acionadas pelo pedido) ou pelo nome: `/blender-web-3d`, `/3dmodel`, `/text-to-blender` (orquestra as outras 29 do cc-blender-skill, entre elas `blender-animation`, `blender-export`, `blender-materials`, `blender-rendering`, `animation-quality-gate`), `/blender-image-to-3d`, `/anatomy`, `/generate-3d-model`, `/create-3d-avatar`, `/rig-a-model`, `/find-3d-assets`, `/embed-three-ws-avatar`.

## Falta fazer manualmente

1. Instalar o Blender (≥ 5.1) com o add-on do MCP oficial (ou o do ahujasid) e configurar o servidor MCP no Claude, se quiser as skills baseadas em MCP.
2. Conta/chave do three.ws apenas se for usar as skills `generate-3d-model`, `create-3d-avatar`, `rig-a-model`, `find-3d-assets`.
3. Reabrir a sessão do Claude Code em um novo container: rodar `bash tools/3d/setup.sh` (o container é efêmero).

## Animações do cancão (Blender) — `tools/3d/mascot_anims.py`

Gera 11 clipes de ave (idle, wave, flap, nodYes, shakeNo, lookAround, hop, walk, think, celebrate, bow) sobre o rig de 16 ossos do GLB oficial; o personagem continua um pássaro (sem humanoide).

- Exportar: `python tools/3d/mascot_anims.py ENTRADA.glb SAIDA.glb` (usa o Python do venv de `setup.sh`).
- Prévias: `... ENTRADA.glb SAIDA.glb PASTA [clipe1,clipe2]` renderiza 8 quadros por clipe (Cycles CPU).
- **Atenção:** o GLB direto do Blender sai com o skin quebrado no three.js (a malha quantizada do gltfpack é importada com escala 5,96e-5 e a exportação desloca a malha ~5738 unidades do rig; no Blender parece certo, no navegador a malha some). Por isso as animações são **transplantadas** para o GLB oficial: `node tools/3d/graft-anims.mjs ORIGINAL.glb SAIDA_BLENDER.glb FINAL.glb` (só rotações + translação do `root`; usa o `@gltf-transform` de `tools/3d`). Depois: `gltf-transform optimize FINAL.glb OUT.glb --compress false --texture-compress webp --texture-size 1024`.
- **Não usar `--compress meshopt`/quantize** neste modelo: a re-quantização colapsa a malha skinada (testado: ele fica uma lâmina de ~3e-8 de largura).
- Saída versionada: `tools/3d/export/mascote-anim.glb` (1,2 MB, 11 animações) e prévias `tools/3d/export/previews/` (`s*.jpg` = Blender; `browser*.jpg` = three.js no Chromium).
- Teste no navegador: `tools/3d/browser-test/` (página three.js + `run.cjs` Playwright; precisa de `three` em `./three` e do GLB como `mascote-opt.glb`).
- Verificado: three.js r186 em Chromium headless (SwiftShader) carrega o GLB sem erros e reproduz os 11 clipes (6 quadros cada, revisados visualmente).
- NÃO verificado: desempenho/FPS em celular real, GPU real, contato exato dos pés com o chão. O site segue sem 3D (removido a pedido).


## Pacotes de skills Blender (EL4CTEO / ra100 / arjun988)

- Clonados (depth 1) fora do repositório, em `/home/user/3d-skills/extra/` (EL4CTEO v2.0.0, MIT, 32 skills; ra100: 8; arjun988: pacote de 95 skills, só lido por cima).
- Instalados em `/root/.claude/skills` (`install.sh --agent claude --copy`): blender-core, blender-character-rigging, blender-facial-shapekeys, blender-animation, blender-asset-qa, blender-export-pipelines, blender-clothing, blender-workflow-recipes, blender-interchange-qa.
- Configuração: não há binário `blender` no ambiente (só o módulo `bpy` 5.3.1 em venv). Foi criado um shim `bin/blender` em Python/bpy (`-b`, `--python-expr`, `-P`, `--`) para o runner `run_in_blender.py` funcionar (`BLENDER_EXE=...`).
- Realmente executados (teste funcional): `env_report`, `qa_check` (reprova `rigged5.blend`: 51 faces UV de área zero, 13 pares z-fighting, 7556 vértices duplicados, malha aberta de origem Tripo) e `rig_check --armature MascoteRig` (aprova; aviso de 251 vértices com soma de pesos ≠ 1). Somente lidos, não executados: shapekeys, stress_poses, review_shots, check_export, interchange-qa.
- Não usado: criação de shape keys (a malha não suporta Blink/Squint sem pálpebras).

## Ecossistema de animação (segunda rodada)

Instalação reproduzível: `B3D_HOME=~/3d-skills bash tools/3d/setup-eco.sh` (commits fixados, idempotente, nunca sobrescreve). Tudo fica fora do site e fora deste repositório.

| # | Fonte | Commit / versão | Licença | Skills instaladas (`~/.claude/skills`) | Dependências | Teste realizado |
|---|---|---|---|---|---|---|
| 1 | EL4CTEO/blender-skills (32 skills) | ab56338 | MIT | `el4-blender-animation`, `-character-rigging`, `-facial-shapekeys`, `-interchange-qa`, `-core`, `-export-pipelines` (prefixo `el4-` para não colidir com as skills de mesmo nome já instaladas) | Python 3 + `bpy` 5.3.1 (venv); sem pacotes extras | **Suítes oficiais do repositório rodadas com o `bpy`**: animation 7/7, rigging 5/5, facial 1/1, interchange 5/5, core 1/1 (descrição dos 45 comandos). Reconhecidas pelo Claude Code (aparecem na lista de skills). As outras 26 skills do pacote não foram instaladas (fora do escopo de animação) |
| 2 | Guilherme-M-Mateus/keyframe-coach | 9d21312 | MIT | `keyframe-coach` | `bpy` (ou Blender MCP oficial, que não está ativo) | **Auto-teste do repositório: "all checks passed"**. Uso real: `audit.py` rodado em cada marcha do cancão (laço, pés no chão, deslize) |
| 3 | arjun988/blender-skills (95 skills) | 7b6c2b1 | MIT | `arjun-animation`, `-rigging`, `-creature-artist`, `-export-pipeline`, `-qa-review` | Blender MCP (`blender-mcp`, não instalado) | **Só instalação e reconhecimento.** As skills dependem do Blender MCP com o aplicativo aberto; nenhum fluxo foi executado. O `.mcp.json` do repositório (comando `cmd /c uvx`, Windows) **não** foi usado. A skill `meshy-3d` (serviço externo) não foi instalada |
| 4 | komogortev/threejs-skills | 65d1bf4 | MIT | `threejs-animation`, `threejs-fbx-mixamo`, `threejs-interaction`, `threejs-loaders` | nenhuma (são guias) | Reconhecidas pelo Claude Code. São texto de referência: não há o que executar. `threejs-fbx-mixamo` é específica de Mixamo/humanoide e **não se aplica** ao cancão |
| 5 | Retarget (extensions.blender.org) | 6.0.1, sha256 conferido | GPL-3.0-or-later (uso como ferramenta; nada dele é distribuído no site) | add-on instalado em `user_default` | Blender ≥ 5.0 | Instalado e **ativado no `bpy` 5.3.1; 163 classes registradas**. Não foi feita nenhuma retargetagem real: ela serve para passar animação entre rigs e o cancão não é humanoide |

Regras mantidas: nenhum rig humanoide automático; esqueleto de ave preservado; GLB original (`novo.glb`) mantido como backup.
