// Every piece tailor.mjs makes. {is:[slot,name,cut for,worn for], of: the free garment it is cut from, sex, stuff + its options, cut:[(w,b)=>keep if >0], fat: metres thicker, raise, sew, layers}
import {hex,dim,mix,sm,cl,wrap,fbm} from './tailor-cloth.mjs';
const E='everyday',at=(v,a,w=.0)=>v-a-w,W='#e9e4d6',GOLD=hex('#c59a4c'),STEEL=hex('#b9bcc2'),TAN=hex('#c98b45');
// ---- the sewing that jackets, shirts and trousers share
const mid=(b,t)=>b.waist+(b.chest-b.waist)*t;
function coatSew(o={}){const st=hex(o.thread||'#1a1512'),btn=hex(o.button||'#2a211b');return(q,w,b,S)=>{const {x,y,ax}=w,g=o.gap||0;
  if(w.arm){const L=w.sl*w.len;S.seam(q,L-.02,.8);if(o.cuff!==0){const c=L-(w.len*(o.cuffAt||.93));S.seam(q,c,.9);S.stitch(q,c-.006,w.aa*.04,st);}if(o.stripe){const t=Math.abs(Math.abs(wrap(w.aa-(o.side??0),6.2832))*.052-.012);if(t<.005)q.c=hex(o.stripe);}return;}
  if(w.front){if(!g){S.seam(q,x-.018,1);S.stitch(q,x-.024,y,st);if(o.zip)S.zip(q,x,y,hex(o.zip),hex(o.tape||'#1b1b1d'));else if(o.buttons!==0){const p=o.pitch||.085,t=wrap(y-b.chest,p);if(y>(o.lo||b.hip-.04)&&y<b.chest+.13)S.button(q,x,t,o.br||.0085,btn,o.metal);if(o.double&&y<b.chest+.02)S.button(q,ax-.075,t,o.br||.0085,btn,o.metal);}}
    else{const e=ax-g;S.stitch(q,e-.008,y,st);if(o.zip&&e<.012)S.zip(q,e-.004,y,hex(o.zip),hex(o.tape||'#1b1b1d'),.007);else if(o.buttons!==0&&x>0){S.button(q,e-.016,wrap(y-b.chest,.085),o.br||.0085,btn,o.metal);}}
    if(o.yoke){const l=y-(b.chest+.055);S.seam(q,l,1);S.stitch(q,l-.004,x,st);const v=Math.abs(ax-.045-(b.chest+.055-y)*-.03);if(y<b.chest+.055&&y>b.hip)for(const e of [.045+(b.chest-y)*.02,.115-(b.chest-y)*.03]){S.seam(q,ax-e,.7);S.stitch(q,ax-e-.004,y,st);}}
    if(o.chest){const px=ax-.108,py=y-(b.chest-.005),d=S.rect(px,py,.070,.085,.006),f=S.rect(px,py-.030,.074,.030,.004);S.edge(q,d,.0012);S.stitch(q,d-.003,px+py,st);S.edge(q,f,.0016);S.stitch(q,f-.003,px+py,st);S.button(q,px,py-.026,.0065,btn,o.metal);}
    if(o.pocket){const px=ax-(o.px||.085),py=y-(o.py?o.py(b):b.waist-.045);if(o.pocket==='flap'){const f=S.rect(px,py,.115,.045,.006);S.edge(q,f,.0018);S.stitch(q,f-.004,px,st);}else if(o.pocket==='welt'){const r=px*.9+py*.35,s2=py-px*.55,f=S.rect(r,s2,.02,.12,.003);S.edge(q,f,.0016);S.stitch(q,f-.003,s2,st);}else{const f=S.rect(px,py-.02,.12,.13,.012);S.edge(q,f,.0016);S.stitch(q,f-.004,px+py,st);}}}
  else{if(o.yoke||o.backseam)S.seam(q,o.yoke?y-(b.chest+.06):x,1);if(o.yoke)S.stitch(q,y-(b.chest+.056),x,st);}
  if(o.band){const e=y-o.band(b);S.seam(q,e,1);S.stitch(q,e+.005,w.ta*.16,st);}if(o.belt){const e=Math.abs(y-(b.waist+.005))-.021;if(e<0){q.c=dim(q.c,.92);}S.seam(q,e,1);S.stitch(q,e+.005,w.ta*.16,st);if(w.front&&ax<.035){const r=S.rect(x,y-b.waist-.005,.058,.052,.006),i=S.rect(x,y-b.waist-.005,.040,.034,.003);if(r>0&&i<0){q.c=hex(o.buckle||'#6b4d2e');q.h+=.003;q.r=.4;}}}
};}
function jeanSew(o={}){const st=hex(o.thread||'#c08a45'),pale=hex(o.pale||'#cdd9e4');return(q,w,b,S)=>{const {x,y,ax}=w,top=o.top?o.top(b):b.hip+.075,band=y-(top-.038);S.seam(q,band,1);S.stitch(q,band-.004,w.ta*.16,st);S.stitch(q,band+.004,w.ta*.16,st);
  if(w.out){S.seam(q,w.side+.004,.8);S.stitch(q,w.side+.009,y,st);}else S.seam(q,w.side,.8);if(!w.leg){if(w.front){if(y<top-.03&&y>b.crotch){S.seam(q,x,.9);const J=x-.034+Math.max(0,b.crotch+.055-y)*.7;if(y>b.crotch+.02){S.stitch(q,J,y,st);S.stitch(q,J+.004,y,st);}}if(band<0){const d=Math.hypot(ax-.155,(y-top+.035)*1.05)-.075;S.seam(q,d,1);S.stitch(q,d-.004,w.ta*.2,st);S.stitch(q,d-.009,w.ta*.2,st);if(Math.hypot(ax-.083,y-top+.047)<.0035){q.c=TAN;q.m=.8;q.r=.35;}}if(band>0)S.button(q,x,band-.019,.0095,hex(o.stud||'#b98a4c'),true);}
    else{S.seam(q,x,.9);const Y=y-(top-.075+ax*.14);S.seam(q,Y,.9);S.stitch(q,Y+.004,x,st);const px=ax-.078,py=y-(top-.128),d=Math.min(S.rect(px,py,.115,.11,.006),.066-Math.abs(px)*.32+py);S.edge(q,d,.0014);S.stitch(q,d-.003,px+py,st);S.stitch(q,d-.008,px+py,st);if(band>0&&Math.abs(wrap(x,.11))<.006)q.h+=.002;}}
  else{const e=Math.abs(w.la);
    if(o.cargo&&w.out){const px=-w.side*1.15,py=y-(b.knee+.115),d=S.rect(px,py,.135,.155,.01),f=S.rect(px,py-.068,.142,.045,.006);if(y>b.knee){S.edge(q,d,.0028);S.stitch(q,d-.004,px+py,st);S.seam(q,d>0?px:9,.6);S.edge(q,f,.0026);S.stitch(q,f-.004,px,st);}}
    if(o.rips&&Math.abs(w.la)<1.25)for(const [s,dy,rx,ry] of o.rips)if(w.s===s)S.rip(q,w.la*.08,y-(b.knee+dy),rx,ry,s*3+dy*50,pale);}
  if(o.hem){const h=y-o.hem(b);S.seam(q,h,.8);}};}
