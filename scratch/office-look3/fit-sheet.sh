#!/bin/bash
# ./fit-sheet.sh <dir> <file prefix> <out.jpg> [columns] [size] : one picture of all fits that start with the prefix, front and back side by side
FN=${FONT:-/mnt/f029ce8f-d214-47f2-a71c-ce2a0229b9e8/assets/fonts/DMMono-Regular.ttf};d=$1;p=$2;T=$(mktemp -d);i=0
for f in $(ls $d/${p}*_${V0:-front}.png);do n=${f%_${V0:-front}.png};L=$(basename $n);L=${L#${STRIP:-$p}};V="";for v in ${VS:-front side back};do [ -f ${n}_$v.png ] && V="$V ${n}_$v.png";done;echo "$V -resize x${5:-300} +append -font $FN -gravity north -pointsize 13 -fill white -annotate +0+2 ${L} $T/$(printf %03d $i)_x.miff";i=$((i+1));done | xargs -P4 -L1 magick
magick montage -font $FN $T/*.miff -tile ${4:-8}x -geometry +3+3 -quality 86 $3;rm -r $T;ls -la $3
