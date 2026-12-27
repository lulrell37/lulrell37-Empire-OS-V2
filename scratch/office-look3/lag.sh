#!/bin/bash
# lag.sh "<script>" [prof=1] : asks the browser lag.mjs keeps open
for i in $(seq 90); do grep -q '^ready' out/lag.log && break; sleep 1; done
curl -s -m 55 --data-binary "$1" "http://127.0.0.1:9587/?$2" | cut -c1-${CUT:-3000}
