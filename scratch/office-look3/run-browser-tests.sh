#!/bin/bash
# every browser test, one at a time (8 GB machine), results a line each:  bash run-browser-tests.sh <out folder> [test-a.mjs …]
O=$1; shift; mkdir -p $O; L=${@:-$(grep -l "lib.mjs\|launch(" test-*.mjs)}
for f in $L; do n=$(basename $f .mjs); s=$SECONDS
  flock /home/runner/workspace/.tools/blender.lock timeout ${T:-240} node $f > $O/$n.log 2>&1; c=$?
  echo "$c $n $(grep -c '^ *\(PASS\|ok\|✓\)' $O/$n.log) pass $(grep -c 'FAIL\|✗' $O/$n.log) fail $((SECONDS-s))s | $(grep 'FAIL\|✗\|Error' $O/$n.log | head -2 | cut -c1-140 | tr '\n' ';')" >> $O/results.txt
done; echo done >> $O/results.txt
