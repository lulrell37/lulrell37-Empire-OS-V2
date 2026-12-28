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
// ---- second lot: sleep and house, coats, dresses, more tops and bottoms
const T=LIST,wv=(w,b,o)=>0,skirtSew=(o={})=>(q,w,b,S)=>{if(o.hem)S.seam(q,w.y-o.hem(b),.8);if(o.zip&&!w.front)S.seam(q,w.x,.7);};
// a pyjama top: a shirt with a round pocket, piping and four buttons
const pj=(o)=>(q,w,b,S)=>{coatSew({gap:0,button:o.button||'#f0ece2',thread:o.thread||o.pipe,pitch:.1,cuffAt:.9})(q,w,b,S);const pipe=d=>{if(Math.abs(d)<.0022){q.c=hex(o.pipe);q.h+=.0009;}};if(w.arm)pipe((w.sl-.9)*w.len);else if(w.front){pipe(w.x+.024);const px=w.x-.085,py=w.y-(b.chest-.0),d=S.rect(px,py,.085,.09,.014);S.edge(q,d,.0009);pipe(S.rect(px,py-.036,.085,.002)*1);if(d>0&&Math.abs(py-.034)<.0024)q.c=hex(o.pipe);}};
const pjLeg=(o)=>(q,w,b,S)=>{if(w.y>b.hip+.045){const k=Math.cos(q.u/.011*6.283);q.h+=.002*k;q.c=dim(q.c,.86+.14*k);}if(Math.abs(w.y-(b.ankle+.05))<.0022)q.c=hex(o.pipe);if(w.front&&!w.leg&&w.y<b.hip+.05&&w.y>b.hip-.04&&Math.abs(w.ax-.012-(b.hip+.05-w.y)*.16)<.0032){q.c=hex(o.pipe);q.h+=.002;}if(w.out)S.seam(q,w.side,.6);};
const CHECK={stuff:'check',color:'#9d2a2f',color2:'#1d2430',line:'#d8cdb6',pitch:.07},SAT='#7d8fb0',long=(name,tags,o)=>jacket(name,tags,o);
const pants=(name,tags,o)=>({is:['bottom',name,'any',tags],of:'work_pants',sex:'m',fold:.6,...o});
Object.assign(T,{
  t_pj_satin_top:{is:['top','Satin pyjama top','any','sleep'],of:'button_down',sex:'m',fat:.004,stuff:'satin',color:SAT,rough:.4,fold:.5,sew:pj({pipe:'#f1ece0'})},
  t_pj_satin_trousers:pants('Satin pyjama trousers','sleep',{stuff:'satin',color:SAT,rough:.4,sew:pjLeg({pipe:'#f1ece0'})}),
  t_pj_check_top:{is:['top','Flannel pyjama top','any','sleep cold'],of:'button_down',sex:'m',fat:.004,...CHECK,fold:.5,sew:pj({pipe:'#1d2430',button:'#e9e2d2'})},
  t_pj_check_trousers:pants('Flannel pyjama trousers','sleep cold',{...CHECK,sew:pjLeg({pipe:'#1d2430'})}),
  t_sleep_shorts:pants('Sleep shorts','sleep hot',{...CHECK,color:'#2f4d6e',cut:[(w,b)=>w.y-(b.crotch-.1)],sew:pjLeg({pipe:'#1d2430'})}),
  t_nightshirt:{is:['full','Long nightshirt','any','sleep'],of:'button_down',sex:'m',skirt:1,fat:.012,cut:[below(b=>b.hip+.006)],long:b=>[b.waist,b.knee+.1,.16],stuff:'stripe',color:'#eef0f3',color2:'#8ea6c4',pitch:.02,thick:.22,fold:.5,sew:pj({pipe:'#5b7596'})},
  t_sweatshirt:{is:['top','Sweatshirt','any','sleep gym cold '+E],of:'long_sleeve',sex:'m',fat:.010,stuff:'jersey',color:'#85888d',fold:.7,sew:knitSew({color:'#85888d',lo:b=>b.hip})},
  t_satin_cami:{is:['top','Satin cami','f','sleep hot party'],of:'v_neck_cami_top',sex:'f',fat:.004,stuff:'satin',color:'#c9a3a0',rough:.38,fold:.5},
  t_satin_shorts:{is:['bottom','Satin sleep shorts','f','sleep hot'],of:'work_pants',sex:'m',fat:.004,cut:[(w,b)=>w.y-(b.crotch-.055)],stuff:'satin',color:'#c9a3a0',rough:.38,fold:.5,sew:(q,w,b)=>{if(w.y>b.hip+.05){const k=Math.cos(q.u/.011*6.283);q.h+=.002*k;q.c=dim(q.c,.86+.14*k);}}},
  t_slip:{is:['full','Slip nightdress','f','sleep party hot'],of:'halter_dress_knee_length',sex:'f',skirt:1,stuff:'satin',color:'#2f3b52',rough:.36,fold:0,fat:.004},
  t_robe_silk:{is:['full','Short silk robe','any','sleep hot'],of:'kimono',sex:'f',skirt:1,stuff:'satin',color:'#6e1f28',rough:.36,fold:.8,cut:[(w,b)=>w.arm?1:w.y-(b.knee+.1)]},
  t_robe_fleece:{is:['full','Fleece robe','any','sleep cold'],of:'kimono',sex:'f',skirt:1,fat:.006,stuff:'shearling',color:'#b9c3cc',fold:.8},
});

