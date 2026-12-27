#!/bin/bash
# ./one.sh <command…> : the only way to start a test browser, a build or a bake on this 8 GB machine. One at a time for everybody, and only with room to spare.
# Waits its turn (exit 75 after 20 min in line), waits for 3 GB free, ends the command after MAX seconds (default 170).
cd "$(dirname "$0")"; exec 9>out/one.lock; flock -w 1200 9 || { echo "one.sh: still busy after 20 min, try again"; exit 75; }
for i in $(seq 60); do [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -gt 3000 ] && break; [ $i = 60 ] && { echo "one.sh: not enough memory free"; exit 75; }; sleep 5; done
timeout -k 5 ${MAX:-170} "$@" 9>&-
