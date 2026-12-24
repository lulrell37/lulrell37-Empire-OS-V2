#!/bin/bash
# bash shots.sh <out.jpg> <cols> name,name…  ->  pictures from shot-wayne.mjs and one sheet of them
rm -f out/wayne/log.txt; ONLY=$3 timeout 560 node shot-wayne.mjs > out/wayne/log.txt 2>&1; grep -v ^saved out/wayne/log.txt | cut -c1-400; montage $(grep ^saved out/wayne/log.txt | sed 's#saved \(.*\)#out/wayne/\1.png#') -tile $2x -geometry 900x+4+4 $1
