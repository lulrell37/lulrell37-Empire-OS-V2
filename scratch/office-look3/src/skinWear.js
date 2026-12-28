// Underwear, bras and tights cut out of the body itself (human.js layer): plain data for each cut, one small shader for all of them, so they fit every shape there is.
// under: [top over the hip, front slope, back slope, back width, front width, drop below the crotch, band height]; bra: [below the bust, neck, curve, V, strap x, strap half-width, back height]; legs: [top, 'waist'|'thigh']
// p = pattern: 0 cotton, 1 lace trim, 2 satin, 3 ribbed, 4 sport with a plain band, 5 dots, 6 check, 7 sheer, 8 net, 9 sheer with stars, 10 opaque knit
const u=(label,c,p,cut='f',tags='')=>({slot:'under',base:'briefs',label,c,p,cut,tags,t:6}),b=(label,c,p,tags='')=>({slot:'bra',base:'bra',label,c,p,cut:'f',tags,t:7}),l=(label,top,p,cut='f',tags='everyday party formal cold')=>({slot:'socks',base:'socks',label,c:[top],p,cut,tags,t:8});
export const LAYERS={
  under_full:u('Full briefs',[.055,1.0,.5,.03,.03,.012,.012],0),under_bikini:u('Bikini briefs',[.022,1.15,.8,.03,.03,.012,.012],0),under_high:u('High-waist briefs',[.15,1.25,.6,.03,.03,.012,.016],3),under_boy:u('Boyshorts',[.035,.22,.16,.03,.03,.03,.022],0),
  under_lace:u('Lace-trim briefs',[.03,1.1,.62,.03,.03,.012,.016],1),under_satin:u('Satin briefs',[.03,1.1,.6,.03,.03,.012,.012],2),under_sport:u('Sport briefs',[.04,.95,.6,.03,.03,.012,.03],4),under_dots:u('Dotted briefs',[.03,1.1,.6,.03,.03,.012,.012],5),
  under_thong:u('Thong',[.035,1.15,5.5,.014,.03,.012,.022],0),under_lace_thong:u('Lace-trim thong',[.04,1.15,5.5,.014,.03,.012,.028],1),under_gstring:u('G-string',[.04,1.3,16,.006,.027,.012,.008],0),
  under_men:u('Briefs','' ,4,'m'),under_trunks:u('Boxer briefs','',4,'m'),under_boxers:u('Trunks, check','',6,'m'),
  bra_tee:b('T-shirt bra',[.105,.03,1.2,0,.088,.0085,.05],0),bra_balcony:b('Balconette bra',[.1,.018,.6,0,.108,.0075,.05],2),bra_lace:b('Lace-trim bra',[.105,.022,1.6,.1,.092,.0065,.05],1),bra_lette:b('Bralette',[.115,-.022,0,.75,.082,.006,.055],1),
  bra_strapless:b('Strapless bra',[.1,.02,1.4,0,.09,0,.06],0),bra_satin:b('Satin bra',[.105,.022,1.4,.05,.09,.007,.05],2),bra_rib:b('Ribbed bralette',[.12,.02,1.6,.1,.088,.012,.075],3),bra_sport2:b('Sport bra with band',[.125,.045,3,0,.085,.019,.1],4,'gym'),bra_dots:b('Dotted bra',[.105,.024,1.4,.03,.09,.007,.05],5),
  tights_sheer:l('Sheer tights','waist',7),tights_black:l('Opaque tights','waist',10,'f','cold everyday work'),tights_net:l('Fishnet tights','waist',8,'f','party'),tights_star:l('Star tights','waist',9,'f','party'),
  thigh_sheer:l('Thigh-highs, sheer','thigh',7,'f','party formal'),thigh_knit:l('Thigh-high socks','thigh',10,'f','everyday cold party'),
};
Object.assign(LAYERS.under_men,{c:[.045,.85,.45,.045,.045,.02,.028]});Object.assign(LAYERS.under_trunks,{c:[.05,0,0,.2,.2,.11,.032]});Object.assign(LAYERS.under_boxers,{c:[.055,0,0,.2,.2,.13,.028]});
export const NAMES=Object.fromEntries(Object.entries(LAYERS).map(([k,o])=>['@'+k,[o.slot,o.label,o.cut==='m'||o.cut==='f'?o.cut:'any',o.tags]]));
// worn together with one tap
const s=(label,col,under,bra)=>({label,for:'f',wear:{under:{id:'@'+under,color:col},bra:{id:'@'+bra,color:col}}});
export const SETS={
  set_cotton:s('Cotton set','#e9e4da','under_bikini','bra_tee'),set_lace:s('Lace-trim set','#17171a','under_lace','bra_lace'),set_red:s('Red lace-trim set','#8e1c27','under_lace_thong','bra_lette'),set_satin:s('Satin set','#d9b7b4','under_satin','bra_satin'),
  set_rib:s('Ribbed set','#8b8f86','under_high','bra_rib'),set_sport:s('Sport set','#2b2d33','under_sport','bra_sport2'),set_dots:s('Dotted set','#28517f','under_dots','bra_dots'),set_blush:s('Balconette and thong set','#6e1f28','under_thong','bra_balcony'),
};
// the rest of the sets: sleep and house, both sexes (cut in tailor.mjs)
const w2=(label,f,wear)=>({label,for:f,wear});
Object.assign(SETS,{set_pj_satin:w2('Satin pyjamas','any',{top:{id:'t_pj_satin_top'},bottom:{id:'t_pj_satin_trousers'}}),set_pj_check:w2('Flannel pyjamas','any',{top:{id:'t_pj_check_top'},bottom:{id:'t_pj_check_trousers'}}),set_cami:w2('Cami and sleep shorts','f',{top:{id:'t_satin_cami'},bottom:{id:'t_satin_shorts'}}),set_sweats:w2('Sweatshirt and joggers','any',{top:{id:'t_sweatshirt'},bottom:{id:'t_joggers'}})});
// grown-up underwear is never offered to a child or worn by one
export const grownOnly=id=>{const L=LAYERS[id.replace('@','')];return !!L&&(L.t!==8||L.p!==10);};
export const isSheer=L=>L&&L.p>=7&&L.p<=9;
// how high and low on the body a cut can reach (for the triangles worth drawing)
export const reachOf=(L,M)=>L.t===6?[M.crotch-L.c[5]-.12,M.hip+L.c[0]+.08]:L.t===7?[M.chest-L.c[0]-.05,M.shoulder+.12]:[-1,(L.c[0]==='waist'?M.waist:M.crotch-.075)+.08];
export function uniforms(THREE,L,M,H){const c=L.c,o={uLT:{value:L.t},uPt:{value:L.p},uP:{value:new THREE.Vector4()},uQ:{value:new THREE.Vector4()},uLg:{value:new THREE.Vector4()}};
  if(L.t===6){o.uP.value.set(c[0],c[1],c[2],c[3]);o.uQ.value.set(c[4],c[5],c[6],0);}else if(L.t===7){o.uP.value.set(c[0],c[1],c[2],c[3]);o.uQ.value.set(c[4],c[5],c[6],0);}
  else{o.uP.value.x=c[0]==='waist'?M.waist-.015:M.crotch-.075;const X=H.A.rest,mean=y=>{let a=0,z=0,n=0;for(let i=0;i<13380;i++)if(X[i*3]>0&&X[i*3]<.27&&Math.abs(X[i*3+1]-y)<.012){a+=X[i*3];z+=X[i*3+2];n++;}return n?[a/n,z/n]:[.1,0];},t=mean(M.crotch-.06),b=mean(M.ankle+.05);o.uLg.value.set(t[0],t[1],b[0],b[1]);}
  return o;}
