// A packed file that stays on disk until somebody needs its bytes: build.mjs held every model and picture (over 3 GB by 2026-12-28) in memory at once on an 8 GB machine.
// .buf reads the file each time it is asked for (take it once into a local); setting .buf keeps those bytes instead.
import fs from 'fs';
export function onDisk(p,o){const f={...o,size:fs.statSync(p).size};Object.defineProperty(f,'buf',{enumerable:true,configurable:true,get:()=>fs.readFileSync(p),set(b){Object.defineProperty(f,'buf',{value:b,enumerable:true,configurable:true,writable:true});f.size=b.length;}});return f;}
