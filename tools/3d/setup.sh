#!/usr/bin/env bash
# Instala o ambiente 3D de desenvolvimento (FORA do site): 5 repositórios de skills, Blender (bpy), gltf-transform, Three.js/R3F.
# Idempotente: não sobrescreve skills já instaladas. Uso: bash tools/3d/setup.sh   (variável opcional: B3D_HOME, padrão ~/3d-skills)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; B3D="${B3D_HOME:-$HOME/3d-skills}"; SK="$HOME/.claude/skills"
mkdir -p "$B3D" "$SK"; export DISABLE_TELEMETRY=1
clone() { [ -d "$B3D/$2/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 -q "https://github.com/$1/$2" "$B3D/$2"; }
put() { [ -e "$SK/$2" ] && echo "já existe: $2" || { cp -r "$1" "$SK/$2"; echo "instalada: $2"; }; }
# 1) czlonkowski/blender-web-3d-skill  (README: copiar a pasta da skill)
clone czlonkowski blender-web-3d-skill; put "$B3D/blender-web-3d-skill/plugins/blender-web-3d/skills/blender-web-3d" blender-web-3d
# 2) RobLe3/cc-blender-skill  (30 pastas de plugin/skills → ~/.claude/skills/<nome>)
clone RobLe3 cc-blender-skill; for s in "$B3D"/cc-blender-skill/plugin/skills/*/; do put "$s" "$(basename "$s")"; done
# 3) fletcherholt/3dmodel-skill  (o repositório é a skill; SEM arquivo de licença — só uso local, não redistribuir)
clone fletcherholt 3dmodel-skill
[ -e "$SK/3dmodel" ] && echo "já existe: 3dmodel" || { mkdir -p "$SK/3dmodel"; cp "$B3D/3dmodel-skill/SKILL.md" "$B3D/3dmodel-skill/README.md" "$SK/3dmodel/"; cp -r "$B3D/3dmodel-skill/references" "$SK/3dmodel/"; echo "instalada: 3dmodel"; }
# 4) nirholas/three-ws-3d-skills  e  5) majidmanzarpour/blender-game-skills  (comandos oficiais: npx skills add)
clone nirholas three-ws-3d-skills; clone majidmanzarpour blender-game-skills
[ -e "$SK/anatomy" ] || npx -y skills add nirholas/three-ws-3d-skills -g -a claude-code -y
[ -e "$SK/blender-image-to-3d" ] || npx -y skills add majidmanzarpour/blender-game-skills --skill blender-image-to-3d -g -a claude-code -y
# Blender como módulo Python (headless) + bibliotecas de imagem/malha exigidas pelas skills (ambiente isolado)
[ -x "$B3D/.venv/bin/python" ] || python3 -m venv "$B3D/.venv"
"$B3D/.venv/bin/pip" install -q bpy==5.3.1 opencv-python-headless numpy scipy Pillow trimesh pygltflib
# gltf-transform, Three.js e React Three Fiber (workspace separado; uma única cópia de three via "overrides")
mkdir -p "$B3D/3d-tools"; cp --update=none "$HERE/package.json" "$HERE/package-lock.json" "$HERE/mascot_preview.py" "$B3D/3d-tools/"
(cd "$B3D/3d-tools" && npm ci --no-audit --no-fund --silent)
echo "OK. Blender: $("$B3D/.venv/bin/python" -c 'import bpy;print(bpy.app.version_string)')  | gltf-transform: $("$B3D/3d-tools/node_modules/.bin/gltf-transform" --version)"
