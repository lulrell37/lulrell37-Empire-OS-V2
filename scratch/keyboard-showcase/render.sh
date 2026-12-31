#!/bin/bash
# render.sh: every shot, in order. Frames already there are skipped, so it can be stopped and started.
W=${WORK:-/tmp/work}; cd "$(dirname "$0")"
go() { ${BLENDER:-$W/bl/b/blender} -b --python scene.py -- $1 0 $(($2-1)) $3 $4 $W/frames 2>&1 | grep --line-buffered -E "DONE|rror|line "; }
go hook 60 66 14; go build 132 66 12; go arrows 84 50 12; go ai 84 50 12; go translate 72 50 12; go emoji 60 50 12; go clip 30 50 12; go settings 30 50 12; go final 108 70 12; go layouts 108 50 12; go pen 96 55 14