// ---- third lot: long coats, suit jackets, tops for women
const coat=(name,tags,o)=>({is:['top',name,'any',tags],sex:'m',skirt:1,layers:[UNDER(o.under,o.gap??.045,.02,b=>b.hip+.0),{of:'button_down',sex:'m',skirt:1,fold:.25,...o,long:b=>[b.waist-.03,o.to(b),o.wide??.16],fat:(w,b)=>(o.fat??.017)+(w.arm||!w.front?0:.008*Math.max(0,1-Math.abs(w.ax-(o.gap??.045))/.06)),cut:[open(o.gap??.045,.02),below(b=>b.hip+.006)],sew:(q,w,b,S)=>{coatSew({gap:o.gap??.045,py:b=>b.waist-.10,px:.1,...o})(q,w,b,S);if(!w.arm&&!w.front&&w.y<b.hip+.02)S.seam(q,w.x,1.2);S.stitch(q,w.arm?9:w.y-o.to(b)-.02,q.u,hex(o.thread||'#1a1512'));}}]});
const below2=(k)=>(w,b)=>w.y-(b.hip+k),suitTop=(name,of,tags,cutAt,o={})=>({is:['top',name,'any',tags],of,sex:'m',keep:1,suit:1,fold:0,cut:[(w,b)=>w.y-(b.hip+cutAt)],...o});
Object.assign(T,{
  t_trench:coat('Trench coat','work cold '+E,{stuff:'plain',color:'#b89f78',to:b=>b.knee+.02,belt:1,double:1,buttons:1,button:'#5a3f27',br:.011,pocket:'welt',yoke:1,thread:'#8d7753',gap:.02}),
  t_overcoat:coat('Check overcoat','work cold formal',{stuff:'wool',color:'#6d6a66',color2:'#2d2c2c',to:b=>b.knee-.0,button:'#1b1a19',br:.012,pocket:'flap',parts:[[()=>true,'check',{color:'#7a746b',color2:'#4a4640',line:'#a4552e',pitch:.085}]],under:'#15161a'}),
  t_camel_coat:coat('Camel wool coat','work cold formal',{stuff:'wool',color:'#a9793f',color2:'#c08f52',to:b=>b.knee+.02,button:'#3b2414',br:.012,pocket:'welt',under:'#f0ece2'}),
  t_leather_coat:coat('Long leather coat','party cold',{stuff:'leather',color:'#14100e',to:b=>b.knee-.12,button:'#1c1816',br:.011,pocket:'welt',rough:.4,under:'#1b1b1e'}),
  t_long_puffer:coat('Long puffer','cold',{stuff:'puffer',color:'#2c3340',to:b=>b.knee+.05,fat:.03,zip:'#22252b',buttons:0,cuff:0,gap:.02,wide:.08}),
  t_suit_jacket:suitTop('Suit jacket, shirt and tie','male_suit_3','formal work',-.115),t_dinner_jacket:suitTop('Dinner jacket and bow tie','suit_with_dinner_jacket','formal party',-.012,{fat:.005,tuck:[1.545,.03]}),
  t_lace_long:{is:['top','Lace long sleeve','any','party'],of:'long_sleeve',sex:'m',stuff:'lace',color:'#141417',fold:0},
  t_corset:{is:['top','Corset','f','party formal'],of:'bandeau_top',sex:'f',fat:.004,stuff:'satin',color:'#1a1a1f',rough:.45,fold:.3,sew:(q,w,b,S)=>{for(const k of [.028,.068,.11]){const e=w.ax-k*(1+Math.max(0,b.chest-w.y-.05)*-.35+(w.y>b.chest?.1:0));S.edge(q,.0035-Math.abs(e),.0016);S.stitch(q,Math.abs(e)-.005,w.y,hex('#5c5c66'));}if(w.front){for(let i=0;i<5;i++){const y=b.waist-.03+i*.045;S.button(q,w.x,w.y-y,.006,hex('#c9ccd2'),1);}S.seam(q,w.x,1);}else S.seam(q,w.x,1);}},
  t_corset_floral:{is:['top','Floral corset','f','party formal hot'],of:'bandeau_top',sex:'f',fat:.004,stuff:'floral',color:'#efe6d8',bloom:.045,fold:.3,sew:(q,w,b,S)=>{for(const k of [.028,.068,.11])S.edge(q,.003-Math.abs(w.ax-k*(1-Math.max(0,b.chest-w.y-.05)*.35)),.0014);S.seam(q,w.x,1);}},
  t_crop_cardigan:{is:['top','Cropped cardigan','f',E+' cold'],of:'long_sleeve',sex:'m',fat:.005,stuff:'knit',color:'#d9a3ae',fold:.3,cut:[(w,b)=>w.arm?1:w.y-(b.waist+.02),(w,b)=>w.arm||!w.front?1:Math.max(w.ax*1.4-(w.y-b.chest-.0),0)*1+(w.y<b.chest?1:0)-.001],sew:(q,w,b,S)=>{knitSew({color:'#d9a3ae',lo:b=>b.waist+.02,front:1,button:'#f2ece0'})(q,w,b,S);}},
  t_graphic_flame:{is:['top','Checkerboard T-shirt','any','party '+E],of:'tee',sex:'m',stuff:'jersey',color:'#18181b',fold:.7,sew:(q,w,b)=>{if(!w.arm&&w.y<b.chest-.02&&w.y>b.chest-.10){const k=(Math.floor(w.ta*.165/.02)+Math.floor(w.y/.02))&1;if(k)q.c=hex('#eceae3');}}},
});

