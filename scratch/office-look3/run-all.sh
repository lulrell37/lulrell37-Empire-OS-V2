#!/bin/bash
# run-all.sh "name args" ...: the browser tests one at a time (8 GB), each with its own limit; a line per test and every FAIL in out/all.txt
mkdir -p out; : > out/all.txt
for t in "$@"; do s=$(date +%s); timeout ${LIMIT:-240} node test-$t > out/run.txt 2>&1; c=$?
  cp out/run.txt "out/t-$(echo $t | tr ' ./' '___').txt"
  echo "== $t exit $c, $(grep -c '^ *PASS' out/run.txt) pass, $(grep -c '^ *FAIL' out/run.txt) fail, $(( $(date +%s)-s )) s" >> out/all.txt; grep -E '^ *FAIL|Error|guard' out/run.txt | cut -c1-420 >> out/all.txt; sleep 2; done; echo ALLDONE >> out/all.txt
