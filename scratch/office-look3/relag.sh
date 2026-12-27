#!/bin/bash
# relag.sh : builds with readable names and opens the measuring browser (lag.mjs) on it; says so and stops if the build failed
curl -s 127.0.0.1:9587/quit >/dev/null; rm -f out/lag.log
NOMIN=1 node js-build.mjs dist/city > out/built.txt 2>out/be.txt || { echo "BUILD FAILED"; grep -m3 -A3 "Error" out/be.txt; exit 1; }
tail -1 out/built.txt; (Q='&full=1' node lag.mjs > out/lag.log 2>&1 &); for i in $(seq 105); do grep -q '^ready' out/lag.log 2>/dev/null && break; sleep 1; done; tail -1 out/lag.log