// ---- designer: made-up houses, our own prints
// a border of squares turning into each other, as on old vases, d metres from its line, t along it
const key=(q,d,t,g,f,h=.018)=>{const y=d/h;if(y<0||y>1)return;const c=((t/h)%1+1)%1,X=Math.floor(c*8),Y=Math.floor((1-y)*8);const M=['11111111','00000001','01111101','01000101','01011101','01000001','01111111','00000000'];q.c=M[Y]&&M[Y][X]==='1'?f:g;q.h=M[Y]&&M[Y][X]==='1'?.0005:0;q.r=.36;};
const GD=hex('#d9ae4f'),robeEdge=(g,to)=>(q,w,b,S)=>{const f=GD,G=hex(g);if(w.arm){const e=(1.0-w.sl)*w.len;if(e<.075&&e>-.1){q.c=G;q.h=0;q.r=.4;key(q,e-.028,w.aa*.09,G,f,.022);if(Math.abs(e-.022)<.0015||Math.abs(e-.056)<.0015)q.c=f;}return;}const e=w.y-to(b);if(e<.10){q.c=G;q.h=0;q.r=.4;key(q,e-.03,q.u,G,f,.03);if(Math.abs(e-.022)<.002||Math.abs(e-.068)<.002)q.c=f;}};
const V_=[[-.62,.55,-.08,-.6],[-.08,-.6,.12,-.08],[-.12,.55,.36,-.6],[.36,-.6,.66,.55]],BQ=(g,o={})=>({stuff:'baroque',color:g,rough:.38,...o}),MG={stuff:'monogram',mark:V_};
Object.assign(T,{
  t_robe_baroque:{is:['full','Orsavé baroque robe, black','any','sleep party'],of:'kimono',sex:'f',skirt:1,fat:.003,...BQ('#0f0e10'),fold:.5,sew:robeEdge('#0f0e10',()=>.02)},
  t_robe_baroque_white:{is:['full','Orsavé baroque robe, white','any','sleep party'],of:'kimono',sex:'f',skirt:1,fat:.003,...BQ('#f1ece0',{gold2:'#94651d'}),fold:.5,sew:robeEdge('#f1ece0',()=>.02)},
  t_shirt_baroque:{is:['top','Orsavé baroque silk shirt','any','party formal hot'],of:'work_shirt',sex:'m',...BQ('#0f0e10',{pitch:.14}),fold:.5,sew:coatSew({gap:0,button:'#d9ae4f',metal:1,thread:'#d9ae4f'})},
  t_swim_baroque:pants('Orsavé baroque swim shorts','swim hot party',{...BQ('#0f0e10',{pitch:.13}),cut:[(w,b)=>w.y-(b.crotch-.13)],sew:pjLeg({pipe:'#d9ae4f'})}),
  t_track_mono:jacket('Valmonté monogram track jacket',E+' party gym',{...MG,color:'#4a3527',color2:'#c3a06a',rough:.55,gap:.02,flare:.06,zip:'#d9ae4f',pocket:'welt',band:b=>b.hip+.04}),
  t_track_mono_trousers:pants('Valmonté monogram track trousers',E+' party gym',{...MG,color:'#4a3527',color2:'#c3a06a',rough:.55,sew:(q,w,b,S)=>{if(w.y<b.ankle+.05||w.y>b.hip+.045){const k=Math.cos(q.u/.0055*6.283);q.c=dim(hex('#33241a'),.8+.2*k);q.h=.001*k;}}}),
  t_puffer_mono:jacket('Valmonté monogram puffer','cold party',{stuff:'puffer',color:'#1b1b1f',gap:.02,flare:.05,fat:.026,zip:'#c9ccd2',buttons:0,cuff:0,len:-.005,over:1}),
  t_shirt_chain:{is:['top','Casa Drento chain-print silk shirt','any','party formal hot'],of:'work_shirt',sex:'m',stuff:'chain',color:'#f3ede0',rough:.4,fold:.5,sew:coatSew({gap:0,button:'#d9ae4f',metal:1,thread:'#c9b48f'})},
  t_dress_chain:{is:['full','Casa Drento chain-print dress','f','party formal'],of:'tube_dress',sex:'f',skirt:1,stuff:'chain',color:'#14213a',rough:.4,fold:0},
  t_dress_baroque:{is:['full','Orsavé baroque mini dress','f','party'],of:'bodycon_dress',sex:'f',skirt:1,...BQ('#0f0e10',{pitch:.14}),fold:0},
  t_skirt_mono:{is:['bottom','Valmonté monogram mini skirt','f','party '+E],of:'mini_skirt',sex:'f',skirt:1,...MG,color:'#c9b38c',color2:'#5a3f27',rough:.6,fold:0},
});

