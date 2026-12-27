// The made-up names on the shoes (name-wear.sh lays them in the picture). One picture dresses both feet, mirrored for the second, so a word there would read backwards:
// wherever a word comes out backwards on the screen, that patch of the picture is read the other way round. [middle x, middle y, half its length, half its height, how it is turned], in the 2048 picture.
const SHOE=[[705,1912,262,56,-11],[1378,1914,262,56,13],[1873,368,62,17,-90],[772,1145,98,30,-90],[1233,1150,98,30,90]];
export const WORDS={running_shoes:SHOE,tennis_shoes:SHOE};
export function readable(m,id){const L=WORDS[id];if(!L)return;const f=m.onBeforeCompile,key=m.customProgramCacheKey(),up=m.map&&m.map.flipY!==false,n=v=>v.toFixed(5);
  const code=L.map(([x,y,a,b,r])=>{const c=Math.cos(r*Math.PI/180),s=Math.sin(r*Math.PI/180)*(up?-1:1);return `{vec2 t=vec2(${n(c)},${n(s)}),q=wU-vec2(${n(x/2048)},${n(up?1-y/2048:y/2048)});float a=dot(q,t),b=dot(q,vec2(-t.y,t.x));if(abs(a)<${n(a/2048)}&&abs(b)<${n(b/2048)})wU-=2.*a*t;}`;}).join('\n');
  m.onBeforeCompile=(s,g)=>{f.call(m,s,g);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec2 wU=vMapUv,wX=dFdx(vMapUv),wY=dFdy(vMapUv);if((wX.x*wY.y-wX.y*wY.x)*${up?'1.':'-1.'}<0.){\n${code}\n}\ndiffuseColor*=textureGrad(map,wU,wX,wY);`);};m.customProgramCacheKey=()=>key+'words'+id;}