export const LAYER_GLSL=`uniform float uLT;uniform float uPt;uniform vec4 uP;uniform vec4 uQ;uniform vec4 uLg;
float cutl(){float x=abs(vR.x),y=vR.y,z=vR.z,d;
 if(uLT<6.5){float top=uHip+uP.x,b=smoothstep(.022,-.018,z),lf=max(0.,x-uQ.x)*uP.y,lb=max(0.,x-uP.w)*uP.z,leg=uCr-uQ.y+mix(lf,lb,b);d=min(max(y-top,leg-y),max(y-top,top-uQ.z-y));}
 else if(uLT<7.5){float low=uCh-uP.x,xn=min(x,.104),nk=uCh+uP.y+xn*xn*uP.z+x*uP.w-max(0.,x-.104)*(1.7+uP.w),f=max(low-y,min(y-nk,9.)),bk=max(low-y,y-low-uQ.z),st=uQ.y>0.?max(abs(x-uQ.x)-uQ.y,max(low-y,y-uSh-.2)):9.;d=min(z>.025?max(f,x-(.135+max(0.,uCh+.05-y)*.9)):bk,st);if(z>.025)d=min(d,max(bk,.12-x));}
 else d=y-uP.x;
 d=max(d,x-.30);/* never on a hand hanging at the same height */
 if(uPt>.5&&uPt<1.5)d+=.0022*abs(sin((vR.x+vR.y*.8+vR.z)*430.));
 return d;}
float hs2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
export const LAYER_PAINT=`float cd=cutl();if(cd>0.)discard;{vec3 c0=uCol;float a1=atan(vR.x,vR.z-.03)*.165;vec2 th=vec2(a1,vR.y);
 if(uLT>7.5){float k=clamp((uCr-vR.y)/max(.1,uCr-uAn),0.,1.);vec2 q=mix(uLg.xy,uLg.zw,k);float r=mix(.085,.045,k);float w=smoothstep(uCr+.05,uCr-.02,vR.y);th.x=mix(a1,atan(abs(vR.x)-q.x,vR.z-q.y)*.07,step(.5,w));}
 float kn=.5+.5*sin(th.x*3200.)*sin(th.y*3200.),hem=smoothstep(-.012,-.0105,cd);
 if(uPt<.5)c0*=.84+.22*kn;
 else if(uPt<1.5){float tr=smoothstep(-.019,-.017,cd);vec2 g=th/.0105;vec2 f=fract(g)-.5;float an=atan(f.y,f.x),fl=smoothstep(.02,-.02,length(f)-.30-.13*cos(an*5.)),dt=smoothstep(.03,.0,abs(length(f)-.16));c0*=mix(.86+.16*kn,mix(.52,1.12,fl)-.25*dt*fl,tr);}
 else if(uPt<2.5)c0*=.96+.06*n3s(vR*26.);
 else if(uPt<3.5)c0*=.70+.32*smoothstep(-.9,.6,cos(th.x*1500.));
 else if(uPt<4.5){float bd=uLT<6.5?smoothstep(-.0005,.0005,vR.y-(uHip+uP.x-uQ.z)):smoothstep(.0005,-.0005,vR.y-(uCh-uP.x+.026));vec3 e=mix(c0,vec3(1.)-c0*.8,.18)*(.72+.3*smoothstep(-.6,.6,sin(vR.y*2600.)));c0=mix(c0*(.84+.22*kn),e,bd);}
 else if(uPt<5.5){vec2 g=th/.017;g.x+=.5*mod(floor(g.y),2.);c0=mix(c0*(.86+.18*kn),vec3(.82,.80,.76),smoothstep(.17,.13,length(fract(g)-.5)));}
 else if(uPt<6.5){vec2 g=abs(fract(th/.034)-.5);float t=step(.25,g.x)*.5+step(.25,g.y)*.5;c0=mix(c0,mix(c0*.28,vec3(.75,.73,.70),.15),t)*(.86+.18*kn);}
 else if(uPt<7.5||uPt>8.5&&uPt<9.5){float ed=1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),band=smoothstep(-.045,-.0445,cd);float al=mix(.50,.93,pow(ed,1.6));al=mix(al,.95,band);if(uPt>8.5){vec2 g=th/.030;g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float an=atan(f.x,f.y);float st=length(f)*(1.+.42*cos(an*5.+3.14159));al=mix(al,.97,smoothstep(.17,.14,st));}diffuseColor.a*=al;}
 else if(uPt<8.5){vec2 g=vec2(th.x+th.y*.62,th.x-th.y*.62)/.0125;vec2 f=abs(fract(g)-.5);vec2 w=fwidth(g)*.75+.0001;vec2 e=smoothstep(.5-.075-w,.5-.075+w*.3,f);float ln=max(e.x,e.y);float far=clamp(max(w.x,w.y)*1.6,0.,1.);ln=mix(ln,.27,far);ln=max(ln,smoothstep(-.03,-.0295,cd));diffuseColor.a*=ln;}
 else c0*=.80+.2*smoothstep(-.8,.6,cos(th.x*2100.))+.06*kn;
 diffuseColor.rgb=c0*mix(1.,.74,hem*step(-.0115,cd)*(1.-smoothstep(-.0105,-.0085,cd)));}`;
