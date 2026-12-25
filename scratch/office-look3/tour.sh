#!/bin/bash
# tour.sh name '<json list>' : all the views in one run, then one sheet out/live/name.jpg (run it in the background, write the next fixes meanwhile)
for i in $(seq 100); do grep -q '^ready' out/live.log && break; sleep 1; done
rm -f out/live/$1/*.png; curl -s -m 1500 -d "$2" "http://127.0.0.1:9588/tour?name=$1"
magick $(ls -tr out/live/$1/*.png) -resize 900x miff:- | magick montage - -tile 2x -geometry +4+4 -quality 88 out/live/$1.jpg 2>/dev/null; ls -la out/live/$1.jpg | awk '{print $5}'
