import {launch} from './lib.mjs';import path from 'path';
const b=await launch();
const ok=await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=11&still=1');console.log('ready',ok,b.errors.slice(0,3));
if(ok){await b.ev('window.__game.pause(true);window.__game.render(.016,true);1');await b.shot('out/smoke-city.png');}
b.close();process.exit(0);
