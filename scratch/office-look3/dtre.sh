#!/bin/bash
# code-only rebuild and a fresh test browser (T=hour)
curl -s -m 5 127.0.0.1:9588/quit; for i in $(seq 20); do pgrep -f "node live.mjs" >/dev/null || break; sleep .5; done; pkill -f "node live.mjs"; : > out/live.log; node js-build.mjs dist/city 2>&1 | grep -i "error\|index.html"; (T=${T:-14} nohup node live.mjs > out/live.log 2>&1 &); sleep 1; ./lv.sh "return 1" >/dev/null; tail -1 out/live.log
