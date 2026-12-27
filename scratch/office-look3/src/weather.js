// Old stone, plaster and roofs that have stood in the rain (2026-12-23: Castle Doom and the town were one clean pale colour from foot to
// roof). Added to a model's own photo material, worked out from where each point stands in the world, so no two walls match and nothing
// repeats: broad patches of darker and warmer stone, damp and moss rising from the ground, soot-dark rain streaks under ledges, lichen on
// roofs. One shader for every weathered material of a kind; costs no pictures.
const KIND=n=>/^(cd_wall|cd_coping|lat_rubble|lat_dressed)/.test(n)?'stone':/^lat_(lime|ochre|rose|sage)$/.test(n)?'plaster':/^(lat_tile|lat_slate|lat_copper_roof|cd_copper)$/.test(n)?'roof':/^lat_rock$/.test(n)?'rock':n==='hill_curtain'?'drape':/^es_curtain_(a|b|lace|blind)$/.test(n)?'home':n==='lat_window'?'pane':/^lat_stained/.test(n)?'leaded':null;
const HEAD=`
varying vec3 wzP;varying vec3 wzN;
float wzH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wzN2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wzH(i),wzH(i+vec2(1,0)),f.x),mix(wzH(i+vec2(0,1)),wzH(i+vec2(1,1)),f.x),f.y);}
float wzF(vec2 p){return wzN2(p)*.55+wzN2(p*2.13+7.1)*.29+wzN2(p*4.37+3.7)*.16;}`;
const BODY={
  // u runs along the wall whichever way it faces, h is the height above the ground
  stone:`float big=wzF(vec2(u,h)*.16),mid=wzF(vec2(u,h)*.9+20.),fine=wzN2(vec2(u,h)*5.5);
    float run=wzF(vec2(u*1.7,h*.09+5.)),foot=1.-smoothstep(.2,3.4+2.2*mid,h);
    c*=mix(.62,1.13,smoothstep(.25,.75,big));c*=mix(vec3(1.07,1.0,.90),vec3(.93,.98,1.03),smoothstep(.35,.7,mid));
    c*=1.-.42*smoothstep(.56,.80,run)*side;c*=mix(1.,.62,foot*side*(.55+.6*big));
    c=mix(c,vec3(.075,.082,.032)*(.6+.9*fine),side*smoothstep(.62,.86,mid*.75+foot*.42+fine*.12-.04)*.62);
    c=mix(c,vec3(.075,.10,.035)*(.6+.9*fine),(1.-side)*smoothstep(.42,.72,mid)*.6);`,
  plaster:`float big=wzF(vec2(u,h)*.35),mid=wzF(vec2(u,h)*1.6+9.),run=wzF(vec2(u*2.6,h*.16)),foot=1.-smoothstep(.1,1.5+1.3*mid,h);
    c*=mix(.80,1.06,smoothstep(.25,.75,big));c*=1.-.26*smoothstep(.55,.82,run)*side;c*=mix(vec3(1.),vec3(.58,.57,.50),foot*side*.8);`,
  roof:`float big=wzF(q.xz*.28+h*.3),mid=wzF(q.xz*1.3+h*1.1+4.),fine=wzN2(q.xz*7.+h*7.);
    c*=mix(.62,1.12,smoothstep(.25,.75,big));c=mix(c,vec3(.10,.115,.045)*(.6+.9*fine),smoothstep(.60,.82,mid)*.55);c*=mix(.86,1.08,fine);`,
  rock:`float mid=wzF(q.xz*.8+h*.7),fine=wzN2(q.xz*6.+h*5.);c*=mix(.7,1.1,mid);c=mix(c,vec3(.06,.085,.025)*(.6+.9*fine),smoothstep(.45,.7,mid)*smoothstep(.1,.7,wzN.y)*.85);`};
