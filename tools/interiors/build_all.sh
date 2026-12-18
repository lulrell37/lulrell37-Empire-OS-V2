#!/usr/bin/env bash
# Rebuilds every interior fixture from scratch: GLB + _lod.GLB in assets/models/interior, catalog.json, preview PNGs in
# scratch/office-look3/out/fixtures. One Blender at a time; waits for 2.5 GB free memory before each group (8 GB machine).
set -euo pipefail
cd "$(dirname "$0")/../.."
bash tools/interiors/fetch_textures.sh
B=/home/runner/workspace/.tools/blender.sh
for script in bedroom kitchen bathroom living hero; do
  [ -f tools/interiors/$script.py ] || continue
  until [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -gt 2500 ]; do sleep 15; done
  "$B" -b -t 2 --python tools/interiors/$script.py -- all
done
