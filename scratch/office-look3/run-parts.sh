#!/bin/bash
# ./run-parts.sh <log dir> : the in-game checks one after another, each in its own browser, with a pause for the memory to come back
D=$1; mkdir -p "$D"; shift
for j in "$@"; do f=${j%%:*}; p=${j#*:}; n=$f-$p; PART=$p SHOTS=$D/$n timeout ${T:-420} node test-$f.mjs > "$D/$n.log" 2>&1; echo "$n exit $? : $(grep -c ^PASS "$D/$n.log") pass, $(grep ^FAIL "$D/$n.log" | cut -c1-260 | head -4)"; sleep 5; done
