// The ink of his Blessed Visionary shirts (owner, 2026-12-27: "put blessed visionary cl;othes in the game"), lifted off his own shop's pictures: node prints.mjs -> assets/sim/wear/print_<name>.webp + src/printList.js
// Where each print sits is measured in the picture from the middle of the shirt and the bottom of the collar, and kept in metres (a shirt 548 px wide in the 1200 px picture is .56 m across).
import fs from 'fs';import {execFileSync as run} from 'child_process';
const J=JSON.parse(fs.readFileSync('out/bv/products.json','utf8')).items,img=(id,i)=>J.find(s=>s.id===id).images[i],S=2048/1200,MM=.56/548;
//            shop id, picture, box in the 1200 px picture (x y w h), ink on black cloth?
const P={bv_white:['basic-tee',0,[645,345,190,170],0],head_pink_white:['basic-tee',1,[380,290,440,440],0],bv_black:['basic-tee',2,[645,345,190,170],1],head_pink:['basic-tee',3,[380,290,440,440],1],head_green:['basic-tee',5,[380,290,440,440],1],
  dove_logo:['dove-logo',0,[620,360,220,180],0],doves_black:['doves-fly',0,[340,330,500,530],1],doves_white:['doves-fly',1,[340,330,500,530],0],mark_black:['mark-11-24',0,[360,430,480,460],1],mark_white:['mark-11-24',1,[360,430,480,460],0]};
const out={};fs.mkdirSync('out/bv/big',{recursive:true});
for(const [k,[id,n,b,dark]] of Object.entries(P)){const f=`out/bv/big/${id}_${n}.jpg`;if(!fs.existsSync(f))run('curl',['-s','-m','40',img(id,n)+'&s=2048','-o',f]);const [x,y,w,h]=b.map(v=>Math.round(v*S));
  const raw=run('magick',[f,'-crop',`${w}x${h}+${x}+${y}`,'+repage','-depth','8','rgb:-'],{maxBuffer:1e9}),o=Buffer.alloc(w*h*4);
  // the cloth itself: the usual colour round each spot, off the rim of the box where there is no ink
  const rim=[[],[],[]];for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(i<6||j<6||i>w-7||j>h-7)for(let c=0;c<3;c++)rim[c].push(raw[(j*w+i)*3+c]);const base=rim.map(a=>a.sort((p,q)=>p-q)[a.length>>1]);
  let x0=w,x1=0,y0=h,y1=0;for(let i=0;i<w*h;i++){const c=[raw[i*3],raw[i*3+1],raw[i*3+2]];let a=0;for(let q=0;q<3;q++)a=Math.max(a,dark?(c[q]-base[q])/(248-base[q]):(base[q]-c[q])/(base[q]-(k.startsWith('head')?90:40)));const t=dark?.055:.045;a=Math.max(0,Math.min(1,(a-t)/(1-t)*(k.startsWith('head')||k.startsWith('mark')?1.5:1.15)));
    if(a>.3){const u=i%w,v=i/w|0;x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);}for(let q=0;q<3;q++)o[i*4+q]=a>0?Math.max(0,Math.min(255,(c[q]-base[q]*(1-a))/a)):dark?200:60;o[i*4+3]=Math.round(a*255);}
  x0=Math.max(0,x0-6);y0=Math.max(0,y0-6);x1=Math.min(w-1,x1+6);y1=Math.min(h-1,y1+6);const cw=x1-x0+1,ch=y1-y0+1;fs.writeFileSync('out/bv/ink.rgba',o);
  run('magick',['-size',`${w}x${h}`,'-depth','8','rgba:out/bv/ink.rgba','-crop',`${cw}x${ch}+${x0}+${y0}`,'+repage','-quality','92','-define','webp:exact=true',`assets/sim/wear/print_${k}.webp`]);
  const r=v=>+v.toFixed(4);out[k]=[r(((x+x0)/S-598)*MM),r((270-(y+y0)/S)*MM),r(cw/S*MM),r(ch/S*MM)];console.log(k,cw,ch,out[k].join(' '),fs.statSync(`assets/sim/wear/print_${k}.webp`).size);}
fs.writeFileSync('src/printList.js','// written by prints.mjs: each print\'s place on a shirt, metres: left edge from the middle, top edge below (-) the collar, wide, high\nexport const PRINT_AT='+JSON.stringify(out)+';\n');