// ---- fourth lot: skirts, trousers, dresses, jumpsuits, waistcoats, designer tops
const bot=(name,of,tags,o)=>({is:['bottom',name,'f',tags],of,sex:'f',fold:.4,...o}),dress=(name,of,tags,o)=>({is:['full',name,'f',tags],of,sex:'f',skirt:1,fold:0,...o}),
  waistbelt=(c,o={})=>(q,w,b,S)=>{const y=o.y?o.y(b):b.hip+.07,e=Math.abs(w.y-y)-(o.h||.017);if(e<0){q.c=hex(c);q.h=.0025;q.r=.42;S.stitch(q,e+.004,q.u,dim(hex(c),1.7));if(w.front){const r=S.rect(w.x,w.y-y,.052,.046,.006),i=S.rect(w.x,w.y-y,.034,.028,.003);if(r>0&&i<0){q.c=hex(o.buckle||'#c9ccd2');q.m=.9;q.r=.28;q.h=.004;}if(i>0&&Math.abs(w.y-y)<.0022&&w.x<.01){q.c=hex('#c9ccd2');q.m=.9;}}}else S.edge(q,-e,.001);},
  tiers=(k,h)=>(q,w,b,S)=>{for(const y of k(b)){const d=w.y-y;if(d<0&&d>-h){const f=Math.cos(q.u/.009*6.283+Math.sin(q.u*60));q.h+=.0022*f*(1+d/h*.4);q.c=dim(q.c,.9+.1*f);}if(Math.abs(d)<.003){q.c=dim(q.c,.6);q.h-=.002;}}},
  suitSew=(o)=>(q,w,b,S)=>{coatSew(o)(q,w,b,S);},
  mark=(M,size,cx,cy,c)=>(q,w,b,S)=>{if(!w.front||w.arm)return;const x=(w.x-cx)/size,y=(cy(b)-w.y)/size;let d=9;for(const [a,e,f,g] of M){const dx=f-a,dy=g-e,t=cl(((x-a)*dx+(y-e)*dy)/(dx*dx+dy*dy));d=Math.min(d,Math.hypot(x-a-dx*t,y-e-dy*t));}if(d<.105){q.c=hex(c);q.h+=.0004;}else if(d<.125)q.c=dim(q.c,.8);},
  jump=(name,cutFor,tags,top,bottom,o={})=>({is:['full',name,cutFor,tags],sex:o.sex||'f',layers:[top,bottom]});
