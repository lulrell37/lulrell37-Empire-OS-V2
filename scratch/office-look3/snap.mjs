// node snap.mjs name "js to run" [t] [w] [h] -> out/<name>.png  (quick still for checking looks)
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const [name,js,t='15',w='1100',h='620']=process.argv.slice(2);fs.mkdirSync('out',{recursive:true});
const b=await launch({w:+w,h:+h,port:9460+Math.floor(Math.random()*30)});
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t='+t);
await b.ev('window.__game.pause(true);1');
await b.ev(`(()=>{const g=window.__game;${js};for(let i=0;i<6;i++)g.step(.1);g.render(.05,true);})()`);
await b.shot('out/'+name+'.png');console.log('errors',b.errors.slice(0,3));b.close();process.exit(0);
