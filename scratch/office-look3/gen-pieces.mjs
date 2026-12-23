// node gen-pieces.mjs: src/pieceSizes.js, the real width × height × depth of every home furnishing (at its catalogue size), read from the
// models. Build mode (homeEdit.js) needs them for clearances, and the published game has no other way to know a piece's size before it loads.
import fs from 'fs';import {ECAT} from './src/estateCatalog.js';import {size} from './sizes.mjs';
const out={},miss=[];for(const k in ECAT){if(/^kw_/.test(k)||ECAT[k].part)continue;let s=null;try{s=size(k);}catch(e){}if(s&&s.every(v=>v>0&&v<60))out[k]=s;else miss.push(k);}
fs.writeFileSync('src/pieceSizes.js','// made by gen-pieces.mjs, do not edit: [width, height, depth] in metres\nexport const SIZES='+JSON.stringify(out).replace(/\],"/g,'],\n"')+';\n');
console.log(Object.keys(out).length,'sizes; none for',miss.join(' '));
