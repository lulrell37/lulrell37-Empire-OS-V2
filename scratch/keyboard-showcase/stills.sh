#!/bin/bash
# stills.sh <percent> <samples> <shot:frame> ...   renders and grades single frames into $WORK/st, joined as $WORK/t.png
P=$1; S=$2; shift 2; W=${WORK:-/tmp/work}; export FRAMES=$W/test AGAIN=1; mkdir -p $W/st; L=()
cd "$(dirname "$0")"
for x in "$@"; do s=${x%:*}; f=${x#*:}; ${BLENDER:-$W/bl/b/blender} -b --python scene.py -- $s $f $f $P $S $W/test 2>&1 | grep -E "DONE|rror|line "; python3 grade.py still $s $f $W/st/${s}_$f.png && L+=($W/st/${s}_$f.png); done
magick "${L[@]}" -resize 50% +append -depth 8 $W/t.png