Object.assign(T,{
  t_flares:bot('Flared trousers','bootcut_jeans','party '+E,{sex:'m',is:['bottom','Flared trousers','any','party '+E],stuff:'plain',color:'#5a2c3a',fat:(w,b)=>w.leg?.05*Math.max(0,(b.knee-w.y)/b.knee):0,sew:(q,w,b,S)=>{if(w.leg&&w.front&&Math.abs(w.la)<.05)q.h+=.0016*(1-Math.abs(w.la)/.05);if(w.out)S.seam(q,w.side,.6);}}),
  t_lace_trousers:bot('Lace trousers','wide_leg_pants','party',{stuff:'lace',color:'#141417',fold:0}),
  t_wide_cargo:{is:['bottom','Wide cargo trousers','any',E],of:'wide_leg_pants',sex:'f',stuff:'plain',color:'#8b8467',fold:.4,sew:jeanSew({cargo:1,thread:'#5e593f',stud:'#5e593f'})},
  t_patch_jeans:{is:['bottom','Patchwork jeans','any',E],of:'classic_jeans',sex:'f',stuff:'denim',color:'#4d73a3',fold:.35,sew:(q,w,b,S)=>{const P=.085,i=Math.floor(q.u/P+.5),j=Math.floor(q.v/P),k=((i*7+j*13)%5+5)%5,f=[1,.62,1.32,.8,1.12][k];if(w.y<b.hip+.02&&w.leg){q.c=dim(q.c,f);const du=Math.abs(q.u/P+.5-Math.floor(q.u/P+.5)-.5),dv=Math.abs(q.v/P-j-.5),e=(.5-Math.max(du,dv))*P;S.seam(q,e,.8);S.stitch(q,e-.005,q.u+q.v,hex('#d8c9a0'));}jeanSew({})(q,w,b,S);}},
  t_long_denim_skirt:bot('Long denim skirt','pencil_skirt',E,{skirt:1,fat:.004,long:b=>[b.hip,.20,.22],stuff:'denim',color:'#3f5f8c',fold:.3,sew:(q,w,b,S)=>{S.seam(q,w.x,1);S.stitch(q,Math.abs(w.x)-.005,w.y,hex('#c08a45'));S.seam(q,w.side,.8);S.stitch(q,w.side+.006,w.y,hex('#c08a45'));S.seam(q,w.y-(b.hip+.06),1);S.stitch(q,w.y-(b.hip+.064),q.u,hex('#c08a45'));}}),
  t_micro_belt:bot('Micro skirt with belt','mini_skirt','party',{skirt:1,stuff:'leather',color:'#17151a',fold:0,sew:waistbelt('#7a4a28')}),
  t_ruffle_mini:bot('Tiered ruffle mini','pleated_skirt','party hot '+E,{skirt:1,stuff:'floral',color:'#f0dfe2',bloom:.03,fold:0,sew:tiers(b=>[b.hip+.0,b.hip-.075,b.hip-.15],.07)}),
  t_print_leggings:{is:['bottom','Marble-print leggings','any','gym '+E],of:'track_leggings',sex:'f',fat:.006,stuff:'plain',color:'#1c1d24',fold:0,rough:.6,sew:(q,w,b,S)=>{const f=fbm(q.u*16+3,q.v*16,4,9),v=Math.abs(fbm(q.u*22+f*3,q.v*13,4,3)-.5);if(v<.045)q.c=mix(q.c,hex('#c7c9d6'),1-v/.045);else q.c=mix(q.c,hex('#4a3f78'),sm(.45,.8,f)*.7);}},
  t_leather_trousers:{is:['bottom','Leather trousers','any','party'],of:'classic_jeans',sex:'f',fat:.004,stuff:'leather',color:'#141215',rough:.38,fold:.4,sew:jeanSew({thread:'#2c282c',stud:'#b9bcc2'})},
  t_tennis_skirt:bot('Pleated mini','pleated_skirt','gym '+E,{skirt:1,fat:.004,stuff:'plain',color:'#eceae3',fold:0,sew:(q,w,b,S)=>{if(w.y<b.hip+.015){const t=wrap(q.u,.028)/.028;q.h+=.003*Math.abs(t);q.c=dim(q.c,.84+.3*Math.abs(t));}else S.seam(q,w.y-(b.hip+.017),1);}}),
  t_satin_gown:dress('Draped satin gown','evening_gown_dress','formal party',{stuff:'satin',color:'#0f4a3c',rough:.32}),
  t_sequin_gown:dress('Sequin gown','long_sleeve_gown_dress','formal party',{fat:.004,stuff:'sequin',color:'#7a1420'}),
  t_sequin_mini:dress('Sequin mini dress','bodycon_dress','party',{stuff:'sequin',color:'#b8bcc6'}),
  t_sweater_dress:dress('Sweater dress','pencil_dress','cold work '+E,{stuff:'knit',color:'#b7a48c',fat:.006}),
  t_leather_mini:dress('Leather mini dress','tube_dress','party',{stuff:'leather',color:'#131114',rough:.36,sew:(q,w,b,S)=>{if(w.front)S.zip(q,w.x,w.y,hex('#c9ccd2'),hex('#131114'),.006);for(const k of [.06,.11])S.seam(q,w.ax-k,.7);}}),
  t_tube_maxi:dress('Tube maxi dress','tube_dress','party hot',{stuff:'jersey',color:'#a3492f',fat:.004,long:b=>[b.hip,.13,.34]}),
  t_velvet_dress:dress('Velvet evening dress','cocktail_dress','formal party',{fat:.004,stuff:'velvet',color:'#2a1240'}),
  t_animal_dress:dress('Leopard slip dress','shift_dress','party hot',{fat:.004,stuff:'animal',color:'#c79a62'}),
  t_playsuit:{is:['full','Satin playsuit','f','party hot'],of:'halter_romper',sex:'f',fat:.004,stuff:'satin',color:'#1f2f55',rough:.36,fold:.3},
  t_catsuit:jump('Catsuit','any','party gym',{of:'long_sleeve',sex:'m',stuff:'leather',color:'#121014',rough:.36,fold:0,fat:.002,cut:[(w,b)=>w.arm?1:w.y-(b.hip-.02)],sew:(q,w,b,S)=>{if(w.front&&!w.arm)S.zip(q,w.x,w.y,hex('#c9ccd2'),hex('#121014'),.005);if(!w.arm)S.seam(q,w.ax-.09,.7);}},{of:'track_leggings',sex:'f',stuff:'leather',color:'#121014',rough:.36,fold:0,fat:.006,sew:(q,w,b,S)=>{if(w.out)S.seam(q,w.side,.8);}}),
  t_waistcoat:{is:['top','Waistcoat and shirt','any','work formal'],sex:'m',layers:[{of:'button_down',sex:'m',stuff:'plain',color:'#f3f2ee',fold:.6,sew:coatSew({gap:0,button:'#d8d5cc',thread:'#d8d5cc'})},{of:'button_down',sex:'m',stuff:'pin',color:'#2b2e38',color2:'#6d7384',fat:.010,fold:.2,cut:[(w,b)=>w.arm?-1:1,(w,b)=>w.front?Math.max(w.ax-Math.max(0,w.y-(b.chest-.075))*.55,(b.chest-.075)-w.y):1,(w,b)=>w.y-(b.hip+.055-(w.front?Math.max(0,.05-Math.abs(w.ax-.05))*.7:0)),(w,b)=>.158-w.ax,(w,b)=>w.front?1:b.neck-.035-w.y],sew:coatSew({gap:0,button:'#14161c',pitch:.055,cuff:0})}]},
  t_tee_orsave:{is:['top','Orsavé gold-band T-shirt','any','party hot '+E],of:'tee',sex:'m',stuff:'jersey',color:'#121214',fold:.6,sew:(q,w,b,S)=>{const e=w.arm?(w.sl-.24)*w.len:9;if(!w.arm){key(q,w.y-(b.hip+.012),q.u,hex('#121214'),GD,.03);if(Math.abs(w.y-b.hip-.007)<.0015||Math.abs(w.y-b.hip-.047)<.0015)q.c=GD;}}},
  t_tee_valmonte:{is:['top','Valmonté logo T-shirt','any','party hot '+E],of:'tee',sex:'m',stuff:'jersey',color:'#f3f1ea',fold:.6,sew:mark(V_,.062,0,b=>b.chest-.03,'#4a3527')},
  t_hood_valmonte:{is:['top','Valmonté monogram sweatshirt','any','party cold '+E],of:'long_sleeve',sex:'m',fat:.010,...MG,color:'#c9b38c',color2:'#5a3f27',fold:.6,sew:knitSew({color:'#5a3f27',lo:b=>b.hip})},
  t_boxers_orsave:pants('Orsavé silk boxers','sleep',{...BQ('#f1ece0',{gold2:'#94651d',pitch:.12}),cut:[(w,b)=>w.y-(b.crotch-.07)],sew:(q,w,b,S)=>{const e=w.y-(b.hip+.045);if(e>0){q.c=hex('#121214');q.h=0;key(q,e-.004,q.u,hex('#121214'),GD,.02);}}}),
  t_tuxedo:suitTop('Tuxedo jacket and bow tie','suit_with_jacket_and_bowtie','formal party',-.03),
});
// ---- fifth lot: slippers and shoes, the last jackets, tops and dresses
const foot=(name,tags,o)=>({is:['shoes',name,o.cutFor||'any',tags],of:'shoes05',sex:'m',fold:0,...o}),SOLE=(c,h=.008)=>(q,w)=>{if(w.y<h){q.c=hex(c);q.h=0;q.r=.8;}else if(w.y<h+.0025)q.c=dim(q.c,.5);},
  rim=(q,d,c,k=.012)=>{if(d>0&&d<k){q.c=hex(c);q.h=.0016*Math.sin(d/k*3.14);}};
