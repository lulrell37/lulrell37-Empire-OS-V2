#!/bin/bash
# lv.sh "<script>" [shot=name&cam=..&in=1]  : asks the open test browser (live.mjs)
for i in $(seq 100); do grep -q '^ready' out/live.log && break; sleep 1; done
curl -s -m 110 -d "$1" "http://127.0.0.1:9588/?$2" | cut -c1-${CUT:-1800}
