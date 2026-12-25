#!/bin/bash
# ./rooms.sh name 'json' ['json' …]: room pictures, a fresh low-quality browser for each home (a second home in the same browser ran the machine down to 1.5 GB)
n=$1; shift
for j in "$@"; do curl -s -m 5 127.0.0.1:9588/quit >/dev/null; sleep 2
  node live.mjs > out/live.log 2>&1 & for i in $(seq 90); do sleep 2; grep -q "^ready\|FAIL" out/live.log && break; done
  curl -s -m 900 -d "$j" "http://127.0.0.1:9588/rooms?name=$n" | tail -c 900; done
curl -s -m 5 127.0.0.1:9588/quit >/dev/null
