#!/bin/bash
# PRI=<n> ./one.sh <command…> : the only way to start a test browser, a build or a bake on this 8 GB machine. One at a time for everybody, and only with room to spare.
# Lowest PRI in line goes first (1 = the piece the owner put first; default 5), then whoever came first. Waits its turn (exit 75 after 90 min), waits for NEED MB free (default 3200), ends the command after MAX seconds (default 170).
cd "$(dirname "$0")"; mkdir -p out/line; me="out/line/$(printf %02d ${PRI:-5})-$(date +%s%N)-$$"; : > "$me"; trap 'rm -f "$me"' EXIT; trap 'exit 143' TERM INT HUP
first(){ for f in out/line/*; do [ -e "$f" ] || continue; [ -d "/proc/${f##*-}" ] || { rm -f "$f"; continue; }; [ "$f" = "$me" ]; return; done; return 1; }
exec 9>out/one.lock; t0=$SECONDS
until first && flock -n 9; do [ $((SECONDS-t0)) -gt 5400 ] && { echo "one.sh: still busy after 90 min, try again"; exit 75; }; sleep 1; done
for i in $(seq 60); do [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -gt ${NEED:-3200} ] && break; [ $i = 60 ] && { echo "one.sh: not enough memory free"; exit 75; }; sleep 5; done
rm -f "$me"; timeout -k 5 ${MAX:-170} "$@" 9>&-
