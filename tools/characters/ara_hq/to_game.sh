#!/bin/bash
# CHAR=<id> to_game.sh : the finished person (s9_makeup) as the game's <id>.glb + <id>_lod.glb. REUSE=1 keeps the last baked pictures.
cd "$(dirname "$0")"; timeout 600 ../blender.sh -b --python to_game.py -- "$@" 2>&1 | grep -vE "INFO|^$|Fra:|Saved|Baking|mounted|Read blend|Blender"
