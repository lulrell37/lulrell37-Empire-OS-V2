#!/bin/bash
# ./look.sh : fit-all + sheet in one go (env as fit-draw.mjs, COLS, SIZE) -> out/z.jpg
V=${VIEWS:-q,qb}; rm -rf out/fe; VIEWS=$V ./fit-all.sh out/fe | grep -E "fits|Error"; V0=${V%%,*} VS="${V//,/ }" ./fit-sheet.sh out/fe "" out/z.jpg ${COLS:-5} ${SIZE:-500} >/dev/null