const slideBand=(w,b)=>Math.max(.016-w.y,Math.min(w.z-.035,.150-w.z,.085-w.y)),heelOut=(w,b)=>Math.max(.02-w.y,w.z+.005,-9),collar=h=>(w,b)=>h+Math.max(0,.02-w.z)*.12-w.y;
Object.assign(T,{
  t_slides_fluffy:foot('Fluffy slides','sleep cold',{stuff:'shearling',color:'#e9d9d6',fat:.012,cut:[slideBand],sew:SOLE('#d9c4c0',.006)}),
  t_slides_fluffy_black:foot('Fluffy slides, black','sleep cold',{stuff:'shearling',color:'#26262a',fat:.012,cut:[slideBand],sew:SOLE('#1a1a1c',.006)}),
  t_slippers:foot('House slippers','sleep cold',{stuff:'wool',color:'#4d5a68',fat:.004,cut:[collar(.082)],sew:(q,w,b)=>{SOLE('#2a2320')(q,w);rim(q,collar(.082)(w,b),'#d9d2c4');}}),
  t_slippers_open:foot('Open-heel slippers','sleep',{stuff:'velvet',color:'#5b1f2a',fat:.003,cut:[heelOut,collar(.085)],sew:SOLE('#2a1a14')}),
  t_moccasins:foot('Moccasins','sleep cold everyday',{stuff:'suede',color:'#8a5a34',fat:.003,cut:[collar(.080)],sew:(q,w,b,S)=>{SOLE('#4a2f1c')(q,w);rim(q,collar(.080)(w,b),'#e9dfcc',.014);const d=Math.hypot((w.ax-.212)/.036,(w.z-.105)/.062)-1;if(w.y>.03&&w.z>.045){S.seam(q,d*.03,.6);S.stitch(q,d*.03+.004,w.x+w.z,hex('#e6c79a'));}}}),
  t_boot_slippers:foot('Boot slippers','sleep cold',{stuff:'suede',color:'#a9794c',fat:.007,cut:[collar(.175)],sew:(q,w,b,S)=>{SOLE('#5a4330',.012)(q,w);rim(q,collar(.175)(w,b),'#efe6d4',.026);if(Math.abs(w.z+.055)<.003)S.seam(q,w.z+.055,1);}}),
  t_slides_orsave:foot('Orsavé gold-band slides','sleep swim hot party',{...BQ('#0f0e10',{pitch:.06}),fat:.004,cut:[slideBand],sew:SOLE('#0f0e10',.012)}),
  t_leather_blazer:jacket('Leather blazer','party cold work',{stuff:'leather',color:'#1a1512',rough:.44,gap:.045,flare:.03,pocket:'flap',button:'#2a211b',br:.011,len:-.03,under:'#e9e7e1'}),
  t_fitted_jacket:jacket('Fitted short jacket','party work cold',{cutFor:'f',stuff:'wool',color:'#c9bfae',color2:'#ded6c8',gap:.02,flare:.05,fat:.008,pocket:'flap',button:'#c59a4c',metal:1,br:.010,len:.045}),
  t_military_coat:coat('Long military coat','cold party formal',{stuff:'wool',color:'#1d232b',color2:'#27303a',to:b=>b.knee-.06,button:'#c59a4c',metal:1,br:.012,double:1,belt:1,pocket:'flap',under:'#1b1b1e'}),
  t_slouch_cardigan:jacket('Slouchy open cardigan','cold sleep everyday',{stuff:'knit',color:'#cbb79c',gauge:.008,gap:.055,flare:.05,fat:.022,buttons:0,cuff:0,len:-.03,under:'#f0ece2'}),
  t_shrug:{is:['top','Knit shrug and tank','f','cold party everyday'],sex:'f',layers:[{of:'scoop_tank',sex:'f',fat:.005,stuff:'rib',color:'#f0ece4',fold:.5},{of:'long_sleeve',sex:'m',fat:.009,stuff:'knit',color:'#a7909a',fold:.3,cut:[(w,b)=>w.arm?1:Math.max(w.ax-(.075+Math.max(0,w.y-b.chest)*-.2),(.0-w.side)*1.4),(w,b)=>w.arm?1:w.y-(b.chest+.01)]}]},
  t_buckle_bandeau:{is:['top','Buckle bandeau','f','party hot'],of:'bandeau_top',sex:'f',fat:.004,stuff:'leather',color:'#17141a',rough:.4,fold:.2,cut:[(w,b)=>w.y-(b.chest-.12)],sew:(q,w,b,S)=>{for(const y of [-.095,-.055,-.015]){const e=Math.abs(w.y-b.chest-y)-.011;S.edge(q,-e,.002);S.stitch(q,e+.003,q.u,hex('#6a6570'));const r=S.rect(w.x,w.y-b.chest-y,.030,.028,.004),i=S.rect(w.x,w.y-b.chest-y,.018,.016,.002);if(w.front&&r>0&&i<0){q.c=STEEL;q.h=.002;q.m=1;q.r=.3;}}}},
  t_cutout_crop:{is:['top','Cut-out crop top','f','party hot'],of:'high_neck_crop_top',sex:'f',fat:.003,stuff:'jersey',color:'#1b1b20',fold:.4,cut:[(w,b)=>w.front?Math.hypot(w.x/.055,(w.y-b.chest-.085)/.026)-1:1]},
  t_baby_tee:{is:['top','Cherry baby tee','f','everyday hot sleep'],of:'fitted_tee',sex:'f',fat:.010,stuff:'jersey',color:'#f5ecea',fold:.6,cut:[(w,b)=>w.arm?1:w.y-(b.waist-.02)],sew:(q,w,b)=>{if(!w.front||w.arm)return;const y=w.y-b.chest-.015;for(const s of [-1,1]){const d=Math.hypot(w.x-s*.017,y+.016);if(d<.0135){q.c=hex(d>.0115?'#7a1220':'#b5202f');if(Math.hypot(w.x-s*.017+.004,y+.011)<.003)q.c=hex('#f3b9bd');}const t=(y+.004)/.036;if(t>0&&t<1&&Math.abs(w.x-s*.017*(1-t*t))<.0014)q.c=hex('#3f6a34');}const l=Math.hypot((w.x-.012)/.012,(y-.031)/.005);if(l<1)q.c=hex('#4f8240');}},
  t_ruffle_dress:dress('Ruffle mini dress','strapless_ruffle_top_dress','party hot',{fat:.003,stuff:'floral',color:'#f1d9cf',bloom:.05,fold:.5}),
  t_slit_gown:dress('Side-slit gown','halter_dress_midi','formal party',{fat:.004,stuff:'satin',color:'#0f3b34',rough:.36,long:b=>[b.crotch,b.ankle+.02,.1],cut:[(w,b)=>w.x>0&&w.y<b.crotch-.06?Math.abs(w.ax-.105)-Math.max(0,b.crotch-.06-w.y)*.10+(w.front?0:9):1]}),
  t_unitard:{is:['full','Short unitard','f','gym hot'],of:'short_bodysuit',sex:'f',fat:.003,stuff:'rib',color:'#46505f',fold:0},
  t_pinafore:{is:['full','Pinafore over a striped top','f','everyday cold work'],sex:'f',skirt:1,layers:[{of:'long_sleeve',sex:'m',fat:-.001,stuff:'stripe',color:'#f1eee6',color2:'#23304d',pitch:.03,fold:.5,cut:[(w,b)=>w.arm?1:w.y-(b.waist+.03)]},{of:'pencil_dress',sex:'f',skirt:1,fat:.013,stuff:'cord',color:'#7b4a2c',fold:0,cut:[(w,b)=>w.arm?-1:1,(w,b)=>Math.max((b.chest+.01+(w.front?0:.02))-w.y,.022-Math.abs(w.ax-.085))]}]},
  t_print_shorts:pants('Printed long shorts','hot swim everyday',{stuff:'floral',color:'#1f3b4a',bloom:.07,fat:.010,cut:[(w,b)=>w.y-(b.knee+.02)]}),
  t_onesie:jump('Fleece onesie','any','sleep cold',{of:'long_sleeve',sex:'m',stuff:'shearling',color:'#8e9fb5',fat:.014,fold:.6,cut:[(w,b)=>w.arm?1:w.y-(b.hip-.02)],sew:(q,w,b,S)=>{if(w.front&&!w.arm)S.zip(q,w.x,w.y,hex('#e8e8ea'),hex('#6f8097'),.006);}},{of:'work_pants',sex:'m',stuff:'shearling',color:'#8e9fb5',fat:.012,fold:.6}),
  t_long_johns:pants('Long johns','sleep cold',{stuff:'rib',color:'#d8d3c6',of:'track_leggings',sex:'f',fat:.008,fold:0}),
  t_vest:{is:['top','Ribbed vest','any','sleep hot gym everyday'],of:'sleeveless_tee',sex:'m',fat:.001,stuff:'rib',color:'#f4f3ef',fold:.6},
  t_top_mono:{is:['top','Valmonté monogram cropped jacket','f','party cold'],of:'button_down',sex:'m',fat:.006,...MG,color:'#c9b38c',color2:'#5a3f27',fold:.3,cut:[(w,b)=>w.arm?1:w.y-(b.waist+.01)],sew:coatSew({gap:0,button:'#c59a4c',metal:1,thread:'#5a3f27',pocket:'flap',py:b=>b.chest-.03})},
});
// ---- sixth lot: heels, boots and shoes, the suit with the deep neck, the coat over the shoulders, swim and logo bands
const shoe=(name,of,sex,tags,o)=>({is:['shoes',name,o.cutFor||'any',tags],of,sex,fold:.3,...o}),bandOf=(c,t,o={})=>(q,w,b,S)=>{const e=w.y-(b.hip+t);if(e>0){q.c=hex(c);q.h=0;key(q,e-.004,q.u,hex(c),o.ink?hex(o.ink):GD,.02);}};
Object.assign(T,{
  t_trouser_suit:jump('Trouser suit, deep neck','f','work party formal',{of:'button_down',sex:'m',stuff:'plain',color:'#e6ddcd',fat:.004,fold:.3,cut:[(w,b)=>w.arm?1:w.front?w.ax-Math.max(0,w.y-(b.waist+.05))*.42:1,(w,b)=>w.y-(b.hip-.03)],sew:coatSew({gap:0,button:'#8f7a55',thread:'#cfc4ae',pocket:'flap',lo:b=>b.waist-.05,pitch:.09})},{of:'wide_leg_pants',sex:'f',stuff:'plain',color:'#e6ddcd',fat:.002,fold:.3}),
  t_shoulder_coat:{is:['top','Cropped cape coat','any','cold formal party'],of:'long_sleeve',sex:'m',fat:(w,b)=>.03+Math.max(0,(b.chest-w.y))*.05,stuff:'wool',color:'#2a2a30',color2:'#383841',fold:.2,cut:[(w,b)=>w.arm?.62-w.sl:1,(w,b)=>w.arm?1:w.y-(b.waist-.01)],sew:(q,w,b,S)=>{if(w.front&&!w.arm){S.seam(q,w.x,1);if(w.y>b.waist+.03)S.button(q,w.x-.02,wrap(w.y-b.chest,.09),.011,hex('#c59a4c'),1);}}},
  t_tie_bikini_top:{is:['bra','Tie bikini top','f','swim hot'],of:'bikini_bra',sex:'f',fat:.002,stuff:'plain',color:'#c2452d',fold:0},
  t_tie_bikini_bottom:{is:['under','Tie bikini bottom','f','swim hot'],of:'bikini_briefs',sex:'f',fat:.002,stuff:'plain',color:'#c2452d',fold:0},
  t_boxer_logo:{is:['under','Orsavé band boxer briefs','m','everyday sleep'],of:'track_leggings',sex:'f',fat:.009,stuff:'jersey',color:'#17171a',fold:0,cut:[(w,b)=>w.y-(b.crotch-.075),(w,b)=>(b.hip+.036)-w.y],sew:bandOf('#f1ece0',.006,{ink:'#94651d'})},
  t_crop_logo:{is:['bra','Orsavé band crop bra','f','everyday gym sleep'],of:'sport_bra',sex:'f',fat:.002,stuff:'jersey',color:'#17171a',fold:0,sew:(q,w,b)=>{const e=w.y-(b.chest-.115);if(e<.03){q.c=hex('#f1ece0');q.h=0;key(q,e-.004,q.u,hex('#f1ece0'),hex('#94651d'),.02);}}},
  t_platform_sandals:shoe('Ankle-strap platforms','wedge_boots','f','hot party',{cutFor:'f',stuff:'leather',color:'#8a5a34',keep:1,fold:.5,cut:[(w,b)=>Math.max(.012-w.y,w.z<-.02?.05-w.y:-9,Math.min(w.y-.082,.102-w.y))]}),
  t_strappy_heels:shoe('Ankle-strap heels','heeled_knee_boots','f','party formal hot',{cutFor:'f',keep:1,stuff:'leather',color:'#111114',rough:.32,fold:.3,cut:[(w,b)=>Math.max(-.004-w.y,Math.min(w.y-.085,.099-w.y),w.z<-.02?.045-w.y:-9)]}),
  t_two_tone_oxfords:shoe('Two-tone oxfords','oxford_shoes','m','formal work party',{stuff:'leather',color:'#f0e9da',rough:.36,sew:(q,w,b,S)=>{const d=Math.min(w.z-.10+Math.abs(w.ax-.21)*.7,9),h=-.025-w.z;if(w.y<.006){q.c=hex('#2b1a10');q.r=.6;return;}if(d>0||h>0){q.c=hex('#3b2011');}S.edge(q,Math.abs(d)-.001,.001);S.stitch(q,d+.005,w.x,hex('#6b4a2c'));}}),
  t_chunky_sneakers:shoe('Chunky sneakers','sneakers','m','everyday gym party',{fat:.005,stuff:'plain',color:'#efeee9',rough:.55,fold:.6,sew:(q,w,b,S)=>{if(w.y<.018){q.c=hex('#dcd6c8');q.h=.002*Math.cos(w.z/.012*6.283);q.r=.8;}else{S.seam(q,w.y-.034-Math.sin(w.z*30)*.008,1);if(w.z<-.01&&w.y>.03)q.c=hex('#8fa3b4');}}}),
  t_buckle_boots:shoe('Buckle boots','biker_boots','m','party cold everyday',{stuff:'leather',color:'#17130f',rough:.4,sew:(q,w,b,S)=>{for(const y of [.09,.135,.18]){const e=Math.abs(w.y-y)-.010;if(e<0){q.h=.002;S.stitch(q,e+.003,w.x+w.z,hex('#4a4038'));const r=S.rect(w.z+.02,w.y-y,.026,.026,.003),i=S.rect(w.z+.02,w.y-y,.016,.015,.002);if(w.ax>.2&&r>0&&i<0){q.c=STEEL;q.m=1;q.r=.3;q.h=.003;}}}}}),
});
