// node shots.mjs  -> out/*.png from scripted views (not user-facing flows; those are in test.mjs)
import {launch} from './lib.mjs';import path from 'path';
const W=+process.env.W||1280,H=+process.env.H||720;
const b=await launch({w:W,h:H});const url='file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&assets='+encodeURIComponent('file://'+path.resolve('../../assets/models'))+'&t=';
const views=JSON.parse(process.argv[2]||'[]');
for(const v of views){await b.open(url+(v.t??11));await b.ev(`(()=>{const g=window.__game;g.pause(true);${v.js||''};for(let i=0;i<${v.warm||3};i++)g.step(.2);g.render(.016,true);})()`);await b.shot('out/'+v.name+'.png');console.log(v.name,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}
b.close();process.exit(0);
