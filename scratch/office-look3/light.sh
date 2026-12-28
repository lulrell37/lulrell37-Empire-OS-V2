#!/bin/bash
# ./light.sh <command…> : every node / python job that is not tiny (tailor.mjs, fit-draw.mjs, preview renders, test-*.mjs without a browser). Two at a time for everybody, only with room to spare.
# Only one at a time while a browser, build or bake is running (two of these beside it got browsers stopped by the memory guard, 2026-12-28).
# Browsers, builds and Blender bakes go through ./one.sh, never here.
cd "$(dirname "$0")"
for n in $(seq 2700); do S="1 2"; flock -n out/one.lock true || S=1; for s in $S; do exec 8>out/light$s.lock; if flock -n 8; then
  if [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -gt ${NEED:-2600} ]; then NODE_OPTIONS="--max-old-space-size=${HEAP:-900}" timeout -k 5 ${MAX:-300} "$@" 8>&-; exit $?; fi
fi; exec 8>&-; done; sleep 2; done
echo "light.sh: no room after 90 min, try again"; exit 75
