// node test-hair-saved.mjs : a Sim saved with any hairstyle there has ever been still has hair, and keeps the style he picked for when it is back. No browser.
import fs from 'fs';import {execFileSync} from 'child_process';import {cleanLook,HAIR,MEN_HAIR,WOMEN_HAIR,blankLook} from './src/simLook.js';import {STYLES} from './src/hairStyles.js';import {isShort,SHORT} from './src/fuzz.js';let bad=0;const ok=(c,t)=>{console.log((c?'PASS ':'FAIL ')+t);if(!c)bad++;};
const real=k=>k==='none'||isShort(k)||Object.hasOwn(STYLES,k),clean=h=>cleanLook({...blankLook('f'),hair:h}).hair;
ok(Object.keys(HAIR).every(real)&&[...MEN_HAIR,...WOMEN_HAIR].every(k=>HAIR[k]),`the list shows only styles that can be grown (${Object.keys(HAIR).length})`);
ok(Object.keys(HAIR).every(k=>fs.existsSync(`assets/sim/thumbs/${k}.jpg`)),'each has its little picture');
let ids=[];try{ids=[...new Set([...execFileSync('git',['show','hold/hair-2026-12-28:./src/hairStyles.js'],{encoding:'utf8',maxBuffer:1e8}).matchAll(/([a-z0-9]+):\{label:/g)].map(m=>m[1]))];}catch{}ids.push('taper','burst');
const lost=ids.filter(k=>{const h=clean({id:k,color:'#112233',len:1.3});return !(h.id!=='none'&&real(h.id)&&h.color==='#112233'&&(h.id===k?!h.want:h.want===k)&&clean(h).want===h.want&&clean(h).id===h.id);});ok(ids.length>40&&!lost.length,`${ids.length} held styles: each still shows hair and remembers itself `+lost.join());
ok(clean({id:'bob',want:'crew'}).want===undefined&&clean({id:'none'}).id==='none'&&clean({id:'none',want:'crew'}).id==='none','picking another style, or bald, lets go of it');ok(Object.keys(SHORT).every(k=>clean({id:k}).id===k),'the short cuts stay as they are');
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
