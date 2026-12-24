#!/usr/bin/env bash
# Downloads the CC0 ambientCG texture sets the interior builders use (1K JPG; Marble021 also 2K for the quartz counters).
# Cached in /home/runner/workspace/.tools/tex-cache/<AssetId>; already-present sets are skipped. Archives are only unzipped,
# nothing inside them is ever run.
set -euo pipefail
CACHE=/home/runner/workspace/.tools/tex-cache
mkdir -p "$CACHE"
get() { # id res
  local id=$1 res=${2:-1K} dir="$CACHE/$1"; [ "$res" = 2K ] && dir="$CACHE/${1}_2K"
  ls "$dir"/*Color.jpg >/dev/null 2>&1 && return 0
  mkdir -p "$dir"; local z; z=$(mktemp -d)
  curl -sfL -A "interior-builder" -o "$z/t.zip" "https://ambientcg.com/get?file=${id}_${res}-JPG.zip" && unzip -qo "$z/t.zip" -d "$dir" '*.jpg' || echo "failed: $id $res"
  rm -rf "$z"
}
for id in Carpet012 Carpet016 Concrete034 Fabric026 Fabric030 Fabric045 Fabric048 Fabric057 Fabric061 Fabric062 Fabric069 \
          Fabric077 Leather011 Leather021 Leather026 Leather037 Marble006 Marble009 Marble012 Marble016 Marble021 Metal012 \
          Metal032 Metal049A Plaster001 Rock030 Rock035 Tiles074 Tiles101 Tiles108 Travertine009 Wicker006 Wood049 Wood051 \
          Wood060 Wood062 Wood066 WoodFloor041 Asphalt010 Concrete031 \
          Bark006 Bark012 Bark014 Ground037 Moss002 ThatchedRoof001A ThatchedRoof002A; do get $id 1K; done
get Marble021 2K
