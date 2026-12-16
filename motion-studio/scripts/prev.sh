#!/bin/bash
# uso: scripts/prev.sh <comp> <saida> [scale] — prévia rápida (jpeg, crf alto)
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
npx remotion render src/index.ts "$1" "$2" --codec=h264 --crf=26 --scale=${3:-0.5} --browser-executable=$B --log=error --overwrite ${4:+--frames=$4}