// old glass: every small pane sits a hair out of true, so each catches a different piece of sky; darkness behind it
const PANE=`{float px=abs(wzN.x)>abs(wzN.z)?wzP.z:wzP.x;vec2 pc=floor(vec2(px*2.6,wzP.y*2.9));vec3 t=vec3(wzH(pc)-.5,wzH(pc+31.)-.5,wzH(pc+57.)-.5);float wv=wzN2(vec2(px,wzP.y)*9.)-.5;
      normal=normalize(normal+(t*.085+vec3(wv,wv*.7,0.)*.05));}`;
// leaded lights: diamond quarries in a lead net, deep greens and golds with a few reds, the colour the light takes at night too
const LEAD=`{vec2 g=vec2(u*3.1+h*2.3,u*3.1-h*2.3);vec2 id=floor(g),f=fract(g);float lead=smoothstep(.03,.085,min(min(f.x,1.-f.x),min(f.y,1.-f.y))),k=wzH(id+3.);
      vec3 j=k<.34?vec3(.02,.20,.10):k<.56?vec3(.05,.30,.24):k<.76?vec3(.46,.27,.05):k<.88?vec3(.34,.03,.04):vec3(.42,.42,.34);wzJ=mix(vec3(.02),j*(.7+.6*wzN2(g*3.)),lead);c=wzJ*.55+.012;}`;
// a curtain hangs in folds a hand wide, uneven, gathered a little toward the rail (they were flat boards behind the glass, 2026-12-25)
const DRAPE=`{float a=u*38.+1.6*sin(u*7.3)+.35*sin(h*1.9+u*3.),f=.5+.5*sin(a);c*=mix(.42,1.12,f*(.45+.55*f))*(.9+.1*sin(a*.37+1.));}`;
export function weather(m){const k=KIND(m.name.split('.')[0]);if(!k||m.userData.weather)return;m.userData.weather=k;const was=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.onBeforeCompile=(s,r)=>{if(was)was.call(m,s,r);
    s.vertexShader='varying vec3 wzP;varying vec3 wzN;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 w=vec4(transformed,1.);vec3 n=objectNormal;
      #ifdef USE_BATCHING
        w=batchingMatrix*w;n=mat3(batchingMatrix)*n;
      #endif
      #ifdef USE_INSTANCING
        w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
      #endif
      wzP=(modelMatrix*w).xyz;wzN=normalize(mat3(modelMatrix)*n);}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+HEAD).replace('#include <color_fragment>',`#include <color_fragment>
      {vec3 q=mod(wzP,1024.),c=diffuseColor.rgb;float h=wzP.y,side=1.-smoothstep(.45,.8,abs(wzN.y)),u=abs(wzN.x)>abs(wzN.z)?q.z:q.x;${k==='home'?'':k==='drape'?DRAPE:k==='pane'?'c=vec3(.012,.014,.016)+.02*wzF(vec2(u,h)*1.3);':k==='leaded'?LEAD:BODY[k]}diffuseColor.rgb=c;}`);
    if(k==='pane'||k==='leaded')s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+PANE);
    // somebody is home behind some of these curtains and not behind others, one floor at a time; no two rooms the same lamp, brighter low in the window where the lamp stands
    if(k==='home')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {float u=abs(wzN.x)>abs(wzN.z)?wzP.z:wzP.x,fl=floor((wzP.y-.7)/3.05),f=fract((wzP.y-.7)/3.05),n=wzN2(vec2(u*.31+fl*17.3,fl*5.1+floor((wzP.x+wzP.z)*.012)*3.7)),t=wzH(vec2(floor(u*.22+fl*3.),fl+9.));
      totalEmissiveRadiance*=smoothstep(.47,.53,n)*mix(1.15,.55,f)*mix(vec3(1.,.80,.52),t>.8?vec3(.62,.78,1.15):vec3(1.08,.92,.72),t);}`);
    if(k==='leaded')s.fragmentShader=s.fragmentShader.replace('void main() {','vec3 wzJ=vec3(0.);\nvoid main() {').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance=(emissive.r+emissive.g+emissive.b)*wzJ*2.2;');};
  if(k==='pane'||k==='leaded'){m.roughness=.07;m.envMapIntensity=1.5;}
  m.customProgramCacheKey=()=>(key?key.call(m):'')+'|wz-'+k;m.needsUpdate=true;}
