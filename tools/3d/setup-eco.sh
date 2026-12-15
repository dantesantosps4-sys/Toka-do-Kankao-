#!/usr/bin/env bash
# Ecossistema de animação 3D (FORA do site): 4 repositórios de skills + add-on Retarget do Blender. Idempotente: nunca sobrescreve.
# Uso: bash tools/3d/setup-eco.sh   (requer antes: bash tools/3d/setup.sh, que cria o venv com bpy)
set -euo pipefail
B3D="${B3D_HOME:-$HOME/3d-skills}"; SK="$HOME/.claude/skills"; E="$B3D/eco"; PY="$B3D/.venv/bin/python"; mkdir -p "$E" "$SK"
# commit fixado de cada repositório (todos MIT)
pin() { # dono repo sha
  local d="$E/$1_$2"; [ -d "$d/.git" ] || { git clone -q "https://github.com/$1/$2" "$d"; }; git -C "$d" checkout -q "$3"; }
pin EL4CTEO blender-skills ab56338e2c785a959d99fbaf31424e3dbae301fd
pin Guilherme-M-Mateus keyframe-coach 9d21312d4984f78188b7317df74c1890f64df812
pin arjun988 blender-skills 7b6c2b12b00c9774d4e504f785db32ce9761f250
pin komogortev threejs-skills 65d1bf40a1d200fef9260c04aecaf2a387688c30
put() { [ -e "$SK/$2" ] && echo "já existe: $2" || { cp -r "$1" "$SK/$2"; echo "instalada: $2"; }; }
putp() { # cópia com prefixo (evita colidir com skills de mesmo nome já instaladas)
  [ -e "$SK/$2" ] && { echo "já existe: $2"; return; }; cp -r "$1" "$SK/$2"; sed -i "0,/^name:.*/s//name: $2/" "$SK/$2/SKILL.md"; echo "instalada: $2"; }
put "$E/Guilherme-M-Mateus_keyframe-coach/skills/keyframe-coach" keyframe-coach
for s in "$E"/komogortev_threejs-skills/skills/*/; do put "$s" "$(basename "$s")"; done
for s in animation character-rigging facial-shapekeys interchange-qa core export-pipelines; do putp "$E/EL4CTEO_blender-skills/skills/blender-$s" "el4-blender-$s"; done
for s in animation rigging creature-artist export-pipeline qa-review; do putp "$E/arjun988_blender-skills/.claude/skills/$s" "arjun-$s"; done
# 5) add-on Retarget 6.0.1 (GPL-3.0-or-later; baixado do extensions.blender.org, hash verificado)
Z="$E/retarget.zip"; H=5a78c78e7c81fe1743e764701460ac43a27e7fdf749e233cdf1fc0e42f774f67
[ -f "$Z" ] || curl -sL "https://extensions.blender.org/download/sha256:$H/add-on-retarget-v6.0.1.zip" -o "$Z"
echo "$H  $Z" | sha256sum -c -
"$PY" - <<PYE
import bpy
r=bpy.ops.extensions.package_install_files(filepath="$Z",repo='user_default',enable_on_install=True)
import bl_ext.user_default.retarget as m; print('Retarget',r,'ativo:', 'bl_ext.user_default.retarget' in bpy.context.preferences.addons)
PYE
