#!/bin/bash
# at.sh name x,z "<script>" "cam" : stand the player at x,z (so everything near is the full model), let it load, then take the picture
IFS=, read X Z <<<"$2"
./lv.sh "P.x=$X;P.z=$Z;$3;for(let i=0;i<14;i++){await run(1);await wait(120);}return [P.x,P.z]" "n=1&shot=$1&cam=$4" | cut -c1-150
