#!/bin/bash
# bash shots.sh <views.json> <name>  ->  pictures two views a browser, so a full machine never trips the memory guard; out/live/<name>/
cd "$(dirname "$0")"; N=$(node -p "JSON.parse(require('fs').readFileSync('$1','utf8')).length")
for ((i=${3:-0};i<N;i+=2)); do rm -f out/live.log; W=${W:-900} H=${H:-506} node live.mjs > out/live.log 2>&1 & P=$!
  for k in $(seq 160); do grep -q '^ready\|FAIL' out/live.log 2>/dev/null && break; kill -0 $P 2>/dev/null || break; sleep .5; done
  node -e "const L=JSON.parse(require('fs').readFileSync('$1','utf8')).slice($i,$i+2);process.stdout.write(JSON.stringify(L))" | curl -s -m 200 -d @- "http://127.0.0.1:9588/tour?name=$2" | cut -c1-500; curl -s http://127.0.0.1:9588/quit; wait $P; grep FAIL out/live.log; done; ls out/live/$2
