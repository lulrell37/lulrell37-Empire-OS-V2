#!/bin/bash
# clubs.sh out|crown|glow : the clubs' pictures through the open browser (live.mjs)
GO="const go=async(id,inn)=>{if(P.mode==='home'){g.act('leave',{});await until(()=>P.mode==='city'&&!g.busy);}for(let i=0;i<200;i++){if(g.travel(id))break;await run(2);}await until(()=>!g.busy);if(inn){g.act('venue',g.interactables().find(i=>i.k==='venue'&&i.id===id));await until(()=>P.mode==='home'&&P.home==='vn'&&!g.busy);}for(let i=0;i<30;i++){await run(2);await wait(90);}};"
S(){ ./lv.sh "$1" "n=3&$2" | cut -c1-120; }
case $1 in
out) S "$GO await go('glow');return 1" "shot=o1&cam=-86.5,2.3,46,-86,5,34"; S "" "shot=o2&cam=-72,2.0,38.5,-88,3.2,37"; S "$GO await go('crown');return 1" "shot=o3&cam=-78.5,2.2,-42,-78.5,5.2,-64"; S "" "shot=o4&cam=-66,1.9,-58,-84,3.4,-62.5"; V="o1 o2 o3 o4";;
crown) S "$GO await go('crown',1);return 1" "in=1&shot=k1&cam=9,3.4,7.6,-6,1.2,-3"; S "" "in=1&shot=k2&cam=-4,1.75,7.9,-4,1.9,-3"; S "" "in=1&shot=k3&cam=-8,2,7.5,-18,1.3,-1.5"; S "" "in=1&shot=k4&cam=11.8,2.3,7.6,17,.9,1.5"; V="k1 k2 k3 k4";;
glow) S "$GO await go('glow',1);return 1" "in=1&shot=g1&cam=0,2.6,6.4,0,2.4,-8"; S "" "in=1&shot=g2&cam=-6,2.2,3.4,-15,1.3,-4"; S "" "in=1&shot=g3&cam=3,1.9,3.2,11,1.1,-3"; S "P.floor=1;return P.floor" "in=1&shot=g4&cam=0,6.2,8.6,0,3,-6"; V="g1 g2 g3 g4";;
esac
magick montage $(for v in $V; do echo out/live/$v.png; done) -tile 2x -geometry 900x506+2+2 -quality 90 out/live/$1.jpg
