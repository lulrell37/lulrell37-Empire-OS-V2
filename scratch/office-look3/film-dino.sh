#!/bin/bash
# film-dino.sh rex : cuts out/film/<kind>/*.jpg into out/film/<kind>.mp4 with each move's name on it
K=${1:-rex}; D=out/film/$K; FF=ffmpeg; F=$(fc-match -f '%{file}' 'DejaVu Sans:bold')
T=$(python3 - "$D/shots.json" "$F" <<'P'
import json,sys
d=json.load(open(sys.argv[1]));print(','.join(f"drawtext=fontfile={sys.argv[2]}:text='{n.replace(',',chr(92)+',')}':x=28:y=h-58:fontsize=28:fontcolor=white:shadowcolor=black@0.8:shadowx=2:shadowy=2:enable='between(n\\,{a}\\,{a+c-1})'" for n,a,c in d['list']))
P
)
$FF -y -loglevel error -framerate 24 -i "$D/%04d.jpg" -vf "$T,scale=1280:720:flags=lanczos,format=yuv420p" -c:v libx264 -crf 25 -preset medium -movflags +faststart "out/film/$K.mp4" && ls -la "out/film/$K.mp4"
