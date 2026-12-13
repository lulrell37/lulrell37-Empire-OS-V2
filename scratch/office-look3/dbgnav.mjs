import {launch} from './lib.mjs';import path from 'path';
const b=await launch({port:9490});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1');
const [x0,z0,x1,z1,mode='city']=process.argv.slice(2);
console.log(await b.ev(`(()=>{const g=window.__game,n='${mode}'==='city'?g.world.nav:g.places.navFor('${mode}');let s='';for(let z=${z0};z<=${z1};z+=2){let l=String(z).padStart(5)+' ';for(let x=${x0};x<=${x1};x+=2)l+=n.at(x,z)?'.':'#';s+=l+'\\n'}return s})()`));b.close();process.exit(0);
