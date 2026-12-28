#!/bin/bash
# ./one.sh <command…> : the only way to start a test browser, a build or a bake on this 8 GB machine. One at a time for everybody, and only with room to spare.
# Waits its turn (exit 75 after 90 min in line), waits for NEED MB free (default 2400; the browser guard in lib.mjs still stops any test that gets low), ends the command after MAX seconds (default 170).
cd "$(dirname "$0")"; exec 9>out/one.lock; flock -w 5400 9 || { echo "one.sh: still busy after 90 min, try again"; exit 75; }
for i in $(seq 60); do [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -gt ${NEED:-2400} ] && break; [ $i = 60 ] && { echo "one.sh: not enough memory free"; exit 75; }; sleep 5; done
timeout -k 5 ${MAX:-170} "$@" 9>&-
