#!/bin/bash
# dt.sh name cam ["script"] : a downtown picture (cam=x,y,z,tx,ty,tz). Stands him just behind the camera, waits for the pieces round it to load, one picture.
IFS=, read X Y Z A B C <<<"$2"
./lv.sh "g.quiet=1;const dx=$A-($X),dz=$C-($Z),L=Math.hypot(dx,dz);P.x=$X-dx/L*2.5;P.z=$Z-dz/L*2.5;${3:-0};for(const e of document.querySelectorAll('body *'))if(e.tagName!=='CANVAS'&&!e.querySelector('canvas')||/mini/i.test(e.id+e.className))e.style.opacity=0;for(let i=0;i<6;i++){g.step(.05);await wait(50);}await Promise.race([g.fronts().settled($X,$Z),wait(12000)]);for(let i=0;i<8;i++){g.step(.12);await wait(120);}return [P.x,P.z]" "shot=dt/$1&cam=$2" | cut -c1-170
