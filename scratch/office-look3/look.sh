#!/bin/bash
# ./look.sh : fit-all + sheet in one go (env as fit-draw.mjs, COLS, SIZE) -> out/z.jpg
rm -rf out/fe; VIEWS="${VIEWS:-q,qb}" ./fit-all.sh out/fe | grep -E "fits|Error" ; V0=q VS="q qb" ./fit-sheet.sh out/fe "" out/z.jpg ${COLS:-5} ${SIZE:-500} >/dev/null