const knitSew=(o={})=>(q,w,b,S)=>{const rib=()=>{const k=Math.cos(q.u/.0052*6.283);q.h=.0011*sm(-1,1,k);q.c=dim(hex(o.trim||o.color),.74+.24*sm(-.8,.6,k));};if(w.arm){if(w.sl>(o.cuffAt||.9))rib();else if(w.sl<.02&&w.sl>0)S.seam(q,w.sl*w.len,.6);}else if(w.y<o.lo(b)+.055)rib();else if(w.y>b.neck-.03&&o.neck!==0)rib();
  if(o.front&&w.front&&!w.arm){const g=o.gap||0,e=w.ax-g;if(e<.026){rib();if(w.x>0||!g)S.button(q,g?e-.013:w.x,wrap(w.y-b.chest,.08),.009,hex(o.button||'#5b4632'));}}};
const open=(g,flare=0)=>(w,b)=>w.arm?1:Math.max(w.ax-(g+Math.max(0,b.chest-w.y)*flare),(.012-w.side)*1.4);
const TEE=(color='#f0eee8',k={})=>({of:'tee',sex:'m',stuff:'jersey',color,fold:.7,...k}),below=(f)=>(w,b)=>w.y-f(b),above=f=>(w,b)=>f(b)-w.y,sleeve=t=>w=>w.arm?t-w.sl:1;
// the shirt under an open jacket: only the part that shows, a little inside it
const UNDER=(color,g=.05,fl=.1,lo=b=>b.hip+.01)=>({...TEE(color),fat:-.004,cut:[(w,b)=>w.arm?-1:Math.min(w.side-.0,g+Math.max(0,b.chest-w.y)*fl+.02+Math.max(0,w.y-b.chest-.04)*.5-w.ax),(w,b)=>w.y-lo(b)]});
const jacket=(name,tags,o)=>({is:['top',name,o.cutFor||'any',tags],sex:'m',layers:[UNDER(o.under,o.gap,o.flare,b=>b.hip+(o.len??0)+.012),{of:'button_down',sex:'m',fold:.35,fat:.013,...o,fat:(w,b)=>(typeof o.fat==='number'?o.fat:.013)+(w.arm||!w.front?0:.009*Math.max(0,1-Math.abs(w.ax-(o.gap??.05)-Math.max(0,b.chest-w.y)*(o.flare??.1))/.06)),cut:[open(o.gap??.05,o.flare??.1),below(b=>b.hip+(o.len??.0)),...(o.cut||[])],sew:coatSew({gap:o.gap??.05,...o})}]});
const jeans=(name,tags,of,sex,o)=>({is:['bottom',name,'any',tags],of,sex,stuff:'denim',fold:.35,...o,sew:jeanSew(o)});
const lo_m=b=>b.hip-.005;
export const LIST={
  // ---- jackets and coats
  t_denim_jacket:jacket('Denim jacket',E+' party cold',{stuff:'denim',color:'#3a5578',thread:'#c98b45',button:'#b98a4c',metal:1,yoke:1,chest:1,band:b=>b.hip+.045,len:.005}),
  t_black_denim_jacket:jacket('Black denim jacket',E+' party cold',{stuff:'denim',color:'#1d1f24',pale:'#6a6f78',thread:'#4a4d55',button:'#9a9da4',metal:1,yoke:1,chest:1,band:b=>b.hip+.045,len:.005,under:'#d8d6d0'}),
  t_leather_jacket:jacket('Leather jacket','party cold '+E,{stuff:'leather',color:'#15110f',zip:'#c9ccd2',pocket:'welt',band:b=>b.hip+.05,len:.01,yoke:0,rough:.42,under:'#8d8f94'}),
  t_brown_leather_jacket:jacket('Brown leather jacket','party cold '+E,{stuff:'leather',color:'#4a2a18',worn:.3,zip:'#b7a06b',pocket:'welt',band:b=>b.hip+.05,len:.01,rough:.46}),
  t_varsity:jacket('Varsity jacket',E+' party cold',{stuff:'wool',color:'#6e1f28',pocket:'welt',buttons:1,metal:1,button:'#d9d9d6',br:.0095,band:b=>b.hip+.045,parts:[[w=>w.arm&&w.sl<.92,'leather',{color:'#e6dfd0'}],[(w,b)=>w.arm&&w.sl>=.92||!w.arm&&(w.y<b.hip+.045||w.y>b.neck-.01),'rib',{color:'#6e1f28'}]]}),
  t_track_jacket:jacket('Track jacket','gym '+E+' cold',{stuff:'satin',color:'#1d2740',gap:.02,flare:.06,zip:'#d9dade',stripe:'#f2f1ed',pocket:'welt',rough:.55,band:b=>b.hip+.04}),
  t_puffer:jacket('Puffer jacket','cold '+E,{stuff:'puffer',color:'#17181b',gap:.02,flare:.05,fat:.026,zip:'#2b2c30',buttons:0,cuff:0,len:-.005}),
  t_puffer_red:jacket('Red puffer','cold '+E,{stuff:'puffer',color:'#a31f25',gap:.02,flare:.05,fat:.026,zip:'#2b2c30',buttons:0,cuff:0,len:-.005,under:'#1b1b1e'}),
  t_suede_shearling:jacket('Shearling jacket','cold '+E,{stuff:'suede',color:'#8a5a34',gap:.045,fat:.018,pocket:'welt',button:'#3b2414',br:.012,parts:[[(w,b)=>w.arm&&w.sl>.9||!w.arm&&(w.y<b.hip+.03||w.y>b.neck-.02||w.front&&w.ax<.075+(b.chest-w.y)*.1),'shearling',{color:'#e9dfcd'}]]}),
  // ---- knitwear
  t_big_knit:{is:['top','Chunky cable knit','any','cold '+E+' sleep'],of:'long_sleeve',sex:'m',fat:.012,stuff:'knit',cable:1,gauge:.0085,color:'#e3d8c3',fold:.35,sew:knitSew({color:'#e3d8c3',lo:b=>b.hip})},
  t_zip_cardigan:{is:['top','Button cardigan','any','cold work '+E],sex:'m',layers:[UNDER('#f0eee8',.028,.12),{of:'long_sleeve',sex:'m',fat:.012,stuff:'knit',color:'#5a4634',fold:.35,cut:[open(.028,.12),above(b=>b.neck+.0)],sew:knitSew({color:'#5a4634',front:1,gap:.028,lo:b=>b.hip})}]},
  t_stripe_knit:{is:['top','Striped sweater','any',E+' cold'],of:'long_sleeve',sex:'m',fat:.006,stuff:'stripe',color:'#23304d',color2:'#ece6d8',pitch:.075,fold:.5,sew:knitSew({color:'#23304d',lo:b=>b.hip})},
  // ---- tees
  t_stripe_tee:{is:['top','Striped T-shirt','any',E+' hot'],of:'tee',sex:'m',stuff:'stripe',color:'#f1eee6',color2:'#1c1d22',pitch:.042,thick:.34,fold:.8},
  t_boxy_tee:{is:['top','Boxy heavy T-shirt','any',E+' gym hot sleep'],of:'tee',sex:'m',fat:w=>w.arm?.02:.018,stuff:'jersey',color:'#6f6a60',fold:.8},
  t_mesh_long:{is:['top','Mesh long sleeve','any','party'],of:'long_sleeve',sex:'m',under:0,stuff:'mesh',color:'#131316',gauge:.0062,hole:.38,fold:0,sew:(q,w,b)=>{if(w.arm?w.sl>.96:w.y<b.hip+.012||w.y>b.neck-.012){q.a=1;}}},
  t_jersey:{is:['top','Basketball jersey','any','gym hot '+E],of:'sleeveless_tee',sex:'m',fat:.01,stuff:'mesh',color:'#1d2f6f',gauge:.005,hole:.0,fold:.5,sew:(q,w,b,S)=>{const h=Math.hypot(wrap(q.u,.005),wrap(q.v,.005));q.c=dim(q.c,h<.0012?.62:1);if(!w.arm){const side=w.ax>.1&&w.y<b.chest+.02?Math.abs(w.side):9;if(side<.022)q.c=hex('#f0efe9');if(side>.022&&side<.028)q.c=hex('#d8a02c');}}},
  // ---- trousers
  t_baggy_jeans:jeans('Baggy jeans',E+' party','work_pants','m',{color:'#40597c',wear:.7,fat:(w,b)=>w.leg?.022:.008}),
  t_ripped_jeans:jeans('Ripped jeans',E+' party','straight_jeans','m',{color:'#4a668a',wear:.8,rips:[[1,.015,.052,.03],[-1,.03,.045,.022],[-1,.16,.04,.016],[1,.2,.035,.012]]}),
  t_black_ripped:jeans('Black ripped jeans',E+' party','straight_jeans','m',{color:'#1b1c20',pale:'#7a7d84',thread:'#3a3c42',wear:.35,stud:'#8f9299',rips:[[1,.0,.05,.026],[-1,.02,.05,.03]]}),
  t_wide_ripped:jeans('Ripped wide-leg jeans',E+' party hot','wide_leg_pants','f',{color:'#6f89a6',wear:.7,top:b=>1.055,rips:[[1,.02,.055,.028],[-1,.05,.05,.024],[-1,.2,.04,.014]]}),
  t_cargo:{is:['bottom','Cargo trousers','any',E+' work cold'],of:'work_pants',sex:'m',fat:(w,b)=>w.leg?.012:.004,stuff:'plain',color:'#6b6547',fold:.6,sew:jeanSew({cargo:1,thread:'#4c4730',stud:'#3b3624'})},
  t_camo_cargo:{is:['bottom','Camo cargo trousers','any',E+' work cold'],of:'work_pants',sex:'m',fat:(w,b)=>w.leg?.012:.004,stuff:'camo',fold:.6,sew:jeanSew({cargo:1,thread:'#3a3a28',stud:'#3b3624'})},
  t_denim_shorts:{is:['bottom','Denim shorts, long','any','hot '+E],of:'work_pants',sex:'m',fat:.008,cut:[(w,b)=>w.y-(b.knee+.03)],stuff:'denim',color:'#536f92',wear:.6,fold:.35,sew:jeanSew({hem:b=>b.knee+.055})},
  t_hoop_shorts:{is:['bottom','Basketball shorts','any','gym hot '+E],of:'work_pants',sex:'m',fat:.014,cut:[(w,b)=>w.y-(b.knee+.02)],stuff:'satin',color:'#1d2f6f',rough:.6,fold:.7,sew:(q,w,b,S)=>{const side=w.out?Math.abs(w.side):9;if(side<.02)q.c=hex('#f0efe9');else if(side<.027)q.c=hex('#d8a02c');S.seam(q,w.y-(b.hip+.04),1);}},
  t_joggers:{is:['bottom','Joggers','any','gym sleep '+E+' cold'],of:'work_pants',sex:'m',stuff:'jersey',color:'#85888d',fold:.8,sew:(q,w,b,S)=>{const k=Math.cos(q.u/.0055*6.283);if(w.y<b.ankle+.05||w.y>b.hip+.045){q.h=.001*sm(-1,1,k);q.c=dim(q.c,.8+.2*sm(-.8,.6,k));}if(w.front&&w.y<b.hip+.05&&!w.leg){const d=w.ax-(.115+(b.hip+.05-w.y)*.3);S.seam(q,d,.9);}if(w.front&&!w.leg&&w.y>b.hip-.055&&w.y<b.hip+.05&&Math.abs(w.ax-.018-(b.hip+.05-w.y)*.12)<.0032){q.c=hex('#eceae4');q.h+=.002;}}},
};
