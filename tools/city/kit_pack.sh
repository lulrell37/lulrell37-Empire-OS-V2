#!/bin/bash
# joins the room pictures (kit_rooms.py) and the photographed bays (facade_kit2.py bake) into the sheets src/windows.js reads
set -e
K=/home/runner/workspace/.tools/tex-cache/kit; O=/home/runner/workspace/.wt/game/scratch/office-look3/assets/city/kit; mkdir -p $O
[ -f $K/rooms_15.png ] && montage $K/rooms_{00..15}.png -tile 4x4 -geometry 512x384+0+0 -quality 88 $O/rooms.jpg 2>/dev/null || true
[ -f $K/shops_07.png ] && montage $K/shops_{00..07}.png -tile 4x2 -geometry 1024x768+0+0 -quality 88 $O/shops.jpg 2>/dev/null || true
L="deco_shop deco_awning deco_bay deco_balcony deco_port deco_corner deco_cornice brick_shop brick_awning brick_bay brick_arch brick_ac brick_corner brick_cornice modern_shop modern_bay modern_balcony modern_corner modern_cornice glass_shop glass_bay glass_corner glass_cornice"
for m in col nrm rwp; do f=""; for n in $L; do f="$f $K/bake_${n}_$m.png"; done
 q=90; [ $m = nrm ] && q=94
 montage $f -tile 5x5 -background '#808080' -geometry 512x512+0+0 -sampling-factor 4:4:4 -quality $q $O/bay_$m.jpg; done
ls -la $O
