// node boot-look.mjs : does the page start, and if not, what stopped it
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:480,h:270,port:9633});try{const r=await b.open(pageUrl()+'?q=low&stream=1&people=0&capture=1');console.log('ready',r);for(const e of b.errors.slice(0,5))console.log(e);}finally{b.close();}process.exit(0);
