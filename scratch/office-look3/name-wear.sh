#!/bin/bash
# Made-up names where a maker's or a real name had been painted off (owner, 2026-12-27: "make fake names on them instaed of just having blank clothes"): Brasswick on the denim, Tavrio on the sports things (both searched: no company found).
# Starts from the cleaned pictures kept in out/texclean, so it can be run again.
cd "$(dirname "$0")"; W=assets/sim/wear; C=out/texclean; O=out/texbak; F=/home/runner/workspace/.tools/fonts; mkdir -p $C; T=$(mktemp -d out/nw.XXXX)
for f in ball_cap.jpg classic_jeans.jpg jeans.jpg skinny_jeans.jpg sport_bra.jpg swim_cap.jpg running_shoes.webp tennis_shoes.webp; do [ -f $C/$f ] || cp $W/$f $C/$f; done
word(){ # text font size colour turn out
  magick -background none -fill "$4" -font "$F/$2" -pointsize $3 -kerning ${6:-0} label:"$1" -trim +repage -rotate $5 +repage $T/w.png; }
put(){ # picture x y (middle) : lays the word there
  read w h < <(magick identify -format "%w %h\n" $T/w.png); magick $T/i.png $T/w.png -geometry +$(($1-w/2))+$(($2-h/2)) -composite $T/j.png; mv $T/j.png $T/i.png; }
save(){ case $1 in *.jpg) magick $T/i.png -strip -quality 92 $W/$1;; *) magick $T/i.png -strip -quality 90 -define webp:alpha-quality=96 $W/$1;; esac; }
[ "$ONLY" = cap ] || {
# denim: burnt into the leather patch at the back
magick $C/classic_jeans.jpg $T/i.png; word BRASSWICK ofl_bevan_Bevan-Regular.ttf 25 '#3a1f0cd8' 0; put 137 900; word 'DENIM GOODS' ofl_michroma_Michroma-Regular.ttf 13 '#3a1f0cd0' 0 1; put 137 936; magick $T/i.png -fill none -stroke '#3a1f0cb0' -strokewidth 2 -draw 'roundrectangle 30,846 244,968 8,8' $T/j.png; mv $T/j.png $T/i.png; save classic_jeans.jpg
# the skinny pair's own patch had a hole where a belt loop had been: it gets the other pair's
for q in "jeans.jpg 0 0" "skinny_jeans.jpg -108 886"; do set -- $q; magick $O/jeans.jpg -crop 146x66+1091+27 +repage \( +clone -alpha extract -fill black -colorize 100 -fill white -draw 'polygon 14,2 143,24 128,65 1,57 1,24 11,22' -blur 0x.8 \) -alpha off -compose CopyOpacity -composite $T/p.png; magick $C/$1 $T/p.png -geometry +$((1091+$2))+$((27+$3)) -composite $T/i.png; word BRASSWICK ofl_bevan_Bevan-Regular.ttf 15 '#2e1c12e0' 8; put $((1156+$2)) $((72+$3)); save $1; done
# trainers: along both sides, on the heel tab and the insoles
for q in "tennis_shoes.webp #2f3fdc #1a1a1a" "running_shoes.webp #d8c62a #1a1a1a"; do set -- $q; magick $C/$1 $T/i.png; word TAVRIO ofl_michroma_Michroma-Regular.ttf 92 $2 -11 4; put 705 1912; word TAVRIO ofl_michroma_Michroma-Regular.ttf 92 $2 13 4; put 1378 1914; word TAVRIO ofl_michroma_Michroma-Regular.ttf 20 $2 -90; put 1873 368; word Tavrio ofl_michroma_Michroma-Regular.ttf 44 $3 -90; put 772 1145; word Tavrio ofl_michroma_Michroma-Regular.ttf 44 $3 90; put 1233 1150; save $1; done
}
# cap: sewn, so each letter is thread: light and dark lines across it
magick $C/ball_cap.jpg $T/i.png; magick -background none -fill white -font $F/ofl_bevan_Bevan-Regular.ttf -pointsize 84 -kerning 6 label:'TAVRIO' -trim +repage PNG32:$T/t.png; Z=$(magick identify -format '%wx%h' $T/t.png)
magick -size $Z tile:pattern:horizontal2 -colorspace sRGB +level-colors '#c9c6bc','#f8f6f0' -rotate 0 PNG24:$T/th.png; magick $T/t.png -alpha extract $T/a.png; magick $T/th.png $T/a.png -alpha off -compose CopyOpacity -composite -background none -virtual-pixel none -rotate 180 -distort Arc '16 180' -trim +repage PNG32:$T/s.png; magick $T/s.png -fill black -colorize 100 -channel A -evaluate multiply .55 +channel -blur 0x3 PNG32:$T/sh.png
magick $T/sh.png \( $T/s.png -repage -2-4 \) -background none -layers merge +repage PNG32:$T/w.png; put 1032 1880; save ball_cap.jpg
[ "$ONLY" = cap ] && { rm -r $T; exit; }
magick $C/swim_cap.jpg $T/i.png; word TAVRIO ofl_michroma_Michroma-Regular.ttf 66 '#101010' 0 3; put 660 250; put 390 750; save swim_cap.jpg
magick $C/sport_bra.jpg $T/i.png; word TAVRIO ofl_michroma_Michroma-Regular.ttf 14 '#141414' -90 2; for y in 609 458 309 159; do put 791 $y; done; word TAVRIO ofl_michroma_Michroma-Regular.ttf 15 '#141414' 180 1; put 460 162; save sport_bra.jpg
rm -r $T
